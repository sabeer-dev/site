import { notFound, redirect } from 'next/navigation';
import { fetchCatalog } from '../../lib/data-source';
import { createSupabaseServiceClient } from '../../lib/supabase/service';
import { createSupabaseServerClient } from '../../lib/supabase/server';
import StoreHeader from '../../components/StoreHeader';
import BuyNowCheckoutClient from '../../components/marketplace/BuyNowCheckoutClient';
import { getUnit } from '../../lib/marketplace';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Buy Now — secure payment link',
  robots: { index: false, follow: false },
  referrer: 'no-referrer'
};

function firstParam(value) {
  if (Array.isArray(value)) return String(value[0] || '');
  return value == null ? '' : String(value);
}

export default async function BuyNowPage({ searchParams }) {
  const query = (await searchParams) || {};
  const productId = firstParam(query.product).trim();
  const sellerId = firstParam(query.seller).trim();
  const initialQty = Math.min(999, Math.max(1, Math.floor(Number(firstParam(query.qty))) || 1));

  if (!productId || !/^[1-9][0-9]{0,17}$/.test(sellerId)) notFound();

  // Require a signed-in customer before rendering the delivery form. The order
  // RPC enforces this too; the redirect just avoids a dead-end form.
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      redirect(`/login?next=${encodeURIComponent(`/buy-now?product=${productId}&seller=${sellerId}&qty=${initialQty}`)}`);
    }
  }

  const catalog = await fetchCatalog();
  const product = (catalog.products || []).find((item) => String(item.id) === productId);
  if (!product) notFound();

  const seller = (product.sellers || []).find((entry) => String(entry.id) === sellerId);
  if (!seller || !(Number(seller.price) > 0)) notFound();

  const service = createSupabaseServiceClient();
  let settings = {
    buy_now_enabled: true,
    buy_now_delivery_fee: 0,
    customer_service_fee: 200
  };
  if (service) {
    const { data } = await service
      .from('payment_settings')
      .select('buy_now_enabled, buy_now_delivery_fee, customer_service_fee')
      .eq('id', true)
      .maybeSingle();
    if (data) {
      settings = {
        buy_now_enabled: data.buy_now_enabled !== false,
        buy_now_delivery_fee: Number(data.buy_now_delivery_fee) || 0,
        customer_service_fee: Number(data.customer_service_fee) || 0
      };
    }
  }

  const unit = getUnit(product.name);

  return (
    <>
      <StoreHeader isSampleCatalog={catalog.source !== 'supabase'} />
      <BuyNowCheckoutClient
        product={{
          id: product.id,
          name: product.name,
          description: product.description || '',
          image: product.image || '',
          categoryLabel: product.categoryLabel || ''
        }}
        seller={{
          id: String(seller.id),
          shop: seller.shop || '',
          location: seller.location || '',
          price: Number(seller.price) || 0
        }}
        unit={unit}
        initialQty={initialQty}
        live={catalog.source === 'supabase'}
        settings={settings}
      />
    </>
  );
}
