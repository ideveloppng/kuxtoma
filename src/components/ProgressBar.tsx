type Tone = 'accent' | 'success' | 'warning';

const FILL: Record<Tone, string> = { accent: 'bg-accent', success: 'bg-success', warning: 'bg-warning' };

/** 6px pill track with an animated fill. Use tone="warning" for goals and anything time-sensitive. */
export function ProgressBar({ value, max = 100, tone = 'success', label }: { value: number; max?: number; tone?: Tone; label: string }) {
  const pct = Math.max(0, Math.min(100, max === 0 ? 0 : (value / max) * 100));
  return (
    <div
      className="progress-track ui-round"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
    >
      <div className={`progress-fill ${FILL[tone]}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Segmented bar for multi-step flows: "Step 2 of 5, Title". */
export function StepProgress({ current, total, title }: { current: number; total: number; title: string }) {
  return (
    <div>
      <div className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: total }).map((_, i) => (
          <div key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i < current ? 'bg-ink' : 'bg-hairline'}`} />
        ))}
      </div>
      <p className="mt-2 text-sm text-muted tnum" aria-live="polite">Step {current} of {total}, {title}</p>
    </div>
  );
}
