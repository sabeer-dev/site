'use client';

import Link from 'next/link';
import { Icon } from '../Icons';
import { shopCategories } from '../../lib/marketplace';

const envContactEmail = (process.env.NEXT_PUBLIC_CONTACT_EMAIL || '').trim();
const envWhatsApp = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '').replace(/\D/g, '');

const quickLinks = [
  { id: 'home', label: 'Home' },
  { id: 'browse-products', label: 'Shop foodstuffs' },
  { id: 'categories', label: 'Categories' },
  { id: 'why-us', label: 'Why choose us' },
  { id: 'become-a-seller', label: 'Become a seller' },
  { id: 'how-it-works', label: 'How it works' },
  { id: 'faq', label: 'FAQ' }
];

export default function SiteFooter({ onNavigate, source, settings }) {
  const jump = (event, id) => {
    onNavigate(event, id);
  };

  const contactEmail = (settings?.contact_email || envContactEmail || '').trim();
  const contactPhone = (settings?.contact_phone || '').trim();
  const whatsapp = (settings?.whatsapp_number || envWhatsApp || '').replace(/\D/g, '');
  const supportHours = (settings?.support_hours || '').trim();
  const businessAddress = (settings?.business_address || '').trim();
  const socialLinks = [
    { name: 'Instagram', icon: 'instagram', href: (settings?.instagram_url || '').trim() },
    { name: 'Facebook', icon: 'facebook', href: (settings?.facebook_url || '').trim() },
    { name: 'X', icon: 'x', href: (settings?.x_url || '').trim() }
  ].filter((item) => item.href);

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
            {socialLinks.length ? (
              <div className="hb-socials" role="group" aria-label="Social media links">
                {socialLinks.map((item) => (
                  <a key={item.name} href={item.href} target="_blank" rel="noopener noreferrer" aria-label={`${item.name} (opens in a new tab)`}>
                    <Icon name={item.icon} />
                  </a>
                ))}
              </div>
            ) : null}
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
              <li><a href="#faq" onClick={(event) => jump(event, 'faq')}>Frequently asked questions</a></li>
              <li><Link href="/contact">Contact support</Link></li>
              <li><Link href="/privacy">Privacy Policy</Link></li>
              <li><Link href="/terms">Terms and Conditions</Link></li>
            </ul>
          </div>

          <div className="hb-footer-col">
            <h3>Contact Information</h3>
            <ul className="hb-contact-list">
              {businessAddress ? <li><Icon name="map-pin" /> <span>{businessAddress}</span></li> : null}
              {contactPhone ? (
                <li><Icon name="phone" /> <a href={`tel:${contactPhone.replace(/\s+/g, '')}`}>{contactPhone}</a></li>
              ) : null}
              {contactEmail ? (
                <li><Icon name="mail" /> <a href={`mailto:${contactEmail}`}>{contactEmail}</a></li>
              ) : null}
              {whatsapp ? (
                <li><Icon name="headset" /> <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a></li>
              ) : null}
              {supportHours ? <li><Icon name="clock" /> <span>{supportHours}</span></li> : null}
              {!businessAddress && !contactPhone && !contactEmail && !whatsapp ? (
                <li><Icon name="headset" /> <span>Send us a message through the <Link href="/contact">support page</Link>.</span></li>
              ) : null}
              <li><Icon name="info" /> <span>{source === 'supabase' ? 'Live catalogue · seller-set prices' : 'Demo catalogue · illustrative prices'}</span></li>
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
