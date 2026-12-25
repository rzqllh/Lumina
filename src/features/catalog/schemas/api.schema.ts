import { z } from 'zod';
import { requestIdSchema } from '@/lib/request.schema';

const packageItemInputSchema = z.object({
  id: requestIdSchema.optional(),
  service_id: requestIdSchema.nullable().optional(),
  label: z.string(),
  quantity: z.number().finite().int().positive(),
  unit_price: z.number().finite().int(),
  description: z.string().nullable().optional(),
  position: z.number().finite().int().optional(),
}).strict();
const createPackageInputSchema = z.object({
  workspace_id: requestIdSchema,
  name: z.string(),
  description: z.string().nullable().optional(),
  is_active: z.boolean().optional(),
  items: z.array(packageItemInputSchema),
}).strict();
const updatePackageInputSchema = z.object({
  name: z.string().optional(),
  description: z.string().nullable().optional(),
  is_active: z.boolean().optional(),
  items: z.array(packageItemInputSchema).optional(),
}).strict();
const createServiceInputSchema = z.object({
  workspace_id: requestIdSchema,
  label: z.string(),
  default_unit_price: z.number().finite().int().optional(),
  description: z.string().nullable().optional(),
  is_active: z.boolean().optional(),
}).strict();
const updateServiceInputSchema = z.object({
  label: z.string().optional(),
  default_unit_price: z.number().finite().int().optional(),
  description: z.string().nullable().optional(),
  is_active: z.boolean().optional(),
}).strict();

export const apiArguments = {
  fetchPackages: z.tuple([requestIdSchema, z.boolean()]),
  fetchPackageById: z.tuple([requestIdSchema, requestIdSchema]),
  createPackage: z.tuple([createPackageInputSchema]),
  updatePackage: z.tuple([requestIdSchema, requestIdSchema, updatePackageInputSchema]),
  duplicatePackage: z.tuple([requestIdSchema, requestIdSchema, z.string().optional()]),
  deletePackage: z.tuple([requestIdSchema, requestIdSchema]),
  fetchServices: z.tuple([requestIdSchema, z.boolean()]),
  fetchServiceById: z.tuple([requestIdSchema, requestIdSchema]),
  createService: z.tuple([createServiceInputSchema]),
  updateService: z.tuple([requestIdSchema, requestIdSchema, updateServiceInputSchema]),
  deleteService: z.tuple([requestIdSchema, requestIdSchema]),
} as const;
