import { ApiError } from '../db/context';
import type { D1Database } from '../db/d1';
import { safeReturnTo } from '../../../src/lib/safe-url';
import { oauthConfig, type AuthEnv } from './auth-config';
import { developerEmail, isAdmitted, normalizeAdmissionEmail } from './admissions';
import { base64Url, randomToken, sha256, tokenHash, validToken } from './crypto';
import { cookieToken, OAUTH_COOKIE, SESSION_COOKIE, secureCookie } from './cookies';
import { exchangeGoogleCode } from './google-oidc';
import { createSession, SESSION_MAX_AGE } from './session';

const STATE_MAX_AGE = 600;
const authFailure = () => new ApiError(401, 'AUTH_FAILED', 'Google sign-in could not be verified');
function redirect(location: string, cookies: string[] = []) {
  const headers = new Headers({ location, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
  for (const value of cookies) headers.append('set-cookie', value);
  return new Response(null, { status: 302, headers });
}

export async function startGoogle(request: Request, db: D1Database, env: AuthEnv): Promise<Response> {
  const config = oauthConfig(request, env);
  developerEmail(env);
  if (request.headers.get('sec-fetch-site') === 'cross-site') throw new ApiError(403, 'FORBIDDEN', 'Sign-in must begin in the application');
  const state = randomToken();
  const verifier = randomToken();
  const nonce = randomToken();
  const returnTo = safeReturnTo(new URL(request.url).searchParams.get('returnTo')) ?? '/';
  await db.batch([
    db.prepare('DELETE FROM auth_oauth_states WHERE expires_at<=?').bind(new Date().toISOString()),
    db.prepare('INSERT INTO auth_oauth_states(state_hash,code_verifier,nonce,return_to,expires_at) VALUES(?,?,?,?,?)')
      .bind(await tokenHash(state), verifier, nonce, returnTo, new Date(Date.now() + STATE_MAX_AGE * 1000).toISOString()),
  ]);
  const params = new URLSearchParams({
    client_id: config.clientId, redirect_uri: config.redirectUri, response_type: 'code', scope: 'openid email profile',
    state, nonce, code_challenge: base64Url(await sha256(verifier)), code_challenge_method: 'S256',
  });
  return redirect('https://accounts.google.com/o/oauth2/v2/auth?' + params, [secureCookie(OAUTH_COOKIE, state, STATE_MAX_AGE)]);
}

interface OAuthState { code_verifier: string; nonce: string; return_to: string }

export async function finishGoogle(request: Request, db: D1Database, env: AuthEnv): Promise<Response> {
  const clear = secureCookie(OAUTH_COOKIE, '', 0);
  try {
    const config = oauthConfig(request, env);
    const params = new URL(request.url).searchParams;
    const state = params.get('state');
    const code = params.get('code');
    const expected = cookieToken(request, OAUTH_COOKIE);
    if (!validToken(state) || !expected || state !== expected || params.getAll('state').length !== 1) throw authFailure();
    // One-time state consumption is atomic, including simultaneous callbacks.
    const saved = await db.prepare('DELETE FROM auth_oauth_states WHERE state_hash=? AND expires_at>? RETURNING code_verifier,nonce,return_to')
      .bind(await tokenHash(state), new Date().toISOString()).first<OAuthState>();
    if (!saved || !code || code.length > 2048 || params.getAll('code').length !== 1 || params.has('error')) throw authFailure();
    const identity = await exchangeGoogleCode(config, code, saved.code_verifier, saved.nonce);
    const email = normalizeAdmissionEmail(identity.email);
    const developer = developerEmail(env);
    if (!await isAdmitted(db, email, env)) throw authFailure();
    const user = await db.prepare(
      'INSERT INTO users(id,google_sub,email,name,avatar_url) SELECT ?,?,?,?,? WHERE (?=? OR EXISTS(SELECT 1 FROM auth_admissions WHERE email=? AND revoked_at IS NULL)) ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email,name=excluded.name,avatar_url=excluded.avatar_url,updated_at=? RETURNING id'
    ).bind(crypto.randomUUID(), identity.sub, email, identity.name ?? null, identity.picture ?? null, email, developer, email, new Date().toISOString()).first<{ id: string }>();
    if (!user) throw authFailure();
    const session = await createSession(request, db, user.id);
    const returnTo = safeReturnTo(saved.return_to) ?? '/';
    return redirect('/auth/callback?' + new URLSearchParams({ returnTo }), [clear, secureCookie(SESSION_COOKIE, session, SESSION_MAX_AGE)]);
  } catch {
    return redirect('/login?error=auth_failed', [clear]);
  }
}
