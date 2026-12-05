'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchCatalog } from '../../lib/data-source';
import { bestSeller, cartCount, getDatabaseOffers, productMatches } from '../../lib/marketplace';
import { locationToState } from '../../data/catalog';
import SiteHeader from './SiteHeader';
import Hero from './Hero';
import Categories from './Categories';
import Products from './Products';
import Features from './Features';
import Offers from './Offers';
import HowItWorks from './HowItWorks';
import About from './About';
import Reviews from './Reviews';
import Cta from './Cta';
import SiteFooter from './SiteFooter';
import CartDrawer from './CartDrawer';
import InfoDialog from './InfoDialog';

const CART_KEY = 'hb:cart:v1';
const FAVORITES_KEY = 'hb:favorites:v1';
const NAV_IDS = ['home', 'browse-products', 'categories', 'why-us', 'offers', 'how-it-works', 'about-us', 'contact'];

function scrollToSection(id) {
  const target = document.getElementById(id);
  if (!target) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}

export default function Landing({ initialCatalog }) {
  const rootRef = useRef(null);
  const [catalog, setCatalog] = useState(initialCatalog || null);
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState(null);
  const [stateValue, setStateValue] = useState('all');
  const [location, setLocation] = useState('all');
  const [sort, setSort] = useState('popular');
  const [cart, setCart] = useState([]);
  const [cartReady, setCartReady] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const [favoritesReady, setFavoritesReady] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [infoType, setInfoType] = useState(null);
  const [navOpen, setNavOpen] = useState(false);
  const [activeId, setActiveId] = useState('home');

  useEffect(() => {
    if (initialCatalog) return undefined;
    let active = true;
    fetchCatalog().then((next) => {
      if (active) setCatalog(next);
    });
    return () => { active = false; };
  }, [initialCatalog]);

  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(CART_KEY) || '[]');
      if (Array.isArray(stored)) {
        setCart(stored.filter((item) => item && item.id && Number(item.qty) > 0));
      }
    } catch {
      setCart([]);
    }
    setCartReady(true);
  }, []);

  useEffect(() => {
    if (!cartReady) return;
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // Browsers with storage disabled can still use the basket for this visit.
    }
  }, [cart, cartReady]);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(FAVORITES_KEY) || '[]');
      if (Array.isArray(saved)) setFavorites(saved.filter((id) => typeof id === 'string'));
    } catch {
      setFavorites([]);
    }
    setFavoritesReady(true);
  }, []);

  useEffect(() => {
    if (!favoritesReady) return;
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // Keep wishlist changes for this visit if browser storage is unavailable.
    }
  }, [favorites, favoritesReady]);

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
    const root = rootRef.current;
    if (!root) return undefined;
    const elements = Array.from(root.querySelectorAll('[data-reveal]'));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      elements.forEach((element) => element.classList.add('is-visible'));
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [catalog]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      const marker = window.scrollY + 150;
      let current = NAV_IDS[0];
      NAV_IDS.forEach((id) => {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top + window.scrollY <= marker) current = id;
      });
      const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8;
      setActiveId(nearBottom ? 'contact' : current);
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        update();
        frame = 0;
      });
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', update);
    };
  }, []);

  const products = catalog?.products || [];
  const categories = catalog?.categories || [];
  const offers = useMemo(() => getDatabaseOffers(catalog || {}), [catalog]);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = products.filter((product) => {
      if (savedOnly && !favorites.includes(product.id)) return false;
      if (!productMatches(product, activeFilter?.match)) return false;
      const productCity = product.location || '';
      const productState = locationToState[productCity] || '';
      const sellerCities = (product.sellers || []).map((seller) => seller.location);
      const matchesState = stateValue === 'all' || productState === stateValue
        || sellerCities.some((city) => locationToState[city] === stateValue);
      const matchesCity = location === 'all' || productCity === location || sellerCities.includes(location);
      const haystack = [product.name, product.categoryLabel, product.shop, product.location, ...(product.tags || [])]
        .join(' ').toLowerCase();
      return matchesState && matchesCity && (!needle || haystack.includes(needle));
    });

    if (sort === 'price-low') {
      return [...list].sort((a, b) => {
        const sellerA = bestSeller(a);
        const sellerB = bestSeller(b);
        return (sellerA?.price || 0) - (sellerB?.price || 0);
      });
    }
    if (sort === 'price-high') {
      return [...list].sort((a, b) => {
        const sellerA = bestSeller(a);
        const sellerB = bestSeller(b);
        return (sellerB?.price || 0) - (sellerA?.price || 0);
      });
    }
    return list;
  }, [products, query, activeFilter, stateValue, location, sort, savedOnly, favorites]);

  const itemCount = cartCount(cart);

  const handleNavigate = (event, id, category) => {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    setNavOpen(false);
    if (category !== undefined) setActiveFilter(category || null);
    scrollToSection(id);
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', `#${id}`);
    }
  };

  const handleScroll = (id) => handleNavigate(null, id);

  const handleCategory = (category) => {
    setActiveFilter(category || null);
    handleScroll('browse-products');
  };

  const handleState = (value) => {
    setStateValue(value);
    setLocation('all');
  };

  const handleClear = () => {
    setQuery('');
    setActiveFilter(null);
    setStateValue('all');
    setLocation('all');
    setSort('popular');
    setSavedOnly(false);
  };

  const toggleFavorite = (id) => {
    setFavorites((current) => (
      current.includes(id) ? current.filter((savedId) => savedId !== id) : [...current, id]
    ));
  };

  const addToCart = (item) => {
    const price = Number(item.price) || 0;
    if (!price) return;
    setCart((current) => {
      const existing = current.find((entry) => entry.id === item.id);
      if (existing) {
        return current.map((entry) => entry.id === item.id ? { ...entry, qty: entry.qty + 1 } : entry);
      }
      return [...current, { ...item, price, qty: 1 }];
    });
  };

  const updateQty = (id, delta) => {
    setCart((current) => current
      .map((item) => item.id === id ? { ...item, qty: item.qty + delta } : item)
      .filter((item) => item.qty > 0));
  };

  const removeItem = (id) => setCart((current) => current.filter((item) => item.id !== id));

  return (
    <div className="hb-site" ref={rootRef}>
      <SiteHeader
        query={query}
        setQuery={setQuery}
        itemCount={itemCount}
        onCartOpen={() => setCartOpen(true)}
        onNavigate={handleNavigate}
        navOpen={navOpen}
        setNavOpen={setNavOpen}
        activeId={activeId}
      />
      <main>
        <Hero
          onScroll={handleScroll}
          productCount={products.length}
          categoryCount={categories.length}
          source={catalog?.source}
        />
        <Categories products={products} activeCategoryId={activeFilter?.id} onCategory={handleCategory} />
        <Products
          matches={matches}
          allCount={products.length}
          query={query}
          setQuery={setQuery}
          categories={categories}
          categoryId={activeFilter?.id}
          activeFilter={activeFilter}
          onCategory={handleCategory}
          stateValue={stateValue}
          onState={handleState}
          location={location}
          onLocation={setLocation}
          sort={sort}
          onSort={setSort}
          onClear={handleClear}
          onAddToCart={addToCart}
          favorites={favorites}
          onToggleFavorite={toggleFavorite}
          savedOnly={savedOnly}
          onSavedOnly={setSavedOnly}
        />
        <Features />
        <Offers offers={offers} onScroll={handleScroll} />
        <HowItWorks />
        <About productCount={products.length} />
        <Reviews />
        <Cta onScroll={handleScroll} />
      </main>
      <SiteFooter onNavigate={handleNavigate} onInfo={setInfoType} source={catalog?.source} />
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={updateQty}
        onRemove={removeItem}
        onClear={() => setCart([])}
      />
      <InfoDialog type={infoType} onClose={() => setInfoType(null)} />
    </div>
  );
}
