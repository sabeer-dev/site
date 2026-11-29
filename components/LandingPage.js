'use client';

import { useEffect, useMemo, useState } from 'react';
import { fetchCatalog, fallbackCatalog } from '../lib/data-source';
import Header from './Header';
import Hero from './Hero';
import ProductsSection from './ProductsSection';
import CategoriesSection from './CategoriesSection';
import StepsSection from './StepsSection';
import AboutSection from './AboutSection';
import LocationSection from './LocationSection';
import TestimonialsSection from './TestimonialsSection';
import CtaSection from './CtaSection';
import Footer from './Footer';
import CompareDialog from './CompareDialog';
import InfoDialog from './InfoDialog';

function scrollToSection(id) {
  const target = document.getElementById(id);
  if (!target) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}

export default function LandingPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [location, setLocation] = useState('all');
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

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return catalog.products.filter((product) => {
      const matchesCategory = category === 'all' || product.category === category;
      const matchesLocation = location === 'all' || product.location === location;
      const haystack = [
        product.name,
        product.categoryLabel,
        product.shop,
        product.location,
        ...product.tags
      ].join(' ').toLowerCase();
      return matchesCategory && matchesLocation && (!needle || haystack.includes(needle));
    });
  }, [query, category, location, catalog.products]);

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
    handleScroll('browse-products');
  };

  const handleCategory = (id) => {
    setCategory(id);
    handleScroll('browse-products');
  };

  const handleLocation = (value, shouldScroll) => {
    setLocation(value);
    if (shouldScroll) handleScroll('browse-products');
  };

  const handleClear = () => {
    setQuery('');
    setCategory('all');
    setLocation('all');
  };

  const handleCompare = (product) => {
    setInfoType(null);
    setCompareProduct(product);
  };

  const handleInfo = (type) => {
    setCompareProduct(null);
    setInfoType(type);
  };

  return (
    <>
      <Header navOpen={navOpen} setNavOpen={setNavOpen} onNavigate={handleNavigate} />
      <main>
        <Hero
          query={query}
          setQuery={setQuery}
          onSuggestion={handleSuggestion}
          onScroll={handleScroll}
          productCount={catalog.products.length}
          categoryCount={catalog.categories.length}
        />
        <ProductsSection
          query={query}
          setQuery={setQuery}
          category={category}
          location={location}
          categories={catalog.categories}
          matches={matches}
          onCategory={handleCategory}
          onClear={handleClear}
          onCompare={handleCompare}
        />
        <CategoriesSection
          category={category}
          categories={catalog.categories}
          products={catalog.products}
          onCategory={handleCategory}
        />
        <StepsSection />
        <AboutSection productCount={catalog.products.length} categories={catalog.categories} />
        <LocationSection location={location} onLocation={handleLocation} />
        <TestimonialsSection testimonials={catalog.testimonials} />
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
