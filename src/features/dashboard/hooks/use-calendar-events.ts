import { useQuery } from '@tanstack/react-query';
import { fetchWorkspaceCalendarEvents } from '../api/dashboard-api';
import { dashboardKeys } from './use-dashboard-data';

export function useCalendarEvents(workspaceId: string) {
  return useQuery({
    queryKey: dashboardKeys.calendar(workspaceId),
    queryFn: () => fetchWorkspaceCalendarEvents(workspaceId),
    enabled: Boolean(workspaceId),
    staleTime: 30_000,
  });
}
