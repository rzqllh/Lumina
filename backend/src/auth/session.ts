import type { D1Database } from '../db/d1';
import { cookieToken, SESSION_COOKIE } from './cookies';
import { tokenHash, randomToken } from './crypto';
import type { AuthSession } from '../../../src/lib/auth/types';
import type { AuthEnv } from './auth-config';
import { developerEmail } from './admissions';

export const SESSION_MAX_AGE = 7 * 24 * 60 * 60;
interface SessionRow {
  id: string;
  email: string;
  name: string | null;
  avatar_url: string | null;
  expires_at: string;
}
export async function readSession(request: Request, db: D1Database, env: AuthEnv): Promise<AuthSession | null> {
  const developer = developerEmail(env);
  const token = cookieToken(request, SESSION_COOKIE);
  if (!token) return null;
  const row = await db.prepare(
    'SELECT u.id, u.email, u.name, u.avatar_url, s.expires_at FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND (lower(u.email)=? OR EXISTS(SELECT 1 FROM auth_admissions a WHERE a.email=lower(u.email) AND a.revoked_at IS NULL AND s.created_at>=a.granted_at))'
  ).bind(await tokenHash(token), new Date().toISOString(), developer).first<SessionRow>();
  if (!row) return null;
  return {
    user: { id: row.id, email: row.email, user_metadata: { full_name: row.name ?? undefined, avatar_url: row.avatar_url ?? undefined } },
    expiresAt: row.expires_at,
    isDevAdmin: row.email.toLowerCase() === developer,
  };
}
export async function revokeSession(request: Request, db: D1Database): Promise<void> {
  const token = cookieToken(request, SESSION_COOKIE);
  if (token) await db.prepare('DELETE FROM auth_sessions WHERE token_hash=?').bind(await tokenHash(token)).run();
}
export async function createSession(request: Request, db: D1Database, userId: string): Promise<string> {
  const token = randomToken();
  const old = cookieToken(request, SESSION_COOKIE);
  const statements = [
    db.prepare('DELETE FROM auth_sessions WHERE expires_at<=?').bind(new Date().toISOString()),
    ...(old ? [db.prepare('DELETE FROM auth_sessions WHERE token_hash=?').bind(await tokenHash(old))] : []),
    db.prepare('INSERT INTO auth_sessions(token_hash,user_id,expires_at) VALUES(?,?,?)')
      .bind(await tokenHash(token), userId, new Date(Date.now() + SESSION_MAX_AGE * 1000).toISOString()),
  ];
  await db.batch(statements);
  return token;
}
