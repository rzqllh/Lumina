import { apiArguments } from '../schemas/api.schema';
import { callDomain } from '@/lib/domain-client';
import type { FileReference, CreateFileReferenceInput, UpdateFileReferenceInput, PublicStatusPortalData, ShareItem, ShareExpiry, SelectedShare, GeneratedShare } from '../types';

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
  projectId: string, items: ShareItem[], expiresInDays: ShareExpiry, replaceLinkId?: string
): Promise<GeneratedShare> {
  const args = apiArguments.generateProjectStatusShareLinkRpc.parse([projectId, items, expiresInDays, replaceLinkId]);
  return callDomain<GeneratedShare>("generateProjectStatusShareLinkRpc", args.slice(0,replaceLinkId ? 4 : 3));
}

export async function listProjectStatusShareLinksRpc(projectId: string): Promise<SelectedShare[]> {
  const args = apiArguments.listProjectStatusShareLinksRpc.parse([projectId]);
  return callDomain<SelectedShare[]>("listProjectStatusShareLinksRpc", args);
}

export async function revokeProjectShareLinkRpc(linkId: string): Promise<void> {
  const args = apiArguments.revokeProjectShareLinkRpc.parse([linkId]);
  await callDomain<void>("revokeProjectShareLinkRpc", args);
}

export async function getPublicProjectStatusRpc(token: string): Promise<PublicStatusPortalData> {
  const args = apiArguments.getPublicProjectStatusRpc.parse([token]);
  return callDomain<PublicStatusPortalData>("getPublicProjectStatusRpc", args);
}
