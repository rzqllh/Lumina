import { z } from "zod";
import type { DomainOperationName } from './domain-operation-names';
import { safeReturnTo } from './safe-url';
import type { AuthSession, WorkspaceInfo } from './auth/types';

export class DomainApiError extends Error {
  constructor(readonly code: string, message: string, readonly status: number) {
    super(message);
    this.name = 'DomainApiError';
  }
}

export async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...init,
    headers: { accept: 'application/json', ...(init?.headers ?? {}) },
  });
  const body: unknown = await response.json().catch(() => null);
  if (!body || typeof body !== 'object' || !response.ok || !('data' in body)) {
    const error = body && typeof body === 'object' && 'error' in body ? body.error : null;
    const code = error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
      ? error.code : 'REQUEST_FAILED';
    const message = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
      ? error.message : 'The requested operation is unavailable. Please try again.';
    if (response.status === 401 && path !== '/api/auth/session' && typeof window !== 'undefined') window.dispatchEvent(new Event('lumina:session-invalid'));
    throw new DomainApiError(code, message, response.status);
  }
  return body.data as T;
}

export function callDomain<T>(operation: DomainOperationName, args: readonly unknown[]): Promise<T> {
  // JSON arrays turn undefined into null. Optional tuple arguments are trailing,
  // so trim only trailing absent values and keep explicit nulls unchanged.
  const payload = [...args];
  while (payload.length && payload.at(-1) === undefined) payload.pop();
  return requestJson<T>('/api/domain/' + encodeURIComponent(operation), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ args: payload }),
  });
}

const AUTH_CHANGE = 'lumina:auth-change';
const sessionSchema = z.object({
  user: z.object({ id: z.string().min(1), email: z.string().email(), user_metadata: z.object({ full_name: z.string().optional(), avatar_url: z.string().optional() }) }),
  expiresAt: z.iso.datetime(),
  isDevAdmin: z.boolean().optional(),
}).nullable();
const workspaceSchema = z.object({ id: z.string().min(1), name: z.string().min(1), role: z.enum(['owner','admin','member']), isNew: z.boolean().optional() });
export function googleSignInPath(returnTo?: string): string {
  const destination = safeReturnTo(returnTo);
  return '/api/auth/google/start' + (destination ? '?' + new URLSearchParams({ returnTo: destination }) : '');
}
function publishSessionChange() {
  if (typeof BroadcastChannel === 'undefined') return;
  // Send only an invalidation signal, never identity or session data.
  try {
    const channel = new BroadcastChannel(AUTH_CHANGE);
    try { channel.postMessage('changed'); } finally { channel.close(); }
  } catch { /* Focus and visibility refresh remain available. */ }
}

export const authClient = {
  publishSessionChange,
  getSession: async (): Promise<AuthSession | null> => sessionSchema.parse(await requestJson<unknown>('/api/auth/session')),
  startGoogle: async (returnTo?: string) => {
    window.location.assign(googleSignInPath(returnTo));
  },
  logout: async () => {
    await requestJson<null>('/api/auth/logout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    publishSessionChange();
  },
  bootstrapWorkspace: async (): Promise<WorkspaceInfo> => workspaceSchema.parse(await requestJson<unknown>('/api/auth/workspace', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
  })),
  subscribe: (onChange: () => void) => {
    const onVisible = () => { if (document.visibilityState === 'visible') onChange(); };
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(AUTH_CHANGE) : null;
    if (channel) channel.onmessage = onChange;
    window.addEventListener('focus', onChange);
    window.addEventListener('lumina:session-invalid', onChange);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', onChange);
      window.removeEventListener('lumina:session-invalid', onChange);
      document.removeEventListener('visibilitychange', onVisible);
      channel?.close();
    };
  },
};
