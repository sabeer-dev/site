'use client';

import { useEffect, useMemo, useState } from 'react';
import { fetchCatalog, fallbackCatalog } from '../lib/data-source';
import { locationOptions as staticLocationOptions, locationToState } from '../data/catalog';
import { lowestPrice } from '../lib/format';
import Header from './Header';
import Hero from './Hero';
import StatsSection from './StatsSection';
import ProductsSection from './ProductsSection';
import CategoriesSection from './CategoriesSection';
import CompareSection from './CompareSection';
import StepsSection from './StepsSection';
import AboutSection from './AboutSection';
import LocationSection from './LocationSection';
import TestimonialsSection from './TestimonialsSection';
import CtaSection from './CtaSection';
import Footer from './Footer';
import CompareDialog from './CompareDialog';
import InfoDialog from './InfoDialog';

const FAVORITES_KEY = 'nfp:favorites';

function scrollToSection(id) {
  const target = document.getElementById(id);
  if (!target) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}

export default function LandingPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [collection, setCollection] = useState(null);
  const [stateFilter, setStateFilter] = useState('all');
  const [location, setLocation] = useState('all');
  const [market, setMarket] = useState('all');
  const [sort, setSort] = useState('popular');
  const [savedOnly, setSavedOnly] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const [navOpen, setNavOpen] = useState(false);
  const [compareProduct, setCompareProduct] = useState(null);
  const [infoType, setInfoType] = useState(null);
  const [catalog, setCatalog] = useState(fallbackCatalog);

  useEffect(() => {
    let active = true;
    fetchCatalog().then((nextCatalog) => {
      if (active) setCatalog(nextCatalog);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(FAVORITES_KEY) || '[]');
      if (Array.isArray(stored)) setFavorites(stored);
    } catch {
      setFavorites([]);
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // Browsers with storage disabled can still use favourites for this visit.
    }
  }, [favorites]);

  const locationCount = staticLocationOptions.reduce((total, group) => total + group.items.length, 0);
  const sellerCount = useMemo(
    () => catalog.products.reduce((total, product) => total + (product.sellers?.length || 0), 0),
    [catalog.products]
  );

  const markets = useMemo(() => {
    const shops = new Set();
    for (const product of catalog.products) {
      for (const seller of product.sellers || []) {
        const sellerState = locationToState[seller.location] || 'all';
        const matchesState = stateFilter === 'all' || sellerState === stateFilter;
        const matchesCity = location === 'all' || seller.location === location;
        if (matchesState && matchesCity && seller.shop) shops.add(seller.shop);
      }
      const productState = locationToState[product.location] || 'all';
      const matchesProductState = stateFilter === 'all' || productState === stateFilter;
      const matchesProductCity = location === 'all' || product.location === location;
      if (product.shop && matchesProductState && matchesProductCity) {
        shops.add(product.shop);
      }
    }
    return [...shops].sort((a, b) => a.localeCompare(b));
  }, [catalog.products, location, stateFilter]);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = catalog.products.filter((product) => {
      const productState = locationToState[product.location] || 'all';
      const matchesCategory = category === 'all' || product.category === category;
      const matchesState = stateFilter === 'all' || productState === stateFilter;
      const matchesLocation = location === 'all' || product.location === location;
      const matchesMarket = market === 'all'
        || product.shop === market
        || (product.sellers || []).some((seller) => seller.shop === market);
      const matchesSaved = !savedOnly || favorites.includes(product.id);
      const matchesCollection = !collection
        || (product.category === collection.category
          && (collection.tags || []).some((tag) => (product.tags || []).includes(tag)));
      const haystack = [
        product.name,
        product.categoryLabel,
        product.shop,
        product.location,
        ...(product.tags || [])
      ].join(' ').toLowerCase();
      return matchesCategory && matchesState && matchesLocation && matchesMarket && matchesSaved && matchesCollection
        && (!needle || haystack.includes(needle));
    });

    if (sort === 'price-low') {
      return [...list].sort((a, b) => lowestPrice(a) - lowestPrice(b));
    }
    if (sort === 'price-high') {
      return [...list].sort((a, b) => lowestPrice(b) - lowestPrice(a));
    }
    return list;
  }, [query, category, collection, stateFilter, location, market, sort, savedOnly, favorites, catalog.products]);

  useEffect(() => {
    document.body.classList.toggle('nav-open', navOpen);
    return () => document.body.classList.remove('nav-open');
  }, [navOpen]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setNavOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!navOpen) return undefined;
    const media = window.matchMedia('(min-width: 901px)');
    const closeOnDesktop = () => {
      if (media.matches) setNavOpen(false);
    };
    media.addEventListener('change', closeOnDesktop);
    return () => media.removeEventListener('change', closeOnDesktop);
  }, [navOpen]);

  const handleNavigate = (event, id) => {
    event.preventDefault();
    setNavOpen(false);
    scrollToSection(id);
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', `#${id}`);
    }
  };

  const handleScroll = (id) => {
    setNavOpen(false);
    scrollToSection(id);
  };

  const handleSuggestion = (term) => {
    setQuery(term);
    setSavedOnly(false);
    setCollection(null);
    handleScroll('browse-products');
  };

  const handleCategory = (id) => {
    setCategory(id);
    setCollection(null);
    setSavedOnly(false);
    handleScroll('browse-products');
  };

  const handleCollection = (item) => {
    setCollection(item);
    setCategory(item.category);
    setQuery('');
    setSavedOnly(false);
    handleScroll('browse-products');
  };

  const handleLocation = (value, shouldScroll) => {
    setLocation(value);
    setStateFilter(value === 'all' ? 'all' : (locationToState[value] || 'all'));
    setMarket('all');
    if (shouldScroll) handleScroll('browse-products');
  };

  const handleState = (value) => {
    setStateFilter(value);
    setLocation('all');
    setMarket('all');
    setCollection(null);
  };

  const handleMarket = (value, shouldScroll) => {
    setMarket(value);
    if (shouldScroll) handleScroll('browse-products');
  };

  const handleClear = () => {
    setQuery('');
    setCategory('all');
    setCollection(null);
    setStateFilter('all');
    setLocation('all');
    setMarket('all');
    setSort('popular');
    setSavedOnly(false);
  };

  const handleCompare = (product) => {
    setInfoType(null);
    setCompareProduct(product);
  };

  const handleInfo = (type) => {
    setCompareProduct(null);
    setInfoType(type);
  };

  const handleToggleFavorite = (id) => {
    setFavorites((current) => (
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    ));
  };

  return (
    <>
      <Header navOpen={navOpen} setNavOpen={setNavOpen} onNavigate={handleNavigate} />
      <main>
        <Hero
          query={query}
          setQuery={setQuery}
          location={location}
          onLocation={handleLocation}
          onSuggestion={handleSuggestion}
          onScroll={handleScroll}
          productCount={catalog.products.length}
          categoryCount={catalog.categories.length}
          locationCount={locationCount}
        />
        <StatsSection
          productCount={catalog.products.length}
          categoryCount={catalog.categories.length}
          locationCount={locationCount}
          sellerCount={sellerCount}
          source={catalog.source}
        />
        <CategoriesSection
          collection={collection}
          categories={catalog.categories}
          products={catalog.products}
          onCategory={handleCategory}
          onCollection={handleCollection}
        />
        <ProductsSection
          query={query}
          setQuery={setQuery}
          category={category}
          collection={collection}
          stateValue={stateFilter}
          onState={handleState}
          location={location}
          onLocation={handleLocation}
          market={market}
          onMarket={handleMarket}
          markets={markets}
          sort={sort}
          onSort={setSort}
          savedOnly={savedOnly}
          onSavedOnly={setSavedOnly}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          categories={catalog.categories}
          matches={matches}
          onCategory={handleCategory}
          onClear={handleClear}
          onCompare={handleCompare}
        />
        <CompareSection products={catalog.products} onCompare={handleCompare} />
        <LocationSection
          location={location}
          market={market}
          markets={markets}
          products={catalog.products}
          onLocation={handleLocation}
          onMarket={handleMarket}
        />
        <StepsSection />
        <AboutSection productCount={catalog.products.length} categories={catalog.categories} />
        <TestimonialsSection />
        <CtaSection onScroll={handleScroll} />
      </main>
      <Footer
        onNavigate={handleNavigate}
        onInfo={handleInfo}
        dataSource={catalog.source}
      />
      <CompareDialog product={compareProduct} onClose={() => setCompareProduct(null)} />
      <InfoDialog type={infoType} onClose={() => setInfoType(null)} />
    </>
  );
}
