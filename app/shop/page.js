import SiteChrome from '../../components/marketplace/SiteChrome';
import ShopClient from '../../components/marketplace/ShopClient';
import { fetchCatalog } from '../../lib/data-source';
import { fetchSiteSettings } from '../../lib/site-settings';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Shop Foodstuffs',
  description: 'Browse and shop Nigerian foodstuffs. Compare sellers, add items to your cart, and checkout when ready.'
};

export default async function ShopPage({ searchParams }) {
  const [catalog, settings, params] = await Promise.all([
    fetchCatalog(),
    fetchSiteSettings(),
    searchParams
  ]);
  const initialQuery = typeof params?.q === 'string' ? params.q : '';
  const initialCategory = typeof params?.category === 'string' ? params.category : '';

  return (
    <SiteChrome settings={settings} source={catalog?.source}>
      <ShopClient
        catalog={catalog}
        initialQuery={initialQuery}
        initialCategory={initialCategory}
      />
    </SiteChrome>
  );
}
