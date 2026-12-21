'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../Icons';
import { readCart, subscribeToCart } from '../../lib/cart-store';
import { cartCount } from '../../lib/marketplace';
import { getAccountRoleContext } from '../../lib/account-role';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';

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
  onSearch,
  variant = 'default',
  sampleCatalog = false
}) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [navOpen, setNavOpen] = useState(false);
  const [localQuery, setLocalQuery] = useState('');
  const [liveCartCount, setLiveCartCount] = useState(Number(itemCount) || 0);
  const [user, setUser] = useState(null);
  const [accountRole, setAccountRole] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMessage, setAuthMessage] = useState('');
  const controlledSearch = typeof setQuery === 'function';
  const searchValue = controlledSearch ? (query || '') : localQuery;
  const updateSearch = controlledSearch ? setQuery : setLocalQuery;

  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return undefined;
    }
    let active = true;
    const updateAccount = (nextUser) => {
      if (!active) return;
      setUser(nextUser || null);
      if (!nextUser) {
        setAccountRole(null);
        setAuthReady(true);
        setAuthMessage('');
        return;
      }

      setAuthReady(false);
      getAccountRoleContext(supabase, nextUser.id, {
        requestedRole: nextUser.user_metadata?.requested_role
      }).then((context) => {
        if (!active) return;
        setAccountRole(context.role);
        setAuthReady(true);
        setAuthMessage(context.roleError ? 'Your account details could not be checked.' : '');
      }).catch(() => {
        if (!active) return;
        setAccountRole(null);
        setAuthReady(true);
        setAuthMessage('Your account details could not be checked.');
      });
    };

    supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setAuthMessage('Your account status could not be checked.');
        return;
      }
      updateAccount(data.user || null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      updateAccount(session?.user || null);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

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

  const signOut = async () => {
    if (!supabase) {
      setAuthMessage('Supabase is not configured, so you could not be signed out.');
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAuthMessage('Could not sign out. Please try again.');
      return;
    }
    setUser(null);
    setAccountRole(null);
    setAuthReady(true);
    setAuthMessage('');
    closeMenu();
    router.replace('/');
    router.refresh();
  };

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
  const accountName = user?.user_metadata?.full_name?.trim()
    || user?.user_metadata?.name?.trim()
    || user?.email
    || user?.phone
    || 'My Account';
  const shortAccountName = user?.user_metadata?.full_name?.trim()?.split(/\s+/)[0]
    || user?.user_metadata?.name?.trim()?.split(/\s+/)[0]
    || 'My Account';
  const isSeller = accountRole === 'seller';

  return (
    <header className={`hb-header${variant === 'store' ? ' hb-store-header' : ''}`}>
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
          {sampleCatalog ? <span className="hb-store-sample-badge">Sample data</span> : null}
          {searchForm('hb-desktop-search')}

          {authReady && !user ? (
            <>
              <Link className="hb-login" href="/account/login" onClick={closeMenu}>Login</Link>
              <Link className="hb-header-cta" href="/account/register" onClick={closeMenu}>Create Account</Link>
            </>
          ) : null}
          {authReady && user ? (
            <details className="hb-account-menu">
              <summary aria-label={`Account menu for ${accountName}`}>
                <span>{shortAccountName}</span>
                <Icon name="chevron-down" />
              </summary>
              <div className="hb-account-menu-panel">
                <strong>{accountName}</strong>
                {isSeller ? (
                  <Link href="/seller/dashboard" onClick={closeMenu}>Seller Dashboard</Link>
                ) : (
                  <>
                    <Link href="/account" onClick={closeMenu}>My Account</Link>
                    <Link href="/account/orders" onClick={closeMenu}>My Orders</Link>
                  </>
                )}
                <button type="button" onClick={signOut}>Log out</button>
              </div>
            </details>
          ) : null}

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
      {authMessage ? <p className="hb-header-auth-message" role="alert">{authMessage}</p> : null}

      <div className="hb-container hb-mobile-search-row">
        {searchForm('hb-mobile-search')}
      </div>

      <div id="hb-mobile-menu" className={`hb-mobile-menu${navOpen ? ' is-open' : ''}`}>
        <div className="hb-container hb-mobile-menu-inner">
          {authReady ? (
            <div className="hb-mobile-menu-actions">
              {!user ? (
                <>
                  <Link className="hb-mobile-login" href="/account/login" onClick={closeMenu}>Login</Link>
                  <Link className="hb-mobile-cta" href="/account/register" onClick={closeMenu}>Create Account</Link>
                </>
              ) : (
                <div className="hb-mobile-account-actions">
                  <strong>{accountName}</strong>
                  {isSeller ? (
                    <Link className="hb-mobile-cta" href="/seller/dashboard" onClick={closeMenu}>Seller Dashboard</Link>
                  ) : (
                    <>
                      <Link className="hb-mobile-login" href="/account" onClick={closeMenu}>My Account</Link>
                      <Link className="hb-mobile-login" href="/account/orders" onClick={closeMenu}>My Orders</Link>
                    </>
                  )}
                  <button className="hb-mobile-cta hb-mobile-logout" type="button" onClick={signOut}>Log out</button>
                </div>
              )}
            </div>
          ) : null}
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
        </div>
      </div>
    </header>
  );
}
