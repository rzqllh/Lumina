import { apiArguments } from '../schemas/api.schema';
import { localCalendarDate } from '@/lib/calendar-date';
import { callDomain } from '@/lib/domain-client';
import type { AttentionItem, TodayItem, WorkspaceSummaryMetrics, CalendarEvent } from '../types';
import type { Project } from '@/features/projects';
import type { Session } from '@/features/sessions';

export async function fetchWorkspaceDashboardData(workspaceId: string): Promise<{
  activeProjects: (Project & { client?: { display_name?: string } })[];
  attentionItems: AttentionItem[];
  todayItems: TodayItem[];
  upcomingSessions: Session[];
  metrics: WorkspaceSummaryMetrics;
}> {
  const args = apiArguments.fetchWorkspaceDashboardData.parse([workspaceId, localCalendarDate()]);
  return callDomain<{
  activeProjects: (Project & { client?: { display_name?: string } })[];
  attentionItems: AttentionItem[];
  todayItems: TodayItem[];
  upcomingSessions: Session[];
  metrics: WorkspaceSummaryMetrics;
}>("fetchWorkspaceDashboardData", args);
}

export async function fetchWorkspaceCalendarEvents(workspaceId: string): Promise<CalendarEvent[]> {
  const args = apiArguments.fetchWorkspaceCalendarEvents.parse([workspaceId]);
  return callDomain<CalendarEvent[]>("fetchWorkspaceCalendarEvents", args);
}
