'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { formatPrice } from '../../lib/format';
import { Icon } from '../Icons';

function whatsappHref(number, message) {
  const digits = String(number || '').replace(/\D/g, '');
  if (digits.length < 10) return '';
  const international = digits.startsWith('0')
    ? `234${digits.slice(1)}`
    : digits.startsWith('234')
      ? digits
      : digits.length === 10
        ? `234${digits}`
        : digits;
  return `https://wa.me/${international}?text=${encodeURIComponent(message)}`;
}

const STATUS_LABELS = {
  unpaid: 'Awaiting order review',
  awaiting_seller: 'Waiting for seller confirmation',
  ready_to_pay: 'Ready to pay',
  pending_verification: 'Payment submitted — verification pending',
  cod_pending: 'Cash on delivery — awaiting confirmation',
  paid: 'Paid',
  refunded: 'Refunded',
  failed: 'Payment failed'
};

export default function OrderPaymentClient({ order, justReturned = false, paymentReference = '' }) {
  const [paymentStatus, setPaymentStatus] = useState(order.payment_status || 'unpaid');
  const [busy, setBusy] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [checkout, setCheckout] = useState(null);
  const [options, setOptions] = useState({
    paystack_enabled: false,
    flutterwave_enabled: false,
    cod_enabled: false,
    cod_instructions: ''
  });
  const [banks, setBanks] = useState([]);
  const [transferRef, setTransferRef] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [copied, setCopied] = useState(false);
  const [showPayment, setShowPayment] = useState(false);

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
      const response = await fetch('/api/payments/options', { cache: 'no-store' });
      if (response.ok) setOptions(await response.json());
    } catch {
      // Gateway options are optional until configured.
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
        const endpoint = paymentReference.startsWith('HB-FLW-')
          ? '/api/payments/flutterwave/verify'
          : '/api/payments/verify';
        const response = await fetch(endpoint, {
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

  const payNow = async (provider) => {
    if (busy) return;
    setBusy(provider);
    setError('');
    setNotice('');
    try {
      const endpoint = provider === 'flutterwave'
        ? '/api/payments/flutterwave/initialize'
        : order.checkout_mode === 'buy_now'
          ? '/api/payments/direct-initialize'
          : '/api/payments/initialize';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: order.id })
      });
      const data = await response.json();
      if (!response.ok || !data.authorization_url) {
        throw new Error(data.error || `Could not open ${provider === 'flutterwave' ? 'Flutterwave' : 'Paystack'} checkout.`);
      }
      window.location.href = data.authorization_url;
    } catch (caught) {
      setError(caught.message || 'Could not start payment.');
      setBusy('');
    }
  };

  const chooseCod = async () => {
    if (busy) return;
    setBusy('cod');
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/payments/cod', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: order.id })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not choose cash on delivery.');
      setPaymentStatus('cod_pending');
      setNotice('Cash on delivery selected. Your order will be confirmed after an administrator verifies cash collected by the courier.');
      void loadBankCheckout();
    } catch (caught) {
      setError(caught.message || 'Could not choose cash on delivery.');
    } finally {
      setBusy('');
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
  const orderReference = checkout?.order_number || order.order_number || '';
  const whatsappMessage = `Hello Harvest Basket, I want to pay for order ${orderReference} (${formatPrice(exactAmount)}).`;
  const supportWhatsApp = whatsappHref(bank?.whatsapp_number || '', whatsappMessage);
  const rejectedSubmission = checkout?.submission?.status === 'rejected' ? checkout.submission : null;
  const canPayNow = paymentStatus === 'ready_to_pay'
    || (paymentStatus === 'failed' && String(order.status || '').toLowerCase() !== 'cancelled');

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
        <span>{order.checkout_mode === 'buy_now' ? 'Delivery fee' : 'Seller-confirmed delivery'}</span>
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
          We are confirming your payment with the payment provider. This page updates automatically once the signed webhook arrives.
        </p>
      ) : null}

      {paymentStatus === 'awaiting_seller' || paymentStatus === 'unpaid' ? (
        <p className="hb-order-delivery-note">
          Each seller must confirm availability, item price and delivery fee before payment opens. You will see the final amount here once they confirm.
        </p>
      ) : null}

      {paymentStatus === 'failed' && rejectedSubmission ? (
        <p className="hb-checkout-status is-error" role="alert">
          Your previous transfer submission was rejected{rejectedSubmission.review_note ? `: ${rejectedSubmission.review_note}.` : '.'}
          {' '}Check your payment details and submit a new transfer reference below, or contact Admin on WhatsApp for help.
        </p>
      ) : null}

      {canPayNow && !showPayment ? (
        <div className="hb-pay-now-card">
          <div>
            <span className="hb-order-paid-note-kicker">{paymentStatus === 'failed' ? 'Previous payment not verified' : 'Final amount confirmed'}</span>
            <h3>
              {paymentStatus === 'failed'
                ? `Try paying ${formatPrice(exactAmount)} again for order ${orderReference}`
                : `Pay ${formatPrice(exactAmount)} for order ${orderReference}`}
            </h3>
            <p>
              {paymentStatus === 'failed'
                ? "Click Pay Now to reopen the administrator's payment details and submit a new transfer reference."
                : "Click Pay Now to see the administrator's configured payment details, copy the account number and submit your transfer reference."}
            </p>
          </div>
          <button className="hb-btn hb-btn-primary hb-btn-lg" type="button" onClick={() => setShowPayment(true)}>
            Pay Now <Icon name="arrow-right" />
          </button>
        </div>
      ) : null}

      {canPayNow && showPayment ? (
        <div className="hb-payment-methods">
          {options.paystack_enabled ? (
            <div className="hb-payment-method">
              <h3>Pay online with Paystack</h3>
              <p>Card, USSD, bank transfer or Paystack wallet. Verified automatically by Paystack webhook.</p>
              <button className="hb-btn hb-btn-primary hb-btn-lg" type="button" onClick={() => payNow('paystack')} disabled={Boolean(busy)}>
                {busy === 'paystack' ? 'Opening Paystack…' : `Pay ${formatPrice(knownTotal)} with Paystack`}
                <Icon name="arrow-right" />
              </button>
            </div>
          ) : null}

          {options.flutterwave_enabled ? (
            <div className="hb-payment-method">
              <h3>Pay online with Flutterwave</h3>
              <p>Card, USSD, bank transfer or mobile money. Verified automatically by Flutterwave webhook.</p>
              <button className="hb-btn hb-btn-primary hb-btn-lg" type="button" onClick={() => payNow('flutterwave')} disabled={Boolean(busy)}>
                {busy === 'flutterwave' ? 'Opening Flutterwave…' : `Pay ${formatPrice(knownTotal)} with Flutterwave`}
                <Icon name="arrow-right" />
              </button>
            </div>
          ) : null}

          {options.cod_enabled ? (
            <div className="hb-payment-method">
              <h3>Cash on delivery</h3>
              <p>{options.cod_instructions || 'Pay the courier in cash when your order is delivered.'}</p>
              <button className="hb-btn hb-btn-outline" type="button" onClick={chooseCod} disabled={Boolean(busy)}>
                {busy === 'cod' ? 'Selecting…' : 'Choose cash on delivery'}
              </button>
            </div>
          ) : null}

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
                  <div><dt>Order reference</dt><dd className="hb-mono">{orderReference}</dd></div>
                  {bank.payment_phone ? (
                    <div><dt>Payment phone number</dt><dd className="hb-mono">{bank.payment_phone}</dd></div>
                  ) : null}
                  {bank.whatsapp_number ? (
                    <div><dt>WhatsApp support</dt><dd className="hb-mono">{bank.whatsapp_number}</dd></div>
                  ) : null}
                </dl>
              ) : (
                <p className="hb-dashboard-muted">Bank transfer details are being configured by the administrator. Please use an enabled online payment option for now.</p>
              )}
              {bank.instructions ? <p className="hb-order-delivery-note">{bank.instructions}</p> : null}
              <div className="hb-bank-actions">
                <button
                  type="button"
                  className="hb-btn hb-btn-outline"
                  onClick={() => copyAccountNumber(bank.account_number)}
                  disabled={!bank.account_number}
                >
                  {copied ? 'Copied account number' : 'Copy Account Number'}
                </button>
                {supportWhatsApp ? (
                  <a
                    className="hb-btn hb-whatsapp-btn"
                    href={supportWhatsApp}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Icon name="chat" /> Contact Admin on WhatsApp
                  </a>
                ) : null}
              </div>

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
                    {submitting ? 'Submitting…' : 'I Have Made Payment'}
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

      {paymentStatus === 'cod_pending' ? (
        <div className="hb-order-paid-note" role="status">
          <Icon name="clock" />
          <span>
            Cash on delivery selected. An administrator will confirm cash collection before your order is marked paid.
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
