import { useQuery } from '@tanstack/react-query';
import { useWorkspace } from '@/lib/auth';
import { fetchProjectServices } from '../api/project-services-api';
import type { ProjectService } from '../types/project-pricing-types';

export function projectServicesQueryKey(workspaceId: string, projectId: string) {
  return ['projectPricing', 'services', workspaceId, projectId] as const;
}

export function useProjectServices(projectId: string | undefined, workspaceIdOverride?: string) {
  let wsId = workspaceIdOverride ?? '';
  try {
    const ws = useWorkspace();
    if (!wsId && ws?.workspaceId) {
      wsId = ws.workspaceId;
    }
  } catch {
    // If outside WorkspaceProvider, rely on workspaceIdOverride
  }

  return useQuery<ProjectService[], Error>({
    queryKey: projectServicesQueryKey(wsId, projectId ?? ''),
    queryFn: () => fetchProjectServices(wsId, projectId!),
    enabled: Boolean(wsId && projectId),
    staleTime: 30_000,
  });
}
