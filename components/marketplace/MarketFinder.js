'use client';

import { useMemo } from 'react';
import { Icon } from '../Icons';
import { citiesForListingState } from '../../lib/marketplace';

export default function MarketFinder({ products, locationOptions, stateValue, location, onState, onLocation, onExplore }) {
  const cities = citiesForListingState(locationOptions, stateValue);
  const markets = useMemo(() => {
    const found = new Map();
    products.forEach((product) => {
      (product.sellers || []).forEach((seller) => {
        if (Number(seller.price) <= 0) return;
        const sellerState = locationOptions.states.find((group) => group.cities.includes(seller.location))?.state;
        if (stateValue !== 'all' && sellerState !== stateValue) return;
        if (location !== 'all' && seller.location !== location) return;
        const key = `${seller.shop}::${seller.location}`;
        const market = found.get(key) || {
          shop: seller.shop,
          location: seller.location,
          productIds: new Set()
        };
        market.productIds.add(product.id);
        found.set(key, market);
      });
    });
    return [...found.values()]
      .map((market) => ({ ...market, productCount: market.productIds.size }))
      .sort((a, b) => b.productCount - a.productCount || a.shop.localeCompare(b.shop))
      .slice(0, 6);
  }, [products, locationOptions, stateValue, location]);

  return (
    <section className="hb-section hb-market-finder" id="market-finder">
      <div className="hb-container">
        <div className="hb-section-head" data-reveal>
          <div>
            <span className="hb-kicker"><Icon name="map-pin" /> Market finder</span>
            <h2>Explore listed sellers near you</h2>
            <p>Choose a state or city to see catalogue sellers and compare products listed for that location.</p>
          </div>
        </div>
        <div className="hb-market-panel" data-reveal>
          <div className="hb-market-filters">
            <label className="hb-select-field">
              <span className="hb-sr-only">Choose a state</span>
              <select value={stateValue} onChange={(event) => onState(event.target.value)}>
                <option value="all">All states</option>
                {locationOptions.states.map((group) => <option key={group.state} value={group.state}>{group.state}</option>)}
              </select>
              <Icon name="chevron-down" />
            </label>
            <label className="hb-select-field">
              <span className="hb-sr-only">Choose a city</span>
              <select value={location} onChange={(event) => onLocation(event.target.value)}>
                <option value="all">All cities</option>
                {cities.map((city) => <option key={city} value={city}>{city}</option>)}
              </select>
              <Icon name="chevron-down" />
            </label>
          </div>
          {markets.length ? (
            <div className="hb-market-grid">
              {markets.map((market) => (
                <article className="hb-market-card" key={`${market.shop}-${market.location}`}>
                  <span className="hb-market-icon"><Icon name="building" /></span>
                  <div>
                    <h3>{market.shop}</h3>
                    <p><Icon name="map-pin" /> {market.location}</p>
                    <span>{market.productCount} listed product{market.productCount === 1 ? '' : 's'}</span>
                  </div>
                  <button
                    className="hb-market-link"
                    type="button"
                    onClick={() => {
                      const sellerState = locationOptions.states.find((group) => group.cities.includes(market.location))?.state;
                      if (stateValue === 'all') onState(sellerState || 'all');
                      onLocation(market.location);
                      onExplore();
                    }}
                    aria-label={`Compare prices at ${market.shop}`}
                  >
                    <Icon name="arrow-right" />
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="hb-market-empty">
              <Icon name="map-pin" />
              <p>No sellers are listed for this location yet. Try another city or state.</p>
            </div>
          )}
          <p className="hb-market-disclaimer">
            Seller names and locations come from catalogue listings and are not independently verified. Confirm details before visiting.
          </p>
        </div>
      </div>
    </section>
  );
}
