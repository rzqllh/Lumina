import { cn } from '@/lib/utils';

export interface MetricTileProps {
  label: string;
  value: string;
  attention?: boolean;
  testId?: string;
  className?: string;
}

export function MetricTile({ label, value, attention, testId, className }: MetricTileProps) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-2 p-4 max-[359px]:flex-row max-[359px]:items-baseline max-[359px]:justify-between sm:p-5', className)}>
      <span className="text-sm font-medium text-text-secondary">{label}</span>
      <p
        data-testid={testId}
        title={value}
        className={cn(
          'min-w-0 text-[clamp(1.125rem,2vw,1.75rem)] leading-tight font-medium tabular-nums break-words max-[359px]:text-right',
          attention ? 'text-status-warning-text' : 'text-text-primary'
        )}
      >
        {value}
      </p>
    </div>
  );
}
