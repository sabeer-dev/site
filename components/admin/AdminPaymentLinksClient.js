'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDateTime, formatPrice } from '../../lib/format';
import { Icon } from '../Icons';

function statusClass(status) {
  return `hb-order-status is-${status || 'unpaid'}`;
}

export default function AdminPaymentLinksClient() {
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [settings, setSettings] = useState({ buy_now_enabled: true, buy_now_delivery_fee: 0 });
  const [feeDraft, setFeeDraft] = useState('0');
  const [enabledDraft, setEnabledDraft] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [linksResponse, settingsResponse] = await Promise.all([
        fetch('/api/admin/payment-links', { cache: 'no-store' }),
        fetch('/api/admin/payment-settings', { cache: 'no-store' })
      ]);
      const linksData = await linksResponse.json().catch(() => ({}));
      if (!linksResponse.ok) throw new Error(linksData.error || 'Could not load payment links.');
      setLinks(Array.isArray(linksData.links) ? linksData.links : []);

      if (settingsResponse.ok) {
        const settingsData = await settingsResponse.json().catch(() => ({}));
        const next = {
          buy_now_enabled: settingsData.settings?.buy_now_enabled !== false,
          buy_now_delivery_fee: Number(settingsData.settings?.buy_now_delivery_fee) || 0
        };
        setSettings(next);
        setFeeDraft(String(next.buy_now_delivery_fee));
        setEnabledDraft(next.buy_now_enabled);
      }
    } catch (caught) {
      setError(caught.message || 'Could not load payment links.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const origin = useMemo(() => (typeof window !== 'undefined' ? window.location.origin : ''), []);

  const stats = useMemo(() => {
    const paid = links.filter((item) => item.payment_status === 'paid');
    const pending = links.filter((item) => !['paid', 'refunded'].includes(item.payment_status));
    const sum = (rows, key) => rows.reduce((total, item) => total + (Number(item[key]) || 0), 0);
    return {
      total: links.length,
      paidCount: paid.length,
      collected: sum(paid, 'total_amount'),
      pending: sum(pending, 'total_amount'),
      commission: sum(links, 'commission_total'),
      earnings: sum(links, 'seller_payout_total')
    };
  }, [links]);

  const saveSettings = async (event) => {
    event.preventDefault();
    if (saving) return;
    const fee = Math.floor(Number(feeDraft));
    if (!Number.isInteger(fee) || fee < 0 || fee > 1000000) {
      setError('Enter a delivery fee between ₦0 and ₦1,000,000.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/payment-links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ buy_now_enabled: enabledDraft, buy_now_delivery_fee: fee })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not save settings.');
      setSettings({ buy_now_enabled: enabledDraft, buy_now_delivery_fee: fee });
      setNotice('Buy Now settings saved.');
      await load();
    } catch (caught) {
      setError(caught.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const copyLink = async (item) => {
    const url = `${origin}/pay/${item.payment_token}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const area = document.createElement('textarea');
      area.value = url;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setCopiedId(item.id);
    window.setTimeout(() => setCopiedId(''), 2200);
  };

  return (
    <main className="hb-dashboard-shell">
      <header className="hb-dashboard-topbar">
        <div className="hb-dashboard-topbar-inner">
          <Link className="hb-brand" href="/">
            <span className="hb-brand-mark"><Icon name="basket" /></span>
            <span className="hb-brand-text"><strong>Harvest<span>Basket</span></strong><small>Admin · payment links</small></span>
          </Link>
          <div className="hb-dashboard-topbar-links">
            <Link href="/admin" className="hb-btn hb-btn-outline">Dashboard</Link>
            <Link href="/admin/payments" className="hb-btn hb-btn-outline">Payments</Link>
            <Link href="/admin/withdrawals" className="hb-btn hb-btn-outline">Withdrawals</Link>
            <Link href="/" className="hb-btn hb-btn-ghost">View site</Link>
          </div>
        </div>
      </header>

      <div className="hb-dashboard-body">
        <div className="hb-dashboard-main">
          <div className="hb-dashboard-heading">
            <div>
              <span className="hb-dashboard-overline"><Icon name="link" /> Instant Buy Now</span>
              <h1>Generated payment links</h1>
              <p>Every secure order link, customer and seller details, payment status, delivery status, commission and seller earnings.</p>
            </div>
          </div>

          {error ? <p className="hb-checkout-status is-error" role="alert">{error}</p> : null}
          {notice ? <p className="hb-checkout-status is-success" role="status">{notice}</p> : null}
          {loading ? <p className="hb-dashboard-muted">Loading payment links…</p> : null}

          {!loading ? (
            <>
              <section className="hb-dashboard-stat-grid hb-paylink-stats" aria-label="Payment link totals">
                <article><span className="hb-dashboard-overline">Links</span><strong>{stats.total}</strong></article>
                <article><span className="hb-dashboard-overline">Paid</span><strong>{stats.paidCount}</strong></article>
                <article><span className="hb-dashboard-overline">Collected</span><strong>{formatPrice(stats.collected)}</strong></article>
                <article><span className="hb-dashboard-overline">Awaiting</span><strong>{formatPrice(stats.pending)}</strong></article>
                <article><span className="hb-dashboard-overline">Commission</span><strong>{formatPrice(stats.commission)}</strong></article>
                <article><span className="hb-dashboard-overline">Seller earnings</span><strong>{formatPrice(stats.earnings)}</strong></article>
              </section>

              <section className="hb-dashboard-panel hb-dashboard-form-panel">
                <div className="hb-dashboard-panel-heading">
                  <div>
                    <span className="hb-dashboard-overline">Checkout settings</span>
                    <h2>Buy Now delivery fee</h2>
                    <p>This flat fee is added server-side to every instant Buy Now order. Product prices are always read from the catalogue.</p>
                  </div>
                </div>
                <form className="hb-dashboard-form hb-paylink-settings" onSubmit={saveSettings}>
                  <label className="hb-checkbox-label">
                    <input type="checkbox" checked={enabledDraft} onChange={(e) => setEnabledDraft(e.target.checked)} />
                    <span>Enable instant Buy Now payment links</span>
                  </label>
                  <label>
                    Flat delivery fee (₦)
                    <input
                      type="number"
                      min="0"
                      max="1000000"
                      step="1"
                      value={feeDraft}
                      onChange={(e) => setFeeDraft(e.target.value)}
                    />
                  </label>
                  <div className="hb-dashboard-form-actions">
                    <button className="hb-btn hb-btn-primary" type="submit" disabled={saving}>
                      {saving ? 'Saving…' : 'Save Buy Now settings'}
                    </button>
                  </div>
                </form>
              </section>

              <section className="hb-dashboard-panel">
                <div className="hb-dashboard-panel-heading">
                  <div>
                    <span className="hb-dashboard-overline">Orders</span>
                    <h2>Payment links ({links.length})</h2>
                  </div>
                  <button type="button" className="hb-btn hb-btn-outline hb-btn-sm" onClick={() => void load()}>
                    <Icon name="refresh" /> Refresh
                  </button>
                </div>

                {links.length === 0 ? (
                  <div className="hb-dashboard-empty">
                    <span className="hb-dashboard-empty-icon"><Icon name="link" /></span>
                    <h3>No Buy Now links yet</h3>
                    <p>When a customer uses Buy Now, their unique payment link and order will appear here.</p>
                  </div>
                ) : (
                  <div className="hb-admin-payment-table-wrap hb-paylink-table-wrap">
                    <table className="hb-admin-payment-table hb-paylink-table">
                      <thead>
                        <tr>
                          <th>Order / link</th>
                          <th>Customer</th>
                          <th>Product &amp; seller</th>
                          <th>Amount</th>
                          <th>Payment</th>
                          <th>Delivery</th>
                          <th>Commission / earnings</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {links.map((item) => {
                          const linkUrl = `${origin}/pay/${item.payment_token}`;
                          return (
                            <tr key={item.id}>
                              <td>
                                <strong>{item.order_number}</strong>
                                <small>{formatDateTime(item.created_at)}</small>
                                <small className="hb-mono hb-paylink-ref">{item.paystack_reference || 'No Paystack ref yet'}</small>
                                {item.paid_at ? <small>Paid {formatDateTime(item.paid_at)}</small> : null}
                              </td>
                              <td>
                                <strong>{item.customer_name}</strong>
                                <small>{item.customer_email}</small>
                                <small>{item.customer_phone}{item.customer_whatsapp ? ` · WA ${item.customer_whatsapp}` : ''}</small>
                                <small>{[item.delivery_city, item.delivery_state].filter(Boolean).join(', ')}</small>
                                <small className="hb-paylink-address">{item.delivery_address}</small>
                              </td>
                              <td>
                                {(item.items || []).map((line, index) => (
                                  <div className="hb-paylink-line" key={`${item.id}-${index}`}>
                                    <strong>{line.product_name} × {line.quantity}</strong>
                                    <small>{line.seller_name}{line.seller_location ? ` · ${line.seller_location}` : ''}</small>
                                  </div>
                                ))}
                              </td>
                              <td>
                                <strong>{formatPrice(item.total_amount)}</strong>
                                <small>Items {formatPrice(item.items_subtotal)}</small>
                                <small>Delivery {formatPrice(item.delivery_fee)}</small>
                                <small>Service {formatPrice(item.service_fee)}</small>
                              </td>
                              <td>
                                <span className={statusClass(item.payment_status)}>{item.payment_status}</span>
                              </td>
                              <td>
                                <span className={statusClass(item.delivery_status)}>{item.delivery_status}</span>
                              </td>
                              <td>
                                <strong>{formatPrice(item.commission_total)}</strong>
                                <small>Seller: {formatPrice(item.seller_payout_total)}</small>
                              </td>
                              <td>
                                <div className="hb-admin-inline-actions hb-paylink-actions">
                                  <button type="button" className="hb-btn hb-btn-primary hb-btn-sm" onClick={() => void copyLink(item)}>
                                    <Icon name={copiedId === item.id ? 'check' : 'copy'} />
                                    {copiedId === item.id ? 'Copied' : 'Copy payment link'}
                                  </button>
                                  <a className="hb-btn hb-btn-outline hb-btn-sm" href={linkUrl} target="_blank" rel="noopener noreferrer">
                                    Open link <Icon name="external" />
                                  </a>
                                  {item.paystack_authorization_url ? (
                                    <a className="hb-text-btn hb-paylink-paystack" href={item.paystack_authorization_url} target="_blank" rel="noopener noreferrer">
                                      Paystack checkout URL <Icon name="external" />
                                    </a>
                                  ) : null}
                                  <Link className="hb-text-btn" href="/admin">Orders dashboard</Link>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>
      </div>
    </main>
  );
}
