import { Icon } from './Icons';
import { features } from '../data/catalog';

export default function AboutSection({ productCount, categories }) {
  return (
    <section className="section about-section" id="about-us">
      <div className="container about-grid">
        <div className="about-copy">
          <span className="section-tag"><Icon name="shield" /> About Naija Food Prices</span>
          <h2>Built to make everyday food shopping clearer.</h2>
          <p>
            Naija Food Prices is designed around a simple idea: Nigerians deserve to know what food costs before they buy.
            Instead of visiting one market stall after another, you can explore options, compare prices and make a more confident decision.
          </p>
          <p className="about-small">
            This site is a demonstration concept. Food listings, sellers and prices are sample content created to show how the experience would work.
          </p>
          <div className="about-stats">
            <div className="stat"><strong>{categories.length}</strong><span>food categories</span></div>
            <div className="stat"><strong>{productCount}</strong><span>food listings</span></div>
            <div className="stat"><strong>₦</strong><span>focus on value</span></div>
          </div>
        </div>
        <div className="feature-list">
          {features.map((feature) => (
            <article className="feature-item" key={feature.title}>
              <span className="feature-icon"><Icon name={feature.icon} /></span>
              <div><h3>{feature.title}</h3><p>{feature.text}</p></div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
