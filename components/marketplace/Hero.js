'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '../Icons';
import { citiesForListingState } from '../../lib/marketplace';

export default function Hero({
  query,
  setQuery,
  stateValue,
  location,
  onState,
  onLocation,
  onSearch,
  onScroll,
  productCount,
  categoryCount,
  sellerCount,
  marketCount,
  locationOptions,
  source
}) {
  const cities = citiesForListingState(locationOptions, stateValue);

  const submit = (event) => {
    event.preventDefault();
    onSearch();
  };

  return (
    <section className="hb-hero" id="home">
      <div className="hb-hero-glow hb-hero-glow-one" aria-hidden="true" />
      <div className="hb-hero-glow hb-hero-glow-two" aria-hidden="true" />
      <div className="hb-container hb-hero-inner">
        <div className="hb-hero-copy" data-reveal>
          <span className="hb-eyebrow"><Icon name="leaf" /> Fresh Food. Better Prices. A Healthier You.</span>
          <h1>Your Everyday Food Shopping, <span>Made Easier.</span></h1>
          <p className="hb-hero-lead">
            Browse food listings, compare prices from local sellers,
            and shop conveniently from one marketplace.
          </p>

          <form className="hb-hero-search" onSubmit={submit} role="search">
            <div className="hb-hero-search-input">
              <Icon name="search" />
              <label className="sr-only" htmlFor="hero-food-search">Search foodstuffs</label>
              <input
                id="hero-food-search"
                type="search"
                placeholder="Search for products..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <div className="hb-hero-location">
              <label className="sr-only" htmlFor="hero-state">State</label>
              <select id="hero-state" value={stateValue} onChange={(event) => onState(event.target.value)}>
                <option value="all">All states</option>
                {locationOptions.states.map((group) => (
                  <option key={group.state} value={group.state}>{group.state}</option>
                ))}
              </select>
              <label className="sr-only" htmlFor="hero-city">City or market</label>
              <select
                id="hero-city"
                value={location}
                onChange={(event) => onLocation(event.target.value)}
                disabled={!cities.length}
              >
                <option value="all">All markets</option>
                {cities.map((city) => <option key={city} value={city}>{city}</option>)}
              </select>
            </div>
            <button className="hb-btn hb-btn-accent hb-hero-search-submit" type="submit">
              Search <Icon name="arrow-right" />
            </button>
          </form>

          <div className="hb-hero-actions">
            <Link className="hb-btn hb-btn-accent hb-btn-lg" href="/shop">
              Start Shopping <Icon name="arrow-right" />
            </Link>
            <Link className="hb-btn hb-btn-ghost-light hb-btn-lg" href="/categories">
              Explore Categories <Icon name="grid" />
            </Link>
          </div>

          <div className="hb-hero-stats" aria-label="Marketplace highlights">
            <div><strong>{productCount}</strong><span>food items</span></div>
            <div><strong>{categoryCount}</strong><span>product groups</span></div>
            <div><strong>{sellerCount}</strong><span>listed sellers</span></div>
          </div>

          <p className="hb-hero-note">
            <Icon name="info" />
            {source === 'supabase'
              ? 'Prices are set by sellers and can change. Confirm price and availability before ordering.'
              : 'Example prices are illustrative only and are not live market quotes.'}
          </p>
        </div>

        <div className="hb-hero-visual" data-reveal>
          <div className="hb-hero-media">
            <Image
              src="/assets/products/tomatoes-basket.jpg"
              alt="Fresh Nigerian foodstuffs"
              fill
              priority
              sizes="(max-width: 900px) 100vw, 560px"
            />
            <span className="hb-hero-media-shade" aria-hidden="true" />
            <span className="hb-hero-media-badge"><Icon name="leaf" /> Food listings from local sellers</span>
            <div className="hb-hero-media-copy">
              <span>Fresh Food.</span>
              <span>Better Prices.</span>
              <span>A Healthier You.</span>
            </div>
          </div>

          <div className="hb-hero-float hb-hero-float-one">
            <span className="hb-float-icon"><Icon name="tag" /></span>
            <span><small>Price listings</small><strong>Compare sellers</strong></span>
          </div>
          <div className="hb-hero-float hb-hero-float-two">
            <span className="hb-float-icon"><Icon name="truck" /></span>
            <span><small>Listed markets</small><strong>{marketCount} location{marketCount === 1 ? '' : 's'}</strong></span>
          </div>
        </div>
      </div>
    </section>
  );
}
