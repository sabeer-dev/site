export default function manifest() {
  return {
    name: 'NaijaBuy – Buy and Sell Online in Nigeria',
    short_name: 'NaijaBuy',
    description:
      'Shop food, fashion, electronics, solar products, home essentials and digital products from trusted Nigerian sellers on NaijaBuy. Buy Smart. Sell More.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FFFDF5',
    theme_color: '#14532D',
    icons: [
      { url: '/naijabuy-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { url: '/naijabuy-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' }
    ]
  };
}
