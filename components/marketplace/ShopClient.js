'use client';

import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../Icons';
import Products from './Products';
import CartDrawer from './CartDrawer';
import { readCart, saveCart, subscribeToCart } from '../../lib/cart-store';
import {
  cartCount,
  categoriesWithListings,
  getListingLocationOptions,
  productMatches,
  sellersForLocation
} from '../../lib/marketplace';
import { locationToState } from '../../data/catalog';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';

const FAVORITES_KEY = 'hb:favorites:v1';
const PRICE_ALERTS_KEY = 'hb:price-alerts:v1';

function normalizeCartItems(items, products) {
  return (Array.isArray(items) ? items : []).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const product = products.find((entry) => entry.id === (item.product_id || item.id?.split(':')[0]));
    if (!product) return item.id ? [item] : [];
    const seller = product.sellers?.find((entry) => String(entry.id) === String(item.seller_id))
      || product.sellers?.find((entry) => entry.shop === item.shop && entry.location === item.location)
      || product.sellers?.[0];
    const qty = Math.max(1, Number(item.qty) || 1);
    const sellerId = item.seller_id || seller?.id || `${item.shop || seller?.shop || ''}:${item.location || seller?.location || ''}`;
    return [{
      ...item,
      id: `${product.id}:${sellerId}`,
      product_id: product.id,
      seller_id: seller?.id || item.seller_id || null,
      name: item.name || product.name,
      image: item.image || product.image,
      shop: item.shop || seller?.shop || '',
      location: item.location || seller?.location || '',
      price: Number(item.price) || Number(seller?.price) || 0,
      qty
    }];
  });
}

export default function ShopClient({ catalog, initialQuery = '', initialCategory = '' }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const products = catalog?.products || [];
  const categories = useMemo(
    () => categoriesWithListings(catalog?.categories || [], products),
    [catalog?.categories, products]
  );
  const locationOptions = useMemo(() => getListingLocationOptions(products), [products]);
  const [query, setQuery] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState(null);
  const [stateValue, setStateValue] = useState('all');
  const [location, setLocation] = useState('all');
  const [sort, setSort] = useState('popular');
  const [savedOnly, setSavedOnly] = useState(false);
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const [priceAlerts, setPriceAlerts] = useState([]);

  useEffect(() => { setQuery(initialQuery || ''); }, [initialQuery]);

  useEffect(() => {
    if (!initialCategory) return;
    const match = categories.find((category) => category.id === initialCategory || category.slug === initialCategory);
    if (match) setActiveFilter(match);
  }, [initialCategory, categories]);

  useEffect(() => {
    const restore = () => setCart(normalizeCartItems(readCart(), products));
    restore();
    return subscribeToCart(restore);
  }, [products]);

  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(FAVORITES_KEY) || '[]');
      if (Array.isArray(stored)) setFavorites(stored.filter((value) => typeof value === 'string'));
    } catch {}
  }, []);

  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(PRICE_ALERTS_KEY) || '[]');
      if (Array.isArray(stored)) setPriceAlerts(stored.filter((value) => typeof value === 'string'));
    } catch {}
  }, []);

  useEffect(() => {
    try { window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites)); } catch {}
  }, [favorites]);

  useEffect(() => {
    try { window.localStorage.setItem(PRICE_ALERTS_KEY, JSON.stringify(priceAlerts)); } catch {}
  }, [priceAlerts]);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = products.flatMap((product) => {
      if (activeFilter?.match ? !productMatches(product, activeFilter) : (activeFilter && product.category !== activeFilter.id)) return [];
      const sellers = sellersForLocation(product, { state: stateValue, city: location });
      if (!sellers.length) return [];
      const haystack = [product.name, product.categoryLabel, ...(product.tags || []), ...sellers.flatMap((s) => [s.shop, s.location])].join(' ').toLowerCase();
      if (needle && !haystack.includes(needle)) return [];
      if (savedOnly && !favorites.includes(product.id)) return [];
      return [{ ...product, selectedSeller: sellers[0], sellerCount: sellers.length }];
    });
    if (sort === 'price-low') return [...filtered].sort((a, b) => (a.selectedSeller?.price || 0) - (b.selectedSeller?.price || 0));
    if (sort === 'price-high') return [...filtered].sort((a, b) => (b.selectedSeller?.price || 0) - (a.selectedSeller?.price || 0));
    if (sort === 'name') return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    return filtered;
  }, [products, query, activeFilter, stateValue, location, sort, savedOnly, favorites]);

  const handleState = (value) => { setStateValue(value); setLocation('all'); };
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
  const handleCategory = (category) => {
    setActiveFilter(category || null);
    document.getElementById('browse-products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const addToCart = (item, options = {}) => {
    setCart((current) => {
      const existing = current.find((entry) => entry.id === item.id);
      const next = existing
        ? current.map((entry) => entry.id === item.id ? { ...entry, qty: entry.qty + (item.qty || 1) } : entry)
        : [...current, { ...item, qty: item.qty || 1 }];
      saveCart(next);
      return next;
    });
    if (options.openDrawer !== false) setCartOpen(true);
  };
  const toggleFavorite = (id) => setFavorites((current) => current.includes(id) ? current.filter((v) => v !== id) : [...current, id]);
  const togglePriceAlert = (id) => setPriceAlerts((current) => current.includes(id) ? current.filter((v) => v !== id) : [...current, id]);
  const updateCartQty = (id, delta) => {
    setCart((current) => {
      const next = current.map((item) => item.id === id ? { ...item, qty: item.qty + delta } : item).filter((item) => item.qty > 0);
      saveCart(next);
      return next;
    });
  };
  const removeCartItem = (id) => {
    setCart((current) => {
      const next = current.filter((item) => item.id !== id);
      saveCart(next);
      return next;
    });
  };

  return (
    <main>
      <section className="hb-page-hero hb-prices-hero">
        <div className="hb-container hb-page-hero-inner">
          <span className="hb-kicker"><Icon name="basket" /> Shop foodstuffs</span>
          <h1>Shop fresh food at better prices.</h1>
          <p>
            Browse real seller listings, compare prices, and add items to your cart. Sign in to shop and manage your orders.
          </p>
          <div className="hb-page-hero-stats">
            <div><strong>{products.length}</strong><span>catalogue items</span></div>
            <div><strong>{categories.length}</strong><span>food categories</span></div>
            <div><strong>{cartCount(cart)}</strong><span>items in cart</span></div>
          </div>
        </div>
      </section>

      <Products
        matches={matches}
        allCount={products.length}
        query={query}
        setQuery={setQuery}
        categories={categories}
        locationOptions={locationOptions}
        categoryId={activeFilter?.id || null}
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
        savedOnly={savedOnly}
        onSavedOnly={setSavedOnly}
        isSampleCatalog={catalog?.source !== 'supabase'}
        source={catalog?.source}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQty={updateCartQty}
        onRemove={removeCartItem}
      />
    </main>
  );
}

