import Link from 'next/link';
import { Icon } from '../Icons';

const benefits = [
  {
    icon: 'building',
    title: 'Your own storefront',
    text: 'Create a seller profile with your shop name, location and the food categories you sell.'
  },
  {
    icon: 'package',
    title: 'Manage your products',
    text: 'Add products, upload photos, set prices and keep stock quantities up to date.'
  },
  {
    icon: 'cart',
    title: 'Receive real orders',
    text: 'See customer orders for your listings and update each item as you prepare it.'
  },
  {
    icon: 'chart',
    title: 'Track your sales',
    text: 'Review order values and best-selling listings from your seller dashboard.'
  }
];

export default function BecomeSeller() {
  return (
    <section className="hb-section hb-seller-cta" id="become-a-seller">
      <div className="hb-container">
        <div className="hb-seller-cta-card" data-reveal>
          <div className="hb-seller-cta-copy">
            <span className="hb-kicker hb-kicker-light"><Icon name="sprout" /> For sellers</span>
            <h2>Are You a Foodstuff Seller? Grow Your Business With Us.</h2>
            <p>
              Join Harvest Basket and put your foodstuff business in front of customers across Nigeria.
              Create your store, list your products and manage orders from one simple dashboard.
            </p>
            <div className="hb-seller-cta-actions">
              <Link className="hb-btn hb-btn-accent hb-btn-lg" href="/register?role=seller">
                Become a Seller <Icon name="arrow-right" />
              </Link>
              <Link className="hb-btn hb-btn-ghost-light hb-btn-lg" href="/login?next=/seller/dashboard">
                Seller sign in
              </Link>
            </div>
            <p className="hb-seller-cta-note">
              <Icon name="shield" />
              Seller accounts are reviewed before products go live.
            </p>
          </div>

          <div className="hb-seller-cta-benefits">
            {benefits.map((benefit) => (
              <article key={benefit.title}>
                <span className="hb-seller-cta-icon"><Icon name={benefit.icon} /></span>
                <div>
                  <h3>{benefit.title}</h3>
                  <p>{benefit.text}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
