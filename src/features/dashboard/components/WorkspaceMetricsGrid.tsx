import React from 'react';
import { formatMoney } from '@/lib/money';
import { MetricTile } from '@/components/ui/metric-tile';
import type { WorkspaceSummaryMetrics } from '../types';

/**
 * DASH-004 — WorkspaceMetricsGrid
 * Uses existing metrics only. No new analytics or fabricated data.
 * Canonical fields: activeProjectsCount, unpaidReceivablesTotal,
 *   receivedRevenueTotal, sessionsScheduledThisMonth.
 * Improve: hierarchy, numeric typography, compactness, semantic accent.
 */

interface WorkspaceMetricsGridProps {
  metrics: WorkspaceSummaryMetrics;
  currency?: string;
  isLoading?: boolean;
}

export const WorkspaceMetricsGrid: React.FC<WorkspaceMetricsGridProps> = ({
  metrics,
  currency = 'IDR',
  isLoading = false,
}) => {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 max-[359px]:grid-cols-1 xl:grid-cols-4 gap-px rounded-xl overflow-hidden bg-border-subtle border border-border-subtle">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-24 max-[359px]:h-16 bg-surface-muted animate-pulse"
          />
        ))}
      </div>
    );
  }

  const {
    activeProjectsCount,
    unpaidReceivablesTotal,
    receivedRevenueTotal,
    sessionsScheduledThisMonth,
  } = metrics;

  const tiles = [
    {
      label: 'Projects in pipeline',
      value: String(activeProjectsCount),
      attention: false,
      testId: 'metric-active-projects',
    },
    {
      label: 'Pipeline receivables',
      value: formatMoney(unpaidReceivablesTotal, currency),
      attention: unpaidReceivablesTotal > 0,
      testId: 'metric-unpaid-receivables',
    },
    {
      label: 'Pipeline payments received',
      value: formatMoney(receivedRevenueTotal, currency),
      attention: false,
      testId: 'metric-received-revenue',
    },
    {
      label: 'Pipeline sessions this month',
      value: String(sessionsScheduledThisMonth),
      attention: false,
      testId: 'metric-monthly-shoots',
    },
  ];

  return (
    <div data-testid="workspace-metrics-grid" className="grid grid-cols-2 max-[359px]:grid-cols-1 xl:grid-cols-4 gap-px rounded-xl overflow-hidden bg-border-subtle border border-border-subtle">
      {tiles.map((tile) => (
        <MetricTile
          key={tile.testId}
          label={tile.label}
          value={tile.value}
          attention={tile.attention}
          testId={tile.testId}
          className="bg-surface"
        />
      ))}
    </div>
  );
};
