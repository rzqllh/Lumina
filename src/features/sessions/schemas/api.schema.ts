import { z } from 'zod';
import { calendarDateSchema, requestIdSchema } from '@/lib/request.schema';

const createSessionInputSchema = z.object({
  workspace_id: requestIdSchema,
  project_id: requestIdSchema,
  type: z.enum(['shoot', 'meeting', 'pre_production', 'event_day', 'custom']),
  custom_type_label: z.string().nullable().optional(),
  title: z.string(),
  date: calendarDateSchema,
  start_time: z.string().nullable().optional(),
  end_time: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  status: z.enum(['completed', 'scheduled', 'cancelled']).optional(),
}).strict();
const updateSessionInputSchema = z.object({
  type: z.enum(['shoot', 'meeting', 'pre_production', 'event_day', 'custom']).optional(),
  custom_type_label: z.string().nullable().optional(),
  title: z.string().optional(),
  date: calendarDateSchema.optional(),
  start_time: z.string().nullable().optional(),
  end_time: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  status: z.enum(['completed', 'scheduled', 'cancelled']).optional(),
}).strict();

export const apiArguments = {
  fetchProjectSessions: z.tuple([requestIdSchema, requestIdSchema]),
  createSession: z.tuple([createSessionInputSchema]),
  updateSession: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema, updateSessionInputSchema]),
  updateSessionStatus: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema, z.enum(['completed', 'scheduled', 'cancelled'])]),
  deleteSession: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema]),
} as const;
