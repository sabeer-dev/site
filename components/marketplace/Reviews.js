import { Icon } from '../Icons';

export default function Reviews() {
  return (
    <section className="hb-section hb-reviews" id="reviews">
      <div className="hb-container">
        <div className="hb-reviews-shell" data-reveal>
          <div className="hb-reviews-copy">
            <span className="hb-kicker"><Icon name="star" /> Customer reviews</span>
            <h2>Real voices, only when they&apos;re real</h2>
            <p>
              We do not publish invented testimonials. Verified customer reviews will appear here
              as soon as they are available.
            </p>
            <span className="hb-reviews-badge"><Icon name="shield" /> Verified reviews only</span>
          </div>
          <div className="hb-reviews-art" aria-hidden="true">
            <span className="hb-quote-mark"><Icon name="quote" /></span>
            <div className="hb-review-preview">
              <span className="hb-review-empty-icon"><Icon name="shield" /></span>
              <p>No verified customer reviews yet.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
