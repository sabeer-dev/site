import CheckoutClient from '../../components/marketplace/CheckoutClient';
import { fetchCatalog } from '../../lib/data-source';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Checkout',
  description: 'Review your Harvest Basket order and delivery details.'
};

export default async function CheckoutPage() {
  const catalog = await fetchCatalog();
  return <CheckoutClient catalog={catalog} />;
}
