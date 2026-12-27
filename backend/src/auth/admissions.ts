import { z } from 'zod';
import { ApiError } from '../db/context';
import type { D1Database } from '../db/d1';
import type { AuthEnv } from './auth-config';
import type { AuthSession } from '../../../src/lib/auth/types';

const emailSchema = z.string().trim().toLowerCase().max(320).pipe(z.email());
export const admissionInput = z.strictObject({ action: z.enum(['grant','revoke']), email: emailSchema });
export function normalizeAdmissionEmail(email: string) { return emailSchema.parse(email); }
export function developerEmail(env: AuthEnv): string {
  const result = emailSchema.safeParse(env.DEV_ADMIN_EMAIL);
  if (!result.success) throw new ApiError(503, 'CONFIG_REQUIRED', 'Account access is not configured');
  return result.data;
}
export async function isAdmitted(db: D1Database, email: string, env: AuthEnv): Promise<boolean> {
  return email === developerEmail(env) || Boolean(await db.prepare('SELECT 1 FROM auth_admissions WHERE email=? AND revoked_at IS NULL').bind(email).first());
}
export function requireDeveloper(session: AuthSession | null, env: AuthEnv): void {
  if (!session) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue');
  if (!session.isDevAdmin || normalizeAdmissionEmail(session.user.email) !== developerEmail(env)) throw new ApiError(403, 'FORBIDDEN', 'Admissions access denied');
}
export async function listAdmissions(db: D1Database) {
  return (await db.prepare('SELECT email,granted_at,revoked_at FROM auth_admissions ORDER BY email').all<{email:string;granted_at:string;revoked_at:string|null}>()).results;
}
export async function changeAdmission(db: D1Database, env: AuthEnv, input: z.infer<typeof admissionInput>) {
  if (input.email === developerEmail(env)) throw new ApiError(400, 'INVALID_INPUT', 'The configured developer account cannot be changed here');
  const now = new Date().toISOString();
  if (input.action === 'grant') {
    await db.prepare('INSERT INTO auth_admissions(email,granted_at,revoked_at) VALUES(?,?,NULL) ON CONFLICT(email) DO UPDATE SET granted_at=excluded.granted_at,revoked_at=NULL WHERE auth_admissions.revoked_at IS NOT NULL').bind(input.email, now).run();
  } else {
    await db.batch([
      db.prepare('UPDATE auth_admissions SET revoked_at=? WHERE email=? AND revoked_at IS NULL').bind(now, input.email),
      db.prepare('DELETE FROM auth_sessions WHERE user_id IN (SELECT id FROM users WHERE lower(email)=?)').bind(input.email),
    ]);
  }
  return listAdmissions(db);
}
