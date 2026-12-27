import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { PublicOnlyRoute } from '@/components/auth/PublicOnlyRoute';

vi.mock('@/lib/auth', () => ({ useAuth: () => ({ status: 'authenticated' }) }));

describe('authenticated return destination', () => {
  it.each(['/\\evil.example', '/\t/evil.example', '/\n/evil.example', '/a/..//evil.example', '/login'])('falls back to the dashboard for %s', async destination => {
    render(<MemoryRouter initialEntries={['/login?returnTo=' + encodeURIComponent(destination)]}>
      <Routes>
        <Route path="/login" element={<PublicOnlyRoute><p>Login page</p></PublicOnlyRoute>} />
        <Route path="/" element={<p>Dashboard</p>} />
        <Route path="*" element={<p>Unexpected destination</p>} />
      </Routes>
    </MemoryRouter>);
    expect(await screen.findByText('Dashboard')).toBeInTheDocument();
  });
  it('preserves a valid local project route', async () => {
    render(<MemoryRouter initialEntries={['/login?returnTo=%2Fprojects%3Ftab%3Dfiles']}>
      <Routes>
        <Route path="/login" element={<PublicOnlyRoute><p>Login page</p></PublicOnlyRoute>} />
        <Route path="/" element={<p>Dashboard</p>} />
        <Route path="/projects" element={<p>Projects</p>} />
      </Routes>
    </MemoryRouter>);
    expect(await screen.findByText('Projects')).toBeInTheDocument();
  });
});
