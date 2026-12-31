'use client';

import Link from 'next/link';
import Earn from './Earn';

export default function Partners() {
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
        <Earn />
      </div>
    </section>
  );
}
