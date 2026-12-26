interface ProgressBarProps {
  value: number;
  max: number;
  tone?: 'gold' | 'green';
  label?: string;
  className?: string;
}

export function ProgressBar({
  value,
  max,
  tone = 'gold',
  label,
  className = '',
}: ProgressBarProps) {
  const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
  const fillClass =
    tone === 'green'
      ? 'bg-gradient-to-r from-emeraldQuest-600 to-emeraldQuest-400'
      : 'bg-gradient-to-r from-gold-500 to-gold-300';

  return (
    <div
      className={`h-3 w-full overflow-hidden rounded-full border border-night-600 bg-night-950/90 p-[2px] ${className}`}
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-label={label}
    >
      <div
        className={`h-full rounded-full transition-all duration-300 ${fillClass}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
