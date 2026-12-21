'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from '../Icons';
import { readCart, subscribeToCart } from '../../lib/cart-store';
import { cartCount } from '../../lib/marketplace';

const links = [
  { href: '/', label: 'Home' },
  { href: '/shop', label: 'Shop' },
  { href: '/categories', label: 'Categories' },
  { href: '/prices', label: 'Compare Prices' },
  { href: '/register?role=seller', label: 'Become a Seller' },
  { href: '/about', label: 'About Us' },
  { href: '/contact', label: 'Contact' }
];

function matchesPath(pathname, href) {
  const cleanHref = href.split('?')[0];
  if (cleanHref === '/') return pathname === '/';
  return pathname === cleanHref || pathname.startsWith(`${cleanHref}/`);
}

export default function SiteHeader({
  query,
  setQuery,
  itemCount,
  onCartOpen,
  onSearch
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [navOpen, setNavOpen] = useState(false);
  const [localQuery, setLocalQuery] = useState('');
  const [liveCartCount, setLiveCartCount] = useState(Number(itemCount) || 0);
  const controlledSearch = typeof setQuery === 'function';
  const searchValue = controlledSearch ? (query || '') : localQuery;
  const updateSearch = controlledSearch ? setQuery : setLocalQuery;

  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.classList.toggle('hb-nav-open', navOpen);
    return () => document.body.classList.remove('hb-nav-open');
  }, [navOpen]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setNavOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (typeof itemCount === 'number') {
      setLiveCartCount(itemCount);
      return undefined;
    }
    const update = () => setLiveCartCount(cartCount(readCart()));
    update();
    return subscribeToCart(update);
  }, [itemCount]);

  const closeMenu = () => setNavOpen(false);

  const submitSearch = (event) => {
    event.preventDefault();
    closeMenu();
    if (typeof onSearch === 'function') {
      onSearch();
      return;
    }
    const value = searchValue.trim();
    router.push(value ? `/shop?q=${encodeURIComponent(value)}` : '/shop');
  };

  const handleNavClick = (event, href) => {
    closeMenu();
    if (href === '/' && pathname === '/') {
      event.preventDefault();
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      window.history.replaceState(null, '', '/');
    }
  };

  const searchForm = (className) => (
    <form className={`hb-nav-search ${className}`} role="search" onSubmit={submitSearch}>
      <Icon name="search" />
      <input
        type="search"
        value={searchValue}
        onChange={(event) => updateSearch(event.target.value)}
        placeholder="Search rice, beans, garri, vegetables..."
        aria-label="Search for food items"
      />
    </form>
  );

  return (
    <header className="hb-header">
      <div className="hb-container hb-header-inner">
        <Link
          className="hb-brand"
          href="/"
          aria-label="Harvest Basket home"
          onClick={(event) => handleNavClick(event, '/')}
        >
          <span className="hb-brand-mark" aria-hidden="true">
            <Icon name="basket" />
          </span>
          <span className="hb-brand-text">
            <strong>Harvest<span>Basket</span></strong>
            <small>Nigeria&apos;s Food Marketplace</small>
          </span>
        </Link>

        <nav className="hb-nav" aria-label="Main navigation">
          {links.map((link) => {
            const active = matchesPath(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`hb-nav-link${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={(event) => handleNavClick(event, link.href)}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hb-header-actions">
          {searchForm('hb-desktop-search')}

          <Link className="hb-login" href="/login" onClick={closeMenu}>
            Login
          </Link>
          <Link className="hb-header-cta" href="/register" onClick={closeMenu}>
            Register
          </Link>

          {typeof onCartOpen === 'function' ? (
            <button
              type="button"
              className="hb-cart-button"
              onClick={onCartOpen}
              aria-label={`Open cart, ${liveCartCount} items`}
            >
              <Icon name="cart" />
              <span className="hb-cart-count" aria-live="polite">{liveCartCount}</span>
            </button>
          ) : (
            <Link
              className="hb-cart-button"
              href="/checkout"
              aria-label={`Open cart, ${liveCartCount} items`}
            >
              <Icon name="cart" />
              <span className="hb-cart-count" aria-live="polite">{liveCartCount}</span>
            </Link>
          )}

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
        {searchForm('hb-mobile-search')}
      </div>

      <div id="hb-mobile-menu" className={`hb-mobile-menu${navOpen ? ' is-open' : ''}`}>
        <div className="hb-container hb-mobile-menu-inner">
          <nav className="hb-mobile-nav" aria-label="Mobile navigation">
            {links.map((link) => {
              const active = matchesPath(pathname, link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`hb-mobile-nav-link${active ? ' is-active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={(event) => handleNavClick(event, link.href)}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div className="hb-mobile-menu-actions">
            <Link className="hb-mobile-login" href="/login" onClick={closeMenu}>Login</Link>
            <Link className="hb-mobile-cta" href="/register" onClick={closeMenu}>Register</Link>
          </div>
        </div>
      </div>
    </header>
  );
}
