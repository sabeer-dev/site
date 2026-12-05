import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import './enhancements.css';
import './interactions.css';
import './marketplace.css';
import './harvest.css';
import { IconSprite } from '../components/Icons';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-harvest',
  display: 'swap'
});

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: {
    default: 'Harvest Basket — Buy Quality Foodstuffs at the Best Prices',
    template: '%s | Harvest Basket'
  },
  description:
    'Discover fresh, affordable and quality foodstuffs from trusted sellers across Nigeria. Shop rice, beans, garri, yam, palm oil and more.',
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
    title: 'Harvest Basket — Buy Quality Foodstuffs at the Best Prices',
    description: 'Fresh, affordable foodstuffs from sellers across Nigeria.',
    locale: 'en_NG'
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Harvest Basket — Buy Quality Foodstuffs at the Best Prices',
    description: 'Fresh, affordable foodstuffs from sellers across Nigeria.'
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
        {children}
      </body>
    </html>
  );
}
