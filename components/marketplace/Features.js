import { Icon } from '../Icons';

const features = [
  {
    icon: 'tag',
    title: 'Affordable Prices',
    text: 'Compare real catalogue prices and pick the option that works for your budget.'
  },
  {
    icon: 'shield',
    title: 'Quality Foodstuffs',
    text: 'Everyday staples and fresh produce from sellers listed across Nigeria.'
  },
  {
    icon: 'building',
    title: 'Trusted Sellers',
    text: 'See the shop, city and available offers before you add anything to your basket.'
  },
  {
    icon: 'truck',
    title: 'Convenient Shopping',
    text: 'Search, filter and build your basket from one clean, easy-to-use marketplace.'
  }
];

export default function Features() {
  return (
    <section className="hb-section hb-features" id="why-us">
      <div className="hb-container">
        <div className="hb-section-head hb-section-head-center" data-reveal>
          <div>
            <span className="hb-kicker"><Icon name="sparkles" /> Why choose us</span>
            <h2>A better way to shop for food</h2>
            <p>Simple tools, clear information and less stress on every grocery run.</p>
          </div>
        </div>
        <div className="hb-feature-grid">
          {features.map((feature) => (
            <article className="hb-feature-card" key={feature.title} data-reveal>
              <span className="hb-feature-icon"><Icon name={feature.icon} /></span>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
              <span className="hb-feature-arrow" aria-hidden="true"><Icon name="arrow-right" /></span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
