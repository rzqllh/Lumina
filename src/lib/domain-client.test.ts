import { afterEach, describe, expect, it, vi } from 'vitest';
import { authClient, callDomain, DomainApiError, googleSignInPath } from './domain-client';

afterEach(() => vi.unstubAllGlobals());
describe('same-origin Worker transport', () => {
  it('keeps optional trailing tuple arguments absent and sends no credentials in JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ data: [] }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(callDomain('fetchProjects', ['workspace', undefined])).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledWith('/api/domain/fetchProjects', expect.objectContaining({
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      body: JSON.stringify({ args: ['workspace'] }),
      headers: expect.objectContaining({ 'content-type': 'application/json' }),
    }));
  });

  it('retains explicit null values and rejects failed transport envelopes', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ error: { code: 'FORBIDDEN', message: 'Workspace access denied' } }, { status: 403 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(callDomain('createClient', [{ workspace_id:'fixture', notes:null }]))
      .rejects.toMatchObject({ name: 'DomainApiError', code: 'FORBIDDEN', status: 403 });
    expect(fetchMock.mock.calls[0][1].body).toContain('"notes":null');
    expect(new DomainApiError('TEST','test',400)).toBeInstanceOf(Error);
  });

  it('only creates an internal Google sign-in path; invalid return destinations are ignored', () => {
    expect(googleSignInPath('/projects')).toBe('/api/auth/google/start?returnTo=%2Fprojects');
    expect(googleSignInPath('https://evil.invalid')).toBe('/api/auth/google/start');
    expect(googleSignInPath('//evil.invalid')).toBe('/api/auth/google/start');
  });

  it('validates the session and workspace envelope before exposing identity', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ data: { user: { id:'fake' } } }))
      .mockResolvedValueOnce(Response.json({ data: { id:'fixture',name:'Studio',role:'unexpected' } }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(authClient.getSession()).rejects.toThrow();
    await expect(authClient.bootstrapWorkspace()).rejects.toThrow();
  });
});
