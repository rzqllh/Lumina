import { z } from 'zod';
import { requestIdSchema } from '@/lib/request.schema';
import { publicProjectStatusTokenSchema } from './file.schema';

const createFileReferenceInputSchema = z.object({
  workspace_id: requestIdSchema,
  project_id: requestIdSchema,
  deliverable_id: requestIdSchema.nullable().optional(),
  revision_id: requestIdSchema.nullable().optional(),
  provider: z.enum(['app_storage', 'google_drive', 'external_url']),
  display_name: z.string(),
  url_or_path: z.string().min(1),
  mime_type: z.string().nullable().optional(),
  size_bytes: z.number().finite().int().nonnegative().nullable().optional(),
  is_client_visible: z.boolean().optional(),
  notes: z.string().nullable().optional(),
}).strict();
const updateFileReferenceInputSchema = z.object({
  deliverable_id: requestIdSchema.nullable().optional(),
  provider: z.enum(['app_storage', 'google_drive', 'external_url']).optional(),
  display_name: z.string().optional(),
  url_or_path: z.string().min(1).optional(),
  is_client_visible: z.boolean().optional(),
  notes: z.string().nullable().optional(),
}).strict();

export const apiArguments = {
  fetchProjectFileReferences: z.tuple([requestIdSchema, requestIdSchema]),
  createFileReference: z.tuple([createFileReferenceInputSchema]),
  updateFileReference: z.tuple([requestIdSchema, updateFileReferenceInputSchema]),
  deleteFileReference: z.tuple([requestIdSchema]),
  generateProjectStatusShareLinkRpc: z.tuple([requestIdSchema]),
  revokeProjectShareLinkRpc: z.tuple([requestIdSchema]),
  getPublicProjectStatusRpc: z.tuple([publicProjectStatusTokenSchema]),
} as const;
