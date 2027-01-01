import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatPrice, formatDateTime } from '../../../lib/format';
import { requireCustomerAccess } from '../../../lib/customer-access';
import { Icon } from '../../../components/Icons';
import StoreHeader from '../../../components/StoreHeader';
import OrderPaymentClient from '../../../components/marketplace/OrderPaymentClient';
import OrderTracking from '../../../components/marketplace/OrderTracking';
import ReportButton from '../../../components/ReportButton';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Order confirmation',
  robots: { index: false, follow: false },
  referrer: 'no-referrer'
};

export default async function OrderConfirmationPage({ params, searchParams }) {
  const { token } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)) {
    notFound();
  }

  const { supabase } = await requireCustomerAccess(`/order/${token}`);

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
          <a className="hb-btn hb-btn-primary" href="/">Return to Harvest Basket</a>
        </section>
      </main>
    );
  }
  if (!order) notFound();

  const { data: sellerContactsData } = await supabase.rpc('get_order_seller_contacts', {
    p_receipt_token: token
  });
  const sellerContacts = (Array.isArray(sellerContactsData) ? sellerContactsData : [])
    .filter((seller) => seller.phone || seller.whatsapp || seller.logo_url);

  const query = (await searchParams) || {};
  const justReturned = query.payment === 'return';
  const paymentReference = typeof query.reference === 'string'
    ? query.reference
    : typeof query.trxref === 'string'
      ? query.trxref
      : '';
  const paymentStatus = order.payment_status || 'unpaid';
  const statusText = paymentStatus === 'paid'
    ? 'Paid'
    : paymentStatus === 'pending_verification'
      ? 'Payment submitted — verification pending'
      : paymentStatus === 'cod_pending'
        ? 'Cash on delivery — awaiting confirmation'
        : paymentStatus === 'ready_to_pay'
        ? 'Ready to pay'
        : paymentStatus === 'refunded'
          ? 'Refunded'
          : paymentStatus === 'failed'
            ? 'Payment failed'
            : 'Pending seller confirmation';

  return (
    <>
      <StoreHeader isSampleCatalog={false} />
      <main className="hb-order-page">
        <div className="hb-order-container">
          <section className="hb-order-success">
            <span className="hb-order-success-icon"><Icon name={paymentStatus === 'paid' ? 'check' : 'cart'} /></span>
            <span className="hb-kicker">
              {paymentStatus === 'paid'
                ? 'Payment confirmed'
                : ['pending_verification', 'cod_pending'].includes(paymentStatus)
                  ? 'Awaiting verification'
                  : paymentStatus === 'ready_to_pay'
                    ? 'Ready for payment'
                    : paymentStatus === 'failed'
                      ? 'Payment not verified'
                      : 'Order submitted'}
            </span>
            <h1>Thank you, {order.customer_name}</h1>
            <p>
              {paymentStatus === 'paid'
                ? 'Your payment has been verified and your sellers have been notified.'
                : paymentStatus === 'ready_to_pay'
                  ? "Your final total is ready. Click Pay Now below to see the administrator's payment details and send your transfer."
                  : paymentStatus === 'pending_verification'
                    ? 'Your bank transfer details were submitted. An administrator will verify the transfer against bank records before confirming your order.'
                    : paymentStatus === 'cod_pending'
                      ? 'Cash on delivery was selected. An administrator will confirm cash collection before your order is marked paid.'
                      : paymentStatus === 'refunded'
                        ? 'This order has been refunded.'
                        : paymentStatus === 'failed'
                          ? 'Your payment could not be verified. Review the details, submit a new transfer reference below or contact support.'
                          : 'Sellers will confirm availability, price and delivery fee before your payment options open.'}
            </p>
            <strong className="hb-order-number">Order {order.order_number}</strong>
            <span className="hb-order-status">{statusText}</span>
          </section>

          <OrderPaymentClient order={order} justReturned={justReturned} paymentReference={paymentReference} />

          <section className="hb-order-card" aria-labelledby="hb-order-tracking-title">
            <OrderTracking
              orderId={order.id}
              status={order.status}
              paymentStatus={paymentStatus}
              trackingNumber={order.tracking_number}
              carrier={order.carrier}
              refundRequestedAt={order.refund_requested_at}
              refundReason={order.refund_reason}
            />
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
          </section>

          {sellerContacts.length ? (
            <section className="hb-order-card hb-order-sellers" aria-labelledby="hb-order-sellers-title">
              <div className="hb-order-card-heading">
                <div>
                  <h2 id="hb-order-sellers-title">Your sellers</h2>
                  <p>Contact a seller about availability or delivery for your items.</p>
                </div>
              </div>
              <ul className="hb-order-seller-list">
                {sellerContacts.map((seller, index) => (
                  <li key={`${seller.seller_name}-${index}`}>
                    <span className="hb-order-seller-id">
                      {seller.logo_url
                        ? <img src={seller.logo_url} alt="" />
                        : <span className="hb-order-seller-icon"><Icon name="building" /></span>}
                      <strong>{seller.seller_name}</strong>
                    </span>
                    <span className="hb-order-seller-actions">
                      {seller.phone ? (
                        <a className="hb-btn hb-btn-outline hb-btn-sm" href={`tel:${String(seller.phone).replace(/\s+/g, '')}`}>
                          <Icon name="phone" /> Call
                        </a>
                      ) : null}
                      {seller.whatsapp ? (
                        <a
                          className="hb-btn hb-btn-primary hb-btn-sm"
                          target="_blank"
                          rel="noopener noreferrer"
                          href={`https://wa.me/${String(seller.whatsapp).replace(/\D/g, '').replace(/^0/, '234')}`}
                        >
                          <Icon name="chat" /> WhatsApp
                        </a>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="hb-order-card hb-order-delivery" aria-labelledby="hb-order-delivery-title">
            <h2 id="hb-order-delivery-title">Delivery information</h2>
            <p><strong>{order.customer_name}</strong></p>
            <p>
              {order.customer_phone} · {order.customer_email}
              {order.customer_whatsapp ? ` · WhatsApp ${order.customer_whatsapp}` : ''}
            </p>
            <p>{order.delivery_address}</p>
            {order.delivery_city || order.delivery_state ? (
              <p>{[order.delivery_city, order.delivery_state].filter(Boolean).join(', ')}</p>
            ) : null}
            <p className="hb-order-delivery-note">
              {['unpaid', 'awaiting_seller'].includes(paymentStatus)
                ? 'A seller will confirm availability and delivery charges before fulfilment.'
                : 'Keep your phone and WhatsApp reachable for delivery updates.'}
            </p>
            <div className="hb-checkout-auth-actions">
              <Link className="hb-btn hb-btn-outline" href={`/account/messages?order=${encodeURIComponent(order.id)}&subject=${encodeURIComponent(`Order ${order.order_number}`)}`}>
                Contact Admin about this order
              </Link>
              <ReportButton targetType="order" targetId={order.id} label="Report an issue" className="hb-btn hb-btn-outline" />
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
