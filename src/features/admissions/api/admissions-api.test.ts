import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requestJson } from '@/lib/domain-client';
import { changeAdmission, fetchAdmissions } from './admissions-api';

vi.mock('@/lib/domain-client', () => ({ requestJson: vi.fn() }));

describe('admissions API boundary', () => {
  beforeEach(() => { vi.resetAllMocks(); });

  it('rejects malformed input before dispatching', async () => {
    await expect(changeAdmission({ action: 'grant', email: 'invalid' })).rejects.toThrow();
    await expect(changeAdmission({ action: 'unknown' as 'grant', email: 'staff@example.test' })).rejects.toThrow();
    expect(requestJson).not.toHaveBeenCalled();
  });

  it('normalizes valid email and validates the returned admissions list', async () => {
    const rows = [{ email: 'staff@example.test', granted_at: '2026-12-27T00:00:00.000Z', revoked_at: null }];
    vi.mocked(requestJson).mockResolvedValueOnce(rows).mockResolvedValueOnce(rows).mockResolvedValueOnce([{ email: 'invalid' }]);
    await expect(changeAdmission({ action: 'grant', email: '  STAFF@example.test ' })).resolves.toEqual(rows);
    expect(requestJson).toHaveBeenCalledWith('/api/admin/admissions', expect.objectContaining({ method: 'POST', body: JSON.stringify({ action: 'grant', email: 'staff@example.test' }) }));
    await expect(fetchAdmissions()).resolves.toEqual(rows);
    await expect(fetchAdmissions()).rejects.toThrow();
  });
});
