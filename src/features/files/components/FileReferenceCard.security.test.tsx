import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FileReferenceCard } from './FileReferenceCard';
import type { FileReference } from '../types';

function fixture(url_or_path: string): FileReference {
  return { id: 'fixture', workspace_id: 'workspace', project_id: 'project', deliverable_id: null,
    revision_id: null, provider: 'external_url', display_name: 'Fixture attachment', url_or_path,
    mime_type: null, size_bytes: null, is_client_visible: true, notes: null, created_at: '2026-12-25T00:00:00Z',
    updated_at: '2026-12-25T00:00:00Z' };
}

describe('untrusted stored attachment links', () => {
  it.each(['data:text/html,fixture', 'ftp://fixture.example/path', '//fixture.example/path'])('does not render an unsupported scheme as an actionable link: %s', (value) => {
    render(<FileReferenceCard file={fixture(value)} onDelete={() => undefined} />);
    expect(screen.queryByRole('link', { name: /open link/i })).not.toBeInTheDocument();
    expect(screen.getByText('Fixture attachment')).toBeInTheDocument();
  });
  it('preserves real HTTPS links', () => {
    render(<FileReferenceCard file={fixture('https://fixture.example/path')} onDelete={() => undefined} />);
    expect(screen.getByRole('link', { name: /open link/i })).toHaveAttribute('href', 'https://fixture.example/path');
  });
});
