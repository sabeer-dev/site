'use client';

import { useEffect, useState } from 'react';
import { Icon } from './Icons';

const links = [
  { id: 'home', label: 'Home' },
  { id: 'browse-products', label: 'Browse Food' },
  { id: 'categories', label: 'Categories' },
  { id: 'compare-prices', label: 'Compare Prices' },
  { id: 'about-us', label: 'About Us' },
  { id: 'contact', label: 'Contact' }
];

export default function Header({ navOpen, setNavOpen, onNavigate }) {
  const [activeId, setActiveId] = useState('home');

  useEffect(() => {
    if (!navOpen) return undefined;
    const handleDocumentClick = (event) => {
      if (!event.target.closest('.site-header')) setNavOpen(false);
    };
    document.addEventListener('click', handleDocumentClick);
    return () => document.removeEventListener('click', handleDocumentClick);
  }, [navOpen, setNavOpen]);

  useEffect(() => {
    const sections = links
      .map((link) => document.getElementById(link.id))
      .filter(Boolean);
    if (!sections.length) return undefined;

    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
      if (visible[0]) setActiveId(visible[0].target.id);
    }, {
      rootMargin: '-28% 0px -62% 0px',
      threshold: [0, 0.1, 0.25, 0.5]
    });

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const navigate = (event, id) => {
    setActiveId(id);
    onNavigate(event, id);
  };

  return (
    <header className="site-header">
      <div className="container nav-wrap">
        <a
          className="brand"
          href="#home"
          aria-label="Naija Food Prices home"
          onClick={(event) => navigate(event, 'home')}
        >
          <span className="brand-mark"><Icon name="logo" /></span>
          <span className="brand-name">Naija <span>Food Prices</span></span>
        </a>

        <nav className="nav-menu" id="primary-nav" aria-label="Primary navigation">
          {links.map((link) => (
            <a
              key={link.id}
              className={`nav-link${activeId === link.id ? ' active' : ''}`}
              href={`#${link.id}`}
              aria-current={activeId === link.id ? 'location' : undefined}
              onClick={(event) => navigate(event, link.id)}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="nav-actions">
          <span className="nav-demo">Demo</span>
          <button
            className="btn btn-sm btn-primary nav-cta"
            type="button"
            onClick={(event) => navigate(event, 'browse-products')}
          >
            Get Started <Icon name="arrow-right" />
          </button>
          <button
            className="nav-toggle"
            type="button"
            aria-label={navOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={navOpen}
            aria-controls="primary-nav"
            onClick={() => setNavOpen(!navOpen)}
          >
            <Icon name="menu" className="icon-menu" />
            <Icon name="close" className="icon-close" />
          </button>
        </div>
      </div>
    </header>
  );
}
