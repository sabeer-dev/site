'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Icon } from '../Icons';
import { formatPrice } from '../../lib/format';
import { bestSeller, getUnit } from '../../lib/marketplace';

const whyItems = [
  { icon: 'tag', title: 'Transparent Pricing', text: 'See the seller, location and listed price before you buy.' },
  { icon: 'building', title: 'Seller details', text: 'Compare listed shop names, locations and available offers.' },
  { icon: 'leaf', title: 'Everyday products', text: 'Browse food listings across staples, produce and packaged goods.' },
  { icon: 'cart', title: 'Convenient Shopping', text: 'Search, compare and fill your basket from one marketplace.' }
];

function BestSellerCard({ product, onAddToCart }) {
  const [added, setAdded] = useState(false);
  const seller = bestSeller(product);
  const price = seller ? Number(seller.price) : 0;
  const unit = getUnit(product.name);

  const add = () => {
    if (!seller || !price) return;
    onAddToCart({
      id: `${product.id}:${seller.id || `${seller.shop}:${seller.location}`}`,
      product_id: product.id,
      seller_id: seller.id || null,
      name: product.name,
      image: product.image,
      price,
      unit,
      shop: seller.shop || product.shop || '',
      location: seller.location || product.location || ''
    });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  };

  return (
    <article className="hb-best-card" data-reveal>
      <Link className="hb-best-media" href={`/product/${encodeURIComponent(product.id)}`} aria-label={`View ${product.name}`}>
        <Image src={product.image} alt={product.name} fill sizes="(max-width: 640px) 100vw, (max-width: 1100px) 40vw, 220px" />
        <span className="hb-best-tag">{product.categoryLabel || 'Foodstuff'}</span>
      </Link>
      <div className="hb-best-body">
        <h3>
          <Link href={`/product/${encodeURIComponent(product.id)}`}>{product.name}</Link>
        </h3>
        <p className="hb-best-meta">
          <Icon name="map-pin" />
          <span>{seller?.location || product.location || 'Nigeria'}</span>
        </p>
        <div className="hb-best-price">
          <strong>{formatPrice(price)}</strong>
          <span>{unit}</span>
        </div>
        <button
          className={`hb-btn hb-btn-primary hb-best-add${added ? ' is-added' : ''}`}
          type="button"
          onClick={add}
          disabled={!seller || !price}
        >
          {added ? <><Icon name="check" /> Added</> : <><Icon name="cart" /> Add to Cart</>}
        </button>
      </div>
    </article>
  );
}

export default function BestSellers({ products = [], onAddToCart, onViewAll }) {
  const picks = useMemo(() => {
    return products
      .filter((product) => bestSeller(product))
      .slice(0, 4);
  }, [products]);

  if (!picks.length) return null;

  return (
    <section className="hb-section hb-best-sellers" id="best-sellers">
      <div className="hb-container">
        <div className="hb-section-head" data-reveal>
          <div>
            <span className="hb-kicker"><Icon name="sparkles" /> From the catalogue</span>
            <h2>Featured Products</h2>
            <p>A small selection from currently listed products — not a sales ranking.</p>
          </div>
          <button className="hb-link-btn" type="button" onClick={onViewAll}>
            View All <Icon name="arrow-right" />
          </button>
        </div>

        <div className="hb-best-layout">
          <div className="hb-best-grid" role="region" aria-label="Featured products" tabIndex={0}>
            {picks.map((product) => (
              <BestSellerCard key={product.id} product={product} onAddToCart={onAddToCart} />
            ))}
          </div>

          <aside className="hb-best-side">
            <div className="hb-why-panel" id="why-us" data-reveal>
              <h3>Why Choose <span>Harvest Basket?</span></h3>
              <ul>
                {whyItems.map((item) => (
                  <li key={item.title}>
                    <span className="hb-why-icon"><Icon name={item.icon} /></span>
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="hb-seller-mini" id="become-a-seller" data-reveal>
              <span className="hb-kicker hb-kicker-light"><Icon name="sprout" /> For sellers</span>
              <h3>Are You a Foodstuff Seller?</h3>
              <p>Share your store and listings with Harvest Basket customers.</p>
              <Link className="hb-btn hb-btn-accent" href="/register?role=seller">
                Become a Seller <Icon name="arrow-right" />
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
