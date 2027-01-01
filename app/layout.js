import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import './enhancements.css';
import './interactions.css';
import './marketplace.css';
import './harvest.css';
import './admin-pro.css';
import { IconSprite } from '../components/Icons';
import AnnouncementBanner from '../components/AnnouncementBanner';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-harvest',
  display: 'swap'
});

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: {
    default: 'Harvest Basket — Compare Food Prices and Shop',
    template: '%s | Harvest Basket'
  },
  description:
    'Browse food listings, compare seller prices and submit order requests. Confirm price, availability and delivery with the seller before paying.',
  keywords: [
    'Nigerian foodstuffs',
    'food marketplace Nigeria',
    'buy rice online Nigeria',
    'garri price',
    'beans price',
    'palm oil',
    'Harvest Basket'
  ],
  openGraph: {
    type: 'website',
    siteName: 'Harvest Basket',
    title: 'Harvest Basket — Compare Food Prices and Shop',
    description: 'Browse food listings, compare seller prices and submit order requests.',
    locale: 'en_NG'
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Harvest Basket — Compare Food Prices and Shop',
    description: 'Browse food listings, compare seller prices and submit order requests.'
  },
  robots: { index: true, follow: true }
};

export const viewport = {
  themeColor: '#07172e'
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body>
        <IconSprite />
        <AnnouncementBanner />
        {children}
      </body>
    </html>
  );
}
