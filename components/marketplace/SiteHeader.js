'use client';

import Link from 'next/link';
import { Icon } from '../Icons';

const links = [
  { id: 'browse-products', label: 'Shop' },
  { id: 'categories', label: 'Categories' },
  { id: 'market-finder', label: 'Markets' },
  { id: 'about-us', label: 'About Us' },
  { id: 'contact', label: 'Contact' }
];

export default function SiteHeader({
  query,
  setQuery,
  itemCount,
  onCartOpen,
  onNavigate,
  navOpen,
  setNavOpen,
  activeId
}) {
  const go = (event, id) => {
    setNavOpen(false);
    onNavigate(event, id);
  };

  return (
    <header className="hb-header">
      <div className="hb-container hb-header-inner">
        <Link className="hb-brand" href="/" aria-label="Harvest Basket home" onClick={() => setNavOpen(false)}>
          <span className="hb-brand-mark"><Icon name="basket" /></span>
          <span className="hb-brand-text">
            <strong>Harvest<span>Basket</span></strong>
            <small>Nigeria&apos;s food marketplace</small>
          </span>
        </Link>

        <button
          type="button"
          className="hb-nav-toggle"
          aria-label={navOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={navOpen}
          onClick={() => setNavOpen((value) => !value)}
        >
          <Icon name={navOpen ? 'close' : 'menu'} />
        </button>

        <div className={`hb-header-panel${navOpen ? ' is-open' : ''}`}>
          <nav className="hb-nav" aria-label="Primary">
            {links.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                className={activeId === link.id ? 'is-active' : undefined}
                onClick={(event) => go(event, link.id)}
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="hb-header-right">
            <label className="hb-search" aria-label="Search for food items">
              <Icon name="search" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search egusi, rice, yam..."
              />
            </label>

            <Link className="hb-nav-link" href="/account/login" onClick={() => setNavOpen(false)}>
              Login
            </Link>
            <Link className="hb-btn hb-btn-primary hb-btn-small" href="/account/register" onClick={() => setNavOpen(false)}>
              Create account
            </Link>

            <button type="button" className="hb-cart-btn" onClick={onCartOpen} aria-label="Open cart">
              <Icon name="cart" />
              <span className="hb-cart-btn-label">Cart</span>
              <span className="hb-cart-count" aria-live="polite">{itemCount}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
