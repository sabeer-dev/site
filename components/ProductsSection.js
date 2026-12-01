'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Icon } from './Icons';
import { stateCityOptions } from '../data/catalog';
import { formatPrice, lowestPrice } from '../lib/format';

function ProductCard({ product, onCompare, isFavorite, onToggleFavorite }) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const price = lowestPrice(product);
  const saving = product.was - price;
  const sellerCount = product.sellers?.length || 0;
  const unit = product.name.includes('–') ? product.name.split('–').pop().trim() : 'Sample unit';

  return (
    <article className="product-card">
      <div className={`product-media${imageLoaded ? ' image-ready' : ''}`}>
        <span className="media-tag">Sample</span>
        <button
          className={`favorite-btn${isFavorite ? ' active' : ''}`}
          type="button"
          aria-label={isFavorite ? `Remove ${product.name} from saved items` : `Save ${product.name}`}
          aria-pressed={isFavorite}
          onClick={() => onToggleFavorite(product.id)}
        >
          <Icon name={isFavorite ? 'heart-filled' : 'heart'} />
        </button>
        <Link href={`/product/${encodeURIComponent(product.id)}`} className="product-image-link" aria-label={`View details for ${product.name}`}>
          {!imageLoaded ? <span className="image-skeleton" aria-hidden="true" /> : null}
          {!imageFailed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className={`product-image${imageFailed ? ' is-broken' : ''}`}
              src={product.image}
              alt={`${product.name} — sample product photo`}
              loading="lazy"
              decoding="async"
              onLoad={() => setImageLoaded(true)}
              onError={() => {
                setImageFailed(true);
                setImageLoaded(true);
              }}
            />
          ) : null}
        </Link>
        <span className="product-image-fallback" aria-hidden="true">
          <Icon name={product.visual || 'basket'} />
        </span>
        {saving > 0 ? <span className="media-price-flag">Save {formatPrice(saving)}</span> : null}
      </div>
      <div className="product-body">
        <div className="product-kicker">
          <span className="product-category">{product.categoryLabel}</span>
          <span className="product-seller-count">{sellerCount} sample {sellerCount === 1 ? 'offer' : 'offers'}</span>
        </div>
        <h3>
          <Link href={`/product/${encodeURIComponent(product.id)}`}>{product.name}</Link>
        </h3>
        <div className="product-meta">
          <span><Icon name="tag" /> {unit}</span>
          <span><Icon name="map-pin" /> {product.location}</span>
        </div>
        <div className="price-line">
          <span className="price-main">{formatPrice(price)}</span>
          <span className="price-old">{formatPrice(product.was)}</span>
        </div>
        <p className="price-caption">Lowest sample price · compare {sellerCount} {sellerCount === 1 ? 'offer' : 'offers'}</p>
        <div className="shop-line">
          <Icon name="building" />
          <span>{product.shop}</span>
        </div>
        <p className="updated-line"><Icon name="clock" /> Sample listing · last updated not provided</p>
        <div className="product-actions">
          <button className="compare-btn" type="button" onClick={() => onCompare(product)}>
            <Icon name="chart" /> Compare Prices
          </button>
          <Link className="details-btn" href={`/product/${encodeURIComponent(product.id)}`}>
            Details <Icon name="arrow-right" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function ProductsSection({
  query,
  setQuery,
  category,
  collection,
  stateValue,
  onState,
  location,
  onLocation,
  market,
  onMarket,
  markets,
  sort,
  onSort,
  savedOnly,
  onSavedOnly,
  favorites,
  categories,
  matches,
  onCategory,
  onClear,
  onCompare,
  onToggleFavorite
}) {
  const hasMatches = matches.length > 0;
  const selectedState = stateCityOptions.find((group) => group.state === stateValue);
  const cityOptions = selectedState ? selectedState.cities : stateCityOptions.flatMap((group) => group.cities);
  const locationLabel = location === 'all'
    ? (stateValue === 'all' ? 'All states' : stateValue)
    : location;
  const emptyTitle = query.trim()
    ? `No sample food items match “${query.trim()}”`
    : savedOnly
      ? 'No saved food items yet'
      : collection
        ? `No sample ${collection.label.toLowerCase()} listings yet`
        : `No sample food items in ${locationLabel} yet`;
  const emptyText = query.trim()
    ? 'Try a different spelling or food name, or clear your filters to see the full demo catalogue.'
    : savedOnly
      ? 'Tap the heart on any product card to save it here. Saved items are stored only in your browser.'
      : collection
        ? 'This category is part of the planned catalogue, but the demo dataset does not include a matching item yet. Clear filters to browse all sample food.'
        : 'Try another state, city or market, or clear your filters to see the full demo catalogue.';

  return (
    <section className="section products-section" id="browse-products">
      <div className="container">
        <div className="section-heading heading-split">
          <div>
            <span className="section-tag"><Icon name="tag" /> Featured food products</span>
            <h2>Everyday food, clearer prices.</h2>
            <p>
              Browse sample food prices across markets and cities in Nigeria. Search, filter by
              state or city, save your favourites and compare before you buy.
            </p>
          </div>
          <div className="demo-note">
            <Icon name="info" />
            <span><strong>Demo catalogue:</strong> prices, shops and savings are sample data for illustration only.</span>
          </div>
        </div>

        <div className="filter-bar">
          <div className="filter-chips" role="group" aria-label="Filter products by category">
            <button
              className={`filter-chip${category === 'all' && !collection ? ' active' : ''}`}
              type="button"
              aria-pressed={category === 'all' && !collection}
              onClick={() => onCategory('all')}
            >
              All food items
            </button>
            <button
              className={`filter-chip filter-chip-saved${savedOnly ? ' active' : ''}`}
              type="button"
              aria-pressed={savedOnly}
              onClick={() => onSavedOnly(!savedOnly)}
            >
              <Icon name="heart" /> Saved {favorites.length ? `(${favorites.length})` : ''}
            </button>
            {categories.map((item) => (
              <button
                key={item.id}
                className={`filter-chip${category === item.id && !collection ? ' active' : ''}`}
                type="button"
                aria-pressed={category === item.id && !collection}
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
            <label className="sr-only" htmlFor="state-select">Filter by state</label>
            <div className="mini-select">
              <select id="state-select" value={stateValue} onChange={(event) => onState(event.target.value)}>
                <option value="all">All states</option>
                {stateCityOptions.map((group) => (
                  <option key={group.state} value={group.state}>{group.state}</option>
                ))}
              </select>
              <Icon name="chevron-down" />
            </div>
            <label className="sr-only" htmlFor="city-select">Filter by city</label>
            <div className="mini-select">
              <select id="city-select" value={location} onChange={(event) => onLocation(event.target.value, false)}>
                <option value="all">All cities</option>
                {cityOptions.map((city) => <option key={city} value={city}>{city}</option>)}
              </select>
              <Icon name="chevron-down" />
            </div>
            <label className="sr-only" htmlFor="market-select">Filter by market</label>
            <div className="mini-select">
              <select id="market-select" value={market} onChange={(event) => onMarket(event.target.value, false)}>
                <option value="all">All markets</option>
                {markets.map((shop) => <option key={shop} value={shop}>{shop}</option>)}
              </select>
              <Icon name="chevron-down" />
            </div>
            <label className="sr-only" htmlFor="sort-select">Sort products</label>
            <div className="mini-select">
              <select id="sort-select" value={sort} onChange={(event) => onSort(event.target.value)}>
                <option value="popular">Popularity</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
              </select>
              <Icon name="chevron-down" />
            </div>
            <span className="location-status"><Icon name="map-pin" /> {locationLabel}</span>
            <span className="result-count" aria-live="polite">
              {matches.length} sample food {matches.length === 1 ? 'item' : 'items'}
            </span>
            <button className="text-btn" type="button" onClick={onClear}>Clear filters</button>
          </div>
          {collection ? (
            <div className="active-collection">
              <Icon name={collection.icon} />
              <span>Collection: <strong>{collection.label}</strong></span>
              <button type="button" onClick={onClear} aria-label="Clear collection filter"><Icon name="close" /></button>
            </div>
          ) : null}
        </div>

        <div className="product-grid" hidden={!hasMatches}>
          {matches.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onCompare={onCompare}
              isFavorite={favorites.includes(product.id)}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>

        {!hasMatches ? (
          <div className="empty-state">
            <div className="empty-icon"><Icon name={savedOnly ? 'heart' : 'search'} /></div>
            <h3>{emptyTitle}</h3>
            <p>{emptyText}</p>
            <button className="btn btn-primary" type="button" onClick={onClear}>Clear filters</button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
