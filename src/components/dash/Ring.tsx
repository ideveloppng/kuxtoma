import Link from 'next/link';

interface RingProps {
  title: string;
  /** What the middle says, for example "86%" and "in stock". */
  value: string;
  caption: string;
  /** Beside a long list: a bigger ring with its numbers underneath. */
  tall?: boolean;
  parts: { label: string; value: number; color: string; href?: string; text?: string }[];
}

const R = 42;
const LENGTH = 2 * Math.PI * R;

/** A ring split into parts, with the numbers listed beside it. */
export default function Ring({ title, value, caption, tall = false, parts }: RingProps) {
  const total = parts.reduce((sum, p) => sum + p.value, 0) || 1;
  let start = 0;
  return (
    <section className={`kd-card kd-ring ${tall ? 'is-tall' : ''}`}>
      <h2>{title}</h2>
      <div>
        <figure>
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r={R} className="kd-ring-track" />
            {parts.filter((p) => p.value > 0).map((p) => {
              const size = (p.value / total) * LENGTH;
              const gap = size < LENGTH && size > 4 ? 2.5 : 0;
              const arc = <circle key={p.label} cx="50" cy="50" r={R} stroke={p.color} strokeDasharray={`${size - gap} ${LENGTH - size + gap}`} strokeDashoffset={-start} />;
              start += size;
              return arc;
            })}
          </svg>
          <figcaption><b>{value}</b>{caption}</figcaption>
        </figure>
        <ul>
          {parts.map((p) => {
            const row = <><i style={{ background: p.color }} />{p.label}<b>{p.text ?? p.value}</b></>;
            return <li key={p.label}>{p.href ? <Link href={p.href}>{row}</Link> : <span>{row}</span>}</li>;
          })}
        </ul>
      </div>
    </section>
  );
}
