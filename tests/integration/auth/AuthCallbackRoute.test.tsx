import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router';
import { AuthProvider, WorkspaceProvider, useAuth } from '@/lib/auth';
import { AuthCallbackRoute } from '@/app/routes/auth/AuthCallbackRoute';

class TestBroadcastChannel {
  static instances = new Set<TestBroadcastChannel>();
  static messages = 0;
  onmessage: ((event: MessageEvent) => void) | null = null;
  constructor(readonly name: string) { TestBroadcastChannel.instances.add(this); }
  postMessage(data: unknown) {
    TestBroadcastChannel.messages++;
    for (const receiver of TestBroadcastChannel.instances) {
      if (receiver !== this && receiver.name === this.name) {
        queueMicrotask(() => receiver.onmessage?.(new MessageEvent('message', { data })));
      }
    }
  }
  close() { TestBroadcastChannel.instances.delete(this); this.onmessage = null; }
}

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
function Account() {
  const { user, status } = useAuth();
  return <output data-testid="tab-a-account">{status === 'authenticated' ? user?.id : status}</output>;
}

afterEach(() => {
  TestBroadcastChannel.instances.clear();
  TestBroadcastChannel.messages = 0;
  vi.unstubAllGlobals();
});

describe('OAuth callback across tabs', () => {
  it('announces an authenticated callback once and removes the previous account cache from an open tab', async () => {
    vi.stubGlobal('BroadcastChannel', TestBroadcastChannel);
    let currentUser = 'account-a';
    const fetchMock = vi.fn(async (path: string) => {
      if (path === '/api/auth/session') {
        return Response.json({ data: {
          user: { id: currentUser, email: currentUser + '@example.invalid', user_metadata: {} },
          expiresAt: '2030-01-01T00:00:00.000Z',
        } });
      }
      if (path === '/api/auth/workspace') {
        return Response.json({ data: { id: 'workspace-' + currentUser, name: 'Studio', role: 'owner' } });
      }
      throw new Error('Unexpected request: ' + path);
    });
    vi.stubGlobal('fetch', fetchMock);
    const firstTab = newClient();
    const oldTab = render(<QueryClientProvider client={firstTab}><AuthProvider><Account /></AuthProvider></QueryClientProvider>);
    await waitFor(() => expect(screen.getByTestId('tab-a-account')).toHaveTextContent('account-a'));
    firstTab.setQueryData(['account-private', 'account-a'], 'private-old-account-data');

    currentUser = 'account-b'; // browser cookie changed by successful server OAuth callback
    const secondTab = newClient();
    const callbackTab = render(
      <QueryClientProvider client={secondTab}>
        <AuthProvider><WorkspaceProvider>
          <MemoryRouter initialEntries={['/auth/callback?returnTo=%2Fprojects']}>
            <Routes>
              <Route path="/auth/callback" element={<AuthCallbackRoute />} />
              <Route path="/projects" element={<div>New account workspace</div>} />
            </Routes>
          </MemoryRouter>
        </WorkspaceProvider></AuthProvider>
      </QueryClientProvider>
    );
    expect(await screen.findByText('New account workspace')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('tab-a-account')).toHaveTextContent('account-b'));
    expect(firstTab.getQueryData(['account-private', 'account-a'])).toBeUndefined();
    expect(TestBroadcastChannel.messages).toBe(1);
    callbackTab.unmount();
    oldTab.unmount();
    firstTab.clear();
    secondTab.clear();
  });
});
