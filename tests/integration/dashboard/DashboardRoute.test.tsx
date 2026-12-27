import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router';
import { DashboardRoute } from '@/app/routes/dashboard/DashboardRoute';
import { supabase } from '@test/legacy-db-fixture';
import { useWorkspace, useAuth } from '@/lib/auth';

vi.mock('@/lib/domain-client', async () => {
  const { buildLegacyDomainMock } = await import('@test/legacy-domain-mock');
  const { supabase } = await import('@test/legacy-db-fixture');
  return buildLegacyDomainMock(supabase);
});

vi.mock('@test/legacy-db-fixture', () => ({
  supabase: {
    from: vi.fn(),
  },
}));

vi.mock('@/lib/auth', () => ({
  useWorkspace: vi.fn(),
  useAuth: vi.fn(),
}));

const mockActiveProjects = [
  {
    id: 'proj-1',
    workspace_id: 'ws-123',
    client_id: 'cli-1',
    title: 'Sarah & Dave Wedding',
    project_number: 'PRJ-2026-001',
    status: 'active',
    currency: 'IDR',
    client: { display_name: 'Sarah Jenkins' },
  },
];

function createMockQueryBuilder(data: unknown = null, error: unknown = null) {
  const builder = {
    select: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    then: (resolve: (val: { data: unknown; error: unknown }) => unknown) =>
      Promise.resolve({ data, error }).then(resolve),
  };
  return builder;
}

describe('DashboardRoute (DASH-REQ-001 / DASH-REQ-002 / DASH-REQ-003 / DASH-REQ-004)', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    vi.mocked(useWorkspace).mockReturnValue({
      workspaceId: 'ws-123',
      currentWorkspace: { id: 'ws-123', name: 'Lumina Studio' },
    } as never);

    vi.mocked(useAuth).mockReturnValue({
      user: { email: 'operator@lumina.app', user_metadata: { full_name: 'Alex Creator' } },
    } as never);
  });

  function renderDashboard() {
    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/" element={<DashboardRoute />} />
            <Route path="/projects/new" element={<div>Create Project Page</div>} />
            <Route path="/clients/new" element={<div>Create Client Page</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );
  }

  it('renders dashboard with greetings, metrics, attention panel, today agenda, and active projects', async () => {
    const queriedTables: string[] = [];

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      queriedTables.push(table);
      if (table === 'projects') {
        return createMockQueryBuilder(mockActiveProjects) as never;
      }
      if (table === 'project_services') {
        return createMockQueryBuilder([
          {
            id: 'ps-1',
            project_id: 'proj-1',
            unit_price: 10000000,
            quantity: 1,
            subtotal: 10000000,
            adjustment_amount: 0,
          },
        ]) as never;
      }
      if (table === 'payments') {
        return createMockQueryBuilder([
          { id: 'pay-1', project_id: 'proj-1', amount: 2000000, status: 'paid' },
        ]) as never;
      }
      if (table === 'tasks') {
        return createMockQueryBuilder([
          {
            id: 'task-1',
            project_id: 'proj-1',
            title: 'Color grading pass',
            status: 'open',
            due_date: new Date().toISOString().split('T')[0],
          },
        ]) as never;
      }
      return createMockQueryBuilder([]) as never;
    });

    renderDashboard();

    expect(await screen.findByRole('heading', { name: /Overview/i, level: 1 })).toBeInTheDocument();
    expect(await screen.findByTestId('workspace-metrics-grid')).toBeInTheDocument();
    expect(await screen.findByTestId('needs-attention-panel')).toBeInTheDocument();
    expect(await screen.findByTestId('today-agenda-panel')).toBeInTheDocument();
    expect(await screen.findByTestId('active-projects-panel')).toBeInTheDocument();
    expect(await screen.findByTestId('upcoming-sessions-panel')).toBeInTheDocument();
    expect(screen.getByText('Sarah & Dave Wedding')).toBeInTheDocument();

    // Verify canonical table 'tasks' is queried (and NOT 'project_tasks')
    expect(queriedTables).toContain('tasks');
    expect(queriedTables).not.toContain('project_tasks');
    expect(queriedTables).toContain('project_services');
  });

  it('renders neutral attention text when attention items count is zero', async () => {
    vi.mocked(supabase.from).mockReturnValue(createMockQueryBuilder([]) as never);

    renderDashboard();

    expect(await screen.findByRole('heading', { name: /Overview/i, level: 1 })).toBeInTheDocument();
    expect(await screen.findByText('No items require attention')).toBeInTheDocument();
  });
  it('never presents zero metrics or no attention when a dependent query fails', async () => {
    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'projects') return createMockQueryBuilder(mockActiveProjects) as never;
      if (table === 'payments')
        return createMockQueryBuilder(null, { message: 'Payment data unavailable' }) as never;
      return createMockQueryBuilder([]) as never;
    });
    renderDashboard();
    expect(await screen.findByTestId('dashboard-error')).toBeInTheDocument();
    expect(screen.queryByTestId('workspace-metrics-grid')).not.toBeInTheDocument();
    expect(screen.queryByText('No items require attention')).not.toBeInTheDocument();
  });
});
