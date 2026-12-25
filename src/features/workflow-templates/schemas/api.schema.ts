import { z } from 'zod';
import { requestIdSchema } from '@/lib/request.schema';

const createWorkflowTemplateInputSchema = z.object({
  workspace_id: requestIdSchema,
  name: z.string(),
  description: z.string().nullable().optional(),
  is_active: z.boolean().optional(),
  stages: z.array(z.object({ label: z.string(), position: z.number().finite().int() }).strict()),
}).strict();
const updateWorkflowTemplateInputSchema = z.object({
  name: z.string().optional(),
  description: z.string().nullable().optional(),
  is_active: z.boolean().optional(),
  stages: z.array(z.object({ id: requestIdSchema.optional(), label: z.string(), position: z.number().finite().int() }).strict()).optional(),
}).strict();

export const apiArguments = {
  fetchWorkflowTemplates: z.tuple([requestIdSchema, z.boolean()]),
  fetchWorkflowTemplateById: z.tuple([requestIdSchema, requestIdSchema]),
  createWorkflowTemplate: z.tuple([createWorkflowTemplateInputSchema]),
  updateWorkflowTemplate: z.tuple([requestIdSchema, requestIdSchema, updateWorkflowTemplateInputSchema]),
  deleteWorkflowTemplate: z.tuple([requestIdSchema, requestIdSchema]),
  duplicateWorkflowTemplate: z.tuple([requestIdSchema, requestIdSchema]),
} as const;
