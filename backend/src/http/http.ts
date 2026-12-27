import { ApiError } from '../db/context';
import { ZodError } from 'zod';

export function json(data: unknown, status = 200, additional?: HeadersInit): Response {
  const headers = new Headers(additional);
  headers.set('content-type', 'application/json; charset=utf-8');
  headers.set('cache-control', 'no-store');
  headers.set('x-content-type-options', 'nosniff');
  headers.set('referrer-policy', 'no-referrer');
  return new Response(JSON.stringify(status >= 400 ? data : { data: data ?? null }), { status, headers });
}

export function errorResponse(error: unknown): Response {
  if (error instanceof ApiError) return json({ error: { code: error.code, message: error.message } }, error.status);
  if (error instanceof ZodError) return json({ error: { code: 'INVALID_INPUT', message: 'Invalid request input' } }, 400);
  return json({ error: { code: 'INTERNAL_ERROR', message: 'Unable to complete request' } }, 500);
}

export function assertSameOriginPost(request: Request, origin: string): void {
  if (request.method !== 'POST') throw new ApiError(405, 'METHOD_NOT_ALLOWED', 'Use POST for this operation');
  if (request.headers.get('origin') !== origin) throw new ApiError(403, 'FORBIDDEN', 'Cross-origin request rejected');
  if (request.headers.get('sec-fetch-site') === 'cross-site') throw new ApiError(403, 'FORBIDDEN', 'Cross-origin request rejected');
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Expected application/json');
  }
}

const MAX_BODY_BYTES = 1024 * 1024;
export async function readJson(request: Request): Promise<unknown> {
  const declared = request.headers.get('content-length');
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > MAX_BODY_BYTES)) {
    throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body too large');
  }
  const reader = request.body?.getReader();
  if (!reader) throw new ApiError(400, 'INVALID_INPUT', 'Missing request body');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body too large');
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode()) as unknown;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, 'INVALID_INPUT', 'Invalid JSON body');
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
