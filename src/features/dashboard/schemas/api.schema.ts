import { z } from 'zod';
import { requestIdSchema } from '@/lib/request.schema';

export const apiArguments = {
  fetchWorkspaceDashboardData: z.tuple([requestIdSchema]),
  fetchWorkspaceCalendarEvents: z.tuple([requestIdSchema]),
} as const;
