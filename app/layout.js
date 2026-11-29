import './globals.css';
import { IconSprite } from '../components/Icons';

export const metadata = {
  title: 'Naija Food Prices — Compare Food Prices. Save More. Shop Smarter.',
  description:
    'Naija Food Prices helps Nigerians compare everyday food and grocery prices across shops and markets so they can save money and shop smarter.'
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
