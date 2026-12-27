import { apiArguments } from "../../../../src/features/files/schemas/api.schema";
import type {
  FileReference,
  CreateFileReferenceInput,
  UpdateFileReferenceInput,
  PublicStatusPortalData, ShareItem, ShareExpiry, SelectedShare, GeneratedShare,
} from "../../../../src/features/files/types";
import type { TrustedDataClient } from "../../db/repository";

export function createFilesApi(repository: TrustedDataClient) {
  async function fetchProjectFileReferences(
    workspaceId: string,
    projectId: string
  ): Promise<FileReference[]> {
    apiArguments.fetchProjectFileReferences.parse([workspaceId, projectId]);
    const { data, error } = await repository
      .from('file_references')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data || []) as FileReference[];
  }

  async function createFileReference(input: CreateFileReferenceInput): Promise<FileReference> {
    apiArguments.createFileReference.parse([input]);
    const { data, error } = await repository
      .from('file_references')
      .insert({
        workspace_id: input.workspace_id,
        project_id: input.project_id,
        deliverable_id: input.deliverable_id || null,
        revision_id: input.revision_id || null,
        provider: input.provider,
        display_name: input.display_name,
        url_or_path: input.url_or_path,
        mime_type: input.mime_type || null,
        size_bytes: input.size_bytes || null,
        is_client_visible: input.is_client_visible ?? false,
        notes: input.notes || null,
      })
      .select('*')
      .single();

    if (error) throw error;
    return data as FileReference;
  }

  async function updateFileReference(
    fileId: string,
    input: UpdateFileReferenceInput
  ): Promise<FileReference> {
    apiArguments.updateFileReference.parse([fileId, input]);
    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (input.deliverable_id !== undefined) updatePayload.deliverable_id = input.deliverable_id;
    if (input.provider !== undefined) updatePayload.provider = input.provider;
    if (input.display_name !== undefined) updatePayload.display_name = input.display_name;
    if (input.url_or_path !== undefined) updatePayload.url_or_path = input.url_or_path;
    if (input.is_client_visible !== undefined)
      updatePayload.is_client_visible = input.is_client_visible;
    if (input.notes !== undefined) updatePayload.notes = input.notes || null;

    const { data, error } = await repository
      .from('file_references')
      .update(updatePayload)
      .eq('id', fileId)
      .select('*')
      .single();

    if (error) throw error;
    return data as FileReference;
  }

  async function deleteFileReference(fileId: string): Promise<void> {
    apiArguments.deleteFileReference.parse([fileId]);
    const { error } = await repository.from('file_references').delete().eq('id', fileId);
    if (error) throw error;
  }

  // ── RPC Procedures ───────────────────────────────────────────────────────────

  async function generateProjectStatusShareLinkRpc(
    projectId: string, items: ShareItem[], expiresInDays: ShareExpiry, replaceLinkId?: string
  ): Promise<GeneratedShare> {
    apiArguments.generateProjectStatusShareLinkRpc.parse([projectId, items, expiresInDays, replaceLinkId]);
    const { data, error } = await repository.rpc('generate_project_status_share_link', {
      p_project_id: projectId, p_items: items, p_expires_in_days: expiresInDays,
      ...(replaceLinkId ? {p_replace_link_id:replaceLinkId} : {}),
    });
    if (error) throw error;
    return data as GeneratedShare;
  }

  async function listProjectStatusShareLinksRpc(projectId: string): Promise<SelectedShare[]> {
    apiArguments.listProjectStatusShareLinksRpc.parse([projectId]);
    const {data,error}=await repository.rpc('list_project_status_share_links',{p_project_id:projectId});
    if(error) throw error;
    return data as SelectedShare[];
  }

  async function revokeProjectShareLinkRpc(linkId: string): Promise<void> {
    apiArguments.revokeProjectShareLinkRpc.parse([linkId]);
    const { error } = await repository.rpc('revoke_project_share_link', {
      p_link_id: linkId,
    });

    if (error) throw error;
  }

  async function getPublicProjectStatusRpc(token: string): Promise<PublicStatusPortalData> {
    apiArguments.getPublicProjectStatusRpc.parse([token]);
    const { data, error } = await repository.rpc('get_public_project_status', {
      p_token: token,
    });

    if (error) throw error;
    return data as PublicStatusPortalData;
  }
  return { fetchProjectFileReferences, createFileReference, updateFileReference, deleteFileReference, generateProjectStatusShareLinkRpc, listProjectStatusShareLinksRpc, revokeProjectShareLinkRpc, getPublicProjectStatusRpc };
}
