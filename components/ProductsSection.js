'use client';

import { Icon } from './Icons';
import { formatPrice, lowestPrice } from '../lib/format';

function ProductCard({ product, onCompare }) {
  const price = lowestPrice(product);
  const saving = product.was - price;

  return (
    <article className="product-card">
      <div className="product-media">
        <span className="media-tag">Sample</span>
        <img
          className="product-image"
          src={product.image}
          alt={`${product.name} — sample product photo`}
          loading="lazy"
          decoding="async"
          onError={(event) => event.currentTarget.classList.add('is-broken')}
        />
        <Icon name={product.visual} className="product-visual" />
        {saving > 0 ? <span className="media-price-flag">Save {formatPrice(saving)}</span> : null}
      </div>
      <div className="product-body">
        <span className="product-category">{product.categoryLabel}</span>
        <h3>{product.name}</h3>
        <div className="price-line">
          <span className="price-main">{formatPrice(price)}</span>
          <span className="price-old">{formatPrice(product.was)}</span>
        </div>
        <p className="price-caption">Lowest sample price · alternative price shown</p>
        <div className="shop-line">
          <Icon name="map-pin" />
          <span>{product.shop} · {product.location}</span>
        </div>
        <button className="compare-btn" type="button" onClick={() => onCompare(product)}>
          <Icon name="chart" /> Compare Prices
        </button>
      </div>
    </article>
  );
}

export default function ProductsSection({
  query,
  setQuery,
  category,
  location,
  categories,
  matches,
  onCategory,
  onClear,
  onCompare
}) {
  const hasMatches = matches.length > 0;
  const locationLabel = location === 'all' ? 'All locations' : location;
  const emptyTitle = query.trim()
    ? `No sample food items match “${query.trim()}”`
    : `No sample food items in ${locationLabel} yet`;
  const emptyText = query.trim()
    ? 'Try a different spelling or food name, or clear your filters to see the full demo catalogue.'
    : 'Our demo catalogue covers Lagos, Kano, Abuja (FCT), Kaduna, Ibadan, Port Harcourt, Jos, Abeokuta and Enugu. Try one of those locations or clear your filters.';

  return (
    <section className="section products-section" id="browse-products">
      <div className="container">
        <div className="section-heading heading-split">
          <div>
            <span className="section-tag"><Icon name="tag" /> Popular food items</span>
            <h2>See what food shoppers are comparing</h2>
            <p>Browse everyday food and grocery items across major markets and cities. Use the filters to find a better price for your basket.</p>
          </div>
          <div className="demo-note">
            <Icon name="info" />
            <span><strong>Demo catalogue:</strong> prices, shops and savings are sample data for illustration only.</span>
          </div>
        </div>

        <div className="filter-bar">
          <div className="filter-chips" role="group" aria-label="Filter products by category">
            <button
              className={`filter-chip${category === 'all' ? ' active' : ''}`}
              type="button"
              aria-pressed={category === 'all'}
              onClick={() => onCategory('all')}
            >
              All food items
            </button>
            {categories.map((item) => (
              <button
                key={item.id}
                className={`filter-chip${category === item.id ? ' active' : ''}`}
                type="button"
                aria-pressed={category === item.id}
                onClick={() => onCategory(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="filter-meta">
            <div className="products-search">
              <Icon name="search" />
              <label className="sr-only" htmlFor="products-search">Search sample products</label>
              <input
                id="products-search"
                type="search"
                placeholder="Search products..."
                autoComplete="off"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <span className="location-status"><Icon name="map-pin" /> {locationLabel}</span>
            <span className="result-count">
              {matches.length} sample food {matches.length === 1 ? 'item' : 'items'}
            </span>
            <button className="text-btn" type="button" onClick={onClear}>Clear filters</button>
          </div>
        </div>

        <div className="product-grid" hidden={!hasMatches}>
          {matches.map((product) => (
            <ProductCard key={product.id} product={product} onCompare={onCompare} />
          ))}
        </div>

        {!hasMatches ? (
          <div className="empty-state">
            <div className="empty-icon"><Icon name="search" /></div>
            <h3>{emptyTitle}</h3>
            <p>{emptyText}</p>
            <button className="btn btn-primary" type="button" onClick={onClear}>Clear filters</button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
