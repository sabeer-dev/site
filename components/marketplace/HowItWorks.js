import Link from 'next/link';
import { Icon } from '../Icons';

const buyerSteps = [
  { number: '01', icon: 'search', title: 'Browse or search', text: 'Search by name or explore categories to find what your kitchen needs.' },
  { number: '02', icon: 'basket', title: 'Compare listings', text: 'Open a product to compare sellers, prices, sizes and locations.' },
  { number: '03', icon: 'cart', title: 'Build your basket', text: 'Add items to your cart and adjust quantities before checkout.' },
  { number: '04', icon: 'truck', title: 'Place your order', text: 'Enter your delivery details and send your order request for confirmation.' }
];

const sellerSteps = [
  { number: '01', icon: 'user', title: 'Create a seller account', text: 'Register with your name, email and phone number, then choose the Seller account type.' },
  { number: '02', icon: 'building', title: 'Set up your store', text: 'Add your shop name, market address, location and the food categories you sell.' },
  { number: '03', icon: 'shield', title: 'Get verified', text: 'Your store profile is reviewed before your products go live on the marketplace.' },
  { number: '04', icon: 'package', title: 'List your products', text: 'Add product photos, prices and stock quantities from your seller dashboard.' },
  { number: '05', icon: 'cart', title: 'Manage orders', text: 'See incoming customer orders and update each item as you prepare it for delivery.' }
];

function StepGrid({ steps }) {
  return (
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
  );
}

export default function HowItWorks() {
  return (
    <section className="hb-section hb-steps" id="how-it-works">
      <div className="hb-container">
        <div className="hb-section-head hb-section-head-center" data-reveal>
          <div>
            <span className="hb-kicker"><Icon name="sparkles" /> How it works</span>
            <h2>Simple for buyers. Straightforward for sellers.</h2>
            <p>Two clear journeys, one marketplace built for everyday food shopping in Nigeria.</p>
          </div>
        </div>

        <div className="hb-steps-group" data-reveal>
          <div className="hb-steps-group-head">
            <span className="hb-steps-group-icon"><Icon name="basket" /></span>
            <div>
              <h3>For buyers</h3>
              <p>Find the food you need and send an order request in minutes.</p>
            </div>
          </div>
          <StepGrid steps={buyerSteps} />
        </div>

        <div className="hb-steps-group is-seller" data-reveal>
          <div className="hb-steps-group-head">
            <span className="hb-steps-group-icon"><Icon name="building" /></span>
            <div>
              <h3>For sellers</h3>
              <p>Set up your store, list your foodstuffs and manage customer orders.</p>
            </div>
            <Link className="hb-link-btn" href="/register?role=seller">Start selling <Icon name="arrow-right" /></Link>
          </div>
          <StepGrid steps={sellerSteps} />
        </div>
      </div>
    </section>
  );
}
