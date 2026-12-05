'use client';

import Image from 'next/image';
import { Icon } from '../Icons';

const heroPhotos = [
  { src: '/assets/products/basmati-rice.jpg', alt: 'Rice grains', className: 'hb-hero-photo-main', label: 'Rice' },
  { src: '/assets/products/brown-beans.jpg', alt: 'Brown beans', className: 'hb-hero-photo-beans' },
  { src: '/assets/products/garri.jpg', alt: 'Garri', className: 'hb-hero-photo-garri' },
  { src: '/assets/products/tomatoes-basket.jpg', alt: 'Fresh tomatoes', className: 'hb-hero-photo-tomatoes' },
  { src: '/assets/categories/onions.jpg', alt: 'Onions', className: 'hb-hero-photo-onions' },
  { src: '/assets/products/fresh-pepper.jpg', alt: 'Fresh chilli peppers', className: 'hb-hero-photo-pepper' },
  { src: '/assets/products/palm-oil.jpg', alt: 'Palm oil', className: 'hb-hero-photo-oil' },
  { src: '/assets/products/maize.jpg', alt: 'Maize', className: 'hb-hero-photo-maize' },
  { src: '/assets/products/yam-10kg.jpg', alt: 'Yam tuber', className: 'hb-hero-photo-yam' }
];

export default function Hero({ onScroll, productCount, categoryCount, source }) {
  return (
    <section className="hb-hero" id="home">
      <div className="hb-hero-glow hb-hero-glow-one" aria-hidden="true" />
      <div className="hb-hero-glow hb-hero-glow-two" aria-hidden="true" />
      <div className="hb-container hb-hero-inner">
        <div className="hb-hero-copy" data-reveal>
          <span className="hb-eyebrow"><Icon name="leaf" /> Fresh food. Fair prices. Every day.</span>
          <h1>Buy Quality Foodstuffs at the <span>Best Prices</span></h1>
          <p className="hb-hero-lead">
            Discover fresh, affordable and quality foodstuffs from trusted sellers across Nigeria.
            Shop conveniently and get more value for your money.
          </p>
          <div className="hb-hero-actions">
            <button className="hb-btn hb-btn-primary hb-btn-lg" type="button" onClick={() => onScroll('browse-products')}>
              Shop Now <Icon name="arrow-right" />
            </button>
            <button className="hb-btn hb-btn-light hb-btn-lg" type="button" onClick={() => onScroll('categories')}>
              Explore Categories <Icon name="grid" />
            </button>
          </div>
          <div className="hb-hero-stats" aria-label="Marketplace highlights">
            <div><strong>{productCount}</strong><span>food items</span></div>
            <div><strong>{categoryCount}</strong><span>product groups</span></div>
            <div><strong>12</strong><span>shop categories</span></div>
          </div>
          <p className="hb-hero-note">
            <Icon name="info" />
            {source === 'supabase'
              ? 'Catalogue loaded from Supabase. Prices are illustrative until independently verified.'
              : 'Demo catalogue: these prices are illustrative, not live market quotes.'}
          </p>
        </div>

        <div className="hb-hero-visual" data-reveal>
          <div className="hb-hero-photo-grid">
            {heroPhotos.map((photo) => (
              <div className={`hb-hero-photo ${photo.className}`} key={photo.src}>
                <Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 900px) 45vw, 300px" priority={photo.className === 'hb-hero-photo-main'} />
                {photo.label ? <span className="hb-hero-photo-label">{photo.label}</span> : null}
              </div>
            ))}
          </div>
          <div className="hb-hero-float hb-hero-float-one">
            <span className="hb-float-icon"><Icon name="tag" /></span>
            <span><small>Price listings</small><strong>Compare sellers</strong></span>
          </div>
          <div className="hb-hero-float hb-hero-float-two">
            <span className="hb-float-icon"><Icon name="truck" /></span>
            <span><small>Market coverage</small><strong>Across Nigeria</strong></span>
          </div>
        </div>
      </div>
    </section>
  );
}
