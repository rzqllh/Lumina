import { useQuery } from '@tanstack/react-query';
import { fetchProjectFileReferences, getPublicProjectStatusRpc, listProjectStatusShareLinksRpc } from '../api/files-api';

export const fileKeys = {
  all: ['files'] as const,
  list: (workspaceId: string, projectId: string) =>
    [...fileKeys.all, 'list', workspaceId, projectId] as const,
  shareLinks: (projectId:string) => [...fileKeys.all, 'shareLinks', projectId] as const,
  publicStatus: (token: string) => [...fileKeys.all, 'publicStatus', token] as const,
};

export function useProjectFileReferences(workspaceId: string, projectId: string) {
  return useQuery({
    queryKey: fileKeys.list(workspaceId, projectId),
    queryFn: () => fetchProjectFileReferences(workspaceId, projectId),
    enabled: Boolean(workspaceId && projectId),
  });
}

export function usePublicProjectStatus(token: string | undefined) {
  return useQuery({
    queryKey: fileKeys.publicStatus(token || ''),
    queryFn: () => getPublicProjectStatusRpc(token!),
    enabled: Boolean(token),
    staleTime: 0, refetchOnWindowFocus: true, gcTime: 0,
  });
}

export function useProjectShareLinks(projectId: string, enabled: boolean) {
  return useQuery({queryKey:fileKeys.shareLinks(projectId),queryFn:()=>listProjectStatusShareLinksRpc(projectId), enabled:enabled && Boolean(projectId)});
}
