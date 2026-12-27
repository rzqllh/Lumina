import type { D1Database } from './d1.ts';

export interface RpcContext {
  db: D1Database;
  userId: string | null;
}
export type RpcHandler = (ctx: RpcContext, args: Record<string, unknown>) => Promise<unknown>;
export type RpcHandlers = Readonly<Record<string, RpcHandler>>;

export class ApiError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}
export function requireUser(ctx: RpcContext): string {
  if (!ctx.userId) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue');
  return ctx.userId;
}
export async function assertWorkspaceMember(ctx: RpcContext, workspaceId: string): Promise<void> {
  const userId = requireUser(ctx);
  const membership = await ctx.db.prepare('SELECT 1 AS allowed FROM workspace_members WHERE workspace_id = ? AND user_id = ?').bind(workspaceId, userId).first();
  if (!membership) throw new ApiError(403, 'FORBIDDEN', 'Workspace access denied');
}
