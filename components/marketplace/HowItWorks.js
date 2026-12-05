import { Icon } from '../Icons';

const steps = [
  { number: '01', icon: 'search', title: 'Browse Foodstuffs', text: 'Search by name or explore categories to find what your kitchen needs.' },
  { number: '02', icon: 'basket', title: 'Select Your Products', text: 'Open a listing to see the size, seller, location and available offers.' },
  { number: '03', icon: 'cart', title: 'Add to Cart', text: 'Build your basket and adjust quantities as you go.' },
  { number: '04', icon: 'truck', title: 'Place Your Order', text: 'Review your basket and send your order request for fulfilment.' }
];

export default function HowItWorks() {
  return (
    <section className="hb-section hb-steps" id="how-it-works">
      <div className="hb-container">
        <div className="hb-section-head hb-section-head-center" data-reveal>
          <div>
            <span className="hb-kicker"><Icon name="sparkles" /> How it works</span>
            <h2>From search to basket in four steps</h2>
            <p>Shopping for food should be simple. Here is how the marketplace works.</p>
          </div>
        </div>
        <div className="hb-steps-grid">
          {steps.map((step) => (
            <article className="hb-step" key={step.number} data-reveal>
              <span className="hb-step-line" aria-hidden="true" />
              <span className="hb-step-icon"><Icon name={step.icon} /></span>
              <span className="hb-step-number">{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
