import { Icon } from './Icons';

export default function CtaSection({ onScroll }) {
  return (
    <section className="cta-section" id="cta">
      <div className="container cta-inner">
        <div>
          <span className="section-tag"><Icon name="sparkles" /> Ready to compare?</span>
          <h2>Stop Overpaying. Start Comparing.</h2>
          <p>Explore sample food prices across Nigerian markets and shops. Your next smarter grocery run starts with one search.</p>
        </div>
        <div className="cta-actions">
          <button className="btn btn-white" type="button" onClick={() => onScroll('browse-products')}>
            Explore Products <Icon name="arrow-right" />
          </button>
          <button className="btn btn-ghost-light" type="button" onClick={() => onScroll('location')}>
            Set your location
          </button>
        </div>
      </div>
    </section>
  );
}
