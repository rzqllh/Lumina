import { z } from 'zod';
import { requestIdSchema } from '@/lib/request.schema';
import { safeWebUrl } from '@/lib/safe-url';
import { publicProjectStatusTokenSchema } from './file.schema';

const isStoragePath = (value: string) => value.trim().length > 0 && !/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(value.trim()) && !value.includes('\\') && !Array.from(value).some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127);
const safeFileLocation = (value: string, provider?: string) => safeWebUrl(value) !== null || ((provider === undefined || provider === 'app_storage') && isStoragePath(value));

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
}).strict().refine(input => safeFileLocation(input.url_or_path, input.provider), { path: ['url_or_path'], message: 'Enter a valid HTTP or HTTPS URL' });
const updateFileReferenceInputSchema = z.object({
  deliverable_id: requestIdSchema.nullable().optional(),
  provider: z.enum(['app_storage', 'google_drive', 'external_url']).optional(),
  display_name: z.string().optional(),
  url_or_path: z.string().min(1).optional(),
  is_client_visible: z.boolean().optional(),
  notes: z.string().nullable().optional(),
}).strict().refine(input => input.url_or_path === undefined || safeFileLocation(input.url_or_path, input.provider), { path: ['url_or_path'], message: 'Enter a valid HTTP or HTTPS URL' });

export const apiArguments = {
  fetchProjectFileReferences: z.tuple([requestIdSchema, requestIdSchema]),
  createFileReference: z.tuple([createFileReferenceInputSchema]),
  updateFileReference: z.tuple([requestIdSchema, updateFileReferenceInputSchema]),
  deleteFileReference: z.tuple([requestIdSchema]),
  generateProjectStatusShareLinkRpc: z.tuple([
    requestIdSchema,
    z.array(z.strictObject({kind:z.enum(['file','stage','session','deliverable']),id:requestIdSchema})).min(1).max(100),
    z.union([z.literal(1),z.literal(7),z.literal(30),z.null()]),
    requestIdSchema.optional(),
  ]),
  listProjectStatusShareLinksRpc: z.tuple([requestIdSchema]),
  revokeProjectShareLinkRpc: z.tuple([requestIdSchema]),
  getPublicProjectStatusRpc: z.tuple([publicProjectStatusTokenSchema]),
} as const;
