import Image from 'next/image';
import { IconArrowLeft } from '../vendor/icons';

interface ViewHeadProps {
  /** Where the arrow goes back to, and what to call it. */
  back: string;
  onBack: () => void;
  eyebrow?: string;
  title: string;
  sub?: React.ReactNode;
  picture?: string;
  cover?: string;
  tags?: React.ReactNode;
  /** The figure that matters most, such as an order total. */
  amount?: { label: string; value: string };
  /** Buttons. */
  children?: React.ReactNode;
}

/** Top of every page that shows one thing: an order, a customer, a return, a store. */
export function ViewHead({ back, onBack, eyebrow, title, sub, picture, cover, tags, amount, children }: ViewHeadProps) {
  return (
    <>
      <button type="button" onClick={onBack} className="kd-crumb"><IconArrowLeft size={18} /> {back}</button>
      <section className="kd-view">
        {cover && <div className="kd-cover"><Image src={cover} alt="" fill sizes="(min-width: 80rem) 80rem, 100vw" /></div>}
        <div className="kd-view-main">
          <i>{picture ? <Image src={picture} alt="" fill sizes="72px" /> : title.split(' ').map((w) => w[0]).slice(0, 2).join('')}</i>
          <div>
            {eyebrow && <p>{eyebrow}</p>}
            <h1 className="kd-title">{title}</h1>
            {sub && <p>{sub}</p>}
          </div>
          <div className="kd-view-side">
            {amount && <p><span>{amount.label}</span><b>{amount.value}</b></p>}
            {tags && <div>{tags}</div>}
          </div>
        </div>
        {children && <div className="kd-actions">{children}</div>}
      </section>
    </>
  );
}

export type Fact = [name: string, value: React.ReactNode];

/** Name on the left, value on the right. Empty values are left out. */
export function Facts({ title, rows, children }: { title: string; rows: Fact[]; children?: React.ReactNode }) {
  return (
    <section className="kd-card">
      <div className="kd-card-head"><h2>{title}</h2></div>
      <dl className="kd-list">
        {rows.filter(([, value]) => value !== undefined && value !== null && value !== '').map(([name, value]) => (
          <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      {children}
    </section>
  );
}

interface StepsProps {
  title: string;
  steps: { id: string; label: string }[];
  current: string;
  busy: boolean;
  onPick: (id: string) => void;
  children?: React.ReactNode;
}

/** How far an order has come. Tapping a step moves the order there. */
export function Steps({ title, steps, current, busy, onPick, children }: StepsProps) {
  const at = steps.findIndex((s) => s.id === current);
  return (
    <section className="kd-card kd-progress">
      <div className="kd-card-head"><h2>{title}</h2></div>
      <ol style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((step, i) => (
          <li key={step.id} className={i < at ? 'is-done' : i === at ? 'is-now' : ''}>
            <button type="button" disabled={busy || i === at} aria-current={i === at ? 'step' : undefined} onClick={() => onPick(step.id)}>
              <i>{i < at ? '✓' : i + 1}</i>
              <span>{step.label}</span>
            </button>
          </li>
        ))}
      </ol>
      {children && <div className="kd-actions">{children}</div>}
    </section>
  );
}

export function MailButton({ email, subject }: { email: string; subject?: string }) {
  return <a href={`mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`} className="btn btn-secondary btn-md"><span className="btn-label">Email</span></a>;
}

export function CallButton({ phone }: { phone?: string }) {
  return phone ? <a href={`tel:${phone.replace(/\s/g, '')}`} className="btn btn-secondary btn-md"><span className="btn-label">Call</span></a> : null;
}

