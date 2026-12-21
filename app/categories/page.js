import Link from 'next/link';
import { Icon } from '../../components/Icons';
import SiteChrome from '../../components/marketplace/SiteChrome';
import { fetchCatalog } from '../../lib/data-source';
import { fetchSiteSettings } from '../../lib/site-settings';
import { shopCategories } from '../../lib/marketplace';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Food Categories',
  description: 'Browse Nigerian foodstuff categories and shop by category on Harvest Basket.'
};

export default async function CategoriesPage() {
  const [catalog, settings] = await Promise.all([fetchCatalog(), fetchSiteSettings()]);
  const categories = (catalog?.categories || []).length ? catalog.categories : shopCategories;

  return (
    <SiteChrome settings={settings} source={catalog?.source}>
      <main>
        <section className="hb-page-hero">
          <div className="hb-container hb-page-hero-inner">
            <span className="hb-kicker"><Icon name="grid" /> Categories</span>
            <h1>Shop by food category.</h1>
            <p>Find everyday staples, fresh produce, cooking essentials and more. Pick a category to start shopping.</p>
            <div className="hb-page-hero-actions">
              <Link className="hb-btn hb-btn-primary hb-btn-lg" href="/shop">Start Shopping <Icon name="arrow-right" /></Link>
              <Link className="hb-btn hb-btn-outline hb-btn-lg" href="/prices">Compare Prices</Link>
            </div>
          </div>
        </section>

        <section className="hb-section hb-categories">
          <div className="hb-container">
            <div className="hb-section-head hb-section-head-center" data-reveal>
              <div>
                <span className="hb-kicker"><Icon name="leaf" /> Browse categories</span>
                <h2>What do you want to buy today?</h2>
                <p>Choose a category and see available seller listings.</p>
              </div>
            </div>
            <div className="hb-category-grid">
              {categories.map((category) => (
                <Link
                  key={category.id}
                  className="hb-category-card"
                  href={`/shop?category=${encodeURIComponent(category.id)}`}
                >
                  <span className="hb-category-icon"><Icon name={category.icon || 'basket'} /></span>
                  <h3>{category.label}</h3>
                  <p>{category.blurb || category.desc || 'Browse products in this category.'}</p>
                  <span className="hb-category-link">Shop now <Icon name="arrow-right" /></span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
    </SiteChrome>
  );
}
