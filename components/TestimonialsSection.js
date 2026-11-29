import { Icon } from './Icons';

export default function TestimonialsSection({ testimonials }) {
  return (
    <section className="section testimonials-section" id="testimonials">
      <div className="container">
        <div className="section-heading">
          <span className="section-tag"><Icon name="star" /> Shopper voices</span>
          <h2>Made for the way Nigeria shops</h2>
          <p>Sample stories that show the kind of experience Naija Food Prices is built to deliver.</p>
        </div>
        <p className="demo-banner">
          <Icon name="info" /> Demonstration content — sample reviews are shown until real customer reviews are available.
        </p>
        <div className="testimonial-grid">
          {testimonials.map((item) => (
            <article className="testimonial-card" key={item.name}>
              <div className="stars" aria-hidden="true">
                {Array.from({ length: 5 }, (_, index) => <Icon key={index} name="star" />)}
              </div>
              <blockquote>{item.quote}</blockquote>
              <div className="person">
                <span className="avatar">{item.initials}</span>
                <div><strong>{item.name}</strong><span>{item.location}</span></div>
                <span className="sample-chip">Sample</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
