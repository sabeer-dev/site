'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatPrice } from '../../lib/format';
import { Icon } from '../Icons';

const STATUS_LABELS = {
  unpaid: 'Awaiting order review',
  awaiting_seller: 'Waiting for seller confirmation',
  ready_to_pay: 'Ready to pay',
  paid: 'Paid',
  refunded: 'Refunded',
  failed: 'Cancelled'
};

export default function OrderPaymentClient({ order, justReturned = false }) {
  const [paymentStatus, setPaymentStatus] = useState(order.payment_status || 'unpaid');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!['unpaid', 'awaiting_seller', 'ready_to_pay'].includes(paymentStatus) && !justReturned) return undefined;
    let attempts = 0;
    const timer = setInterval(async () => {
      attempts += 1;
      try {
        const response = await fetch(`/api/payments/status?order_id=${encodeURIComponent(order.id)}`, {
          cache: 'no-store'
        });
        if (!response.ok) return;
        const data = await response.json();
        if (data.payment_status) setPaymentStatus(data.payment_status);
      } catch {
        // Ignore transient polling errors.
      }
      if (attempts >= 12) clearInterval(timer);
    }, 5000);
    return () => clearInterval(timer);
  }, [order.id, paymentStatus, justReturned]);

  const payNow = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/payments/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: order.id })
      });
      const data = await response.json();
      if (!response.ok || !data.authorization_url) {
        throw new Error(data.error || 'Could not open Paystack checkout.');
      }
      window.location.href = data.authorization_url;
    } catch (caught) {
      setError(caught.message || 'Could not start payment.');
      setBusy(false);
    }
  };

  const deliveryFee = order.delivery_fee == null
    ? (paymentStatus === 'ready_to_pay' || paymentStatus === 'paid' ? 0 : null)
    : Number(order.delivery_fee);
  const serviceFee = Number(order.service_fee ?? 200);
  const itemsSubtotal = Number(order.items_subtotal ?? 0);
  const knownTotal = itemsSubtotal + serviceFee + (deliveryFee == null ? 0 : deliveryFee);

  return (
    <section className="hb-order-card hb-order-payment" aria-labelledby="hb-order-payment-title">
      <div className="hb-order-card-heading">
        <div>
          <span className="hb-kicker"><Icon name="lock" /> Paystack payment</span>
          <h2 id="hb-order-payment-title">Payment summary</h2>
          <p>Fees are shown before you pay. An order is marked paid only after Paystack verifies the transaction and sends a signed webhook.</p>
        </div>
        <span className={`hb-order-status is-${paymentStatus}`}>{STATUS_LABELS[paymentStatus] || paymentStatus}</span>
      </div>

      <div className="hb-order-totals">
        <span>Items subtotal</span><strong>{formatPrice(itemsSubtotal)}</strong>
        <span>Seller-confirmed delivery</span>
        <strong>{deliveryFee == null ? 'To be confirmed' : formatPrice(deliveryFee)}</strong>
        <span>Customer service fee</span><strong>{formatPrice(serviceFee)}</strong>
        <span className="hb-order-total-label">
          {deliveryFee == null ? 'Estimated total (before delivery)' : 'Final total'}
        </span>
        <strong className="hb-order-total-value">{formatPrice(knownTotal)}</strong>
      </div>

      {error ? <p className="hb-checkout-status is-error" role="alert">{error}</p> : null}

      {justReturned && paymentStatus !== 'paid' ? (
        <p className="hb-checkout-privacy" role="status">
          We are confirming your payment with Paystack. This page updates automatically once the signed webhook arrives.
        </p>
      ) : null}

      {paymentStatus === 'awaiting_seller' || paymentStatus === 'unpaid' ? (
        <p className="hb-order-delivery-note">
          Each seller must confirm availability, item price and delivery fee before payment opens. You will see the final amount here once they confirm.
        </p>
      ) : null}

      {paymentStatus === 'ready_to_pay' ? (
        <div className="hb-checkout-auth-actions">
          <button className="hb-btn hb-btn-primary hb-btn-lg" type="button" onClick={payNow} disabled={busy}>
            {busy ? 'Opening Paystack…' : `Pay ${formatPrice(knownTotal)} with Paystack`}
            <Icon name="arrow-right" />
          </button>
        </div>
      ) : null}

      {paymentStatus === 'paid' ? (
        <div className="hb-order-paid-note">
          <Icon name="check" />
          <span>
            Payment confirmed{order.paystack_reference ? ` · Reference ${order.paystack_reference}` : ''}.
            Sellers receive their share after Paystack commission and delivery fees.
          </span>
        </div>
      ) : null}

      {paymentStatus === 'refunded' ? (
        <p className="hb-checkout-status is-notice" role="status">
          This order was refunded. If you have questions, contact support.
        </p>
      ) : null}

      {paymentStatus === 'failed' && order.cancellation_reason ? (
        <p className="hb-checkout-status is-error" role="alert">{order.cancellation_reason}</p>
      ) : null}

      <div className="hb-checkout-auth-actions">
        <Link className="hb-btn hb-btn-outline" href="/shop">Continue shopping</Link>
        <Link className="hb-btn hb-btn-outline" href="/account/orders">View my orders</Link>
      </div>
    </section>
  );
}
