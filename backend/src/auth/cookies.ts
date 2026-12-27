import { validToken } from './crypto';

export const SESSION_COOKIE = '__Host-lumina_session';
export const OAUTH_COOKIE = '__Host-lumina_oauth';

export function cookieToken(request: Request, name: string): string | null {
  const values = (request.headers.get('cookie') ?? '').split(';')
    .map(part => part.trim()).filter(part => part.startsWith(name + '='))
    .map(part => part.slice(name.length + 1));
  return values.length === 1 && validToken(values[0]) ? values[0] : null;
}

export function secureCookie(name: string, token: string, maxAge: number): string {
  return `${name}=${token}; Path=/; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=Lax`;
}
