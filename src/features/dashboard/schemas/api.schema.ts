import { z } from 'zod';
import { requestIdSchema, calendarDateSchema } from '@/lib/request.schema';

export const apiArguments = {
  fetchWorkspaceDashboardData: z.tuple([requestIdSchema, calendarDateSchema]),
  fetchWorkspaceCalendarEvents: z.tuple([requestIdSchema]),
} as const;
