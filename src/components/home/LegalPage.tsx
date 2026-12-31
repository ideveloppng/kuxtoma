import Link from 'next/link';
import SiteFrame from './SiteFrame';

interface Section {
  title: string;
  body?: string | string[];
  cards?: { name: string; required: boolean; examples: string[]; desc: string }[];
}

interface LegalPageProps {
  here: string;
  title: string;
  effective: string;
  updated: string;
  intro?: string;
  sections: Section[];
  email: string;
  links: [string, string][];
}

const anchor = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Long reading pages: the contents list stays beside the text on large screens and folds away on phones. */
export default function LegalPage({ here, title, effective, updated, intro, sections, email, links }: LegalPageProps) {
  const contents = <ul>{sections.map((s) => <li key={s.title}><a href={`#s-${anchor(s.title)}`}>{s.title}</a></li>)}</ul>;

  return (
    <SiteFrame here={here} partner={here.startsWith('/partners')}>
      <section className="k-night k-top">
        <div className="k-wrap">
          <h1 className="k-h1">{title}</h1>
          <p className="k-lede">Effective {effective}. Last updated {updated}.</p>
        </div>
      </section>
      <div className="k-wrap k-legal">
        <nav aria-label="On this page" className="k-legal-side"><p>On this page</p>{contents}</nav>
        <details className="k-legal-fold"><summary>On this page<i aria-hidden="true" /></summary>{contents}</details>
        <article>
          {intro && <p className="k-legal-intro">{intro}</p>}
          {sections.map((s) => (
            <section key={s.title} id={`s-${anchor(s.title)}`}>
              <h2 className="k-h3">{s.title}</h2>
              {s.body && [s.body].flat().map((p) => <p key={p.slice(0, 60)}>{p}</p>)}
              {s.cards && (
                <div className="k-cookies">
                  {s.cards.map((c) => (
                    <div key={c.name}>
                      <h3>{c.name} <span className={c.required ? 'is-on' : ''}>{c.required ? 'Required' : 'Optional'}</span></h3>
                      <p>{c.desc}</p>
                      <ul>{c.examples.map((e) => <li key={e}><code>{e}</code></li>)}</ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
          <div className="k-legal-end">
            <p>Questions? Email <a href={`mailto:${email}`}>{email}</a></p>
            <p>{links.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}</p>
          </div>
        </article>
      </div>
    </SiteFrame>
  );
}
