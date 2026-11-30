'use client';

import { Icon } from './Icons';
import { foodCollections } from '../data/catalog';

export default function CategoriesSection({ collection, products, onCollection }) {
  return (
    <section className="section categories-section" id="categories">
      <div className="container">
        <div className="section-heading heading-split">
          <div>
            <span className="section-tag"><Icon name="grid" /> Food categories</span>
            <h2>Shop by what&apos;s in your basket</h2>
            <p>Explore eight curated food collections built from the current sample catalogue. Each card opens matching items in the browser below.</p>
          </div>
          <div className="demo-note">
            <Icon name="info" />
            <span><strong>Curated views:</strong> collections use existing sample products and tags.</span>
          </div>
        </div>
        <div className="category-grid">
          {foodCollections.map((item) => {
            const count = products.filter((product) => (
              product.category === item.category
              && (item.tags || []).some((tag) => (product.tags || []).includes(tag))
            )).length;
            const active = collection?.id === item.id;
            return (
              <button
                key={item.id}
                className={`category-card${active ? ' active' : ''}`}
                type="button"
                aria-pressed={active}
                onClick={() => onCollection(item)}
              >
                <span className={`category-icon tone-${item.id}`}><Icon name={item.icon} /></span>
                <span className="sr-only">Browse </span>
                <h3>{item.label}</h3>
                <p>{item.desc}</p>
                <span className="category-foot"><span>{count} sample {count === 1 ? 'item' : 'items'}</span><Icon name="arrow-right" /></span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}