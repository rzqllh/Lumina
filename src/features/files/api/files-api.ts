import { apiArguments } from '../schemas/api.schema';
import { callDomain } from '@/lib/domain-client';
import type { FileReference, CreateFileReferenceInput, UpdateFileReferenceInput, PublicStatusPortalData } from '../types';

export async function fetchProjectFileReferences(
  workspaceId: string,
  projectId: string
): Promise<FileReference[]> {
  const args = apiArguments.fetchProjectFileReferences.parse([workspaceId, projectId]);
  return callDomain<FileReference[]>("fetchProjectFileReferences", args);
}

export async function createFileReference(input: CreateFileReferenceInput): Promise<FileReference> {
  const args = apiArguments.createFileReference.parse([input]);
  return callDomain<FileReference>("createFileReference", args);
}

export async function updateFileReference(
  fileId: string,
  input: UpdateFileReferenceInput
): Promise<FileReference> {
  const args = apiArguments.updateFileReference.parse([fileId, input]);
  return callDomain<FileReference>("updateFileReference", args);
}

export async function deleteFileReference(fileId: string): Promise<void> {
  const args = apiArguments.deleteFileReference.parse([fileId]);
  await callDomain<void>("deleteFileReference", args);
}

export async function generateProjectStatusShareLinkRpc(
  projectId: string
): Promise<{ link_id: string; raw_token?: string; is_existing: boolean; expires_at: string }> {
  const args = apiArguments.generateProjectStatusShareLinkRpc.parse([projectId]);
  return callDomain<{ link_id: string; raw_token?: string; is_existing: boolean; expires_at: string }>("generateProjectStatusShareLinkRpc", args);
}

export async function revokeProjectShareLinkRpc(linkId: string): Promise<void> {
  const args = apiArguments.revokeProjectShareLinkRpc.parse([linkId]);
  await callDomain<void>("revokeProjectShareLinkRpc", args);
}

export async function getPublicProjectStatusRpc(token: string): Promise<PublicStatusPortalData> {
  const args = apiArguments.getPublicProjectStatusRpc.parse([token]);
  return callDomain<PublicStatusPortalData>("getPublicProjectStatusRpc", args);
}
