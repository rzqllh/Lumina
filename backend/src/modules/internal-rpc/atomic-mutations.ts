import { z } from 'zod';
import { ApiError, requireUser, assertWorkspaceMember, type RpcContext, type RpcHandlers } from '../../db/context';
import type { SqlValue, D1PreparedStatement } from '../../db/d1';

const id = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i).transform(value => value.toLowerCase());
const integer = z.number().int().refine(Number.isSafeInteger);
const name = z.string().trim().min(1).max(100);
const optionalText = z.string().max(2000).nullable().optional();
const header = z.object({ name, description: optionalText, is_active: z.boolean().optional() }).strict();
const packageItem = z.object({ id:id.optional(), service_id:id.nullish(), label:name,
  quantity:integer.refine(value=>value>0), unit_price:integer, description:optionalText, position:integer.optional() }).strict();
const workflowStage = z.object({ id:id.optional(), label:name, position:integer }).strict();
const packageCreate = z.object({input:header.extend({workspace_id:id,items:z.array(packageItem).max(500)}).strict()}).strict();
const packageUpdate = z.object({workspaceId:id,packageId:id,input:header.partial().extend({items:z.array(packageItem).max(500).optional()}).strict()}).strict();
const templateCreate = z.object({input:header.extend({workspace_id:id,stages:z.array(workflowStage).max(500)}).strict()}).strict();
const templateUpdate = z.object({workspaceId:id,templateId:id,input:header.partial().extend({stages:z.array(workflowStage).max(500).optional()}).strict()}).strict();
const contactFields = z.object({
  name:z.string().trim().min(2).max(100), role_label:z.string().max(50).nullish(),
  phone:z.string().max(30).nullish(), email:z.string().email().or(z.literal('')).nullish(),
  notes:z.string().max(500).nullish(), is_primary:z.boolean().optional(),
}).strict();
const contactCreate = z.object({input:contactFields.extend({workspace_id:id,client_id:id}).strict()}).strict();
const contactUpdate = z.object({workspaceId:id,clientId:id,contactId:id,input:contactFields.partial()}).strict();
const reorderSchema = z.object({workspaceId:id,projectId:id,stageOrders:z.array(z.object({id,position:integer}).strict()).max(500)
  .refine(rows=>new Set(rows.map(row=>row.id)).size===rows.length)}).strict();

type Row=Record<string,unknown>;
const missing=()=>new ApiError(404,'NOT_FOUND','Resource not found in your workspace');
const conflict=()=>new ApiError(409,'CONFLICT','Project conditions changed. Try again.');
function parse<T>(schema:z.ZodType<T>,args:Record<string,unknown>):T{
  const result=schema.safeParse(args);
  if(!result.success)throw new ApiError(400,'INVALID_ARGUMENT','Invalid operation arguments');
  return result.data;
}
const q=(ctx:RpcContext,sql:string,...args:SqlValue[])=>ctx.db.prepare(sql).bind(...args);
const member='EXISTS(SELECT 1 FROM workspace_members WHERE workspace_id=?1 AND user_id=?3)';
const now="strftime('%Y-%m-%dT%H:%M:%fZ','now')";
async function atomic(ctx:RpcContext,statements:D1PreparedStatement[]){
  const result=await ctx.db.batch<Row>(statements);
  if(result.length!==statements.length||result.some(row=>!row.success))throw new ApiError(500,'DATABASE_ERROR','The database operation did not complete');
  return result;
}
const booleanRow=(row:Row,key:string)=>({...row,[key]:Boolean(row[key])});
type CatalogKind='packages'|'workflow_templates';
async function catalogMutation(ctx:RpcContext, kind:CatalogKind, workspace:string, parentId:string, create:boolean, input:Record<string,unknown>,children:unknown[]|undefined){
  const actor=requireUser(ctx);
  await assertWorkspaceMember(ctx,workspace);
  const parentGuard=`EXISTS(SELECT 1 FROM ${kind} WHERE id=?2 AND workspace_id=?1) AND ${member}`;
  const payload=JSON.stringify(input);
  const headerStmt=create
    ?q(ctx,`INSERT INTO ${kind}(id,workspace_id,name,description,is_active)
       SELECT ?2,?1,json_extract(?4,'$.name'),json_extract(?4,'$.description'),COALESCE(json_extract(?4,'$.is_active'),1)
       WHERE ${member} RETURNING *`,workspace,parentId,actor,payload)
    :q(ctx,`UPDATE ${kind} SET
       name=COALESCE(json_extract(?4,'$.name'),name),
       description=CASE WHEN json_type(?4,'$.description') IS NULL THEN description ELSE json_extract(?4,'$.description') END,
       is_active=COALESCE(json_extract(?4,'$.is_active'),is_active),updated_at=${now}
       WHERE id=?2 AND workspace_id=?1 AND ${member} RETURNING *`,workspace,parentId,actor,payload);
  const table=kind==='packages'?'package_items':'workflow_template_stages';
  const fk=kind==='packages'?'package_id':'workflow_template_id';
  const statements=[headerStmt];
  if(children!==undefined){
    if(!create)statements.push(q(ctx,`DELETE FROM ${table} WHERE ${fk}=?2 AND ${parentGuard}`,workspace,parentId,actor));
    const insert=kind==='packages'
      ?`INSERT INTO package_items(package_id,service_id,label,quantity,unit_price,description,position)
         SELECT ?2,json_extract(value,'$.service_id'),json_extract(value,'$.label'),json_extract(value,'$.quantity'),
           json_extract(value,'$.unit_price'),json_extract(value,'$.description'),COALESCE(json_extract(value,'$.position'),CAST(key AS INTEGER))
         FROM json_each(?4) WHERE ${parentGuard}`
      :`INSERT INTO workflow_template_stages(workflow_template_id,label,position)
         SELECT ?2,json_extract(value,'$.label'),json_extract(value,'$.position') FROM json_each(?4) WHERE ${parentGuard}`;
    statements.push(q(ctx,insert,workspace,parentId,actor,JSON.stringify(children)));
  }
  if(kind==='workflow_templates')statements.push(q(ctx,`SELECT * FROM workflow_template_stages WHERE workflow_template_id=?2 AND ${parentGuard} ORDER BY position,id`,workspace,parentId,actor));
  const results=await atomic(ctx,statements);
  const row=results[0]?.results[0];
  if(!row)throw missing();
  return kind==='packages'?booleanRow(row,'is_active'):{...booleanRow(row,'is_active'),workflow_template_stages:results[results.length-1]!.results};
}
async function createPackage(ctx:RpcContext,args:Record<string,unknown>){
  requireUser(ctx);const {input}=parse(packageCreate,args);
  const {workspace_id,items,...values}=input;
  return catalogMutation(ctx,'packages',workspace_id,crypto.randomUUID(),true,values,items);
}
async function updatePackage(ctx:RpcContext,args:Record<string,unknown>){
  requireUser(ctx);const {workspaceId,packageId,input}=parse(packageUpdate,args);
  const {items,...values}=input;return catalogMutation(ctx,'packages',workspaceId,packageId,false,values,items);
}
async function createTemplate(ctx:RpcContext,args:Record<string,unknown>){
  requireUser(ctx);const {input}=parse(templateCreate,args);
  const {workspace_id,stages,...values}=input;
  return catalogMutation(ctx,'workflow_templates',workspace_id,crypto.randomUUID(),true,values,stages);
}
async function updateTemplate(ctx:RpcContext,args:Record<string,unknown>){
  requireUser(ctx);const {workspaceId,templateId,input}=parse(templateUpdate,args);
  const {stages,...values}=input;return catalogMutation(ctx,'workflow_templates',workspaceId,templateId,false,values,stages);
}
async function mutateContact(ctx:RpcContext,workspace:string,client:string,contact:string,create:boolean,input:Record<string,unknown>){
  const actor=requireUser(ctx);await assertWorkspaceMember(ctx,workspace);
  const clientGuard=`EXISTS(SELECT 1 FROM clients WHERE id=?2 AND workspace_id=?1) AND ${member}`;
  const targetGuard=create?clientGuard:`${clientGuard} AND EXISTS(SELECT 1 FROM client_contacts WHERE id=?4 AND workspace_id=?1 AND client_id=?2)`;
  const payload=JSON.stringify(input);
  const statements:D1PreparedStatement[]=[];
  if(input.is_primary===true)statements.push(q(ctx,`UPDATE client_contacts SET is_primary=0,updated_at=${now}
    WHERE workspace_id=?1 AND client_id=?2 AND id<>?4 AND is_primary=1 AND ${targetGuard}`,workspace,client,actor,contact));
  const fields=['role_label','phone','email','notes'];
  const mutation=create
    ?`INSERT INTO client_contacts(id,workspace_id,client_id,name,role_label,phone,email,notes,is_primary)
      SELECT ?4,?1,?2,json_extract(?5,'$.name'),json_extract(?5,'$.role_label'),json_extract(?5,'$.phone'),
      json_extract(?5,'$.email'),json_extract(?5,'$.notes'),COALESCE(json_extract(?5,'$.is_primary'),0) WHERE ${targetGuard} RETURNING *`
    :`UPDATE client_contacts SET name=COALESCE(json_extract(?5,'$.name'),name),
      ${fields.map(field=>`${field}=CASE WHEN json_type(?5,'$.${field}') IS NULL THEN ${field} ELSE json_extract(?5,'$.${field}') END`).join(',')},
      is_primary=COALESCE(json_extract(?5,'$.is_primary'),is_primary),updated_at=${now}
      WHERE id=?4 AND workspace_id=?1 AND client_id=?2 AND ${targetGuard} RETURNING *`;
  statements.push(q(ctx,mutation,workspace,client,actor,contact,payload));
  const results=await atomic(ctx,statements);const row=results[results.length-1]?.results[0];
  if(!row)throw missing();return booleanRow(row,'is_primary');
}
async function createContact(ctx:RpcContext,args:Record<string,unknown>){
  requireUser(ctx);const {input}=parse(contactCreate,args);const {workspace_id,client_id,...values}=input;
  return mutateContact(ctx,workspace_id,client_id,crypto.randomUUID(),true,values);
}
async function updateContact(ctx:RpcContext,args:Record<string,unknown>){
  requireUser(ctx);const {workspaceId,clientId,contactId,input}=parse(contactUpdate,args);
  return mutateContact(ctx,workspaceId,clientId,contactId,false,input);
}
async function reorder(ctx:RpcContext,args:Record<string,unknown>){
  const actor=requireUser(ctx);const {workspaceId,projectId,stageOrders}=parse(reorderSchema,args);
  const project=await q(ctx,`SELECT status FROM projects WHERE id=?2 AND workspace_id=?1 AND ${member}`,workspaceId,projectId,actor).first<{status:string}>();
  if(!project)throw missing();
  if(project.status==='force_closed')throw new ApiError(409,'PROJECT_FROZEN','Project is force_closed');
  if(stageOrders.length===0)return null;
  const result=await q(ctx,`UPDATE project_workflow_stages SET
       position=(SELECT json_extract(value,'$.position') FROM json_each(?4) WHERE json_extract(value,'$.id')=project_workflow_stages.id),
       updated_at=${now}
       WHERE workspace_id=?1 AND project_id=?2 AND ${member}
       AND EXISTS(SELECT 1 FROM projects WHERE id=?2 AND workspace_id=?1 AND status<>'force_closed')
       AND id IN (SELECT json_extract(value,'$.id') FROM json_each(?4))
       AND (SELECT COUNT(*) FROM project_workflow_stages WHERE workspace_id=?1 AND project_id=?2
         AND id IN (SELECT json_extract(value,'$.id') FROM json_each(?4)))=json_array_length(?4)
       RETURNING id`,workspaceId,projectId,actor,JSON.stringify(stageOrders)).all<Row>();
  if(!result.success||result.results.length!==stageOrders.length)throw conflict();
  return null;
}
export const atomicMutationHandlers:RpcHandlers=Object.freeze({
  create_package:createPackage,update_package:updatePackage,create_workflow_template:createTemplate,
  update_workflow_template:updateTemplate,create_contact:createContact,update_contact:updateContact,reorder_project_stages:reorder,
});
