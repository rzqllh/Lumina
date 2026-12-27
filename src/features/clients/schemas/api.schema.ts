import { z } from 'zod';
import { requestIdSchema } from '@/lib/request.schema';
import { createClientInputSchema, createContactInputSchema, updateClientInputSchema, updateContactInputSchema } from './client.schema';

export const apiArguments = {
  fetchClients: z.tuple([requestIdSchema, z.boolean()]),
  fetchClientById: z.tuple([requestIdSchema, requestIdSchema]),
  createClient: z.tuple([createClientInputSchema]),
  updateClient: z.tuple([requestIdSchema, requestIdSchema, updateClientInputSchema]),
  deleteClient: z.tuple([requestIdSchema, requestIdSchema]),
  createContact: z.tuple([createContactInputSchema]),
  updateContact: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema, updateContactInputSchema]),
  deleteContact: z.tuple([requestIdSchema, requestIdSchema]),
} as const;
