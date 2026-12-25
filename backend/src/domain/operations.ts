import { requireUser, ApiError, type RpcContext } from "../db/context";
import { createRepository } from "../db/repository";
import { internalRpcHandlers } from "../modules/internal-rpc/internal-rpc";
import { publicRpcHandlers } from "../modules/public-rpc/public-rpc";
import { isOperationName, isPublicOperation, runOperationWithClient } from "./operation-registry";

export function runOperation(ctx: RpcContext, name: string, args: unknown): Promise<unknown> {
  if (!isOperationName(name)) throw new ApiError(404, "NOT_FOUND", "Operation not found");
  if (!isPublicOperation(name)) requireUser(ctx);
  const client = createRepository(ctx, { ...internalRpcHandlers, ...publicRpcHandlers });
  return runOperationWithClient(client, name, args);
}
