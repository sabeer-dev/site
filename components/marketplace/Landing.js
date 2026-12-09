'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchCatalog } from '../../lib/data-source';
import { bestSeller, cartCount, productMatches, sellersForLocation } from '../../lib/marketplace';
import { locationToState } from '../../data/catalog';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { CART_STORAGE_KEY, saveCart } from '../../lib/cart-store';
import SiteHeader from './SiteHeader';
import Hero from './Hero';
import Categories from './Categories';
import MarketFinder from './MarketFinder';
import RecentPrices from './RecentPrices';
import FoodPriceTrends from './FoodPriceTrends';
import Products from './Products';
import BestSellers from './BestSellers';
import HowItWorks from './HowItWorks';
import Faq from './Faq';
import Reviews from './Reviews';
import Cta from './Cta';
import SiteFooter from './SiteFooter';
import CartDrawer from './CartDrawer';
import InfoDialog from './InfoDialog';

const FAVORITES_KEY = 'hb:favorites:v1';
const PRICE_ALERTS_KEY = 'hb:price-alerts:v1';
const NAV_IDS = ['home', 'categories', 'browse-products', 'market-finder', 'why-us', 'become-a-seller', 'how-it-works', 'faq', 'contact'];

function scrollToSection(id) {
  const target = document.getElementById(id);
  if (!target) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}

export default function Landing({ initialCatalog, siteSettings }) {
  const rootRef = useRef(null);
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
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
  const [wishlistMode, setWishlistMode] = useState('loading');
  const [wishlistBusyId, setWishlistBusyId] = useState('');
  const [priceAlerts, setPriceAlerts] = useState({});
  const [priceAlertsReady, setPriceAlertsReady] = useState(false);
  const [alertMessage, setAlertMessage] = useState('');
  const [savedOnly, setSavedOnly] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [infoType, setInfoType] = useState(null);
  const [navOpen, setNavOpen] = useState(false);
  const [activeId, setActiveId] = useState('home');
  const products = catalog?.products || [];
  const categories = catalog?.categories || [];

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
      const stored = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) || '[]');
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
    saveCart(cart);
  }, [cart, cartReady]);

  useEffect(() => {
    let active = true;
    const loadFavorites = async () => {
      let localFavorites = [];
      try {
        const saved = JSON.parse(window.localStorage.getItem(FAVORITES_KEY) || '[]');
        if (Array.isArray(saved)) localFavorites = saved.filter((id) => typeof id === 'string');
      } catch {
        localFavorites = [];
      }

      if (!supabase) {
        if (active) {
          setFavorites(localFavorites);
          setWishlistMode('guest');
          setFavoritesReady(true);
        }
        return;
      }

      try {
        const { data: { session }, error: authError } = await supabase.auth.getSession();
        if (authError) throw authError;
        const user = session?.user || null;
        if (!user) {
          if (active) {
            setFavorites(localFavorites);
            setWishlistMode('guest');
            setFavoritesReady(true);
          }
          return;
        }

        const { data, error } = await supabase
          .from('customer_wishlist')
          .select('product_id')
          .eq('user_id', user.id);
        if (error) throw error;
        if (active) {
          setFavorites((data || []).map((item) => item.product_id));
          setWishlistMode('account');
          setFavoritesReady(true);
        }
      } catch (error) {
        if (active) {
          setFavorites([]);
          setWishlistMode('unavailable');
          setFavoritesReady(true);
          setAlertMessage(error.message || 'Your account wishlist could not be loaded.');
        }
      }
    };

    loadFavorites();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!favoritesReady || wishlistMode !== 'guest') return;
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // Keep wishlist changes for this visit if browser storage is unavailable.
    }
  }, [favorites, favoritesReady, wishlistMode]);

  useEffect(() => {
    try {
      const savedAlerts = JSON.parse(window.localStorage.getItem(PRICE_ALERTS_KEY) || '{}');
      if (savedAlerts && typeof savedAlerts === 'object' && !Array.isArray(savedAlerts)) {
        setPriceAlerts(savedAlerts);
      }
    } catch {
      setPriceAlerts({});
    }
    setPriceAlertsReady(true);
  }, []);

  useEffect(() => {
    if (!priceAlertsReady) return;
    try {
      window.localStorage.setItem(PRICE_ALERTS_KEY, JSON.stringify(priceAlerts));
    } catch {
      // Alerts remain active for this visit if browser storage is disabled.
    }
  }, [priceAlerts, priceAlertsReady]);

  useEffect(() => {
    if (!priceAlertsReady || !Object.keys(priceAlerts).length) return undefined;
    let active = true;
    let checking = false;
    const checkForPriceDrops = async () => {
      if (checking || !navigator.onLine || !('Notification' in window) || Notification.permission !== 'granted') return;
      checking = true;
      try {
        if (!supabase) {
          if (active) setAlertMessage('Price alerts require Supabase and the customer-features migration.');
          return;
        }
        const updatedAlerts = {};
        await Promise.all(Object.entries(priceAlerts).map(async ([productId, baseline]) => {
          const { data, error } = await supabase
            .from('price_observations')
            .select('seller_id, shop, location, price, observed_at')
            .eq('product_id', productId)
            .eq('verification_status', 'verified')
            .order('observed_at', { ascending: false })
            .limit(100);
          if (!active) return;
          if (error) {
            setAlertMessage(`Price alert could not be checked: ${error.message}`);
            return;
          }
          const seenSellers = new Set();
          const latestBySeller = (data || []).filter((row) => {
            if (seenSellers.has(row.seller_id)) return false;
            seenSellers.add(row.seller_id);
            return true;
          });
          const lowest = latestBySeller.reduce((current, row) => (
            !current || Number(row.price) < Number(current.price) ? row : current
          ), null);
          if (!lowest || Number(lowest.price) === Number(baseline.price)) return;
          updatedAlerts[productId] = {
            price: Number(lowest.price),
            observed_at: lowest.observed_at,
            shop: lowest.shop,
            location: lowest.location
          };
          if (Number(lowest.price) < Number(baseline.price)) {
            const product = products.find((item) => item.id === productId);
            new Notification(`Price drop: ${product?.name || 'Saved food item'}`, {
              body: `Lowest verified price is now ₦${Number(lowest.price).toLocaleString('en-NG')} at ${lowest.shop}, ${lowest.location}.`
            });
          }
        }));
        if (active && Object.keys(updatedAlerts).length) {
          setPriceAlerts((current) => ({ ...current, ...updatedAlerts }));
        }
      } catch (error) {
        if (active) setAlertMessage(`Price alert could not be checked: ${error.message || 'notification service unavailable.'}`);
      } finally {
        checking = false;
      }
    };

    checkForPriceDrops();
    const timer = window.setInterval(checkForPriceDrops, 5 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [priceAlerts, priceAlertsReady, products]);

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

  const sellerCount = useMemo(() => {
    const listed = new Set();
    products.forEach((product) => {
      (product.sellers || []).forEach((seller) => {
        if (seller?.shop) listed.add(`${seller.shop}::${seller.location || ''}`);
      });
    });
    return listed.size;
  }, [products]);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = products.flatMap((product) => {
      if (savedOnly && !favorites.includes(product.id)) return [];
      if (!productMatches(product, activeFilter?.match)) return [];
      const eligibleSellers = sellersForLocation(product, { state: stateValue, city: location });
      if (!eligibleSellers.length) return [];
      const haystack = [product.name, product.categoryLabel, product.shop, product.location, ...(product.tags || [])]
        .join(' ').toLowerCase();
      if (needle && !haystack.includes(needle)) return [];
      return [{ ...product, selectedSeller: eligibleSellers[0], sellerCount: eligibleSellers.length }];
    });

    if (sort === 'price-low') {
      return [...list].sort((a, b) => {
        const sellerA = a.selectedSeller || bestSeller(a);
        const sellerB = b.selectedSeller || bestSeller(b);
        return (sellerA?.price || 0) - (sellerB?.price || 0);
      });
    }
    if (sort === 'price-high') {
      return [...list].sort((a, b) => {
        const sellerA = a.selectedSeller || bestSeller(a);
        const sellerB = b.selectedSeller || bestSeller(b);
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

  const handleSearch = () => handleNavigate(null, 'browse-products');

  const handleCategory = (category) => {
    setActiveFilter(category || null);
    handleScroll('browse-products');
  };

  const handleState = (value) => {
    setStateValue(value);
    setLocation('all');
  };

  const handleLocation = (value) => {
    setLocation(value);
    if (value !== 'all' && locationToState[value]) setStateValue(locationToState[value]);
  };

  const handleClear = () => {
    setQuery('');
    setActiveFilter(null);
    setStateValue('all');
    setLocation('all');
    setSort('popular');
    setSavedOnly(false);
  };

  const toggleFavorite = async (id) => {
    if (wishlistMode === 'loading') {
      setAlertMessage('Your saved products are loading. Please try again in a moment.');
      return;
    }
    if (wishlistBusyId) return;
    if (wishlistMode === 'unavailable') {
      setAlertMessage('Your account wishlist is unavailable. Please try again later or contact support.');
      return;
    }

    if (wishlistMode === 'account') {
      if (!supabase) {
        setAlertMessage('Supabase is not configured, so your wishlist change was not saved.');
        return;
      }
      const isSaved = favorites.includes(id);
      setWishlistBusyId(id);
      try {
        const result = isSaved
          ? await supabase.from('customer_wishlist').delete().eq('product_id', id)
          : await supabase.from('customer_wishlist').insert({ product_id: id });
        if (result.error) throw result.error;
        setFavorites((current) => isSaved
          ? current.filter((savedId) => savedId !== id)
          : [...current, id]);
        setAlertMessage(isSaved ? 'Product removed from your account wishlist.' : 'Product saved to your account wishlist.');
      } catch (error) {
        setAlertMessage(error.message || 'Your wishlist change could not be saved.');
      } finally {
        setWishlistBusyId('');
      }
      return;
    }

    setFavorites((current) => (
      current.includes(id) ? current.filter((savedId) => savedId !== id) : [...current, id]
    ));
  };

  const togglePriceAlert = async (id) => {
    if (priceAlerts[id]) {
      setPriceAlerts((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
      setAlertMessage('Price alert removed from this browser.');
      return;
    }
    if (!('Notification' in window)) {
      setAlertMessage('This browser does not support price notifications.');
      return;
    }
    try {
      const permission = Notification.permission === 'default'
        ? await Notification.requestPermission()
        : Notification.permission;
      if (permission !== 'granted') {
        setAlertMessage('Allow browser notifications to turn on a price alert.');
        return;
      }
      if (!supabase) {
        setAlertMessage('Price alerts require Supabase and the customer-features migration.');
        return;
      }
      const { data, error } = await supabase
        .from('price_observations')
        .select('seller_id, shop, location, price, observed_at')
        .eq('product_id', id)
        .eq('verification_status', 'verified')
        .order('observed_at', { ascending: false })
        .limit(100);
      if (error) {
        setAlertMessage(`Could not create a price alert: ${error.message}`);
        return;
      }
      const seenSellers = new Set();
      const lowest = (data || []).filter((row) => {
        if (seenSellers.has(row.seller_id)) return false;
        seenSellers.add(row.seller_id);
        return true;
      }).reduce((current, row) => (
        !current || Number(row.price) < Number(current.price) ? row : current
      ), null);
      if (!lowest) {
        setAlertMessage('A price alert needs at least one verified price observation for this product.');
        return;
      }
      setPriceAlerts((current) => ({
        ...current,
        [id]: {
          price: Number(lowest.price),
          observed_at: lowest.observed_at,
          shop: lowest.shop,
          location: lowest.location
        }
      }));
      setAlertMessage('Price alert enabled in this browser. It checks while the site is open and when you return.');
    } catch (error) {
      setAlertMessage(`Could not enable price alert: ${error.message || 'browser notification setup failed.'}`);
    }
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
          query={query}
          setQuery={setQuery}
          stateValue={stateValue}
          location={location}
          onState={handleState}
          onLocation={handleLocation}
          onSearch={handleSearch}
          onScroll={handleScroll}
          productCount={products.length}
          categoryCount={categories.length}
          sellerCount={sellerCount}
          source={catalog?.source}
        />
        <Categories products={products} activeCategoryId={activeFilter?.id} onCategory={handleCategory} />
        <BestSellers
          products={products}
          onAddToCart={addToCart}
          onViewAll={() => handleScroll('browse-products')}
        />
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
          onLocation={handleLocation}
          sort={sort}
          onSort={setSort}
          onClear={handleClear}
          onAddToCart={addToCart}
          favorites={favorites}
          onToggleFavorite={toggleFavorite}
          priceAlerts={priceAlerts}
          onTogglePriceAlert={togglePriceAlert}
          alertMessage={alertMessage}
          savedOnly={savedOnly}
          onSavedOnly={setSavedOnly}
          isSampleCatalog={catalog?.source !== 'supabase'}
        />
        <MarketFinder
          products={products}
          stateValue={stateValue}
          location={location}
          onState={handleState}
          onLocation={handleLocation}
          onExplore={() => handleScroll('browse-products')}
        />
        <RecentPrices products={products} />
        <FoodPriceTrends products={products} />
        <HowItWorks />
        <Faq />
        <Reviews />
        <Cta onScroll={handleScroll} />
      </main>
      <SiteFooter onNavigate={handleNavigate} onInfo={setInfoType} source={catalog?.source} settings={siteSettings} />
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={updateQty}
        onRemove={removeItem}
        onClear={() => setCart([])}
        isSampleCatalog={catalog?.source !== 'supabase'}
      />
      <InfoDialog
        type={infoType}
        onClose={() => setInfoType(null)}
        isSampleCatalog={catalog?.source !== 'supabase'}
      />
    </div>
  );
}
