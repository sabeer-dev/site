import CheckoutClient from '../../components/marketplace/CheckoutClient';
import { fetchCatalog } from '../../lib/data-source';
import { createSupabaseServiceClient } from '../../lib/supabase/service';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Checkout',
  description: 'Review your Harvest Basket order, delivery details and Paystack payment summary.'
};

export default async function CheckoutPage() {
  const [catalog, service] = await Promise.all([fetchCatalog(), Promise.resolve(createSupabaseServiceClient())]);
  let serviceFee = 200;
  if (service) {
    const { data } = await service
      .from('payment_settings')
      .select('customer_service_fee')
      .eq('id', true)
      .maybeSingle();
    if (data && Number.isFinite(Number(data.customer_service_fee))) {
      serviceFee = Number(data.customer_service_fee);
    }
  }
  return <CheckoutClient catalog={catalog} serviceFee={serviceFee} />;
}
