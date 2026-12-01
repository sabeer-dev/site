import Link from 'next/link';
import { Icon } from './Icons';

const links = [
  { href: '/#home', label: 'Home' },
  { href: '/#browse-products', label: 'Browse Food' },
  { href: '/#categories', label: 'Categories' },
  { href: '/#compare-prices', label: 'Compare Prices' },
  { href: '/#location', label: 'Markets' },
  { href: '/#about-us', label: 'About Us' },
  { href: '/#contact', label: 'Contact' }
];

export default function StoreHeader() {
  return (
    <header className="site-header store-header">
      <div className="container nav-wrap">
        <Link className="brand" href="/" aria-label="Naija Food Prices home">
          <span className="brand-mark"><Icon name="logo" /></span>
          <span className="brand-name">Naija <span>Food Prices</span></span>
        </Link>

        <nav className="nav-menu store-nav" aria-label="Store navigation">
          {links.map((link) => (
            <Link className="nav-link" key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="nav-actions">
          <span className="nav-demo">Demo</span>
          <Link className="btn btn-sm btn-primary nav-cta" href="/#browse-products">
            Get Started <Icon name="arrow-right" />
          </Link>
          <Link className="btn btn-sm btn-secondary store-back" href="/">
            <Icon name="arrow-right" className="store-back-icon" /> Back to shop
          </Link>
        </div>
      </div>
    </header>
  );
}
