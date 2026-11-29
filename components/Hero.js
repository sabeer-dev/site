'use client';

import { Icon } from './Icons';
import { suggestions } from '../data/catalog';

export default function Hero({ query, setQuery, onSuggestion, onScroll, productCount, categoryCount }) {
  const handleSubmit = (event) => {
    event.preventDefault();
    onScroll('browse-products');
  };

  return (
    <section className="hero section" id="home">
      <div className="container hero-inner">
        <div className="hero-copy">
          <h1>Compare Prices. <span className="accent">Save More.</span> Shop Smarter.</h1>
          <p className="lead">
            Find affordable prices for everyday food and groceries across Nigeria. Compare options before you spend your money.
          </p>

          <form className="search-panel" id="hero-search-form" role="search" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="hero-search">Search for a product</label>
            <div className="search-box">
              <div className="search-field">
                <Icon name="search" />
                <input
                  id="hero-search"
                  type="search"
                  placeholder="Search rice, palm oil, tomatoes, beans..."
                  autoComplete="off"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
              <button className="btn btn-primary" type="submit">
                Search <Icon name="arrow-right" />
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

          <div className="hero-actions">
            <button className="btn btn-primary" type="button" onClick={() => onScroll('browse-products')}>
              Explore Products <Icon name="arrow-right" />
            </button>
            <button className="btn btn-secondary" type="button" onClick={() => onScroll('how-it-works')}>
              How It Works
            </button>
          </div>

          <div className="hero-trust" aria-label="Platform highlights">
            <span><Icon name="check-circle" /> <span>{productCount}</span> sample products</span>
            <span><Icon name="check-circle" /> {categoryCount} food categories</span>
            <span><Icon name="check-circle" /> Clear demo data</span>
          </div>
        </div>

        <div
          className="hero-visual"
          role="img"
          aria-label="Illustration of the Naija Food Prices comparison screen showing three sellers and their sample prices"
        >
          <div className="hero-glow" />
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
            <div><small>Best price in</small><strong>Lagos</strong></div>
          </div>
        </div>
      </div>
    </section>
  );
}
