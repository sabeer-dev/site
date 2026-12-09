'use client';

import Link from 'next/link';
import { Icon } from '../Icons';

const links = [
  { id: 'browse-products', label: 'Shop' },
  { id: 'categories', label: 'Categories' },
  { id: 'become-a-seller', label: 'Become a Seller' },
  { id: 'why-us', label: 'About Us' },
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

  const search = (event) => {
    event.preventDefault();
    const browse = document.getElementById('browse-products');
    if (browse) browse.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <header className="hb-header">
      <div className="hb-container hb-header-inner">
        <Link className="hb-brand" href="/" aria-label="Harvest Basket home" onClick={() => setNavOpen(false)}>
          <span className="hb-brand-mark" aria-hidden="true">
            <Icon name="basket" />
          </span>
          <span className="hb-brand-text">
            <strong>Harvest<span>Basket</span></strong>
            <small>Nigeria&apos;s Food Marketplace</small>
          </span>
        </Link>

        <nav className="hb-nav" aria-label="Primary navigation">
          {links.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              className={`hb-nav-link${activeId === link.id ? ' is-active' : ''}`}
              onClick={(event) => go(event, link.id)}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hb-header-actions">
          <form className="hb-nav-search hb-desktop-search" role="search" onSubmit={search}>
            <Icon name="search" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search rice, beans, garri, vegetables..."
              aria-label="Search for food items"
            />
          </form>

          <Link className="hb-login" href="/account/login" onClick={() => setNavOpen(false)}>
            Login
          </Link>
          <Link className="hb-header-cta" href="/account/register" onClick={() => setNavOpen(false)}>
            Create Account
          </Link>

          <button type="button" className="hb-cart-button" onClick={onCartOpen} aria-label="Open cart">
            <Icon name="cart" />
            <span className="hb-cart-count" aria-live="polite">{itemCount}</span>
          </button>

          <button
            type="button"
            className="hb-menu-toggle"
            aria-label={navOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={navOpen}
            aria-controls="hb-mobile-menu"
            onClick={() => setNavOpen((value) => !value)}
          >
            <Icon name={navOpen ? 'close' : 'menu'} />
          </button>
        </div>
      </div>

      <div className="hb-container hb-mobile-search-row">
        <form className="hb-nav-search hb-mobile-search" role="search" onSubmit={search}>
          <Icon name="search" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search rice, beans, garri, vegetables..."
            aria-label="Search for food items"
          />
        </form>
      </div>

      <div id="hb-mobile-menu" className={`hb-mobile-menu${navOpen ? ' is-open' : ''}`}>
        <div className="hb-container hb-mobile-menu-inner">
          <nav className="hb-mobile-nav" aria-label="Mobile navigation">
            {links.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                className={`hb-mobile-nav-link${activeId === link.id ? ' is-active' : ''}`}
                onClick={(event) => go(event, link.id)}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="hb-mobile-menu-actions">
            <Link className="hb-mobile-login" href="/account/login" onClick={() => setNavOpen(false)}>Login</Link>
            <Link className="hb-mobile-cta" href="/account/register" onClick={() => setNavOpen(false)}>Create Account</Link>
          </div>
        </div>
      </div>
    </header>
  );
}
