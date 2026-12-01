import './globals.css';
import './enhancements.css';
import './interactions.css';
import './marketplace.css';
import { IconSprite } from '../components/Icons';

export const metadata = {
  title: 'Naija Food Prices — Know Your Food Prices Before You Shop.',
  description:
    'Compare sample food prices across Nigerian markets, discover affordable sellers and make smarter shopping decisions with Naija Food Prices.'
};

export const viewport = {
  themeColor: '#087443'
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <IconSprite />
        {children}
      </body>
    </html>
  );
}
