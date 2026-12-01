'use client';

import { useState } from 'react';
import { Icon } from './Icons';
import { foodCollections } from '../data/catalog';

function CategoryImage({ item }) {
  const [failed, setFailed] = useState(false);

  return (
    <span className="category-media">
      {!failed && item.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="category-image"
          src={item.image}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="category-image-fallback"><Icon name={item.icon || 'leaf'} /></span>
      )}
      <span className="category-media-shade" aria-hidden="true" />
    </span>
  );
}

export default function CategoriesSection({ collection, products, onCollection }) {
  return (
    <section className="section categories-section" id="categories">
      <div className="container">
        <div className="section-heading heading-split">
          <div>
            <span className="section-tag"><Icon name="grid" /> Popular food categories</span>
            <h2>Start with what you need today</h2>
            <p>
              Browse twelve everyday Nigerian food categories. Each card opens matching sample
              listings in the price browser below.
            </p>
          </div>
          <div className="demo-note">
            <Icon name="info" />
            <span><strong>Curated views:</strong> categories use existing sample products and tags. Items without sample listings show a clear empty state.</span>
          </div>
        </div>
        <div className="category-grid category-image-grid">
          {foodCollections.map((item) => {
            const count = products.filter((product) => (
              product.category === item.category
              && (item.tags || []).some((tag) => (product.tags || []).includes(tag))
            )).length;
            const isActive = collection?.id === item.id;

            return (
              <button
                className={`category-card category-photo-card${isActive ? ' active' : ''}`}
                type="button"
                key={item.id}
                aria-pressed={isActive}
                onClick={() => onCollection(item)}
              >
                <CategoryImage item={item} />
                <span className="category-photo-body">
                  <span className="category-photo-top">
                    <span className="category-photo-label">{item.label}</span>
                    <span className="category-photo-count">
                      {count > 0 ? `${count} sample ${count === 1 ? 'item' : 'items'}` : 'No sample items yet'}
                    </span>
                  </span>
                  <span className="category-photo-desc">{item.desc}</span>
                  <span className="category-foot">
                    <span>{count > 0 ? 'Compare prices' : 'Explore category'}</span>
                    <Icon name="arrow-right" />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
