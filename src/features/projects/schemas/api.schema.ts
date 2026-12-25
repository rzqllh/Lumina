import { z } from 'zod';
import { requestIdSchema } from '@/lib/request.schema';

const createProjectInputSchema = z.object({
  workspace_id: requestIdSchema,
  client_id: requestIdSchema,
  title: z.string(),
  project_number: z.string().nullable().optional(),
  status: z.enum(['active', 'draft', 'closed', 'force_closed', 'archived']).optional(),
  currency: z.string().min(1).optional(),
}).strict();
const updateProjectInputSchema = z.object({
  client_id: requestIdSchema.optional(),
  title: z.string().optional(),
  project_number: z.string().nullable().optional(),
  status: z.enum(['active', 'draft', 'closed', 'force_closed', 'archived']).optional(),
  currency: z.string().min(1).optional(),
}).strict();

export const apiArguments = {
  fetchProjects: z.tuple([requestIdSchema, z.enum(['', 'all', 'draft', 'active', 'closed', 'force_closed', 'archived']).optional()]),
  fetchProjectById: z.tuple([requestIdSchema, requestIdSchema]),
  createProject: z.tuple([createProjectInputSchema]),
  updateProject: z.tuple([requestIdSchema, requestIdSchema, updateProjectInputSchema]),
  deleteProject: z.tuple([requestIdSchema, requestIdSchema]),
} as const;
