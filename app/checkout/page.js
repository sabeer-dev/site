import CheckoutClient from '../../components/marketplace/CheckoutClient';
import { fetchCatalog } from '../../lib/data-source';
import { requireCustomerAccess } from '../../lib/customer-access';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Checkout',
  description: 'Review your Harvest Basket order and delivery details.'
};

export default async function CheckoutPage() {
  await requireCustomerAccess('/checkout');
  const catalog = await fetchCatalog();
  return <CheckoutClient catalog={catalog} />;
}
