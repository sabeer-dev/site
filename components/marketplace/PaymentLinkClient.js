'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatDateTime, formatPrice } from '../../lib/format';
import { Icon } from '../Icons';

const STATUS_TEXT = {
  unpaid: 'Awaiting payment',
  awaiting_seller: 'Awaiting confirmation',
  ready_to_pay: 'Ready to pay',
  pending_verification: 'Verification pending',
  paid: 'Paid',
  refunded: 'Refunded',
  failed: 'Payment failed',
  cod_pending: 'Cash on delivery pending'
};

export default function PaymentLinkClient({ order }) {
  const [paymentStatus, setPaymentStatus] = useState(order.payment_status || 'ready_to_pay');
  const [authorizationUrl, setAuthorizationUrl] = useState(order.paystack_authorization_url || '');
  const [reference, setReference] = useState(order.paystack_reference || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const [pageUrl, setPageUrl] = useState('');
  const pollCount = useRef(0);

  const items = Array.isArray(order.items) ? order.items : [];
  const itemCount = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const isPaid = paymentStatus === 'paid';
  const isCancelled = ['cancelled', 'rejected'].includes(order.status);
  const canPay = !isPaid && !isCancelled && !['refunded'].includes(paymentStatus);

  useEffect(() => {
    setPageUrl(`${window.location.origin}/pay/${order.payment_token}`);
  }, [order.payment_token]);

  const copy = useCallback(async (key, value) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement('textarea');
      area.value = value;
      document.body.appendChild(area);
      area.select();
      try { document.execCommand('copy'); } catch { /* noop */ }
      document.body.removeChild(area);
    }
    setCopied(key);
    window.setTimeout(() => setCopied(''), 2200);
  }, []);

  // Poll the authenticated status endpoint so the page updates when the
  // Paystack webhook/finalize marks the order paid (duplicate-safe on the server).
  useEffect(() => {
    if (!canPay) return undefined;
    const timer = setInterval(async () => {
      pollCount.current += 1;
      try {
        const response = await fetch(`/api/payments/status?order_id=${encodeURIComponent(order.id)}`, { cache: 'no-store' });
        if (response.ok) {
          const data = await response.json();
          if (data.payment_status) setPaymentStatus(data.payment_status);
        }
      } catch {
        // Transient polling errors are ignored.
      }
      if (pollCount.current >= 30) clearInterval(timer);
    }, 4000);
    return () => clearInterval(timer);
  }, [canPay, order.id]);

  const payNow = async () => {
    if (busy || !canPay) return;
    setBusy(true);
    setError('');
    try {
      let url = authorizationUrl;
      if (!url) {
        const response = await fetch('/api/payments/direct-initialize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order_id: order.id })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.authorization_url) {
          throw new Error(data.error || 'Could not generate your Paystack link.');
        }
        url = data.authorization_url;
        setAuthorizationUrl(url);
        setReference(data.reference || '');
      }
      window.location.href = url;
    } catch (caught) {
      setError(caught.message || 'Could not open Paystack. Please try again.');
      setBusy(false);
    }
  };

  return (
    <main className="hb-order-page hb-pay-page">
      <div className="hb-order-container hb-pay-container">
        <section className="hb-pay-hero hb-order-success">
          <span className="hb-order-success-icon">
            <Icon name={isPaid ? 'check-circle' : 'lock'} />
          </span>
          <span className="hb-kicker">
            {isPaid ? 'Payment confirmed' : 'Secure payment link'}
          </span>
          <h1>{isPaid ? 'Thank you — payment received' : `Pay ${formatPrice(order.total_amount)}`}</h1>
          <p>
            Order <strong>{order.order_number}</strong>
            {' · '}
            <span className={`hb-order-status is-${paymentStatus}`}>{STATUS_TEXT[paymentStatus] || paymentStatus}</span>
          </p>
        </section>

        {isPaid ? (
          <section className="hb-order-card hb-pay-success-card">
            <div className="hb-order-paid-note">
              <Icon name="check" />
              <span>
                Your Paystack payment was verified{reference ? ` (reference ${reference})` : ''}.
                The seller has been notified and delivery is being arranged.
              </span>
            </div>
            <div className="hb-checkout-auth-actions">
              <Link className="hb-btn hb-btn-primary" href={`/order/${order.receipt_token}?payment=return`}>
                View order confirmation <Icon name="arrow-right" />
              </Link>
              <Link className="hb-btn hb-btn-outline" href="/shop">Continue shopping</Link>
            </div>
          </section>
        ) : null}

        {isCancelled ? (
          <section className="hb-order-card">
            <p className="hb-checkout-status is-error" role="alert">
              This order was cancelled and its payment link is no longer active.
            </p>
            <div className="hb-checkout-auth-actions">
              <Link className="hb-btn hb-btn-primary" href="/shop">Start a new order</Link>
            </div>
          </section>
        ) : null}

        {!isPaid && !isCancelled ? (
          <>
            <section className="hb-order-card hb-pay-summary" aria-labelledby="hb-pay-items-title">
              <div className="hb-order-card-heading">
                <div>
                  <span className="hb-kicker"><Icon name="package" /> Order summary</span>
                  <h2 id="hb-pay-items-title">{itemCount} item{itemCount === 1 ? '' : 's'}</h2>
                </div>
              </div>

              <div className="hb-pay-items">
                {items.map((item, index) => (
                  <article className="hb-pay-item" key={`${item.product_name}-${index}`}>
                    <span className="hb-pay-item-image">
                      {item.product_image ? <Image src={item.product_image} alt={item.product_name} fill sizes="84px" /> : <Icon name="package" />}
                    </span>
                    <div className="hb-pay-item-info">
                      <h3>{item.product_name}</h3>
                      <p>{item.seller_name}{item.seller_location ? ` · ${item.seller_location}` : ''}</p>
                      <span>Qty {item.quantity} × {formatPrice(item.unit_price)}</span>
                    </div>
                    <strong>{formatPrice(item.line_total)}</strong>
                  </article>
                ))}
              </div>

              <div className="hb-order-totals hb-pay-totals">
                <span>Items subtotal</span><strong>{formatPrice(order.items_subtotal)}</strong>
                <span>Delivery fee</span><strong>{formatPrice(order.delivery_fee)}</strong>
                <span>Service fee</span><strong>{formatPrice(order.service_fee)}</strong>
                <span className="hb-order-total-label">Total due</span>
                <strong className="hb-order-total-value">{formatPrice(order.total_amount)}</strong>
              </div>
            </section>

            <section className="hb-order-card hb-pay-delivery" aria-labelledby="hb-pay-delivery-title">
              <h2 id="hb-pay-delivery-title">Delivery details</h2>
              <p><strong>{order.customer_name}</strong></p>
              <p>{order.customer_phone}{order.customer_email ? ` · ${order.customer_email}` : ''}</p>
              {order.customer_whatsapp ? <p>WhatsApp: {order.customer_whatsapp}</p> : null}
              <p>{order.delivery_address}</p>
              {(order.delivery_city || order.delivery_state) ? (
                <p>{[order.delivery_city, order.delivery_state].filter(Boolean).join(', ')}</p>
              ) : null}
              <small className="hb-dashboard-muted">Order placed {formatDateTime(order.created_at)}</small>
            </section>

            <section className="hb-order-card hb-pay-link-card" aria-labelledby="hb-pay-link-title">
              <div className="hb-order-card-heading">
                <div>
                  <span className="hb-kicker"><Icon name="link" /> Your unique payment link</span>
                  <h2 id="hb-pay-link-title">Pay securely with Paystack</h2>
                  <p>This private link is tied to order {order.order_number}. The amount is fixed and verified by Paystack.</p>
                </div>
                <span className={`hb-order-status is-${paymentStatus}`}>{STATUS_TEXT[paymentStatus] || paymentStatus}</span>
              </div>

              {error ? <p className="hb-checkout-status is-error" role="alert">{error}</p> : null}

              <button
                type="button"
                className="hb-btn hb-btn-primary hb-btn-lg hb-pay-now"
                onClick={payNow}
                disabled={busy}
              >
                {busy ? 'Opening secure Paystack checkout…' : `Pay ${formatPrice(order.total_amount)} now`}
                {!busy ? <Icon name="arrow-right" /> : null}
              </button>

              <div className="hb-pay-link-fields">
                <label>
                  <span>Secure order payment page</span>
                  <div className="hb-pay-link-row">
                    <input type="text" readOnly value={pageUrl || `…/pay/${order.payment_token}`} onFocus={(e) => e.target.select()} />
                    <button type="button" className="hb-btn hb-btn-outline" onClick={() => copy('page', pageUrl)} disabled={!pageUrl}>
                      <Icon name={copied === 'page' ? 'check' : 'copy'} /> {copied === 'page' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </label>

                {authorizationUrl ? (
                  <label>
                    <span>Direct Paystack checkout link</span>
                    <div className="hb-pay-link-row">
                      <input type="text" readOnly value={authorizationUrl} onFocus={(e) => e.target.select()} />
                      <button type="button" className="hb-btn hb-btn-outline" onClick={() => copy('paystack', authorizationUrl)}>
                        <Icon name={copied === 'paystack' ? 'check' : 'copy'} /> {copied === 'paystack' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </label>
                ) : (
                  <p className="hb-dashboard-muted">The direct Paystack link is generated when you click Pay Now.</p>
                )}
              </div>

              <ul className="hb-pay-trust">
                <li><Icon name="shield" /> Amount locked from the live catalogue</li>
                <li><Icon name="lock" /> Secret, one-order link</li>
                <li><Icon name="check-circle" /> Verified by Paystack webhook — no screenshots accepted</li>
              </ul>

              <div className="hb-checkout-auth-actions">
                <Link className="hb-btn hb-btn-outline" href={`/order/${order.receipt_token}`}>Order details</Link>
                <Link className="hb-btn hb-btn-outline" href="/shop">Continue shopping</Link>
              </div>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
