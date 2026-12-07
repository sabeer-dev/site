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

        <nav className={`hb-nav${navOpen ? ' is-open' : ''}`} id="hb-primary-nav" aria-label="Primary navigation">
          <Link
            className={`hb-nav-link${activeId === 'home' ? ' is-active' : ''}`}
            href="/"
            aria-current={activeId === 'home' ? 'page' : undefined}
            onClick={() => setNavOpen(false)}
          >
            Home
          </Link>
          {links.map((link) => (
            <a
              key={link.id}
              className={`hb-nav-link${activeId === link.id ? ' is-active' : ''}`}
              href={`#${link.id}`}
              aria-current={activeId === link.id ? 'page' : undefined}
              onClick={(event) => go(event, link.id)}
            >
              {link.label}
            </a>
          ))}
          <Link className="hb-nav-link" href="/account" onClick={() => setNavOpen(false)}>
            My Account
          </Link>
          <div className="hb-mobile-actions">
            <form className="hb-mobile-search" role="search" onSubmit={(event) => go(event, 'browse-products')}>
              <label className="hb-sr-only" htmlFor="hb-mobile-search-input">Search foodstuffs</label>
              <Icon name="search" />
              <input
                id="hb-mobile-search-input"
                type="search"
                value={query}
                placeholder="Search rice, beans, garri..."
                autoComplete="off"
                onChange={(event) => setQuery(event.target.value)}
              />
              <button type="submit" aria-label="Search products"><Icon name="arrow-right" /></button>
            </form>
          </div>
        </nav>

        <form className="hb-nav-search" role="search" onSubmit={(event) => go(event, 'browse-products')}>
          <label className="hb-sr-only" htmlFor="hb-nav-search-input">Search foodstuffs</label>
          <Icon name="search" />
          <input
            id="hb-nav-search-input"
            type="search"
            value={query}
            placeholder="Search rice, beans, garri..."
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
          />
          <button type="submit" aria-label="Search products"><Icon name="arrow-right" /></button>
        </form>

        <div className="hb-header-actions">
          <button className="hb-cart-button" type="button" onClick={onCartOpen} aria-label={`Open shopping list, ${itemCount} item${itemCount === 1 ? '' : 's'}`}>
            <Icon name="cart" />
            <span className="hb-cart-count">{itemCount}</span>
          </button>
          <button
            className="hb-menu-toggle"
            type="button"
            aria-label={navOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={navOpen}
            aria-controls="hb-primary-nav"
            onClick={() => setNavOpen(!navOpen)}
          >
            <Icon name={navOpen ? 'close' : 'menu'} />
          </button>
        </div>
      </div>
    </header>
  );
}
