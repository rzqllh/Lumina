import { z } from 'zod';
import { requestIdSchema } from '@/lib/request.schema';

const addServiceSnapshotInputSchema = z.object({
  workspace_id: requestIdSchema,
  project_id: requestIdSchema,
  label: z.string(),
  description: z.string().nullable().optional(),
  quantity: z.number().finite().int().positive(),
  unit_price: z.number().finite().int(),
  source_service_id: requestIdSchema.nullable().optional(),
  position: z.number().finite().int().optional(),
}).strict();
const addCustomLineInputSchema = z.object({
  workspace_id: requestIdSchema,
  project_id: requestIdSchema,
  label: z.string(),
  description: z.string().nullable().optional(),
  quantity: z.number().finite().int().positive(),
  unit_price: z.number().finite().int(),
  position: z.number().finite().int().optional(),
}).strict();
const updateProjectServiceInputSchema = z.object({
  label: z.string().optional(),
  description: z.string().nullable().optional(),
  quantity: z.number().finite().int().positive().optional(),
  unit_price: z.number().finite().int().optional(),
  adjustment_label: z.string().nullable().optional(),
  adjustment_amount: z.number().finite().int().optional(),
}).strict();

export const apiArguments = {
  fetchProjectServices: z.tuple([requestIdSchema, requestIdSchema]),
  addServiceSnapshot: z.tuple([addServiceSnapshotInputSchema]),
  addCustomLine: z.tuple([addCustomLineInputSchema]),
  updateProjectService: z.tuple([requestIdSchema, requestIdSchema, updateProjectServiceInputSchema]),
  removeProjectService: z.tuple([requestIdSchema, requestIdSchema]),
  applyPackageToProject: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema]),
} as const;
