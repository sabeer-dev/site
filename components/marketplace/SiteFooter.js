'use client';

import Link from 'next/link';
import { Icon } from '../Icons';
import { shopCategories } from '../../lib/marketplace';

const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'hello@harvestbasket.example';

const quickLinks = [
  { id: 'home', label: 'Home' },
  { id: 'browse-products', label: 'Shop foodstuffs' },
  { id: 'categories', label: 'Categories' },
  { id: 'why-us', label: 'Why choose us' },
  { id: 'offers', label: 'Special offers' },
  { id: 'how-it-works', label: 'How it works' }
];

const socialLinks = [
  { name: 'Instagram', icon: 'instagram', href: 'https://www.instagram.com/' },
  { name: 'Facebook', icon: 'facebook', href: 'https://www.facebook.com/' },
  { name: 'X', icon: 'x', href: 'https://x.com/' },
  { name: 'LinkedIn', icon: 'linkedin', href: 'https://www.linkedin.com/' }
];

export default function SiteFooter({ onNavigate, onInfo, source }) {
  const jump = (event, id) => {
    onNavigate(event, id);
  };

  return (
    <footer className="hb-footer" id="contact">
      <div className="hb-container">
        <div className="hb-footer-top">
          <div className="hb-footer-brand">
            <Link className="hb-brand" href="/" onClick={(event) => jump(event, 'home')}>
              <span className="hb-brand-mark"><Icon name="basket" /></span>
              <span className="hb-brand-text">
                <strong>Harvest<span>Basket</span></strong>
                <small>Nigeria&apos;s food marketplace</small>
              </span>
            </Link>
            <p>
              A simpler way to discover fresh, affordable foodstuffs from sellers across Nigeria.
              Browse, compare and build your basket with confidence.
            </p>
            <div className="hb-socials" role="group" aria-label="Social media links">
              {socialLinks.map((item) => (
                <a key={item.name} href={item.href} target="_blank" rel="noopener noreferrer" aria-label={`${item.name} (opens in a new tab)`}>
                  <Icon name={item.icon} />
                </a>
              ))}
            </div>
          </div>

          <div className="hb-footer-col">
            <h3>Quick Links</h3>
            <ul>
              {quickLinks.map((item) => (
                <li key={item.id}>
                  <a href={`#${item.id}`} onClick={(event) => jump(event, item.id)}>{item.label}</a>
                </li>
              ))}
            </ul>
          </div>

          <div className="hb-footer-col">
            <h3>Food Categories</h3>
            <ul>
              {shopCategories.slice(0, 8).map((category) => (
                <li key={category.id}>
                  <button type="button" onClick={(event) => onNavigate(event, 'browse-products', category)}>{category.label}</button>
                </li>
              ))}
              <li><a href="#categories" onClick={(event) => jump(event, 'categories')}>View all categories</a></li>
            </ul>
          </div>

          <div className="hb-footer-col">
            <h3>Customer Support</h3>
            <ul>
              <li><a href="#how-it-works" onClick={(event) => jump(event, 'how-it-works')}>How shopping works</a></li>
              <li><a href={`mailto:${contactEmail}`}>Contact us</a></li>
              <li><button type="button" onClick={() => onInfo('privacy')}>Privacy Policy</button></li>
              <li><button type="button" onClick={() => onInfo('terms')}>Terms and Conditions</button></li>
            </ul>
          </div>

          <div className="hb-footer-col">
            <h3>Contact Information</h3>
            <ul className="hb-contact-list">
              <li><Icon name="map-pin" /> <span>Nationwide marketplace, Nigeria</span></li>
              <li><Icon name="headset" /> <a href={`mailto:${contactEmail}`}>{contactEmail}</a></li>
              <li><Icon name="info" /> <span>{source === 'supabase' ? 'Supabase catalogue · prices unverified' : 'Demo catalogue · illustrative prices'}</span></li>
            </ul>
          </div>
        </div>

        <div className="hb-footer-bottom">
          <span>© {new Date().getFullYear()} Harvest Basket. All rights reserved.</span>
          <span>Fresh food, fair prices, every day.</span>
        </div>
      </div>
    </footer>
  );
}
