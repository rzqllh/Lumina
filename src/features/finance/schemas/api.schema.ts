import { z } from 'zod';
import { calendarDateSchema, requestIdSchema } from '@/lib/request.schema';

const createPaymentInputSchema = z.object({
  workspace_id: requestIdSchema,
  project_id: requestIdSchema,
  type: z.enum(['dp', 'installment', 'final', 'other']),
  label: z.string().nullable().optional(),
  amount: z.number().finite().int().positive(),
  due_date: calendarDateSchema,
  status: z.enum(['pending', 'paid']).optional(),
  paid_date: calendarDateSchema.nullable().optional(),
  payment_method: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
}).strict();
const updatePaymentInputSchema = z.object({
  type: z.enum(['dp', 'installment', 'final', 'other']).optional(),
  label: z.string().nullable().optional(),
  amount: z.number().finite().int().positive().optional(),
  due_date: calendarDateSchema.optional(),
  status: z.enum(['pending', 'paid']).optional(),
  paid_date: calendarDateSchema.nullable().optional(),
  payment_method: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
}).strict();
const createExpenseInputSchema = z.object({
  workspace_id: requestIdSchema,
  project_id: requestIdSchema,
  label: z.string(),
  amount: z.number().finite().int().nonnegative(),
  date: calendarDateSchema,
  category: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
}).strict();
const updateExpenseInputSchema = z.object({
  label: z.string().optional(),
  amount: z.number().finite().int().nonnegative().optional(),
  date: calendarDateSchema.optional(),
  category: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
}).strict();
const createCollaboratorInputSchema = z.object({
  workspace_id: requestIdSchema,
  name: z.string(),
  phone: z.string().nullable().optional(),
  email: z.string().email().or(z.literal('')).nullable().optional(),
  specialty: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
}).strict();
const updateCollaboratorInputSchema = z.object({
  name: z.string().optional(),
  phone: z.string().nullable().optional(),
  email: z.string().email().or(z.literal('')).nullable().optional(),
  specialty: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
}).strict();
const createCollaboratorEngagementInputSchema = z.object({
  workspace_id: requestIdSchema,
  project_id: requestIdSchema,
  collaborator_id: requestIdSchema,
  role_label: z.string(),
  agreed_fee: z.number().finite().int().nonnegative(),
  payment_status: z.enum(['paid', 'unpaid', 'partial']).optional(),
  paid_amount: z.number().finite().int().nonnegative().optional(),
  notes: z.string().nullable().optional(),
}).strict();
const updateCollaboratorEngagementInputSchema = z.object({
  role_label: z.string().optional(),
  agreed_fee: z.number().finite().int().nonnegative().optional(),
  payment_status: z.enum(['paid', 'unpaid', 'partial']).optional(),
  paid_amount: z.number().finite().int().nonnegative().optional(),
  notes: z.string().nullable().optional(),
}).strict();

export const apiArguments = {
  fetchProjectPayments: z.tuple([requestIdSchema, requestIdSchema]),
  createPayment: z.tuple([createPaymentInputSchema]),
  updatePayment: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema, updatePaymentInputSchema]),
  deletePayment: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema]),
  fetchProjectExpenses: z.tuple([requestIdSchema, requestIdSchema]),
  createExpense: z.tuple([createExpenseInputSchema]),
  updateExpense: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema, updateExpenseInputSchema]),
  deleteExpense: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema]),
  fetchWorkspaceCollaborators: z.tuple([requestIdSchema]),
  createCollaborator: z.tuple([createCollaboratorInputSchema]),
  updateCollaborator: z.tuple([requestIdSchema, requestIdSchema, updateCollaboratorInputSchema]),
  deleteCollaborator: z.tuple([requestIdSchema, requestIdSchema]),
  fetchProjectCollaboratorEngagements: z.tuple([requestIdSchema, requestIdSchema]),
  createCollaboratorEngagement: z.tuple([createCollaboratorEngagementInputSchema]),
  updateCollaboratorEngagement: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema, updateCollaboratorEngagementInputSchema]),
  deleteCollaboratorEngagement: z.tuple([requestIdSchema, requestIdSchema, requestIdSchema]),
  closeProjectRpc: z.tuple([requestIdSchema]),
  forceCloseProjectRpc: z.tuple([requestIdSchema, z.string().min(5).max(500)]),
  reopenProjectRpc: z.tuple([requestIdSchema]),
} as const;
