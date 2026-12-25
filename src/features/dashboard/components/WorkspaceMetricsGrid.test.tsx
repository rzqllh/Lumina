import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WorkspaceMetricsGrid } from './WorkspaceMetricsGrid';

describe('Workspace overview metrics', () => {
  it('shows actual amounts, including large receivables, without shortening or fabricating trends', () => {
    render(<WorkspaceMetricsGrid metrics={{ activeProjectsCount: 3, unpaidReceivablesTotal: 123456789012, receivedRevenueTotal: 56789012, sessionsScheduledThisMonth: 6 }} />);
    expect(screen.getByTestId('metric-active-projects')).toHaveTextContent('3');
    expect(screen.getByTestId('metric-unpaid-receivables')).toHaveTextContent('Rp 123.456.789.012');
    expect(screen.getByTestId('metric-received-revenue')).toHaveTextContent('Rp 56.789.012');
    expect(screen.getByTestId('metric-monthly-shoots')).toHaveTextContent('6');
  });

  it('keeps zero receivables quiet and uses the same actual currency format', () => {
    render(<WorkspaceMetricsGrid currency="USD" metrics={{ activeProjectsCount: 0, unpaidReceivablesTotal: 0, receivedRevenueTotal: 0, sessionsScheduledThisMonth: 0 }} />);
    expect(screen.getByTestId('metric-unpaid-receivables')).toHaveTextContent('USD 0');
    expect(screen.getByTestId('metric-unpaid-receivables')).not.toHaveClass('text-status-warning-text');
  });
});
