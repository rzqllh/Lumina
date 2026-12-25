import { useQuery } from '@tanstack/react-query';
import { fetchProjectTasks } from '../api/project-tasks-api';
import { projectWorkflowKeys } from './use-project-stages';

export function useProjectTasks(workspaceId: string, projectId: string) {
  return useQuery({
    queryKey: projectWorkflowKeys.tasks(workspaceId, projectId),
    queryFn: () => fetchProjectTasks(workspaceId, projectId),
    enabled: Boolean(workspaceId && projectId),
  });
}
