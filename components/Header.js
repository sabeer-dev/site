'use client';

import { useEffect } from 'react';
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
  useEffect(() => {
    if (!navOpen) return undefined;
    const handleDocumentClick = (event) => {
      if (!event.target.closest('.site-header')) setNavOpen(false);
    };
    document.addEventListener('click', handleDocumentClick);
    return () => document.removeEventListener('click', handleDocumentClick);
  }, [navOpen, setNavOpen]);

  return (
    <header className="site-header">
      <div className="container nav-wrap">
        <a
          className="brand"
          href="#home"
          aria-label="Naija Food Prices home"
          onClick={(event) => onNavigate(event, 'home')}
        >
          <span className="brand-mark"><Icon name="logo" /></span>
          <span className="brand-name">Naija <span>Food Prices</span></span>
        </a>

        <nav className="nav-menu" id="primary-nav" aria-label="Primary navigation">
          {links.map((link) => (
            <a
              key={link.id}
              className="nav-link"
              href={`#${link.id}`}
              onClick={(event) => onNavigate(event, link.id)}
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
            onClick={(event) => onNavigate(event, 'browse-products')}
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
