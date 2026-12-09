import Landing from '../components/marketplace/Landing';
import { fetchCatalog } from '../lib/data-source';
import { fetchSiteSettings } from '../lib/site-settings';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const [catalog, siteSettings] = await Promise.all([fetchCatalog(), fetchSiteSettings()]);
  return <Landing initialCatalog={catalog} siteSettings={siteSettings} />;
}
