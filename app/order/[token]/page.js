import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatPrice, formatDateTime } from '../../../lib/format';
import { createSupabaseServerClient } from '../../../lib/supabase/server';
import { Icon } from '../../../components/Icons';
import StoreHeader from '../../../components/StoreHeader';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Order confirmation',
  robots: { index: false, follow: false },
  referrer: 'no-referrer'
};

export default async function OrderConfirmationPage({ params }) {
  const { token } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)) {
    notFound();
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return (
      <main className="hb-order-page">
        <section className="hb-order-message">
          <h1>Order details are unavailable</h1>
          <p>Supabase is not configured for this deployment.</p>
          <Link className="hb-btn hb-btn-primary" href="/">Return to Harvest Basket</Link>
        </section>
      </main>
    );
  }

  const { data: order, error } = await supabase.rpc('get_customer_order', {
    p_receipt_token: token
  });
  if (error) {
    console.error('[Harvest Basket] Could not load customer order confirmation.', error.code);
    return (
      <main className="hb-order-page">
        <section className="hb-order-message">
          <h1>We could not load your order details</h1>
          <p>Please retry this private confirmation link. If the issue continues, contact the site owner with your order number.</p>
          <Link className="hb-btn hb-btn-primary" href="/">Return to Harvest Basket</Link>
        </section>
      </main>
    );
  }
  if (!order) notFound();

  return (
    <>
      <StoreHeader isSampleCatalog={false} />
      <main className="hb-order-page">
        <div className="hb-order-container">
          <section className="hb-order-success">
            <span className="hb-order-success-icon"><Icon name="check" /></span>
            <span className="hb-kicker">Order submitted</span>
            <h1>Thank you, {order.customer_name}</h1>
            <p>Your order request is pending seller confirmation. No payment has been collected.</p>
            <strong className="hb-order-number">Order {order.order_number}</strong>
            <span className="hb-order-status">Pending</span>
          </section>

          <section className="hb-order-card" aria-labelledby="hb-order-items-title">
            <div className="hb-order-card-heading">
              <div>
                <h2 id="hb-order-items-title">Order details</h2>
                <p>Submitted {formatDateTime(order.created_at)}</p>
              </div>
            </div>
            <div className="hb-order-items">
              {(order.items || []).map((item, index) => (
                <article className="hb-order-item" key={`${item.product_name}-${item.seller_name}-${index}`}>
                  <span className="hb-order-item-image">
                    {item.product_image ? <Image src={item.product_image} alt="" fill sizes="76px" /> : null}
                  </span>
                  <div className="hb-order-item-info">
                    <h3>{item.product_name}</h3>
                    <p>{item.seller_name} · {item.seller_location}</p>
                    <span>Quantity: {item.quantity} × {formatPrice(item.unit_price)}</span>
                  </div>
                  <strong>{formatPrice(item.line_total)}</strong>
                </article>
              ))}
            </div>
            <div className="hb-order-totals">
              <span>Items subtotal</span><strong>{formatPrice(order.items_subtotal)}</strong>
              <span>Delivery fee</span><strong>{order.delivery_fee == null ? 'To be confirmed' : formatPrice(order.delivery_fee)}</strong>
              <span className="hb-order-total-label">Order total (items only)</span>
              <strong className="hb-order-total-value">{formatPrice(order.total_amount)}</strong>
            </div>
          </section>

          <section className="hb-order-card hb-order-delivery" aria-labelledby="hb-order-delivery-title">
            <h2 id="hb-order-delivery-title">Delivery information</h2>
            <p><strong>{order.customer_name}</strong></p>
            <p>{order.customer_phone} · {order.customer_email}</p>
            <p>{order.delivery_address}</p>
            <p className="hb-order-delivery-note">A seller will confirm availability and delivery charges before fulfilment.</p>
          </section>

          <Link className="hb-btn hb-btn-primary" href="/">Continue shopping</Link>
        </div>
      </main>
    </>
  );
}
