import { describe, expect, it, vi } from 'vitest';
import { createClient, createContact, updateContact, updateClient } from './clients-api';
import { supabase } from '@test/legacy-db-fixture';

vi.mock('@/lib/domain-client', async () => {
  const { buildLegacyDomainMock } = await import('@test/legacy-domain-mock');
  const { supabase } = await import('@test/legacy-db-fixture');
  return buildLegacyDomainMock(supabase);
});

vi.mock('@test/legacy-db-fixture', () => ({ supabase: { from: vi.fn() } }));

describe('client API validation boundary', () => {
  it('rejects malformed clients before dispatching a mutation', async () => {
    await expect(createClient({ workspace_id: 'workspace', display_name: ' ', email: 'invalid' })).rejects.toThrow();
    await expect(updateClient('workspace', 'client', { email: 'invalid' })).rejects.toThrow();
    expect(supabase.from).not.toHaveBeenCalled();
  });
  it('validates primary contact before resetting existing primary flags', async () => {
    await expect(createContact({ workspace_id: 'workspace', client_id: 'client', name: '', is_primary: true })).rejects.toThrow();
    await expect(updateContact('workspace', 'client', 'contact', { name: '', is_primary: true })).rejects.toThrow();
    expect(supabase.from).not.toHaveBeenCalled();
  });
});
