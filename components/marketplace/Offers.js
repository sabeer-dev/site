'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '../Icons';
import { formatPrice } from '../../lib/format';
import { getUnit } from '../../lib/marketplace';

export default function Offers({ offers, onScroll }) {
  return (
    <section className="hb-offers" id="offers">
      <div className="hb-offers-bg" aria-hidden="true">
        <Image src="/assets/products/palm-oil.jpg" alt="" fill sizes="100vw" />
      </div>
      <div className="hb-container hb-offers-inner">
        <div className="hb-offers-copy" data-reveal>
          <span className="hb-kicker hb-kicker-light"><Icon name="percent" /> Special offers</span>
          <h2>Compare listed prices</h2>
          <p>
            We will feature deals when verified current prices and previous-price records are available.
            No savings are estimated from illustrative catalogue data.
          </p>
          <button className="hb-btn hb-btn-accent hb-btn-lg" type="button" onClick={() => onScroll('browse-products')}>
            Shop Now <Icon name="arrow-right" />
          </button>
        </div>

        <div className="hb-offers-list" data-reveal>
          {offers.length ? offers.slice(0, 3).map((offer) => (
            <article className="hb-offer-card" key={offer.id}>
              <span className="hb-offer-image">
                <Image src={offer.image} alt={offer.name} fill sizes="120px" />
              </span>
              <div className="hb-offer-body">
                <span className="hb-offer-ribbon">-{offer.percent}%</span>
                <h3>{offer.name}</h3>
                <p className="hb-offer-unit">{getUnit(offer.name)} · {offer.seller?.shop || offer.shop}</p>
                <div className="hb-offer-price">
                  <strong>{formatPrice(offer.price)}</strong>
                  <s>{formatPrice(offer.was)}</s>
                  <span>Save {formatPrice(offer.saving)}</span>
                </div>
              </div>
              <Link className="hb-offer-link" href={`/product/${encodeURIComponent(offer.id)}`} aria-label={`View ${offer.name}`}>
                <Icon name="arrow-right" />
              </Link>
            </article>
          )) : (
            <div className="hb-offer-empty">
              <Icon name="tag" />
              <h3>No verified offers yet</h3>
              <p>There are no verified current deals to show. Browse the catalogue to compare its illustrative prices.</p>
              <button className="hb-btn hb-btn-light" type="button" onClick={() => onScroll('browse-products')}>Browse all food</button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
