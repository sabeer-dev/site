import Landing from '../components/marketplace/Landing';
import { fetchCatalog } from '../lib/data-source';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const catalog = await fetchCatalog();
  return <Landing initialCatalog={catalog} />;
}
