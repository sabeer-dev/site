'use client';

import Link from 'next/link';
import { Icon } from '../Icons';
import { getPublicContactChannels } from '../../lib/public-contact';

const quickLinks = [
  { href: '/', label: 'Home' },
  { href: '/shop', label: 'Shop' },
  { href: '/categories', label: 'Categories' },
  { href: '/prices', label: 'Compare Prices' },
  { href: '/about', label: 'About Us' },
  { href: '/contact', label: 'Contact' },
  { href: '/register?role=seller', label: 'Become a Seller' }
];

export default function SiteFooter({ settings }) {
  const contactChannels = getPublicContactChannels(settings);
  const supportHours = (settings?.support_hours || '').trim();
  const businessAddress = (settings?.business_address || '').trim();
  const socialLinks = [
    { name: 'Instagram', icon: 'instagram', href: (settings?.instagram_url || '').trim() },
    { name: 'Facebook', icon: 'facebook', href: (settings?.facebook_url || '').trim() },
    { name: 'X', icon: 'x', href: (settings?.x_url || '').trim() }
  ].filter((item) => item.href);

  return (
    <footer className="hb-footer">
      <div className="hb-container">
        <div className="hb-footer-top">
          <div className="hb-footer-brand">
            <Link className="hb-brand" href="/">
              <span className="hb-brand-mark"><Icon name="basket" /></span>
              <span className="hb-brand-text">
                <strong>Harvest<span>Basket</span></strong>
                <small>Nigeria&apos;s food marketplace</small>
              </span>
            </Link>
            <p>
              A simpler way to discover foodstuffs from listed sellers.
              Browse, compare and build your basket in one place.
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
                <li key={item.href}>
                  <Link href={item.href}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="hb-footer-col">
            <h3>Seller Information</h3>
            <ul>
              <li><Link href="/register?role=seller">Become a seller</Link></li>
              <li><Link href="/login?next=/seller/dashboard">Seller sign in</Link></li>
              <li><Link href="/seller/dashboard">Seller dashboard</Link></li>
              <li><Link href="/#how-it-works">How selling works</Link></li>
              <li><Link href="/terms">Terms and Conditions</Link></li>
            </ul>
          </div>

          <div className="hb-footer-col">
            <h3>Customer Support</h3>
            <ul>
              <li><Link href="/#how-it-works">How shopping works</Link></li>
              <li><Link href="/#faq">Frequently asked questions</Link></li>
              <li><Link href="/contact">Contact support</Link></li>
              <li><Link href="/privacy">Privacy Policy</Link></li>
              <li><Link href="/terms">Terms and Conditions</Link></li>
            </ul>
          </div>

          <div className="hb-footer-col">
            <h3>Contact Information</h3>
            <ul className="hb-contact-list">
              {businessAddress ? <li><Icon name="map-pin" /> <span>{businessAddress}</span></li> : null}
              {contactChannels.map((channel) => (
                <li key={channel.label}>
                  <Icon name={channel.icon} />
                  <a
                    href={channel.href}
                    target={channel.href.startsWith('http') ? '_blank' : undefined}
                    rel={channel.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                  >
                    {channel.value}
                  </a>
                </li>
              ))}
              {supportHours ? <li><Icon name="clock" /> <span>{supportHours}</span></li> : null}
              {!businessAddress && !contactChannels.length ? (
                <li><Icon name="headset" /> <span>Send us a message through the <Link href="/contact">support page</Link>.</span></li>
              ) : null}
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
