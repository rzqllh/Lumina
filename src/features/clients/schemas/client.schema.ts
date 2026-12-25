import { z } from 'zod';
import { requestIdSchema } from '@/lib/request.schema';

export const clientFormSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters')
    .max(100, 'Display name cannot exceed 100 characters'),
  client_type: z.enum(['individual', 'couple', 'organization', 'custom'], {
    error: 'Please select a valid client type',
  }),
  custom_type_label: z
    .string()
    .trim()
    .max(50, 'Custom label cannot exceed 50 characters')
    .optional()
    .nullable(),
  email: z.string().trim().email('Invalid email address').or(z.literal('')).optional().nullable(),
  phone: z
    .string()
    .trim()
    .max(30, 'Phone number cannot exceed 30 characters')
    .optional()
    .nullable(),
  notes: z.string().trim().max(1000, 'Notes cannot exceed 1000 characters').optional().nullable(),
  is_archived: z.boolean().default(false),
});

export type ClientFormValues = z.infer<typeof clientFormSchema>;

export const contactFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Contact name must be at least 2 characters')
    .max(100, 'Contact name cannot exceed 100 characters'),
  role_label: z
    .string()
    .trim()
    .max(50, 'Role label cannot exceed 50 characters')
    .optional()
    .nullable(),
  email: z.string().trim().email('Invalid email address').or(z.literal('')).optional().nullable(),
  phone: z
    .string()
    .trim()
    .max(30, 'Phone number cannot exceed 30 characters')
    .optional()
    .nullable(),
  notes: z.string().trim().max(500, 'Notes cannot exceed 500 characters').optional().nullable(),
  is_primary: z.boolean().default(false),
});

export type ContactFormValues = z.infer<typeof contactFormSchema>;


// Validate every client/contact record before the browser starts a Supabase mutation.
// The database still owns authorization, foreign keys, and RLS.
export const entityIdSchema = requestIdSchema;

export const createClientInputSchema = clientFormSchema
  .omit({ is_archived: true })
  .extend({ workspace_id: entityIdSchema, client_type: clientFormSchema.shape.client_type.optional() })
  .strict();

export const updateClientInputSchema = clientFormSchema.partial().extend({ is_archived: z.boolean().optional() }).strict();

export const createContactInputSchema = contactFormSchema
  .extend({
    workspace_id: entityIdSchema,
    client_id: entityIdSchema,
    is_primary: z.boolean().optional(),
  })
  .strict();

export const updateContactInputSchema = contactFormSchema.partial().extend({ is_primary: z.boolean().optional() }).strict();
