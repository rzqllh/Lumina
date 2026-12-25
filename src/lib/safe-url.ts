import { z } from 'zod';

const internalOrigin = 'https://lumina.invalid';
const hasControl = (value: string) => Array.from(value).some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127);

/** Only same-origin application paths are valid post-auth destinations. */
export function safeReturnTo(value: string | null | undefined): string | null {
  if (!value?.startsWith('/') || value.startsWith('//') || value.includes('\\') || hasControl(value)) return null;
  try {
    const url = new URL(value, internalOrigin);
    if (url.origin !== internalOrigin || url.pathname.startsWith('//') || ['/login', '/auth/callback'].includes(url.pathname.replace(/\/+$/, ''))) return null;
    return value;
  } catch {
    return null;
  }
}

/** User-entered/persisted external links are data, not trusted navigation targets. */
export function safeWebUrl(value: unknown): string | null {
  if (typeof value !== 'string' || hasControl(value) || value.includes('\\')) return null;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

export const webUrlSchema = z.string().refine(value => safeWebUrl(value) !== null, 'Enter a valid HTTP or HTTPS URL');
