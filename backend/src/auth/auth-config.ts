import { z } from 'zod';
import { ApiError } from '../db/context';

export interface AuthEnv {
  APP_ORIGIN?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  DEV_ADMIN_EMAIL?: string;
}

const originSchema = z.string().url().refine(value => {
  try {
    const url = new URL(value);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    return !url.username && !url.password && !url.search && !url.hash && url.pathname === '/' &&
      (url.protocol === 'https:' || (local && url.protocol === 'http:'));
  } catch { return false; }
});

export function applicationOrigin(request: Request, env: AuthEnv): string {
  const parsed = originSchema.safeParse(env.APP_ORIGIN);
  if (!parsed.success) throw new ApiError(503, 'CONFIG_REQUIRED', 'Application origin is not configured');
  const origin = new URL(parsed.data).origin;
  if (new URL(request.url).origin !== origin) throw new ApiError(403, 'FORBIDDEN', 'Invalid application origin');
  return origin;
}

export function oauthConfig(request: Request, env: AuthEnv) {
  const origin = applicationOrigin(request, env);
  const parsed = z.object({
    GOOGLE_CLIENT_ID: z.string().trim().min(1),
    GOOGLE_CLIENT_SECRET: z.string().trim().min(1),
  }).safeParse(env);
  if (!parsed.success) throw new ApiError(503, 'CONFIG_REQUIRED', 'Google sign-in is not configured');
  return { origin, clientId: parsed.data.GOOGLE_CLIENT_ID, clientSecret: parsed.data.GOOGLE_CLIENT_SECRET, redirectUri: origin + '/api/auth/google/callback' };
}
