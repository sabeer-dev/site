import SiteHeader from './marketplace/SiteHeader';

export default function StoreHeader({ isSampleCatalog }) {
  return <SiteHeader variant="store" sampleCatalog={isSampleCatalog} />;
}
