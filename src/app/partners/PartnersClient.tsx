'use client';

import Link from 'next/link';
import Earn from '../../components/home/Earn';
import Faq from '../../components/home/Faq';
import Icon from '../../components/home/Icon';
import SiteFrame from '../../components/home/SiteFrame';
import Slider from '../../components/home/Slider';

const STEPS: [string, string][] = [
  ['Sign up free', 'Create your partner account in under a minute. No approval required and no monthly fee. You get a unique referral code immediately.'],
  ['Share your link', 'Send your personalised referral link to vendors in your network. Share it on social media, WhatsApp, or in direct conversations.'],
  ['Track commissions', 'Your partner dashboard shows every referred vendor, each commission amount, and its current payout status in real time.'],
  ['Get paid', 'Once your commissions clear the hold period, they are confirmed. Payouts are processed directly to your Nigerian bank account.'],
];

const BENEFITS: [string, string][] = [
  ['No earnings cap', 'Refer as many vendors as you like. Your commission is uncapped. The more you refer, the more you earn.'],
  ['Zero cost to join', 'Signing up as a partner is completely free. There are no monthly fees, setup costs, or minimum referral requirements.'],
  ['Real-time tracking', 'Every referral, commission, and payout is visible in your partner dashboard, updated in real time. No guessing.'],
  ['Bank transfer payouts', 'Commissions are paid directly to your Nigerian bank account. No wallets, no third-party apps. Straight to your account.'],
  ['Tier rewards', 'As your earnings grow, you unlock higher tiers (Bronze, Silver, Gold, and Platinum) each with additional perks.'],
  ['Share anywhere', 'Your referral link works on WhatsApp, Twitter, Instagram, TikTok, and every other platform. Share it wherever your audience is.'],
];

const TIERS: { label: string; threshold: string; range: string; perks: string[] }[] = [
  { label: 'Bronze', threshold: 'Starting tier', range: 'Lifetime paid earnings below ₦10,000', perks: ['Access to partner dashboard', 'Unique referral code & link', 'Real-time commission tracking', 'Email payout notifications'] },
  { label: 'Silver', threshold: '₦10,000 earned', range: '₦10,000 to ₦49,999 lifetime paid', perks: ['Everything in Bronze', 'Priority payout processing', 'Monthly earnings summary email', 'Partner badge on dashboard'] },
  { label: 'Gold', threshold: '₦50,000 earned', range: '₦50,000 to ₦199,999 lifetime paid', perks: ['Everything in Silver', 'Dedicated support channel', 'Early access to new platform features', 'Co-marketing opportunities'] },
  { label: 'Platinum', threshold: '₦200,000 earned', range: '₦200,000+ lifetime paid', perks: ['Everything in Gold', 'VIP payout priority', 'Direct line to platform team', 'Featured partner spotlight'] },
];

const QUOTES: [string, string, string, string][] = [
  ['I referred three vendors in my first month and earned more than I expected. The dashboard makes everything transparent.', 'Tunde A.', 'Content Creator, Lagos', 'lilac'],
  ['As a business consultant, I was already advising clients on e-commerce. Kuxtoma\'s partner programme lets me earn from those introductions.', 'Ngozi E.', 'Business Consultant, Abuja', 'purple'],
  ['The referral link is easy to share on WhatsApp. Within a week I had two vendors signed up and my first commissions showing in the dashboard.', 'Seun O.', 'Digital Marketer, Port Harcourt', 'sand'],
];

const FAQS: [string, string][] = [
  ['How much commission do I earn per referral?', 'You earn a commission on the plan revenue paid by each vendor you refer. The current commission rate is 30% of the plan value. Commission rates may be updated periodically. Always check your dashboard for the current rate.'],
  ['When are commissions paid out?', 'Commissions enter a 14-day hold period after the referred vendor\'s payment is confirmed. Once the hold period clears with no refund or chargeback, the commission is confirmed and becomes eligible for payout. Payouts are processed by the admin team and sent directly to your registered bank account.'],
  ['Do I need to be a Nigerian resident to join?', 'The programme is currently open to all partners, but payouts are processed via Nigerian bank transfer (NGN). If you do not have a Nigerian bank account, contact us to discuss alternative arrangements.'],
  ['How do I know if a vendor used my referral link?', 'Your referral code is embedded in your unique link. When a vendor registers using your link, the referral is attributed to you automatically and appears in your commission dashboard within minutes.'],
  ['What happens if the vendor I referred cancels their subscription?', 'If a vendor cancels or is refunded during the hold period, the associated commission is voided. Commissions that have already cleared the hold period and been confirmed are not affected by subsequent cancellations.'],
  ['Is there a limit to how many vendors I can refer?', 'No. There is no cap on the number of vendors you can refer or the total commissions you can earn. The more vendors you bring to the platform, the more you earn.'],
  ['Can I refer vendors who already have a Kuxtoma account?', 'Commissions are only paid on new vendor registrations that use your referral link or code at the point of sign-up. Existing vendors who sign up independently before you share your link cannot be retroactively attributed to you.'],
  ['What do I need to provide to receive a payout?', 'You must have your bank name, account number, and account name saved in the Settings section of your partner dashboard. Payouts cannot be processed without valid bank details.'],
];

const FACTS: [string, string][] = [['30%', 'Commission rate'], ['₦0', 'To join'], ['14 days', 'Hold period'], ['4 tiers', 'Reward levels']];

const order = (i: number) => ({ '--i': i }) as React.CSSProperties;

export default function PartnersClient() {
  return (
    <SiteFrame here="/partners" partner>
      <section className="k-partners k-earn-top">
        <div className="k-wrap k-partners-grid">
          <div>
            <h1 className="k-h1">Refer vendors. Earn 30%.</h1>
            <p className="k-lede">Introduce vendors to Kuxtoma and earn a commission when they pay for a plan. No cap. Free forever.</p>
            <div className="k-actions">
              <Link href="/influencer/register" className="k-btn k-btn-white">Become a partner for free <Icon name="arrow" size={18} /></Link>
              <Link href="/influencer" className="k-btn k-btn-line">Partner login</Link>
            </div>
          </div>
          <Earn />
        </div>
        <dl className="k-wrap k-facts">
          {FACTS.map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      </section>

      <section className="k-night k-section">
        <div className="k-wrap">
          <h2 className="k-h2" data-reveal>Start earning in four steps.</h2>
          <Slider label="Four steps" className="k-steps" ordered>
            {STEPS.map(([title, text], i) => (
              <li key={title} data-reveal style={order(i)}><b>{i + 1}</b><div><h3 className="k-h3">{title}</h3><p>{text}</p></div></li>
            ))}
          </Slider>
        </div>
      </section>

      <section className="k-section">
        <div className="k-wrap k-why">
          <h2 className="k-h2" data-reveal>Built for serious partners.</h2>
          <ul data-reveal>
            {BENEFITS.map(([title, text]) => <li key={title}><h3 className="k-h3">{title}</h3><p>{text}</p></li>)}
          </ul>
        </div>
      </section>

      <section className="k-section k-soft">
        <div className="k-wrap">
          <div className="k-split" data-reveal>
            <h2 className="k-h2">The more you earn, the more you unlock.</h2>
            <p className="k-lede">Tiers follow your lifetime confirmed (paid) commissions. You move up as you earn. No applications.</p>
          </div>
          <Slider label="Partner tiers" className="k-tiers">
            {TIERS.map((tier, i) => (
              <article key={tier.label} data-reveal style={order(i)}>
                <h3>{tier.label}</h3>
                <p><b>{tier.threshold}</b>{tier.range}</p>
                <ul>{tier.perks.map((perk) => <li key={perk}><Icon name="check" size={18} width={2.2} />{perk}</li>)}</ul>
              </article>
            ))}
          </Slider>
        </div>
      </section>

      <section className="k-section">
        <div className="k-wrap">
          <h2 className="k-h2" data-reveal>Partners say it best.</h2>
          <Slider label="What partners say" className="k-quotes">
            {QUOTES.map(([quote, name, role, tone], i) => (
              <figure key={name} className={`is-${tone}`} data-reveal style={order(i)}>
                <blockquote>&ldquo;{quote}&rdquo;</blockquote>
                <figcaption><b>{name}</b>{role}</figcaption>
              </figure>
            ))}
          </Slider>
        </div>
      </section>

      <Faq title="Common questions." items={FAQS} />

      <section className="k-night k-last">
        <div className="k-wrap" data-reveal>
          <h2 className="k-h1">Your referral code is waiting.</h2>
          <p className="k-lede">Sign up in under a minute. Free forever. Then share your link.</p>
          <div className="k-actions">
            <Link href="/influencer/register" className="k-btn k-btn-purple">Join for free <Icon name="arrow" size={18} /></Link>
            <Link href="/partners/agreement" className="k-btn k-btn-line">Read the agreement</Link>
          </div>
        </div>
      </section>
    </SiteFrame>
  );
}
