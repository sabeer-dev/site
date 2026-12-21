import FoodPriceTrends from '../../components/marketplace/FoodPriceTrends';
import PricesExplorer from '../../components/marketplace/PricesExplorer';
import RecentPrices from '../../components/marketplace/RecentPrices';
import SiteChrome from '../../components/marketplace/SiteChrome';
import { fetchCatalog } from '../../lib/data-source';
import { fetchSiteSettings } from '../../lib/site-settings';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Food Prices',
  description: 'Compare foodstuff prices from listed sellers across Nigeria — rice, beans, garri, oils, produce and more.'
};

export default async function PricesPage({ searchParams }) {
  const [catalog, settings, params] = await Promise.all([
    fetchCatalog(),
    fetchSiteSettings(),
    searchParams
  ]);
  const products = catalog?.products || [];
  const categories = catalog?.categories || [];
  const initialQuery = typeof params?.q === 'string' ? params.q : '';

  return (
    <SiteChrome settings={settings} source={catalog?.source}>
      <main>
        <PricesExplorer
          products={products}
          categories={categories}
          initialQuery={initialQuery}
          source={catalog?.source}
        />
        <RecentPrices products={products} />
        <FoodPriceTrends products={products} />
      </main>
    </SiteChrome>
  );
}
