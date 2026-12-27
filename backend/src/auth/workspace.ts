import { ApiError, requireUser, type RpcContext } from '../db/context';
import type { WorkspaceInfo } from '../../../src/lib/auth/types';

interface Membership { id: string; name: string; role: string }
export async function bootstrapPersonalWorkspace(ctx: RpcContext): Promise<WorkspaceInfo> {
  const userId = requireUser(ctx);
  const existing = await ctx.db.prepare(
    'SELECT w.id,w.name,wm.role FROM workspace_members wm JOIN workspaces w ON w.id=wm.workspace_id WHERE wm.user_id=? ORDER BY wm.created_at ASC,wm.id ASC LIMIT 1'
  ).bind(userId).first<Membership>();
  if (existing) return { ...existing, isNew: false };
  const user = await ctx.db.prepare('SELECT email,name FROM users WHERE id=?').bind(userId).first<{ email: string; name: string | null }>();
  if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue');
  const label = user.name?.trim() || user.email.split('@')[0] || '';
  const name = label ? label + "'s Workspace" : 'Lumina Workspace';
  // Deterministic private workspace ID and transactionally paired membership
  // guarantee repeated/concurrent bootstrap calls never duplicate ownership.
  const results = await ctx.db.batch([
    ctx.db.prepare('INSERT INTO workspaces(id,name) SELECT ?,? WHERE NOT EXISTS (SELECT 1 FROM workspace_members WHERE user_id=?) ON CONFLICT(id) DO NOTHING').bind(userId, name, userId),
    ctx.db.prepare('INSERT INTO workspace_members(workspace_id,user_id,role) SELECT ?,?,? WHERE changes()=1 AND NOT EXISTS (SELECT 1 FROM workspace_members WHERE user_id=?) ON CONFLICT(workspace_id,user_id) DO NOTHING').bind(userId, userId, 'owner', userId),
  ]);
  const membership = await ctx.db.prepare('SELECT w.id,w.name,wm.role FROM workspace_members wm JOIN workspaces w ON w.id=wm.workspace_id WHERE wm.user_id=? ORDER BY wm.created_at ASC,wm.id ASC LIMIT 1').bind(userId).first<Membership>();
  if (!membership) throw new ApiError(500, 'INTERNAL_ERROR', 'Workspace bootstrap failed');
  return { ...membership, isNew: (results[1]?.meta?.changes ?? 0) > 0 };
}
