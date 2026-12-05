'use client';

import Image from 'next/image';
import { Icon } from '../Icons';
import { categoryCount, shopCategories } from '../../lib/marketplace';

export default function Categories({ products, activeCategoryId, onCategory }) {
  return (
    <section className="hb-section hb-categories" id="categories">
      <div className="hb-container">
        <div className="hb-section-head" data-reveal>
          <div>
            <span className="hb-kicker"><Icon name="grid" /> Shop by category</span>
            <h2>Everything your kitchen needs</h2>
            <p>From staples to fresh produce, find the foodstuffs you use every day.</p>
          </div>
          <button className="hb-link-btn" type="button" onClick={() => onCategory(null)}>
            View all foodstuffs <Icon name="arrow-right" />
          </button>
        </div>

        <div className="hb-category-grid">
          {shopCategories.map((category) => {
            const count = categoryCount(category, products);
            const isActive = activeCategoryId === category.id;
            return (
              <button
                className={`hb-category-card${isActive ? ' is-active' : ''}`}
                type="button"
                key={category.id}
                aria-pressed={isActive}
                onClick={() => onCategory(category)}
                data-reveal
              >
                <span className="hb-category-image">
                  <Image src={category.image} alt="" fill sizes="(max-width: 600px) 45vw, 180px" />
                </span>
                <span className="hb-category-body">
                  <span className="hb-category-icon"><Icon name={category.icon} /></span>
                  <strong>{category.label}</strong>
                  <small>{category.blurb}</small>
                  <span className="hb-category-foot">
                    <span>{count ? `${count} item${count === 1 ? '' : 's'}` : 'Coming soon'}</span>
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
