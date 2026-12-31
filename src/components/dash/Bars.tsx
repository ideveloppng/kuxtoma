interface BarsProps {
  title: string;
  /** The headline figure beside the title, already formatted. */
  total: string;
  /** Change on last month, in percent. */
  change?: number | null;
  data: { label: string; value: number; text: string }[];
}

const short = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

/** Six months of money as rounded bars. The last one is the current month. */
export default function Bars({ title, total, change, data }: BarsProps) {
  const best = Math.max(...data.map((d) => d.value), 1);
  return (
    <section className="kd-card kd-chart">
      <div className="kd-chart-head">
        <h2>{title}</h2>
        <p>
          <b>{total}</b>
          {change !== null && change !== undefined && (
            <span className={change >= 0 ? 'is-up' : 'is-down'}>{change >= 0 ? '+' : ''}{change.toFixed(0)}% on last month</span>
          )}
        </p>
      </div>
      <ul className="kd-bars">
        {data.map((d) => (
          <li key={d.label}>
            <small>{d.value > 0 ? short.format(d.value) : ''}</small>
            <i><em style={{ height: `${d.value > 0 ? Math.max((d.value / best) * 100, 14) : 0}%` }} /></i>
            <span>{d.label}</span>
            <span className="sr-only">{d.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
