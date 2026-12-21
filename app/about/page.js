import Link from 'next/link';
import { Icon } from '../../components/Icons';
import About from '../../components/marketplace/About';
import HowItWorks from '../../components/marketplace/HowItWorks';
import SiteChrome from '../../components/marketplace/SiteChrome';
import { fetchCatalog } from '../../lib/data-source';
import { fetchSiteSettings } from '../../lib/site-settings';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'About Harvest Basket',
  description: 'Learn how Harvest Basket helps customers discover foodstuffs from listed sellers across Nigeria.'
};

const values = [
  {
    icon: 'shield',
    title: 'Clear, honest information',
    text: 'Every listing shows the product, seller, location and listed price so you can compare before you buy.'
  },
  {
    icon: 'map-pin',
    title: 'Built around local sellers',
    text: 'Discover foodstuffs listed by sellers in different states and cities, with store details shown on each product.'
  },
  {
    icon: 'headset',
    title: 'Support when you need it',
    text: 'Send a message to the Harvest Basket support team about an order, your account or a seller question.'
  }
];

export default async function AboutPage() {
  const [catalog, settings] = await Promise.all([fetchCatalog(), fetchSiteSettings()]);
  const products = catalog?.products || [];
  const categories = catalog?.categories || [];
  const sellers = new Set();
  products.forEach((product) => {
    (product.sellers || []).forEach((seller) => {
      if (seller?.shop) sellers.add(`${seller.shop}::${seller.location || ''}`);
    });
  });

  return (
    <SiteChrome settings={settings} source={catalog?.source}>
      <main>
        <section className="hb-page-hero">
          <div className="hb-container hb-page-hero-inner">
            <span className="hb-kicker"><Icon name="sprout" /> About Harvest Basket</span>
            <h1>A clearer way to shop for everyday food.</h1>
            <p>
              Harvest Basket is a Nigerian foodstuff marketplace that brings everyday staples and fresh
              produce together in one place. Compare listed sellers, see where they are located and build
              your basket with confidence.
            </p>
            <div className="hb-page-hero-actions">
              <Link className="hb-btn hb-btn-primary hb-btn-lg" href="/prices">
                Explore Food Prices <Icon name="arrow-right" />
              </Link>
              <Link className="hb-btn hb-btn-outline hb-btn-lg" href="/contact">
                Contact Support
              </Link>
            </div>
            <div className="hb-page-hero-stats">
              <div><strong>{products.length}</strong><span>catalogue items</span></div>
              <div><strong>{categories.length}</strong><span>food categories</span></div>
              <div><strong>{sellers.size}</strong><span>listed sellers</span></div>
            </div>
          </div>
        </section>

        <About productCount={products.length} />

        <section className="hb-section hb-about-values">
          <div className="hb-container">
            <div className="hb-section-head hb-section-head-center" data-reveal>
              <div>
                <span className="hb-kicker"><Icon name="leaf" /> What guides us</span>
                <h2>Simple information. Real marketplace choices.</h2>
                <p>We focus on the details that help you make a confident food-shopping decision.</p>
              </div>
            </div>
            <div className="hb-value-grid">
              {values.map((item) => (
                <article className="hb-value-card" key={item.title} data-reveal>
                  <span className="hb-value-icon"><Icon name={item.icon} /></span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <HowItWorks />

        <section className="hb-cta">
          <div className="hb-container hb-cta-inner">
            <div>
              <span className="hb-kicker hb-kicker-light"><Icon name="basket" /> Start today</span>
              <h2>Shop smart. Eat better.</h2>
              <p>Find quality foodstuffs at fair prices — all in one marketplace.</p>
            </div>
            <div className="hb-page-cta-actions">
              <Link className="hb-btn hb-btn-accent hb-btn-lg" href="/prices">
                Browse Food Prices <Icon name="arrow-right" />
              </Link>
              <Link className="hb-btn hb-btn-light hb-btn-lg" href="/register?role=seller">
                Become a Seller
              </Link>
            </div>
          </div>
        </section>
      </main>
    </SiteChrome>
  );
}
