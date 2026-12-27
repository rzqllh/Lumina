import { z } from 'zod';
import { ApiError } from '../db/context';
import { fromBase64Url } from './crypto';

const headerSchema = z.object({ alg: z.literal('RS256'), kid: z.string().min(1).max(128) });
const claimsSchema = z.object({
  iss: z.enum(['https://accounts.google.com', 'accounts.google.com']),
  sub: z.string().min(1).max(255),
  aud: z.union([z.string(), z.array(z.string()).min(1)]),
  azp: z.string().optional(),
  exp: z.number().int(),
  iat: z.number().int(),
  nbf: z.number().int().optional(),
  nonce: z.string(),
  email: z.string().email().max(320),
  email_verified: z.literal(true),
  name: z.string().max(200).optional(),
  picture: z.string().max(2048).optional(),
});
const jwkSchema = z.object({ kty: z.literal('RSA'), kid: z.string(), n: z.string(), e: z.string(), alg: z.literal('RS256').optional(), use: z.literal('sig').optional() });
const jwksSchema = z.object({ keys: z.array(z.unknown()).max(32) });
const tokenSchema = z.object({ id_token: z.string().max(16384) });

function rejected() { return new ApiError(401, 'AUTH_FAILED', 'Google sign-in could not be verified'); }

function decodeJson(segment: string): unknown {
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fromBase64Url(segment))) as unknown;
}

export type OidcIdentity = { sub: string; email: string; name?: string; picture?: string };

export async function verifyGoogleIdToken(token: string, clientId: string, nonce: string, request: typeof fetch = fetch): Promise<OidcIdentity> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || token.length > 16384) throw rejected();
    const [headerPart, payloadPart, signaturePart] = parts;
    const header = headerSchema.parse(decodeJson(headerPart));
    const keysResponse = await request('https://www.googleapis.com/oauth2/v3/certs', { redirect: 'error', signal: AbortSignal.timeout(10000) });
    if (!keysResponse.ok) throw rejected();
    const keys = jwksSchema.parse(await keysResponse.json()).keys.flatMap(raw => {
      const parsed = jwkSchema.safeParse(raw);
      return parsed.success ? [parsed.data] : [];
    });
    const jwk = keys.find(key => key.kid === header.kid);
    if (!jwk) throw rejected();
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const signature = fromBase64Url(signaturePart);
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature.buffer as ArrayBuffer, new TextEncoder().encode(headerPart + '.' + payloadPart));
    if (!valid) throw rejected();
    const claims = claimsSchema.parse(decodeJson(payloadPart));
    const now = Math.floor(Date.now() / 1000);
    const audiences = typeof claims.aud === 'string' ? [claims.aud] : claims.aud;
    if (!audiences.includes(clientId) || (audiences.length > 1 && claims.azp !== clientId) ||
      (claims.azp !== undefined && claims.azp !== clientId) || claims.exp <= now || claims.iat > now + 120 ||
      (claims.nbf !== undefined && claims.nbf > now) || claims.nonce !== nonce) throw rejected();
    let picture: string | undefined;
    if (claims.picture) {
      try { const url = new URL(claims.picture); if (url.protocol === 'https:' && !url.username && !url.password) picture = url.href; } catch { /* Invalid optional profile picture */ }
    }
    return { sub: claims.sub, email: claims.email, name: claims.name, picture };
  } catch { throw rejected(); }
}

export async function exchangeGoogleCode(config: { clientId: string; clientSecret: string; redirectUri: string }, code: string, verifier: string, nonce: string, request: typeof fetch = fetch): Promise<OidcIdentity> {
  try {
    const response = await request('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: verifier, client_id: config.clientId, client_secret: config.clientSecret, redirect_uri: config.redirectUri }),
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw rejected();
    const data = tokenSchema.parse(await response.json());
    return await verifyGoogleIdToken(data.id_token, config.clientId, nonce, request);
  } catch { throw rejected(); }
}
