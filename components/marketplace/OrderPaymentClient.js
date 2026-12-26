'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { formatPrice } from '../../lib/format';
import { Icon } from '../Icons';

const STATUS_LABELS = {
  unpaid: 'Awaiting order review',
  awaiting_seller: 'Waiting for seller confirmation',
  ready_to_pay: 'Ready to pay',
  pending_verification: 'Payment submitted — verification pending',
  paid: 'Paid',
  refunded: 'Refunded',
  failed: 'Payment failed'
};

export default function OrderPaymentClient({ order, justReturned = false, paymentReference = '' }) {
  const [paymentStatus, setPaymentStatus] = useState(order.payment_status || 'unpaid');
  const [busy, setBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [checkout, setCheckout] = useState(null);
  const [banks, setBanks] = useState([]);
  const [transferRef, setTransferRef] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [copied, setCopied] = useState(false);

  const loadBankCheckout = useCallback(async () => {
    try {
      const response = await fetch(`/api/payments/bank-transfer?order_id=${encodeURIComponent(order.id)}`, {
        cache: 'no-store'
      });
      if (response.ok) {
        const data = await response.json();
        setCheckout(data.checkout || null);
      }
    } catch {
      // Bank transfer details are optional until admin configures an account.
    }
    try {
      const response = await fetch('/api/payments/banks', { cache: 'no-store' });
      if (response.ok) {
        const data = await response.json();
        setBanks(Array.isArray(data.banks) ? data.banks : []);
      }
    } catch {
      // Bank names are optional; the bank code is shown as a fallback.
    }
  }, [order.id]);

  useEffect(() => {
    void loadBankCheckout();
  }, [loadBankCheckout, paymentStatus]);

  useEffect(() => {
    if (!['unpaid', 'awaiting_seller', 'ready_to_pay'].includes(paymentStatus)) return undefined;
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
  }, [order.id, paymentStatus]);

  useEffect(() => {
    if (!justReturned || !paymentReference) return;
    let active = true;
    (async () => {
      try {
        const response = await fetch('/api/payments/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order_id: order.id, reference: paymentReference })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not verify this payment.');
        if (active && data.payment_status) setPaymentStatus(data.payment_status);
      } catch (caught) {
        if (active) setError(caught.message || 'Could not verify this payment yet.');
      }
    })();
    return () => { active = false; };
  }, [justReturned, order.id, paymentReference]);

  const payNow = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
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

  const submitBankTransfer = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const form = new FormData();
      form.append('order_id', order.id);
      form.append('transfer_reference', transferRef.trim());
      if (receipt) form.append('receipt', receipt);
      const response = await fetch('/api/payments/bank-transfer', { method: 'POST', body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not submit your payment details.');
      setTransferRef('');
      setReceipt(null);
      setPaymentStatus('pending_verification');
      setNotice('Payment submitted for admin verification. Your order will update only after the transfer is confirmed against bank records.');
      void loadBankCheckout();
    } catch (caught) {
      setError(caught.message || 'Could not submit your payment details.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyAccountNumber = async (value) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Could not copy automatically. Select and copy the account number manually.');
    }
  };

  const deliveryFee = order.delivery_fee == null
    ? (paymentStatus === 'ready_to_pay' || paymentStatus === 'paid' ? 0 : null)
    : Number(order.delivery_fee);
  const serviceFee = Number(order.service_fee ?? 200);
  const itemsSubtotal = Number(order.items_subtotal ?? 0);
  const knownTotal = itemsSubtotal + serviceFee + (deliveryFee == null ? 0 : deliveryFee);
  const bank = checkout?.bank;
  const exactAmount = Number(checkout?.amount ?? knownTotal);
  const bankName = bank?.bank_name
    || banks.find((item) => String(item.code) === String(bank?.bank_code))?.name
    || (bank?.bank_code ? `Bank code ${bank.bank_code}` : '');

  return (
    <section className="hb-order-card hb-order-payment" aria-labelledby="hb-order-payment-title">
      <div className="hb-order-card-heading">
        <div>
          <span className="hb-kicker"><Icon name="lock" /> Secure payment</span>
          <h2 id="hb-order-payment-title">Payment summary</h2>
          <p>Fees are shown before you pay. An order is marked paid only after verified payment confirmation.</p>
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
      {notice ? <p className="hb-checkout-status is-success" role="status">{notice}</p> : null}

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
        <div className="hb-payment-methods">
          <div className="hb-payment-method">
            <h3>Pay online with Paystack</h3>
            <p>Card, USSD, bank transfer or Paystack wallet. Verified automatically by Paystack webhook.</p>
            <button className="hb-btn hb-btn-primary hb-btn-lg" type="button" onClick={payNow} disabled={busy}>
              {busy ? 'Opening Paystack…' : `Pay ${formatPrice(knownTotal)} with Paystack`}
              <Icon name="arrow-right" />
            </button>
          </div>

          {bank?.enabled ? (
            <div className="hb-payment-method">
              <h3>Manual bank transfer</h3>
              <p>Transfer the exact amount below and submit your transfer reference. Admin verifies your payment against actual bank records before your order is confirmed.</p>
              {bank.account_number && bank.account_name ? (
                <dl className="hb-bank-details">
                  <div><dt>Bank name</dt><dd>{bankName || 'Configured bank'}</dd></div>
                  <div><dt>Account name</dt><dd>{bank.account_name}</dd></div>
                  <div><dt>Account number</dt><dd className="hb-mono">{bank.account_number}</dd></div>
                  <div><dt>Exact transfer amount</dt><dd><strong>{formatPrice(exactAmount)}</strong></dd></div>
                  <div><dt>Order reference</dt><dd className="hb-mono">{checkout.order_number}</dd></div>
                </dl>
              ) : (
                <p className="hb-dashboard-muted">Bank transfer details are being configured by the administrator. Please use Paystack for now.</p>
              )}
              {bank.instructions ? <p className="hb-order-delivery-note">{bank.instructions}</p> : null}
              <button
                type="button"
                className="hb-btn hb-btn-outline"
                onClick={() => copyAccountNumber(bank.account_number)}
                disabled={!bank.account_number}
              >
                {copied ? 'Copied account number' : 'Copy account number'}
              </button>

              {bank.account_number && bank.account_name ? (
                <form className="hb-payment-proof-form" onSubmit={submitBankTransfer}>
                  <label>
                    Transfer reference
                    <input
                      type="text"
                      value={transferRef}
                      onChange={(event) => setTransferRef(event.target.value)}
                      placeholder="Bank transfer reference / narration"
                      maxLength={120}
                      required
                    />
                  </label>
                  <label>
                    Transfer receipt (optional, JPG/PNG/PDF, max 3 MB)
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={(event) => setReceipt(event.target.files?.[0] || null)}
                    />
                  </label>
                  <button className="hb-btn hb-btn-primary" type="submit" disabled={submitting || transferRef.trim().length < 4}>
                    {submitting ? 'Submitting…' : "I've made payment"}
                  </button>
                  <small>Submitting does not mark your order as paid. An administrator must verify the transfer first.</small>
                </form>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {paymentStatus === 'pending_verification' ? (
        <div className="hb-order-paid-note" role="status">
          <Icon name="clock" />
          <span>
            Payment submitted{checkout?.submission?.transfer_reference ? ` (reference ${checkout.submission.transfer_reference})` : ''}.
            An administrator is verifying your transfer against bank records. Your order will be confirmed after verification.
          </span>
        </div>
      ) : null}

      {paymentStatus === 'paid' ? (
        <div className="hb-order-paid-note">
          <Icon name="check" />
          <span>
            Payment confirmed{order.paystack_reference ? ` — Reference ${order.paystack_reference}` : ''}.
            Sellers receive their share after platform commission and delivery fees.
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
