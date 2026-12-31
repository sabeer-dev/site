import { notFound } from 'next/navigation';
import { requireCustomerAccess } from '../../../lib/customer-access';
import StoreHeader from '../../../components/StoreHeader';
import PaymentLinkClient from '../../../components/marketplace/PaymentLinkClient';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Secure payment',
  robots: { index: false, follow: false },
  referrer: 'no-referrer'
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function PaymentLinkPage({ params }) {
  const { token } = await params;
  if (!UUID_RE.test(token || '')) notFound();

  const { supabase } = await requireCustomerAccess(`/pay/${token}`);

  const { data: order, error } = await supabase.rpc('get_payment_link_order', {
    p_token: token
  });

  if (error) {
    console.error('[Harvest Basket] Payment link load failed.', error.code, error.message);
    return (
      <>
        <StoreHeader isSampleCatalog={false} />
        <main className="hb-order-page">
          <section className="hb-order-message">
            <h1>This payment link is unavailable</h1>
            <p>We could not load this secure payment. The link may be incomplete, or it belongs to another account.</p>
            <a className="hb-btn hb-btn-primary" href="/account/orders">View my orders</a>
          </section>
        </main>
      </>
    );
  }

  if (!order?.id) notFound();

  return (
    <>
      <StoreHeader isSampleCatalog={false} />
      <PaymentLinkClient order={order} />
    </>
  );
}
