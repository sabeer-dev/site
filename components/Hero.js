'use client';

import { Icon } from './Icons';
import { locationOptions, suggestions } from '../data/catalog';

export default function Hero({
  query,
  setQuery,
  location,
  onLocation,
  onSuggestion,
  onScroll,
  productCount,
  categoryCount,
  locationCount
}) {
  const handleSubmit = (event) => {
    event.preventDefault();
    onScroll('browse-products');
  };

  return (
    <section className="hero section" id="home">
      <div className="hero-backdrop" aria-hidden="true" />
      <div className="container hero-inner">
        <div className="hero-copy">
          <span className="hero-eyebrow"><Icon name="sparkles" /> Nigeria&apos;s food price comparison demo</span>
          <h1>Know Your Food Prices <span className="accent">Before You Shop.</span></h1>
          <p className="lead">
            Compare food prices across Nigerian markets, discover affordable sellers, and make smarter shopping decisions.
          </p>

          <form className="search-panel" id="hero-search-form" role="search" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="hero-search">Search for a food product</label>
            <label className="sr-only" htmlFor="hero-location">Choose a location</label>
            <div className="hero-search-grid">
              <div className="search-field">
                <Icon name="search" />
                <input
                  id="hero-search"
                  type="search"
                  placeholder="Search rice, beans, garri, yam..."
                  autoComplete="off"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
              <div className="hero-location-field">
                <Icon name="map-pin" />
                <select
                  id="hero-location"
                  value={location}
                  onChange={(event) => onLocation(event.target.value, false)}
                >
                  <option value="all">All locations</option>
                  {locationOptions.map((group) => (
                    <optgroup key={group.group} label={group.group}>
                      {group.items.map((item) => <option key={item} value={item}>{item}</option>)}
                    </optgroup>
                  ))}
                </select>
                <Icon name="chevron-down" className="chevron" />
              </div>
              <button className="btn btn-primary hero-search-btn" type="submit">
                Explore Prices <Icon name="arrow-right" />
              </button>
            </div>
            <div className="suggestions">
              <span>Popular:</span>
              {suggestions.map((item) => (
                <button
                  key={item}
                  className="suggestion-chip"
                  type="button"
                  onClick={() => onSuggestion(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </form>

          <p className="hero-demo-note"><Icon name="info" /> Sample catalogue for demonstration. No real prices or purchases.</p>
          <div className="hero-trust" aria-label="Marketplace features">
            <span><Icon name="check-circle" /> Market-level sample prices</span>
            <span><Icon name="map-pin" /> State &amp; city filters</span>
            <span><Icon name="heart" /> Saved favourites</span>
          </div>
        </div>

        <div
          className="hero-visual"
          role="img"
          aria-label="Food photography from the sample catalogue beside a comparison card"
        >
          <div className="hero-glow" />
          <div className="photo-collage">
            <div className="photo-main">
              <img src="/assets/products/basmati-rice.jpg" alt="" loading="eager" decoding="async" />
              <span className="photo-label">Rice &amp; Grains</span>
            </div>
            <div className="photo-tile photo-tile-one">
              <img src="/assets/products/fresh-pepper.jpg" alt="" loading="eager" decoding="async" />
            </div>
            <div className="photo-tile photo-tile-two">
              <img src="/assets/products/palm-oil.jpg" alt="" loading="eager" decoding="async" />
            </div>
            <div className="photo-tile photo-tile-three">
              <img src="/assets/products/tomatoes-basket.jpg" alt="" loading="eager" decoding="async" />
            </div>
          </div>
          <div className="app-window">
            <div className="app-top">
              <div className="app-dots"><span /><span /><span /></div>
              <span className="app-url">naijafoodprices.ng/compare</span>
              <span className="app-live"><span /> Demo</span>
            </div>
            <div className="app-body">
              <div className="app-heading">
                <div><span className="mini-label">Comparing</span><p className="app-product-name">Basmati Rice · 5kg</p></div>
                <span className="app-count">3 offers</span>
              </div>
              <div className="app-row best">
                <div className="app-seller">
                  <span className="seller-avatar green">L</span>
                  <div><strong>Lagos Food Market</strong><small>Lagos · pickup today</small></div>
                </div>
                <div className="app-price"><strong>₦8,500</strong><small>Best sample price</small></div>
              </div>
              <div className="app-row">
                <div className="app-seller">
                  <span className="seller-avatar">K</span>
                  <div><strong>Kano Grains Hub</strong><small>Kano · market stall</small></div>
                </div>
                <div className="app-price"><strong>₦8,900</strong><small>Sample price</small></div>
              </div>
              <div className="app-row">
                <div className="app-seller">
                  <span className="seller-avatar">A</span>
                  <div><strong>Alaba Global Foods</strong><small>Lagos · delivery</small></div>
                </div>
                <div className="app-price"><strong>₦9,200</strong><small>Sample price</small></div>
              </div>
              <div className="app-savings">
                <Icon name="check-circle" /> You could save <strong>₦700</strong> on this demo comparison.
              </div>
            </div>
          </div>
          <div className="float-card float-save">
            <Icon name="tag" />
            <div><small>Demo saving</small><strong>₦700</strong></div>
          </div>
          <div className="float-card float-location">
            <Icon name="map-pin" />
            <div><small>Locations covered</small><strong>{locationCount}</strong></div>
          </div>
        </div>
      </div>
    </section>
  );
}
