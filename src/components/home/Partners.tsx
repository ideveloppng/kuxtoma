'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatNaira } from '../../lib/billingPeriods';

const RATE = 0.3;
const GROWTH = 8999;

export default function Partners() {
  const [vendors, setVendors] = useState(10);
  const max = 50;

  return (
    <section id="partners" className="k-section k-partners">
      <div className="k-wrap k-partners-grid">
        <div data-reveal>
          <h2 className="k-h2">Bring a vendor. Get 30%.</h2>
          <p className="k-lede">Share your link. When a vendor you refer pays for a plan, you earn a commission. It is free to join and there is no cap.</p>
          <ol>
            <li>Sign up free and get your code.</li>
            <li>Share your link with vendors.</li>
            <li>See each commission on your dashboard.</li>
            <li>Get paid to your bank after a 14 day hold.</li>
          </ol>
          <div className="k-actions">
            <Link href="/influencer/register" className="k-btn k-btn-white">Become a partner</Link>
            <Link href="/partners" className="k-btn k-btn-line">Learn more</Link>
          </div>
        </div>
        <div className="k-sum" data-reveal>
          <label htmlFor="k-vendors">Vendors you refer <b>{vendors}</b></label>
          <input id="k-vendors" type="range" min={1} max={max} value={vendors} onChange={(e) => setVendors(Number(e.target.value))} style={{ '--fill': `${((vendors - 1) / (max - 1)) * 100}%` } as React.CSSProperties} />
          <p>You would earn</p>
          <p className="k-sum-number" aria-live="polite">{formatNaira(Math.round(vendors * GROWTH * RATE))}</p>
          <p className="k-sum-small">if each one pays for one month of Growth at {formatNaira(GROWTH)}. An example, not a promise.</p>
        </div>
      </div>
    </section>
  );
}
