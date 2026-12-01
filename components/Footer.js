'use client';

import { Icon } from './Icons';

const exploreLinks = [
  { id: 'browse-products', label: 'Browse Products' },
  { id: 'categories', label: 'Categories' },
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'location', label: 'Popular Markets' }
];

const socialLinks = [
  { name: 'Instagram', icon: 'instagram', href: 'https://www.instagram.com/' },
  { name: 'Facebook', icon: 'facebook', href: 'https://www.facebook.com/' },
  { name: 'X', icon: 'x', href: 'https://x.com/' },
  { name: 'LinkedIn', icon: 'linkedin', href: 'https://www.linkedin.com/' }
];

export default function Footer({ onNavigate, onInfo, dataSource = 'sample' }) {
  return (
    <footer className="site-footer" id="contact">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <a
              className="brand"
              href="#home"
              aria-label="Naija Food Prices home"
              onClick={(event) => onNavigate(event, 'home')}
            >
              <span className="brand-mark"><Icon name="logo" /></span>
              <span className="brand-name">Naija <span>Food Prices</span></span>
            </a>
            <p>Compare everyday food and grocery prices across shops and markets in Nigeria, then choose the option that works for your budget.</p>
            <div className="footer-social" role="group" aria-label="Social media links">
              {socialLinks.map((item) => (
                <a
                  key={item.name}
                  className="social-link"
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${item.name} (opens in a new tab)`}
                >
                  <Icon name={item.icon} />
                </a>
              ))}
            </div>
          </div>

          <div className="footer-col">
            <h3>Explore</h3>
            <ul>
              {exploreLinks.map((item) => (
                <li key={item.id}>
                  <a href={`#${item.id}`} onClick={(event) => onNavigate(event, item.id)}>{item.label}</a>
                </li>
              ))}
            </ul>
          </div>

          <div className="footer-col">
            <h3>Company</h3>
            <ul>
              <li><a href="#about-us" onClick={(event) => onNavigate(event, 'about-us')}>About Us</a></li>
              <li><a href="/login">Sign in</a></li>
              <li><a href="/register">Create account</a></li>
              <li><a href="mailto:hello@naijafoodprices.example">Contact</a></li>
              <li><button className="footer-link" type="button" onClick={() => onInfo('privacy')}>Privacy Policy</button></li>
              <li><button className="footer-link" type="button" onClick={() => onInfo('terms')}>Terms and Conditions</button></li>
            </ul>
          </div>

          <div className="footer-col">
            <h3>Demo notice</h3>
            <p className="footer-note">
              This is a Naija Food Prices concept site. Food prices, sellers and reviews are sample content for demonstration only.
              {dataSource === 'supabase'
                ? ' The catalogue is currently loaded from Supabase (still sample data).'
                : ' The catalogue is currently the bundled local sample data.'}
              Illustrative product photos are sourced from <a href="https://commons.wikimedia.org/" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>.
            </p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Naija Food Prices. All rights reserved.</span>
          <span>Made for smarter shopping in Nigeria.</span>
        </div>
      </div>
    </footer>
  );
}
