import Link from 'next/link';
import { Icon } from './Icons';

export default function LegalPage({ title, description, updated, children, contactEmail }) {
  return (
    <main className="hb-support-page">
      <header className="hb-support-topbar">
        <Link className="hb-brand" href="/" aria-label="Harvest Basket home">
          <span className="hb-brand-mark"><Icon name="basket" /></span>
          <span className="hb-brand-text">
            <strong>Harvest<span>Basket</span></strong>
            <small>Nigeria&apos;s food marketplace</small>
          </span>
        </Link>
        <Link className="hb-btn hb-btn-outline" href="/">Back to shop</Link>
      </header>

      <div className="hb-container">
        <article className="hb-legal-card">
          <span className="hb-kicker"><Icon name="shield" /> Legal</span>
          <h1>{title}</h1>
          <p className="hb-legal-lede">{description}</p>
          {updated ? <p className="hb-legal-updated">Last updated: {updated}</p> : null}
          <div className="hb-legal-body">{children}</div>
          <div className="hb-legal-contact">
            <Icon name="headset" />
            <span>
              Questions about this policy?{' '}
              <Link href="/contact">Contact support</Link>
              {contactEmail ? <> or email <a href={`mailto:${contactEmail}`}>{contactEmail}</a></> : null}.
            </span>
          </div>
        </article>
      </div>
    </main>
  );
}
