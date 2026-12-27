import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createFileReference,
  updateFileReference,
  deleteFileReference,
  generateProjectStatusShareLinkRpc,
  revokeProjectShareLinkRpc,
} from '../api/files-api';
import { fileKeys } from './use-files';
import type { CreateFileReferenceInput, UpdateFileReferenceInput, ShareItem, ShareExpiry } from '../types';

export function useCreateFileReference(workspaceId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateFileReferenceInput) => createFileReference(input),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: fileKeys.list(workspaceId, projectId),
      });
    },
  });
}

export function useUpdateFileReference(workspaceId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ fileId, input }: { fileId: string; input: UpdateFileReferenceInput }) =>
      updateFileReference(fileId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: fileKeys.list(workspaceId, projectId),
      });
    },
  });
}

export function useDeleteFileReference(workspaceId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (fileId: string) => deleteFileReference(fileId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: fileKeys.list(workspaceId, projectId),
      });
    },
  });
}

export function useGenerateProjectStatusShareLink() {
  const queryClient=useQueryClient();
  return useMutation({
    mutationFn: ({projectId,items,expiresInDays,replaceLinkId}:{projectId:string;items:ShareItem[];expiresInDays:ShareExpiry;replaceLinkId?:string}) => generateProjectStatusShareLinkRpc(projectId,items,expiresInDays,replaceLinkId),
    onSuccess:(_data,variables)=>queryClient.invalidateQueries({queryKey:fileKeys.shareLinks(variables.projectId)}),
  });
}

export function useRevokeProjectShareLink(workspaceId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (linkId: string) => revokeProjectShareLinkRpc(linkId),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey:fileKeys.shareLinks(projectId)});
      queryClient.invalidateQueries({queryKey:fileKeys.list(workspaceId,projectId)});
    },
  });
}
