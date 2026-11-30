import { Icon } from './Icons';

export default function TestimonialsSection() {
  return (
    <section className="section testimonials-section" id="testimonials">
      <div className="container">
        <div className="section-heading">
          <span className="section-tag"><Icon name="star" /> Shopper voices</span>
          <h2>Genuine reviews will appear here</h2>
          <p>We only publish real customer experiences. Once verified reviews are available, they will be shown in this section.</p>
        </div>
        <div className="reviews-empty">
          <div className="reviews-empty-icon"><Icon name="star" /></div>
          <div>
            <h3>No testimonials published yet</h3>
            <p>
              We do not display invented customer stories. Sample reviews remain in the demo dataset for admin testing only
              and are not shown to shoppers.
            </p>
          </div>
          <span className="reviews-badge"><Icon name="shield" /> Verified reviews only</span>
        </div>
      </div>
    </section>
  );
}
