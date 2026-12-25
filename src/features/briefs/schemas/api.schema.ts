import { z } from 'zod';
import { jsonValueSchema, requestIdSchema } from '@/lib/request.schema';
import { publicBriefAnswersSchema, publicBriefTokenSchema } from './brief.schema';

const createBriefSectionInputSchema = z.object({
  brief_id: requestIdSchema,
  label: z.string(),
  instruction_text: z.string().nullable().optional(),
  position: z.number().finite().int().optional(),
}).strict();
const updateBriefSectionInputSchema = z.object({
  label: z.string().optional(),
  instruction_text: z.string().nullable().optional(),
  position: z.number().finite().int().optional(),
}).strict();
const createBriefFieldInputSchema = z.object({
  section_id: requestIdSchema,
  field_type: z.enum(['number', 'short_text', 'long_text', 'rich_text', 'date', 'time', 'datetime', 'single_select', 'multi_select', 'checkbox', 'checklist', 'location', 'url', 'file_reference', 'schedule_timeline']),
  label: z.string(),
  helper_text: z.string().nullable().optional(),
  is_required: z.boolean().optional(),
  visibility: z.enum(['internal_only', 'client_can_view', 'client_can_fill', 'client_must_fill']).optional(),
  value: jsonValueSchema.optional(),
  position: z.number().finite().int().optional(),
}).strict();
const updateBriefFieldInputSchema = z.object({
  field_type: z.enum(['number', 'short_text', 'long_text', 'rich_text', 'date', 'time', 'datetime', 'single_select', 'multi_select', 'checkbox', 'checklist', 'location', 'url', 'file_reference', 'schedule_timeline']).optional(),
  label: z.string().optional(),
  helper_text: z.string().nullable().optional(),
  is_required: z.boolean().optional(),
  visibility: z.enum(['internal_only', 'client_can_view', 'client_can_fill', 'client_must_fill']).optional(),
  value: jsonValueSchema.optional(),
  position: z.number().finite().int().optional(),
}).strict();

export const apiArguments = {
  fetchProjectBrief: z.tuple([requestIdSchema, requestIdSchema]),
  createBriefSection: z.tuple([createBriefSectionInputSchema]),
  updateBriefSection: z.tuple([requestIdSchema, updateBriefSectionInputSchema]),
  deleteBriefSection: z.tuple([requestIdSchema]),
  createBriefField: z.tuple([createBriefFieldInputSchema]),
  updateBriefField: z.tuple([requestIdSchema, updateBriefFieldInputSchema]),
  deleteBriefField: z.tuple([requestIdSchema]),
  fetchBriefSubmissions: z.tuple([requestIdSchema]),
  fetchWorkspaceBriefTemplates: z.tuple([requestIdSchema]),
  saveBriefAsTemplate: z.tuple([requestIdSchema, requestIdSchema, z.string(), z.string().optional()]),
  applyBriefTemplateRpc: z.tuple([requestIdSchema, requestIdSchema]),
  generateBriefShareLinkRpc: z.tuple([requestIdSchema]),
  getPublicBriefIntakeRpc: z.tuple([publicBriefTokenSchema]),
  submitPublicBriefRpc: z.tuple([publicBriefTokenSchema, publicBriefAnswersSchema]),
  applyBriefSubmissionReviewRpc: z.tuple([requestIdSchema, z.array(z.object({ field_id: requestIdSchema, value: jsonValueSchema }).strict())]),
} as const;
