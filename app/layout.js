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
  applicationName: 'NaijaBuy',
  title: {
    default: 'NaijaBuy – Buy and Sell Online in Nigeria',
    template: '%s | NaijaBuy'
  },
  description:
    'Shop food, fashion, electronics, solar products, home essentials and digital products from trusted Nigerian sellers on NaijaBuy. Buy Smart. Sell More.',
  keywords: [
    'NaijaBuy',
    'Nigeria online marketplace',
    'buy and sell Nigeria',
    'food and groceries',
    'fashion and clothing Nigeria',
    'phones and electronics',
    'solar and inverter Nigeria',
    'home and kitchen',
    'digital products and ebooks',
    'Nigerian sellers'
  ],
  openGraph: {
    type: 'website',
    siteName: 'NaijaBuy',
    title: 'NaijaBuy – Buy and Sell Online in Nigeria',
    description:
      'Shop food, fashion, electronics, solar products, home essentials and digital products from trusted Nigerian sellers on NaijaBuy.',
    locale: 'en_NG'
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NaijaBuy – Buy and Sell Online in Nigeria',
    description:
      'Shop food, fashion, electronics, solar products, home essentials and digital products from trusted Nigerian sellers on NaijaBuy.'
  },
  robots: { index: true, follow: true }
};

export const viewport = {
  themeColor: '#14532D'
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
