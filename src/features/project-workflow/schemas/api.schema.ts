import { z } from 'zod';
import { calendarDateSchema, requestIdSchema } from '@/lib/request.schema';

const createProjectStageInputSchema = z.object({
  workspace_id: requestIdSchema,
  project_id: requestIdSchema,
  label: z.string(),
  position: z.number().finite().int().optional(),
  status: z.enum(['not_started', 'active', 'completed', 'skipped']).optional(),
}).strict();
const updateProjectStageInputSchema = z.object({
  label: z.string().optional(),
  position: z.number().finite().int().optional(),
  status: z.enum(['not_started', 'active', 'completed', 'skipped']).optional(),
}).strict();
const createTaskInputSchema = z.object({
  workspace_id: requestIdSchema,
  project_id: requestIdSchema,
  stage_id: requestIdSchema.nullable().optional(),
  title: z.string(),
  due_date: calendarDateSchema.nullable().optional(),
  status: z.enum(['open', 'done']).optional(),
  notes: z.string().nullable().optional(),
}).strict();
const updateTaskInputSchema = z.object({
  stage_id: requestIdSchema.nullable().optional(),
  title: z.string().optional(),
  due_date: calendarDateSchema.nullable().optional(),
  status: z.enum(['open', 'done']).optional(),
  notes: z.string().nullable().optional(),
}).strict();

export const apiArguments = {
  fetchProjectStages: z.tuple([requestIdSchema, requestIdSchema]),
  createProjectStage: z.tuple([createProjectStageInputSchema]),
  updateProjectStage: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema, updateProjectStageInputSchema]),
  updateStageStatus: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema, z.enum(['not_started', 'active', 'completed', 'skipped'])]),
  reorderProjectStages: z.tuple([requestIdSchema, requestIdSchema, z.array(z.object({ id: requestIdSchema, position: z.number().finite().int() }).strict())]),
  deleteProjectStage: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema]),
  applyWorkflowTemplate: z.tuple([requestIdSchema, requestIdSchema, z.enum(['replace', 'append'])]),
  fetchProjectTasks: z.tuple([requestIdSchema, requestIdSchema]),
  createTask: z.tuple([createTaskInputSchema]),
  updateTask: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema, updateTaskInputSchema]),
  toggleTaskStatus: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema, z.enum(['open', 'done'])]),
  deleteTask: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema]),
} as const;
