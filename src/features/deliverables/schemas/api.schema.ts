import { z } from 'zod';
import { calendarDateSchema, requestIdSchema } from '@/lib/request.schema';

const createDeliverableInputSchema = z.object({
  workspace_id: requestIdSchema,
  project_id: requestIdSchema,
  label: z.string(),
  quantity: z.number().finite().int().nullable().optional(),
  type_label: z.string().nullable().optional(),
  deadline: calendarDateSchema.nullable().optional(),
  status: z.enum(['planned', 'in_progress', 'delivered', 'awaiting_review', 'approved', 'revision_requested']).optional(),
  notes: z.string().nullable().optional(),
}).strict();
const updateDeliverableInputSchema = z.object({
  label: z.string().optional(),
  quantity: z.number().finite().int().nullable().optional(),
  type_label: z.string().nullable().optional(),
  deadline: calendarDateSchema.nullable().optional(),
  status: z.enum(['planned', 'in_progress', 'delivered', 'awaiting_review', 'approved', 'revision_requested']).optional(),
  notes: z.string().nullable().optional(),
}).strict();
const createRevisionInputSchema = z.object({
  deliverable_id: requestIdSchema,
  feedback: z.string(),
  due_date: calendarDateSchema.nullable().optional(),
}).strict();
const updateRevisionInputSchema = z.object({
  status: z.enum(['in_progress', 'delivered', 'awaiting_review', 'approved', 'requested', 'changes_requested']).optional(),
  delivered_date: calendarDateSchema.nullable().optional(),
  notes: z.string().nullable().optional(),
}).strict();

export const apiArguments = {
  fetchProjectDeliverables: z.tuple([requestIdSchema, requestIdSchema]),
  createDeliverable: z.tuple([createDeliverableInputSchema]),
  updateDeliverable: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema, updateDeliverableInputSchema]),
  updateDeliverableStatus: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema, z.enum(['planned', 'in_progress', 'delivered', 'awaiting_review', 'approved', 'revision_requested'])]),
  deleteDeliverable: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema]),
  fetchDeliverableRevisions: z.tuple([requestIdSchema, requestIdSchema]),
  createDeliverableRevision: z.tuple([createRevisionInputSchema]),
  updateRevision: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema, updateRevisionInputSchema]),
} as const;
