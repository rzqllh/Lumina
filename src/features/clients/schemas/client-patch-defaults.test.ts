import { describe, expect, it } from 'vitest';
import { clientFormSchema, contactFormSchema, updateClientInputSchema, updateContactInputSchema } from './client.schema';

describe('partial mutations must not materialize form defaults', () => {
  it('keeps missing archive and primary flags absent', () => {
    expect(updateClientInputSchema.parse({ notes: 'fixture' })).toEqual({ notes: 'fixture' });
    expect(updateContactInputSchema.parse({ role_label: 'fixture' })).toEqual({ role_label: 'fixture' });
  });
  it('still accepts explicit false and keeps actual form defaults', () => {
    expect(updateClientInputSchema.parse({ is_archived: false })).toEqual({ is_archived: false });
    expect(updateContactInputSchema.parse({ is_primary: false })).toEqual({ is_primary: false });
    expect(clientFormSchema.parse({ display_name: 'Fixture', client_type: 'individual' }).is_archived).toBe(false);
    expect(contactFormSchema.parse({ name: 'Fixture' }).is_primary).toBe(false);
  });
});
