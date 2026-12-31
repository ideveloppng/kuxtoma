import Link from 'next/link';
import { IconChevronRight } from '../vendor/icons';

export interface HeroTile {
  href: string;
  icon: React.ReactNode;
  title: string;
  sub: string;
  /** Colours the icon when something needs doing. */
  tone?: 'low' | 'out' | 'todo';
}

interface HeroProps {
  eyebrow: string;
  /** Quiet first sentence, then the one that matters. */
  lead: string;
  strong: string;
  tiles: HeroTile[];
  action?: React.ReactNode;
}

/** The glowing banner at the top of each home page: what happened, and what needs a tap. */
export default function Hero({ eyebrow, lead, strong, tiles, action }: HeroProps) {
  return (
    <section className="kd-hero" aria-label={eyebrow}>
      <div className="kd-hero-top">
        <div>
          <p>{eyebrow}</p>
          <h2>{lead} <b>{strong}</b></h2>
        </div>
        {action}
      </div>
      <div className="kd-tiles">
        {tiles.map((tile) => (
          <Link key={tile.title} href={tile.href}>
            <i className={tile.tone ? `is-${tile.tone}` : ''}>{tile.icon}</i>
            <span><b>{tile.title}</b><small>{tile.sub}</small></span>
            <IconChevronRight size={18} />
          </Link>
        ))}
      </div>
    </section>
  );
}
