import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';
import { supabase } from '@test/legacy-db-fixture';
import { submitPublicBriefRpc, createBriefField } from '@/features/briefs/api/briefs-api';
import { createPackage } from '@/features/catalog/api/packages-api';
import { createContact } from '@/features/clients/api/clients-api';
import { fetchWorkspaceDashboardData } from '@/features/dashboard/api/dashboard-api';
import { updateDeliverableStatus } from '@/features/deliverables/api/deliverables-api';
import { createFileReference, updateFileReference } from '@/features/files/api/files-api';
import { createPayment, createExpense } from '@/features/finance/api/finance-api';
import { addCustomLine } from '@/features/project-pricing/api/project-services-api';
import { reorderProjectStages, applyWorkflowTemplate } from '@/features/project-workflow/api/project-stages-api';
import { createProject } from '@/features/projects/api/projects-api';
import { createSession } from '@/features/sessions/api/sessions-api';
import { createWorkflowTemplate } from '@/features/workflow-templates/api/workflow-templates-api';
import { apiArguments as briefSchemas } from '@/features/briefs/schemas/api.schema';
import { apiArguments as financeSchemas } from '@/features/finance/schemas/api.schema';

vi.mock('@/lib/domain-client', async () => {
  const { buildLegacyDomainMock } = await import('@test/legacy-domain-mock');
  const { supabase } = await import('@test/legacy-db-fixture');
  return buildLegacyDomainMock(supabase);
});

vi.mock('@test/legacy-db-fixture', () => ({ supabase: { from: vi.fn(), rpc: vi.fn() } }));

describe('external domain API request boundaries', () => {
  beforeEach(() => vi.clearAllMocks());
  const invalid: [string, () => Promise<unknown>][] = [
    ['public brief non-JSON answers', () => submitPublicBriefRpc('token', { value: () => true })],
    ['brief field enum', () => createBriefField({ section_id: 's', label: 'x', field_type: 'bad' } as never)],
    ['nested package item', () => createPackage({ workspace_id: 'w', name: 'package', items: [{ label: 'item', quantity: 0, unit_price: 100 }] })],
    ['contact name', () => createContact({ workspace_id: 'w', client_id: 'c', name: '' })],
    ['dashboard ID', () => fetchWorkspaceDashboardData('')],
    ['delivery status', () => updateDeliverableStatus('w', 'p', 'd', 'bad' as never)],
    ['unsafe file URL update without provider', () => updateFileReference('file', { url_or_path: 'data:text/html,fixture' })],
    ['unsafe external file URL', () => createFileReference({ workspace_id: 'w', project_id: 'p', provider: 'external_url', display_name: 'file', url_or_path: 'data:text/html,fixture' })],
    ['file provider', () => createFileReference({ workspace_id: 'w', project_id: 'p', provider: 'bad', display_name: 'file', url_or_path: 'path' } as never)],
    ['payment amount', () => createPayment({ workspace_id: 'w', project_id: 'p', type: 'dp', amount: 0, due_date: '2026-12-01' })],
    ['expense amount', () => createExpense({ workspace_id: 'w', project_id: 'p', label: 'expense', amount: -1, date: '2026-12-01' })],
    ['pricing quantity', () => addCustomLine({ workspace_id: 'w', project_id: 'p', label: 'service', quantity: NaN, unit_price: 100 })],
    ['workflow mode', () => applyWorkflowTemplate('p', 't', 'bad' as never)],
    ['nested workflow position', () => reorderProjectStages('w', 'p', [{ id: 's', position: 'bad' }] as never)],
    ['project status', () => createProject({ workspace_id: 'w', client_id: 'c', title: 'project', status: 'bad' } as never)],
    ['calendar validity', () => createSession({ workspace_id: 'w', project_id: 'p', type: 'shoot', title: 'session', date: '2026-02-30' })],
    ['nested workflow template', () => createWorkflowTemplate({ workspace_id: 'w', name: 'template', stages: [{ position: 1 }] } as never)],
  ];
  it.each(invalid)('rejects %s without a query or RPC', async (_label, invoke) => {
    await expect(invoke()).rejects.toBeInstanceOf(ZodError);
    expect(supabase.from).not.toHaveBeenCalled();
    expect(supabase.rpc).not.toHaveBeenCalled();
  });
  it('accepts valid dynamic answers and leap-day payment dates', () => {
    expect(briefSchemas.submitPublicBriefRpc.safeParse(['token', { fields: [null, true, { field: 3 }] }]).success).toBe(true);
    expect(financeSchemas.createPayment.safeParse([{ workspace_id: 'w', project_id: 'p', type: 'dp', amount: 100, due_date: '2028-02-29' }]).success).toBe(true);
  });
});
