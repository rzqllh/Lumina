import { z } from 'zod';
import { requestJson } from '@/lib/domain-client';
import { apiArguments } from '../schemas/api.schema';
export { admissionEmailSchema } from '../schemas/api.schema';

const admissionSchema = z.object({ email: z.email(), granted_at: z.iso.datetime(), revoked_at: z.iso.datetime().nullable() });
const admissionsSchema = z.array(admissionSchema);
export type Admission = z.infer<typeof admissionSchema>;

export async function fetchAdmissions() {
  apiArguments.fetchAdmissions.parse([]);
  return admissionsSchema.parse(await requestJson<unknown>('/api/admin/admissions'));
}
export async function changeAdmission(input: { action: 'grant' | 'revoke'; email: string }) {
  const [validated] = apiArguments.changeAdmission.parse([input]);
  return admissionsSchema.parse(await requestJson<unknown>('/api/admin/admissions', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(validated),
  }));
}
