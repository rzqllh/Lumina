import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route, Link } from 'react-router';
import { PublicBriefIntakeRoute } from '@/app/routes/briefs/PublicBriefIntakeRoute';
import { supabase } from '@test/legacy-db-fixture';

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

const mockIntakeData = {
  project_title: 'Bali Destination Wedding',
  client_name: 'Sophia & Alexander',
  brief_title: 'Wedding Production Questionnaire',
  sections: [
    {
      id: 'sec-1',
      label: 'Creative Preferences',
      instruction_text: 'Please share your vision and shot preferences',
      position: 0,
      fields: [
        {
          id: 'f-1',
          field_type: 'short_text',
          label: 'Primary Color Palette',
          helper_text: 'e.g., Terracotta & Sage',
          is_required: true,
          visibility: 'client_must_fill',
          value: null,
          position: 0,
        },
        {
          id: 'f-2',
          field_type: 'checkbox',
          label: 'Drone coverage requested',
          helper_text: null,
          is_required: false,
          visibility: 'client_can_fill',
          value: false,
          position: 1,
        },
      ],
    },
  ],
};

describe('PublicBriefIntakeRoute (BRIEF-REQ-004 / INV-003 / INV-004)', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
  });

  function renderPublicIntake() {
    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/brief/valid-token-123']}>
          <nav><Link to="/brief/valid-token-123">First brief</Link><Link to="/brief/other-token">Second brief</Link><Link to="/away">Leave brief</Link></nav>
          <Routes>
            <Route path="/brief/:token" element={<PublicBriefIntakeRoute />} />
            <Route path="/away" element={<h1>Away</h1>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );
  }

  it('isolates answers and submission state when changing links in the same tab', async () => {
    vi.mocked(supabase.rpc).mockImplementation((func: string, params: { p_token?: string }) => {
      if (func === 'get_public_brief_intake') {
        return Promise.resolve({ data: params.p_token === 'other-token' ? { ...mockIntakeData, project_title: 'Second wedding', client_name: 'Second client' } : mockIntakeData, error: null }) as never;
      }
      return Promise.resolve({ data: { success: true, submission_id: 'sub-1' }, error: null }) as never;
    });
    renderPublicIntake();
    await screen.findByText('Bali Destination Wedding');
    fireEvent.change(screen.getByTestId('brief-input-f-1'), { target: { value: 'First private answer' } });
    fireEvent.click(screen.getByText('Second brief'));
    await screen.findByText('Second wedding');
    expect(screen.getByTestId('brief-input-f-1')).toHaveValue('');
    fireEvent.change(screen.getByTestId('brief-input-f-1'), { target: { value: 'Second private answer' } });
    fireEvent.click(screen.getByTestId('submit-public-intake-btn'));
    await screen.findByTestId('brief-submission-success');
    fireEvent.click(screen.getByText('First brief'));
    await screen.findByText('Bali Destination Wedding');
    expect(screen.queryByTestId('brief-submission-success')).not.toBeInTheDocument();
    expect(screen.getByTestId('brief-input-f-1')).toHaveValue('');
  });

  it('does not display retained brief data when revisiting a revoked link', async () => {
    let revoked = false;
    vi.mocked(supabase.rpc).mockImplementation(() => Promise.resolve(revoked
      ? { data: null, error: { message: 'Link revoked' } }
      : { data: mockIntakeData, error: null }) as never);
    renderPublicIntake();
    await screen.findByText('Bali Destination Wedding');
    fireEvent.click(screen.getByText('Leave brief'));
    await screen.findByText('Away');
    revoked = true;
    fireEvent.click(screen.getByText('First brief'));
    expect(screen.queryByText('Bali Destination Wedding')).not.toBeInTheDocument();
    await screen.findByText('Invalid or Expired Link');
    expect(screen.queryByTestId('brief-input-f-1')).not.toBeInTheDocument();
  });

  it('renders projected client questionnaire fields and validates required input', async () => {
    vi.mocked(supabase.rpc).mockImplementation((func: string) => {
      if (func === 'get_public_brief_intake') {
        return Promise.resolve({ data: mockIntakeData, error: null }) as never;
      }
      return Promise.resolve({ data: null, error: null }) as never;
    });

    renderPublicIntake();

    expect(await screen.findByText('Bali Destination Wedding')).toBeInTheDocument();
    expect(screen.getByText('Creative Preferences')).toBeInTheDocument();
    expect(screen.getByText('Primary Color Palette')).toBeInTheDocument();

    // Attempt submit with required question empty
    const submitBtn = screen.getByTestId('submit-public-intake-btn');
    fireEvent.click(submitBtn);

    expect(await screen.findByTestId('intake-validation-error')).toHaveTextContent(
      'Please answer required question: "Primary Color Palette"'
    );
  });

  it('submits valid questionnaire responses and shows confirmation screen', async () => {
    vi.mocked(supabase.rpc).mockImplementation((func: string) => {
      if (func === 'get_public_brief_intake') {
        return Promise.resolve({ data: mockIntakeData, error: null }) as never;
      }
      if (func === 'submit_public_brief') {
        return Promise.resolve({
          data: { success: true, submission_id: 'sub-1', submitted_at: '2026-08-14T12:00:00Z' },
          error: null,
        }) as never;
      }
      return Promise.resolve({ data: null, error: null }) as never;
    });

    renderPublicIntake();

    expect(await screen.findByText('Bali Destination Wedding')).toBeInTheDocument();

    const textInput = screen.getByTestId('brief-input-f-1');
    fireEvent.change(textInput, { target: { value: 'Champagne & Olive Green' } });

    const submitBtn = screen.getByTestId('submit-public-intake-btn');
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(supabase.rpc).toHaveBeenCalledWith('submit_public_brief', {
        p_token: 'valid-token-123',
        p_answers: {
          'f-1': 'Champagne & Olive Green',
          'f-2': false,
        },
      });
    });

    expect(await screen.findByTestId('brief-submission-success')).toBeInTheDocument();
    expect(screen.getByText(/Thank You, Sophia & Alexander!/i)).toBeInTheDocument();
  });
});
