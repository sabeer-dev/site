'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../Icons';
import { formatDateTime, formatPrice } from '../../lib/format';
import {
  bestSeller,
  categoriesWithListings,
  getListingLocationOptions,
  getUnit,
  sellersForLocation
} from '../../lib/marketplace';

const sortOptions = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-low', label: 'Price: low to high' },
  { value: 'price-high', label: 'Price: high to low' },
  { value: 'name', label: 'Name: A to Z' }
];

function priceOf(product) {
  const seller = product.selectedSeller || bestSeller(product);
  return seller ? Number(seller.price) || 0 : 0;
}

export default function PricesExplorer({ products, categories, initialQuery = '', source }) {
  const availableCategories = useMemo(() => categoriesWithListings(categories, products), [categories, products]);
  const locationOptions = useMemo(() => getListingLocationOptions(products), [products]);
  const [query, setQuery] = useState(initialQuery || '');
  const [categoryId, setCategoryId] = useState('all');
  const [stateValue, setStateValue] = useState('all');
  const [location, setLocation] = useState('all');
  const [sort, setSort] = useState('featured');

  useEffect(() => {
    setQuery(initialQuery || '');
  }, [initialQuery]);

  const cityOptions = locationOptions.states.find((group) => group.state === stateValue)?.cities || locationOptions.cities;

  const sellerCount = useMemo(() => {
    const listed = new Set();
    products.forEach((product) => {
      (product.sellers || []).forEach((seller) => {
        if (seller?.shop) listed.add(`${seller.shop}::${seller.location || ''}`);
      });
    });
    return listed.size;
  }, [products]);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = products.flatMap((product) => {
      if (categoryId !== 'all' && product.category !== categoryId) return [];
      const eligibleSellers = sellersForLocation(product, { state: stateValue, city: location });
      if (!eligibleSellers.length) return [];
      const haystack = [
        product.name,
        product.categoryLabel,
        product.shop,
        product.location,
        ...(product.tags || []),
        ...eligibleSellers.flatMap((seller) => [seller.shop, seller.location])
      ].join(' ').toLowerCase();
      if (needle && !haystack.includes(needle)) return [];
      return [{
        ...product,
        selectedSeller: eligibleSellers[0],
        sellerCount: eligibleSellers.length
      }];
    });

    if (sort === 'price-low') return [...list].sort((a, b) => priceOf(a) - priceOf(b));
    if (sort === 'price-high') return [...list].sort((a, b) => priceOf(b) - priceOf(a));
    if (sort === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [products, query, categoryId, stateValue, location, sort]);

  const hasFilters = Boolean(query.trim())
    || categoryId !== 'all'
    || stateValue !== 'all'
    || location !== 'all'
    || sort !== 'featured';

  const handleState = (value) => {
    setStateValue(value);
    setLocation('all');
  };

  const clearFilters = () => {
    setQuery('');
    setCategoryId('all');
    setStateValue('all');
    setLocation('all');
    setSort('featured');
  };

  const scrollToResults = (event) => {
    event.preventDefault();
    document.getElementById('prices-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <section className="hb-page-hero hb-prices-hero">
        <div className="hb-container hb-page-hero-inner">
          <span className="hb-kicker"><Icon name="tag" /> Food prices</span>
          <h1>Compare food prices from listed sellers.</h1>
          <p>
            Search the live catalogue and compare seller listings for rice, beans, garri, oils,
            fresh produce and more. Prices are set by sellers and shown before you order.
          </p>

          <form className="hb-price-search" role="search" onSubmit={scrollToResults}>
            <Icon name="search" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search rice, beans, garri, palm oil..."
              aria-label="Search food prices"
            />
            <button className="hb-btn hb-btn-primary" type="submit">Search Prices</button>
          </form>

          <div className="hb-page-hero-stats">
            <div><strong>{products.length}</strong><span>catalogue items</span></div>
            <div><strong>{categories.length}</strong><span>food categories</span></div>
            <div><strong>{sellerCount}</strong><span>listed sellers</span></div>
          </div>
        </div>
      </section>

      <section className="hb-section hb-products hb-prices-page" id="prices-results">
        <div className="hb-container">
          <div className="hb-section-head">
            <div>
              <span className="hb-kicker"><Icon name="basket" /> Browse the catalogue</span>
              <h2>Everyday food prices in one place</h2>
              <p>Use the filters to narrow the catalogue by category, state or city, then open a product to compare every listing.</p>
            </div>
            <span className="hb-result-pill" aria-live="polite">
              {matches.length} of {products.length} items
            </span>
          </div>

          <div className="hb-filter-panel">
            <div className="hb-filter-chips" role="group" aria-label="Filter by category">
              <button
                className={`hb-chip${categoryId === 'all' ? ' is-active' : ''}`}
                type="button"
                onClick={() => setCategoryId('all')}
              >
                All items
              </button>
              {availableCategories.map((category) => (
                <button
                  className={`hb-chip${categoryId === category.id ? ' is-active' : ''}`}
                  type="button"
                  key={category.id}
                  onClick={() => setCategoryId(category.id)}
                >
                  {category.label}
                </button>
              ))}
            </div>

            <div className="hb-filter-row">
              <label className="hb-select-field">
                <span className="hb-sr-only">Filter by state</span>
                <select value={stateValue} onChange={(event) => handleState(event.target.value)}>
                  <option value="all">All states</option>
                  {locationOptions.states.map((group) => (
                    <option key={group.state} value={group.state}>{group.state}</option>
                  ))}
                </select>
                <Icon name="chevron-down" />
              </label>
              <label className="hb-select-field">
                <span className="hb-sr-only">Filter by city</span>
                <select value={location} onChange={(event) => setLocation(event.target.value)}>
                  <option value="all">All cities</option>
                  {cityOptions.map((city) => <option key={city} value={city}>{city}</option>)}
                </select>
                <Icon name="chevron-down" />
              </label>
              <label className="hb-select-field">
                <span className="hb-sr-only">Sort prices</span>
                <select value={sort} onChange={(event) => setSort(event.target.value)}>
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
                <Icon name="chevron-down" />
              </label>
              {hasFilters ? (
                <button className="hb-clear-btn" type="button" onClick={clearFilters}>
                  <Icon name="close" /> Clear
                </button>
              ) : null}
            </div>

            {query.trim() ? (
              <div className="hb-active-filter">
                <Icon name="search" /> Searching <strong>{query.trim()}</strong>
                <button type="button" onClick={() => setQuery('')} aria-label="Clear food price search">
                  <Icon name="close" />
                </button>
              </div>
            ) : null}
          </div>

          <p className="hb-price-note">
            <Icon name="info" />
            <span>
              Prices and availability are set by sellers. Confirm the final price, size and delivery
              details with the seller before paying.
            </span>
          </p>

          {matches.length ? (
            <div className="hb-product-grid">
              {matches.map((product) => {
                const seller = product.selectedSeller || bestSeller(product);
                if (!seller) return null;
                const price = Number(seller.price) || 0;
                const unit = getUnit(product.name);
                const updated = formatDateTime(seller.price_updated_at);
                return (
                  <article className="hb-product-card" key={product.id}>
                    <div className="hb-product-media">
                      <Link href={`/product/${encodeURIComponent(product.id)}`} aria-label={`View details for ${product.name}`}>
                        <Image
                          src={product.image}
                          alt={product.name}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 25vw"
                        />
                      </Link>
                      <span className="hb-product-badge">{source === 'supabase' ? 'Listed price' : 'Sample price'}</span>
                      <span className="hb-product-unit">{unit}</span>
                    </div>
                    <div className="hb-product-body">
                      <div className="hb-product-topline">
                        <span>{product.categoryLabel || 'Foodstuff'}</span>
                        <span><Icon name="map-pin" /> {seller.location || product.location || 'Nigeria'}</span>
                      </div>
                      <h3>
                        <Link href={`/product/${encodeURIComponent(product.id)}`}>{product.name}</Link>
                      </h3>
                      <div className="hb-product-price">
                        <strong>{formatPrice(price)}</strong>
                      </div>
                      <p className="hb-product-price-note">
                        {product.sellerCount > 1
                          ? `Lowest of ${product.sellerCount} seller listings`
                          : 'Current seller listing'}
                        {updated ? ` · updated ${updated}` : ''}
                      </p>
                      <p className="hb-product-seller">
                        <Icon name="building" />
                        <span>{seller.shop || product.shop || 'Market seller'}{product.sellerCount > 1 ? ` · ${product.sellerCount} offers` : ''}</span>
                      </p>
                      <div className="hb-product-actions">
                        <Link className="hb-btn hb-btn-primary" href={`/product/${encodeURIComponent(product.id)}`}>
                          <Icon name="basket" /> Compare Prices
                        </Link>
                        <Link className="hb-btn hb-btn-outline hb-details-btn" href={`/product/${encodeURIComponent(product.id)}`}>
                          View Details
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="hb-empty-state">
              <span className="hb-empty-icon"><Icon name="search" /></span>
              <h3>No foodstuffs match those filters</h3>
              <p>Try another search term, choose a different location or clear the filters to see the full catalogue.</p>
              <button className="hb-btn hb-btn-primary" type="button" onClick={clearFilters}>
                Show all foodstuffs
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
