import Link from 'next/link';

export interface Stat {
  label: string;
  value: React.ReactNode;
  sub?: string;
  icon?: React.ReactNode;
  tone?: 'violet' | 'blue' | 'amber' | 'green';
  /** Makes the whole card a link. */
  href?: string;
}

/** The row of headline numbers at the top of a dashboard page. `lead` paints the first one violet. */
export default function Stats({ items, lead = false }: { items: Stat[]; lead?: boolean }) {
  return (
    <dl className={`kd-stats ${lead ? 'has-lead' : ''}`} data-count={items.length}>
      {items.map((item) => (
        <div key={item.label} className={item.icon ? `has-icon is-${item.tone ?? 'violet'}` : undefined}>
          <dt>
            {item.icon && <i>{item.icon}</i>}
            {item.href ? <Link href={item.href}>{item.label}</Link> : item.label}
          </dt>
          <dd>{item.value}</dd>
          {item.sub && <dd className="kd-stat-sub">{item.sub}</dd>}
        </div>
      ))}
    </dl>
  );
}
