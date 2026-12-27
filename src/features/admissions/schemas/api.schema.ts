import { z } from 'zod';

export const admissionEmailSchema = z.string().trim().toLowerCase().max(320).pipe(z.email());

const changeAdmissionInputSchema = z.object({
  action: z.enum(['grant', 'revoke']),
  email: admissionEmailSchema,
}).strict();

export const apiArguments = {
  fetchAdmissions: z.tuple([]),
  changeAdmission: z.tuple([changeAdmissionInputSchema]),
} as const;
