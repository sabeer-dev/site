import SiteChrome from '../../components/marketplace/SiteChrome';
import ShopClient from '../../components/marketplace/ShopClient';
import { fetchCatalog } from '../../lib/data-source';
import { fetchSiteSettings } from '../../lib/site-settings';
import { requireCustomerAccess } from '../../lib/customer-access';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Shop Foodstuffs',
  description: 'Browse and shop Nigerian foodstuffs. Compare sellers, add items to your cart, and checkout when ready.'
};

export default async function ShopPage({ searchParams }) {
  const params = (await searchParams) || {};
  const query = new URLSearchParams();
  if (typeof params.q === 'string') query.set('q', params.q);
  if (typeof params.category === 'string') query.set('category', params.category);
  const queryString = query.toString();
  await requireCustomerAccess(queryString ? `/shop?${queryString}` : '/shop');

  const [catalog, settings] = await Promise.all([fetchCatalog(), fetchSiteSettings()]);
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
