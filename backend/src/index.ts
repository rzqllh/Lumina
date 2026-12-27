import type { D1Database } from './db/d1';
import { ApiError } from './db/context';
import { applicationOrigin, type AuthEnv } from './auth/auth-config';
import { finishGoogle, startGoogle } from './auth/oauth';
import { readSession, revokeSession } from './auth/session';
import { secureCookie, SESSION_COOKIE } from './auth/cookies';
import { bootstrapPersonalWorkspace } from './auth/workspace';
import { admissionInput, changeAdmission, developerEmail, listAdmissions, requireDeveloper } from './auth/admissions';
import { assertSameOriginPost, errorResponse, json, readJson } from './http/http';
import { runOperation } from './domain/operations';
import { isOperationName, isPublicOperation } from './domain/operation-registry';
import { z } from 'zod';

export interface Env extends AuthEnv {
  DB: D1Database;
  ASSETS?: { fetch(request: Request): Promise<Response> };
}
const domainInput = z.strictObject({ args: z.array(z.unknown()).max(20) });

export async function handleRequest(request: Request, env: Env): Promise<Response> {
  const path = new URL(request.url).pathname;
  if (!path.startsWith('/api/')) {
    const asset = env.ASSETS ? await env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });
    if (!path.startsWith('/share/') && !path.startsWith('/brief/')) return asset;
    const headers = new Headers(asset.headers);
    headers.set('x-robots-tag','noindex, nofollow');
    headers.set('referrer-policy','no-referrer');
    headers.set('cache-control','no-store');
    return new Response(asset.body,{status:asset.status,statusText:asset.statusText,headers});
  }
  try {
    const origin = applicationOrigin(request, env);
    if (path === '/api/health' && request.method === 'GET') {
      try {
        developerEmail(env);
        // Empty databases are valid after migration; missing core tables are not.
        await Promise.all([
          env.DB.prepare('SELECT 1 FROM auth_sessions LIMIT 1').first(),
          env.DB.prepare('SELECT 1 FROM auth_admissions LIMIT 1').first(),
          env.DB.prepare('SELECT 1 FROM workspaces LIMIT 1').first(),
          env.DB.prepare('SELECT 1 FROM projects LIMIT 1').first(),
        ]);
      } catch {
        throw new ApiError(503, 'UNAVAILABLE', 'Service not ready');
      }
      return json({ status: 'ok' });
    }
    if (path === '/api/auth/google/start' && request.method === 'GET') return await startGoogle(request, env.DB, env);
    if (path === '/api/auth/google/callback' && request.method === 'GET') return await finishGoogle(request, env.DB, env);
    if (path === '/api/auth/session' && request.method === 'GET') return json(await readSession(request, env.DB, env));
    if (path === '/api/admin/admissions') {
      const session = await readSession(request, env.DB, env);
      requireDeveloper(session, env);
      if (request.method === 'GET') return json(await listAdmissions(env.DB));
      assertSameOriginPost(request, origin);
      return json(await changeAdmission(env.DB, env, admissionInput.parse(await readJson(request))));
    }
    if (path === '/api/auth/logout') {
      assertSameOriginPost(request, origin);
      z.strictObject({}).parse(await readJson(request));
      await revokeSession(request, env.DB);
      return json(null, 200, { 'set-cookie': secureCookie(SESSION_COOKIE, '', 0) });
    }
    if (path === '/api/auth/workspace') {
      assertSameOriginPost(request, origin);
      z.strictObject({}).parse(await readJson(request));
      const session = await readSession(request, env.DB, env);
      return json(await bootstrapPersonalWorkspace({ db: env.DB, userId: session?.user.id ?? null }));
    }
    if (path.startsWith('/api/domain/')) {
      assertSameOriginPost(request, origin);
      const name = path.slice('/api/domain/'.length);
      if (!isOperationName(name)) throw new ApiError(404, 'NOT_FOUND', 'Operation not found');
      const session = await readSession(request, env.DB, env);
      if (!session && !isPublicOperation(name)) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue');
      const { args } = domainInput.parse(await readJson(request));
      return json(await runOperation({ db: env.DB, userId: session?.user.id ?? null }, name, args));
    }
    throw new ApiError(404, 'NOT_FOUND', 'Not found');
  } catch (error) { return errorResponse(error); }
}

export default { fetch: handleRequest };
