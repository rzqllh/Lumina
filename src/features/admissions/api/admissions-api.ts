import { z } from 'zod';
import { requestJson } from '@/lib/domain-client';

const admissionSchema = z.object({ email: z.email(), granted_at: z.iso.datetime(), revoked_at: z.iso.datetime().nullable() });
const admissionsSchema = z.array(admissionSchema);
export type Admission = z.infer<typeof admissionSchema>;
export const admissionEmailSchema = z.string().trim().toLowerCase().max(320).pipe(z.email());

export async function fetchAdmissions() {
  return admissionsSchema.parse(await requestJson<unknown>('/api/admin/admissions'));
}
export async function changeAdmission(input: { action: 'grant' | 'revoke'; email: string }) {
  return admissionsSchema.parse(await requestJson<unknown>('/api/admin/admissions', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: input.action, email: admissionEmailSchema.parse(input.email) }),
  }));
}
