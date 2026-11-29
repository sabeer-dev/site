'use client';

import { Icon } from './Icons';

export default function CategoriesSection({ category, categories, products, onCategory }) {
  return (
    <section className="section categories-section" id="categories">
      <div className="container">
        <div className="section-heading">
          <span className="section-tag"><Icon name="grid" /> Food categories</span>
          <h2>Fill your basket, not your budget</h2>
          <p>From rice and fresh produce to spices and drinks, explore the food categories Nigerians shop for most.</p>
        </div>
        <div className="category-grid">
          {categories.map((item) => {
            const count = products.filter((product) => product.category === item.id).length;
            const active = category === item.id;
            return (
              <button
                key={item.id}
                className={`category-card${active ? ' active' : ''}`}
                type="button"
                aria-pressed={active}
                onClick={() => onCategory(item.id)}
              >
                <span className="category-icon"><Icon name={item.icon} /></span>
                <span className="sr-only">Filter products by </span>
                <h3>{item.label}</h3>
                <p>{item.desc}</p>
                <span className="category-foot">
                  <span>{count} sample products</span>
                  <Icon name="arrow-right" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
