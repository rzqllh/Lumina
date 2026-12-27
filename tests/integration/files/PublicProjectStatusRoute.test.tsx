import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router';
import { PublicProjectStatusRoute } from '@/app/routes/portal/PublicProjectStatusRoute';
import { supabase } from '@test/legacy-db-fixture';
import type { PublicStatusPortalData } from '@/features/files/types';

vi.mock('@/lib/domain-client', async () => {
  const { buildLegacyDomainMock } = await import('@test/legacy-domain-mock');
  const { supabase } = await import('@test/legacy-db-fixture');
  return buildLegacyDomainMock(supabase);
});

vi.mock('@test/legacy-db-fixture', () => ({
  supabase: {
    rpc: vi.fn(),
  },
}));

const mockPortalData: PublicStatusPortalData = {
  items: [
    {kind:'file',id:'file-1',label:'Raw gallery',href:'https://example.test/shared/raw'},
    {kind:'stage',id:'stage-1',label:'Editing',status:'active'},
  ],
};

describe('PublicProjectStatusRoute (PORTAL-REQ-003 / INV-004)', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
  });

  function renderStatusPortal() {
    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/share/tok-valid-status-123']}>
          <Routes>
            <Route path="/share/:token" element={<PublicProjectStatusRoute />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );
  }

  it('shows only selected shared items with safe external navigation and no project metadata',async()=>{
    vi.mocked(supabase.rpc).mockResolvedValue({data:mockPortalData,error:null} as never);
    renderStatusPortal();
    expect(await screen.findByText('Raw gallery')).toBeInTheDocument();
    expect(screen.getByText('Editing')).toBeInTheDocument();
    const link=screen.getByTestId('public-file-download-file-1');
    expect(link).toHaveAttribute('href','https://example.test/shared/raw');
    expect(link).toHaveAttribute('rel','noopener noreferrer');
    expect(screen.queryByText('Studio 4, Jakarta Selatan')).not.toBeInTheDocument();
    expect(screen.queryByText(/Payment Milestone/i)).not.toBeInTheDocument();
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content','noindex,nofollow');
  });

  it('does not navigate to an unsafe persisted URL',async()=>{
    vi.mocked(supabase.rpc).mockResolvedValue({data:{items:[{kind:'file',id:'bad',label:'Rejected file',href:'javascript:void(0)'}]},error:null} as never);
    renderStatusPortal();
    expect(await screen.findByText('Rejected file')).toBeInTheDocument();
    expect(screen.getByText('Open file').closest('span')).toHaveAttribute('aria-disabled','true');
    expect(screen.queryByRole('link',{name:'Open file'})).not.toBeInTheDocument();
  });

  it('displays revoked/expired error screen when token is invalid or revoked', async () => {
    vi.mocked(supabase.rpc).mockResolvedValue({
      data: null,
      error: { message: 'Invalid, expired, or revoked project status link' },
    } as never);

    renderStatusPortal();

    expect(await screen.findByText('Link unavailable')).toBeInTheDocument();
  });
});
