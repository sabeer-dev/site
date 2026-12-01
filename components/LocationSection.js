'use client';

import { useMemo } from 'react';
import { Icon } from './Icons';
import { locationOptions, quickLocations } from '../data/catalog';

export default function LocationSection({ location, market, markets, products, onLocation, onMarket }) {
  const label = location === 'all' ? 'all locations' : location;
  const marketLabel = market === 'all' ? 'all markets' : market;
  const help = `Showing sample food prices in ${label} from ${marketLabel}. Change the selection any time to explore another area.`;

  const marketStats = useMemo(() => {
    const found = new Map();
    const addOffer = (name, city) => {
      if (!name) return;
      const current = found.get(name) || { name, city: city || 'Nigeria', count: 0 };
      current.count += 1;
      if (!current.city && city) current.city = city;
      found.set(name, current);
    };

    products.forEach((product) => {
      addOffer(product.shop, product.location);
      (product.sellers || []).forEach((seller) => addOffer(seller.shop, seller.location));
    });

    return [...found.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [products]);

  const handleSubmit = (event) => {
    event.preventDefault();
    onLocation(location, true);
  };

  return (
    <section className="section location-section" id="location">
      <div className="container">
        <div className="section-heading heading-split">
          <div>
            <span className="section-tag"><Icon name="map-pin" /> Popular markets</span>
            <h2>Popular markets in Nigeria</h2>
            <p>
              Explore sample seller activity across major Nigerian markets, then narrow the
              catalogue to the state, city or market closest to you.
            </p>
          </div>
          <div className="demo-note">
            <Icon name="info" />
            <span><strong>Sample activity:</strong> market names and offer counts come from the demo seller rows.</span>
          </div>
        </div>

        <div className="market-grid" aria-label="Popular markets">
          {marketStats.map((item) => (
            <button
              className={`market-card${market === item.name ? ' active' : ''}`}
              type="button"
              key={item.name}
              aria-pressed={market === item.name}
              onClick={() => onMarket(item.name, true)}
            >
              <span className="market-card-top">
                <span className="market-icon"><Icon name="building" /></span>
                <span className="market-offers">{item.count} sample {item.count === 1 ? 'offer' : 'offers'}</span>
              </span>
              <strong>{item.name}</strong>
              <span className="market-city"><Icon name="map-pin" /> {item.city}</span>
              <span className="market-cta">View local prices <Icon name="arrow-right" /></span>
            </button>
          ))}
        </div>

        <div className="location-card">
          <div className="location-copy">
            <span className="section-tag"><Icon name="map-pin" /> Find food prices near you</span>
            <h3>Focus the catalogue on your area</h3>
            <p>Choose a Nigerian city and market to focus the sample food catalogue on prices near you. The demo currently uses city-level locations.</p>
            <div className="quick-locations" role="group" aria-label="Quick location choices">
              {quickLocations.map((item) => (
                <button
                  key={item}
                  className={`quick-location${location === item ? ' active' : ''}`}
                  type="button"
                  onClick={() => onLocation(item, true)}
                >
                  {item === 'Abuja (FCT)' ? 'Abuja' : item}
                </button>
              ))}
            </div>
          </div>
          <form className="location-form" onSubmit={handleSubmit}>
            <label htmlFor="location-select">State or city</label>
            <div className="select-wrap">
              <Icon name="map-pin" />
              <select
                id="location-select"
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
            <label htmlFor="location-market-select">Market or seller</label>
            <div className="select-wrap">
              <Icon name="building" />
              <select
                id="location-market-select"
                value={market}
                onChange={(event) => onMarket(event.target.value, false)}
              >
                <option value="all">All markets</option>
                {markets.map((shop) => <option key={shop} value={shop}>{shop}</option>)}
              </select>
              <Icon name="chevron-down" className="chevron" />
            </div>
            <button className="btn btn-primary btn-block" type="submit">
              See local prices <Icon name="arrow-right" />
            </button>
            <p className="form-help">{help}</p>
          </form>
        </div>
      </div>
    </section>
  );
}
