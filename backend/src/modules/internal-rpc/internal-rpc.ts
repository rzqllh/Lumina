import { atomicMutationHandlers } from './atomic-mutations';
import { z } from 'zod';
import { ApiError, assertWorkspaceMember, requireUser, type RpcContext, type RpcHandlers } from '../../db/context';
import type { D1PreparedStatement, D1Result, SqlValue } from '../../db/d1';

const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i).transform((value) => value.toLowerCase());
const duplicateSchema = z.object({
  p_workspace_id: uuid,
  p_package_id: uuid,
  p_new_name: z.string().trim().min(1).max(100).nullish(),
}).strict();
const packageSchema = z.object({
  p_workspace_id: uuid,
  p_project_id: uuid,
  p_package_id: uuid,
}).strict();
const workflowSchema = z.object({
  p_project_id: uuid,
  p_template_id: uuid,
  p_mode: z.enum(['append', 'replace']).default('append'),
}).strict();
const revisionSchema = z.object({
  p_deliverable_id: uuid,
  p_feedback: z.string().max(2000).refine((value) => value.trim().length >= 5),
  p_due_date: z.string().date().nullish(),
}).strict();
const projectSchema = z.object({ p_project_id: uuid }).strict();
const forceSchema = z.object({
  p_project_id: uuid,
  p_reason: z.string().trim().min(5).max(500),
}).strict();

type Row = Record<string, unknown>;
type ProjectScope = { workspace_id: string; status: string; role: string };

const notFound = () => new ApiError(404, 'NOT_FOUND', 'Resource not found in your workspace');
const frozen = () => new ApiError(409, 'PROJECT_FROZEN', 'Project is force_closed. Reopen it before changing operational data.');
const changed = () => new ApiError(409, 'CONFLICT', 'Project conditions changed. Try again.');
const ownerOnly = () => new ApiError(403, 'FORBIDDEN', 'Only the workspace owner can force-close a project');

function parse<T>(schema: z.ZodType<T>, args: Record<string, unknown>): T {
  const result = schema.safeParse(args);
  if (!result.success) throw new ApiError(400, 'INVALID_ARGUMENT', 'Invalid operation arguments');
  return result.data;
}

const stmt = (ctx: RpcContext, sql: string, ...values: SqlValue[]) => ctx.db.prepare(sql).bind(...values);

async function batch(ctx: RpcContext, statements: D1PreparedStatement[]): Promise<D1Result<Row>[]> {
  const results = await ctx.db.batch<Row>(statements);
  if (results.length !== statements.length || results.some((result) => !result.success)) {
    throw new ApiError(500, 'DATABASE_ERROR', 'The database operation did not complete');
  }
  return results;
}

async function projectForActor(ctx: RpcContext, projectId: string): Promise<ProjectScope> {
  const userId = requireUser(ctx);
  const scope = await stmt(ctx, `SELECT p.workspace_id, p.status, m.role
     FROM projects p JOIN workspace_members m ON m.workspace_id=p.workspace_id AND m.user_id=?2
     WHERE p.id=?1`, projectId, userId).first<ProjectScope>();
  if (!scope) throw notFound();
  return scope;
}

async function requireCatalogRow(ctx: RpcContext, table: 'packages' | 'workflow_templates', id: string, workspaceId: string) {
  // Only the two fixed internal table names can reach this SQL.
  const found = await stmt(ctx, `SELECT 1 AS found FROM ${table} WHERE id=?1 AND workspace_id=?2`, id, workspaceId).first();
  if (!found) throw notFound();
}

async function duplicatePackage(ctx: RpcContext, args: Record<string, unknown>) {
  const userId = requireUser(ctx);
  const { p_workspace_id: workspaceId, p_package_id: packageId, p_new_name: newName } = parse(duplicateSchema, args);
  await assertWorkspaceMember(ctx, workspaceId);
  await requireCatalogRow(ctx, 'packages', packageId, workspaceId);
  const cloneId = crypto.randomUUID();
  const results = await batch(ctx, [
    stmt(ctx, `INSERT INTO packages(id,workspace_id,name,description,is_active)
      SELECT ?4,src.workspace_id,COALESCE(?5,src.name || ' (Copy)'),src.description,1
      FROM packages src
      WHERE src.id=?2 AND src.workspace_id=?1
        AND EXISTS(SELECT 1 FROM workspace_members WHERE workspace_id=?1 AND user_id=?3)
      RETURNING id`, workspaceId, packageId, userId, cloneId, newName ?? null),
    stmt(ctx, `INSERT INTO package_items(package_id,service_id,label,quantity,unit_price,description,position)
      SELECT ?4,item.service_id,item.label,item.quantity,item.unit_price,item.description,item.position
      FROM package_items item
      JOIN packages src ON src.id=item.package_id AND src.workspace_id=?1
      WHERE src.id=?2
        AND EXISTS(SELECT 1 FROM workspace_members WHERE workspace_id=?1 AND user_id=?3)
        AND EXISTS(SELECT 1 FROM packages WHERE id=?4 AND workspace_id=?1)
      ORDER BY item.position,item.created_at,item.id`, workspaceId, packageId, userId, cloneId),
  ]);
  if (results[0]?.results.length !== 1) throw notFound();
  return cloneId;
}

const packageGuard = `SELECT 1 FROM projects p
    JOIN packages pkg ON pkg.workspace_id=p.workspace_id AND pkg.id=?3
    JOIN workspace_members m ON m.workspace_id=p.workspace_id AND m.user_id=?4
    WHERE p.id=?2 AND p.workspace_id=?1 AND p.status<>'force_closed'`;

async function applyPackage(ctx: RpcContext, args: Record<string, unknown>) {
  const userId = requireUser(ctx);
  const { p_workspace_id: workspaceId, p_project_id: projectId, p_package_id: packageId } = parse(packageSchema, args);
  await assertWorkspaceMember(ctx, workspaceId);
  const project = await projectForActor(ctx, projectId);
  if (project.workspace_id !== workspaceId) throw notFound();
  if (project.status === 'force_closed') throw frozen();
  await requireCatalogRow(ctx, 'packages', packageId, workspaceId);
  const values = [workspaceId, projectId, packageId, userId];
  const results = await batch(ctx, [
    stmt(ctx, packageGuard, ...values),
    stmt(ctx, `INSERT INTO project_services(
      workspace_id,project_id,label,description,quantity,unit_price,subtotal,
      adjustment_label,adjustment_amount,source_package_id,source_service_id,position)
      SELECT ?1,?2,item.label,item.description,item.quantity,item.unit_price,
        item.quantity*item.unit_price,NULL,0,?3,item.service_id,
        COALESCE((SELECT MAX(position)+1 FROM project_services WHERE project_id=?2 AND workspace_id=?1),0)
          + ROW_NUMBER() OVER(ORDER BY item.position,item.created_at,item.id)-1
      FROM package_items item
      WHERE item.package_id=?3 AND EXISTS(${packageGuard})
      ORDER BY item.position,item.created_at,item.id
      RETURNING id`, ...values),
  ]);
  if (!results[0]?.results.length) throw changed();
  return results[1]!.results.length;
}

const workflowGuard = `SELECT 1 FROM projects p
    JOIN workflow_templates t ON t.id=?2 AND t.workspace_id=p.workspace_id
    JOIN workspace_members m ON m.workspace_id=p.workspace_id AND m.user_id=?3
    WHERE p.id=?1 AND p.workspace_id=?4 AND p.status<>'force_closed'`;

async function applyWorkflow(ctx: RpcContext, args: Record<string, unknown>) {
  const userId = requireUser(ctx);
  const { p_project_id: projectId, p_template_id: templateId, p_mode: mode } = parse(workflowSchema, args);
  const project = await projectForActor(ctx, projectId);
  if (project.status === 'force_closed') throw frozen();
  await requireCatalogRow(ctx, 'workflow_templates', templateId, project.workspace_id);
  const values = [projectId, templateId, userId, project.workspace_id];
  const statements = [stmt(ctx, workflowGuard, ...values)];
  if (mode === 'replace') {
    statements.push(
      stmt(ctx, `UPDATE tasks SET stage_id=NULL
        WHERE project_id=?1 AND workspace_id=?4 AND stage_id IS NOT NULL AND EXISTS(${workflowGuard})`, ...values),
      stmt(ctx, `DELETE FROM project_workflow_stages
        WHERE project_id=?1 AND workspace_id=?4 AND EXISTS(${workflowGuard})`, ...values),
    );
  }
  statements.push(stmt(ctx, `INSERT INTO project_workflow_stages(workspace_id,project_id,label,position,status,source_template_id)
    SELECT ?4,?1,s.label,
      COALESCE((SELECT MAX(position) FROM project_workflow_stages WHERE project_id=?1 AND workspace_id=?4),0)
        + ROW_NUMBER() OVER(ORDER BY s.position,s.created_at,s.id),
      'not_started',?2
    FROM workflow_template_stages s
    WHERE s.workflow_template_id=?2 AND EXISTS(${workflowGuard})
    ORDER BY s.position,s.created_at,s.id
    RETURNING *`, ...values));
  const results = await batch(ctx, statements);
  if (!results[0]?.results.length) throw changed();
  return results.at(-1)!.results.sort((left, right) => Number(left.position) - Number(right.position));
}

async function createRevision(ctx: RpcContext, args: Record<string, unknown>) {
  const userId = requireUser(ctx);
  const { p_deliverable_id: deliverableId, p_feedback: feedback, p_due_date: dueDate } = parse(revisionSchema, args);
  const scope = await stmt(ctx, `SELECT d.workspace_id, d.project_id, p.status
    FROM deliverables d JOIN projects p ON p.id=d.project_id AND p.workspace_id=d.workspace_id
    JOIN workspace_members m ON m.workspace_id=d.workspace_id AND m.user_id=?2
    WHERE d.id=?1`, deliverableId, userId).first<{workspace_id:string;project_id:string;status:string}>();
  if (!scope) throw notFound();
  if (scope.status === 'force_closed') throw frozen();
  const revisionId = crypto.randomUUID();
  const results = await batch(ctx, [
    stmt(ctx, `INSERT INTO revisions(id,workspace_id,deliverable_id,revision_number,requested_date,due_date,feedback,status)
      SELECT ?4,d.workspace_id,d.id,
        COALESCE((SELECT MAX(revision_number) FROM revisions WHERE deliverable_id=d.id AND workspace_id=d.workspace_id),0)+1,
        date('now'),?5,?6,'requested'
      FROM deliverables d
      JOIN projects p ON p.id=d.project_id AND p.workspace_id=d.workspace_id
      JOIN workspace_members m ON m.workspace_id=d.workspace_id AND m.user_id=?2
      WHERE d.id=?1 AND d.workspace_id=?3 AND p.status<>'force_closed'
      RETURNING *`, deliverableId, userId, scope.workspace_id, revisionId, dueDate ?? null, feedback),
    stmt(ctx, `UPDATE deliverables
      SET status='revision_requested', updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
      WHERE id=?1 AND workspace_id=?2
        AND EXISTS(SELECT 1 FROM revisions WHERE id=?3 AND deliverable_id=?1 AND workspace_id=?2)
      RETURNING id`, deliverableId, scope.workspace_id, revisionId),
  ]);
  if (results[0]?.results.length !== 1 || results[1]?.results.length !== 1) throw changed();
  return results[0]!.results[0];
}

const memberGuard = 'EXISTS(SELECT 1 FROM workspace_members WHERE workspace_id=?2 AND user_id=?3)';
const contractNet = 'COALESCE((SELECT SUM(subtotal+adjustment_amount) FROM project_services WHERE project_id=?1 AND workspace_id=?2),0)';
const paidTotal = "COALESCE((SELECT SUM(amount) FROM payments WHERE project_id=?1 AND workspace_id=?2 AND status='paid'),0)";
const unapproved = "EXISTS(SELECT 1 FROM deliverables WHERE project_id=?1 AND workspace_id=?2 AND status<>'approved')";

async function closeProject(ctx: RpcContext, args: Record<string, unknown>) {
  const userId = requireUser(ctx);
  const { p_project_id: projectId } = parse(projectSchema, args);
  const project = await projectForActor(ctx, projectId);
  const values = [projectId, project.workspace_id, userId];
  // Intentional correction to legacy SQL: financial UI and domain define contract
  // value as subtotal plus adjustment. Keep integer comparison inside SQLite.
  const result = await stmt(ctx, `UPDATE projects
    SET status='closed',closed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE id=?1 AND workspace_id=?2 AND ${memberGuard}
      AND NOT ${unapproved} AND ${paidTotal}>=${contractNet}
    RETURNING *`, ...values).first<Row>();
  if (result) return result;
  // Diagnose only within the still-authorized workspace; don't expose foreign rows.
  const current = await projectForActor(ctx, projectId);
  if (current.workspace_id !== project.workspace_id) throw notFound();
  const reason = await stmt(ctx, `SELECT ${unapproved} AS unapproved,
      (${paidTotal}<${contractNet}) AS outstanding
    WHERE ${memberGuard}`, ...values).first<{unapproved:number;outstanding:number}>();
  if (!reason) throw notFound();
  if (reason.unapproved) throw new ApiError(409, 'CLOSE_GATE', 'Close gate violation: all deliverables must be approved.');
  if (reason.outstanding) throw new ApiError(409, 'CLOSE_GATE', 'Close gate violation: Project has outstanding balance.');
  throw changed();
}

async function forceClose(ctx: RpcContext, args: Record<string, unknown>) {
  const userId = requireUser(ctx);
  const { p_project_id: projectId, p_reason: reason } = parse(forceSchema, args);
  const project = await projectForActor(ctx, projectId);
  if (project.role !== 'owner') throw ownerOnly();
  // The legacy procedure comment defines an owner override; enforce that role
  // at the write predicate as well, including concurrent role revocation.
  const result = await stmt(ctx, `UPDATE projects
    SET status='force_closed',force_closed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),
      force_close_reason=?4,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE id=?1 AND workspace_id=?2
      AND EXISTS(SELECT 1 FROM workspace_members WHERE workspace_id=?2 AND user_id=?3 AND role='owner')
    RETURNING *`, projectId, project.workspace_id, userId, reason).first<Row>();
  if (!result) throw ownerOnly();
  return result;
}

async function reopenProject(ctx: RpcContext, args: Record<string, unknown>) {
  const userId = requireUser(ctx);
  const { p_project_id: projectId } = parse(projectSchema, args);
  const project = await projectForActor(ctx, projectId);
  const result = await stmt(ctx, `UPDATE projects
    SET status='active',reopened_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE id=?1 AND workspace_id=?2 AND ${memberGuard}
    RETURNING *`, projectId, project.workspace_id, userId).first<Row>();
  if (!result) throw notFound();
  return result;
}

export const internalRpcHandlers: RpcHandlers = Object.freeze({
  ...atomicMutationHandlers,
  duplicate_package: duplicatePackage,
  apply_package_to_project: applyPackage,
  apply_workflow_template_to_project: applyWorkflow,
  create_deliverable_revision: createRevision,
  close_project: closeProject,
  force_close_project: forceClose,
  reopen_project: reopenProject,
});
