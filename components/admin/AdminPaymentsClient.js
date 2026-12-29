'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { formatDateTime, formatPrice } from '../../lib/format';
import { Icon } from '../Icons';

export default function AdminPaymentsClient() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [earnings, setEarnings] = useState({ orders: [], totals: {}, audit: [] });
  const [banks, setBanks] = useState([]);
  const [settings, setSettings] = useState({
    customer_service_fee: 200,
    seller_commission_percent: 5,
    company_bank_code: '',
    company_bank_name: '',
    company_account_number: '',
    company_account_name: '',
    payment_phone: '',
    whatsapp_number: '',
    paystack_subaccount_code: '',
    bank_transfer_enabled: true,
    bank_transfer_instructions: '',
    cod_enabled: false,
    cod_instructions: 'Pay the courier in cash when your order is delivered.'
  });
  const [submissions, setSubmissions] = useState([]);
  const [codOrders, setCodOrders] = useState([]);
  const [saving, setSaving] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState('');
  const [busySubmissionId, setBusySubmissionId] = useState('');
  const [busyCodOrderId, setBusyCodOrderId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [earningsResponse, banksResponse, submissionsResponse, codResponse] = await Promise.all([
        fetch('/api/admin/earnings', { cache: 'no-store' }),
        fetch('/api/payments/banks', { cache: 'no-store' }),
        fetch('/api/admin/bank-transfer', { cache: 'no-store' }),
        fetch('/api/admin/cod', { cache: 'no-store' })
      ]);
      const earningsData = await earningsResponse.json();
      const banksData = await banksResponse.json();
      const submissionsData = await submissionsResponse.json();
      const codData = await codResponse.json();
      if (!earningsResponse.ok) throw new Error(earningsData.error || 'Could not load payment settings.');
      setEarnings(earningsData);
      setBanks(banksData.banks || []);
      setSubmissions(Array.isArray(submissionsData.submissions) ? submissionsData.submissions : []);
      setCodOrders(Array.isArray(codData.orders) ? codData.orders : []);
    } catch (caught) {
      setError(caught.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    (async () => {
      try {
        const response = await fetch('/api/admin/payment-settings', { cache: 'no-store' });
        if (!response.ok) return;
        const data = await response.json();
        if (data.settings) setSettings((current) => ({ ...current, ...data.settings }));
      } catch {
        // Settings default to 200 / 5% until loaded.
      }
    })();
  }, []);

  const updateSetting = (event) => {
    const { name, value, type, checked } = event.target;
    setSettings((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/payment-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_service_fee: Number(settings.customer_service_fee),
          seller_commission_percent: Number(settings.seller_commission_percent),
          company_bank_code: settings.company_bank_code,
          company_bank_name: String(settings.company_bank_name || '').trim()
            || banks.find((bank) => bank.code === settings.company_bank_code)?.name || '',
          company_account_number: settings.company_account_number,
          company_account_name: settings.company_account_name,
          payment_phone: String(settings.payment_phone || '').trim(),
          whatsapp_number: String(settings.whatsapp_number || '').trim(),
          paystack_subaccount_code: settings.paystack_subaccount_code,
          bank_transfer_enabled: settings.bank_transfer_enabled,
          bank_transfer_instructions: settings.bank_transfer_instructions,
          cod_enabled: settings.cod_enabled === true,
          cod_instructions: settings.cod_instructions
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save payment settings.');
      setNotice('Payment settings saved. Bank transfer and cash-on-delivery options are live and all changes were logged.');
      await load();
    } catch (caught) {
      setError(caught.message);
    } finally {
      setSaving(false);
    }
  };

  const manageOrder = async (order, action) => {
    setBusyOrderId(order.id);
    setError('');
    setNotice('');
    try {
      const reason = window.prompt(
        action === 'refund' ? `Reason for refunding ${order.order_number}?` : `Reason for cancelling ${order.order_number}?`,
        action === 'refund' ? 'Order refunded by administrator' : 'Order cancelled by administrator'
      );
      if (reason === null) return;
      const response = await fetch('/api/payments/refund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: order.id, action, reason })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update this order.');
      setNotice(action === 'refund' ? 'Refund requested and order marked refunded.' : 'Unpaid order cancelled.');
      await load();
    } catch (caught) {
      setError(caught.message);
    } finally {
      setBusyOrderId('');
    }
  };

  const reviewSubmission = async (submission, action) => {
    setBusySubmissionId(submission.id);
    setError('');
    setNotice('');
    try {
      let note = '';
      if (action === 'reject') {
        const answer = window.prompt(`Reason for rejecting transfer ${submission.transfer_reference || submission.id}?`, 'Transfer not found in bank records');
        if (answer === null) return;
        note = answer.trim();
        if (!note) throw new Error('A rejection reason is required.');
      } else {
        const answer = window.prompt(`Confirm receipt of ₦${Number(submission.amount).toLocaleString('en-NG')} for ${submission.order_number} against bank records? (optional note)`, 'Verified against bank statement');
        if (answer === null) return;
        note = answer.trim();
      }
      const response = await fetch('/api/admin/bank-transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submission_id: submission.id, action, note })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not review this bank transfer.');
      setNotice(action === 'verify'
        ? `Transfer for ${submission.order_number} verified. The order is now marked paid and sellers were notified.`
        : `Transfer for ${submission.order_number} rejected. The customer was notified.`);
      await load();
    } catch (caught) {
      setError(caught.message);
    } finally {
      setBusySubmissionId('');
    }
  };

  const reviewCod = async (order, action) => {
    setBusyCodOrderId(order.id);
    setError('');
    setNotice('');
    try {
      let note = '';
      if (action === 'reject') {
        const answer = window.prompt(`Reason for rejecting cash on delivery for ${order.order_number}?`, 'Cash was not collected');
        if (answer === null) return;
        note = answer.trim();
        if (!note) throw new Error('A rejection reason is required.');
      } else {
        const answer = window.prompt(`Confirm cash collected for ${order.order_number} (₦${Number(order.total_amount).toLocaleString('en-NG')})? (optional note)`, 'Cash received from courier');
        if (answer === null) return;
        note = answer.trim();
      }
      const response = await fetch('/api/admin/cod', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: order.id, action, note })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not review this cash-on-delivery order.');
      setNotice(action === 'verify'
        ? `Cash on delivery for ${order.order_number} confirmed and sellers credited.`
        : `Cash on delivery for ${order.order_number} rejected. The customer was notified.`);
      await load();
    } catch (caught) {
      setError(caught.message);
    } finally {
      setBusyCodOrderId('');
    }
  };

  const totals = earnings.totals || {};
  const pendingSubmissions = submissions.filter((item) => item.status === 'submitted');

  return (
    <main className="hb-dashboard-shell">
      <header className="hb-dashboard-topbar">
        <div className="hb-dashboard-topbar-inner">
          <Link className="hb-brand" href="/">
            <span className="hb-brand-mark"><Icon name="basket" /></span>
            <span className="hb-brand-text"><strong>Harvest<span>Basket</span></strong><small>Admin payments</small></span>
          </Link>
          <div className="hb-dashboard-topbar-links">
            <Link href="/admin" className="hb-btn hb-btn-outline">Admin dashboard</Link>
            <Link href="/" className="hb-btn hb-btn-ghost">View site</Link>
          </div>
        </div>
      </header>

      <div className="hb-dashboard-body">
        <div className="hb-dashboard-main">
          <div className="hb-dashboard-heading">
            <div>
              <span className="hb-dashboard-overline"><Icon name="shield" /> Admin only</span>
              <h1>Payments & earnings</h1>
              <p>Manage company settlement details, platform fees and Paystack split-payment earnings.</p>
            </div>
          </div>

          {error ? <p className="hb-checkout-status is-error" role="alert">{error}</p> : null}
          {notice ? <p className="hb-checkout-status is-notice" role="status">{notice}</p> : null}
          {loading ? <p className="hb-dashboard-muted">Loading payment data…</p> : null}

          {!loading ? (
            <div className="hb-dashboard-section">
              <section className="hb-dashboard-panel hb-dashboard-form-panel">
                <div className="hb-dashboard-panel-heading">
                  <div>
                    <span className="hb-dashboard-overline">Company account</span>
                    <h2>Payment settings</h2>
                    <p>Only administrators can edit these values. Every change is recorded in the audit log.</p>
                  </div>
                </div>

                <form className="hb-dashboard-form" onSubmit={saveSettings}>
                  <div className="hb-seller-form-grid">
                    <label>
                      Customer service fee (₦)
                      <input
                        name="customer_service_fee"
                        type="number"
                        min="0"
                        max="1000000"
                        step="1"
                        required
                        value={settings.customer_service_fee}
                        onChange={updateSetting}
                      />
                    </label>
                    <label>
                      Seller commission (%)
                      <input
                        name="seller_commission_percent"
                        type="number"
                        min="0"
                        max="50"
                        step="0.01"
                        required
                        value={settings.seller_commission_percent}
                        onChange={updateSetting}
                      />
                    </label>
                  </div>

                  <div className="hb-seller-form-grid">
                    <label>
                      Settlement bank
                      <select name="company_bank_code" required value={settings.company_bank_code} onChange={updateSetting}>
                        <option value="">Select bank</option>
                        {banks.map((bank) => <option key={bank.code} value={bank.code}>{bank.name}</option>)}
                      </select>
                    </label>
                    <label>
                      Account number
                      <input
                        name="company_account_number"
                        inputMode="numeric"
                        pattern="[0-9]{10}"
                        maxLength={10}
                        required
                        value={settings.company_account_number}
                        onChange={updateSetting}
                      />
                    </label>
                  </div>

                  <label>
                    Verified account name
                    <input name="company_account_name" maxLength={160} required value={settings.company_account_name} onChange={updateSetting} />
                  </label>
                  <label>
                    Paystack subaccount code (optional)
                    <input name="paystack_subaccount_code" maxLength={80} value={settings.paystack_subaccount_code || ''} onChange={updateSetting} />
                  </label>

                  <div className="hb-seller-form-grid">
                    <label>
                      Payment phone number (shown to customers)
                      <input
                        name="payment_phone"
                        type="tel"
                        inputMode="tel"
                        maxLength={30}
                        placeholder="e.g. 08031234567"
                        value={settings.payment_phone || ''}
                        onChange={updateSetting}
                      />
                    </label>
                    <label>
                      WhatsApp contact number (shown to customers)
                      <input
                        name="whatsapp_number"
                        type="tel"
                        inputMode="tel"
                        maxLength={30}
                        placeholder="e.g. 2348031234567"
                        value={settings.whatsapp_number || ''}
                        onChange={updateSetting}
                      />
                    </label>
                  </div>

                  <div className="hb-seller-form-grid">
                    <label>
                      Settlement bank name (shown to customers)
                      <input
                        name="company_bank_name"
                        maxLength={120}
                        placeholder={banks.find((bank) => bank.code === settings.company_bank_code)?.name || 'e.g. Zenith Bank'}
                        value={settings.company_bank_name || ''}
                        onChange={updateSetting}
                      />
                    </label>
                    <label className="hb-checkbox-label">
                      <input
                        name="bank_transfer_enabled"
                        type="checkbox"
                        checked={settings.bank_transfer_enabled !== false}
                        onChange={updateSetting}
                      />
                      Enable manual bank transfer as a payment option
                    </label>
                  </div>

                  <label>
                    Bank transfer instructions shown at checkout
                    <textarea
                      name="bank_transfer_instructions"
                      rows={2}
                      maxLength={500}
                      value={settings.bank_transfer_instructions || ''}
                      onChange={updateSetting}
                      placeholder="Transfer the exact amount shown on your order. Use your order reference as the transfer narration."
                    />
                  </label>

                  <label className="hb-checkbox-label">
                    <input
                      name="cod_enabled"
                      type="checkbox"
                      checked={settings.cod_enabled === true}
                      onChange={updateSetting}
                    />
                    Enable cash on delivery as a payment option
                  </label>
                  <label>
                    Cash on delivery instructions
                    <textarea
                      name="cod_instructions"
                      rows={2}
                      maxLength={1000}
                      value={settings.cod_instructions || ''}
                      onChange={updateSetting}
                      placeholder="Pay the courier in cash when your order is delivered."
                    />
                  </label>
                  <button className="hb-btn hb-btn-primary" type="submit" disabled={saving}>
                    {saving ? 'Verifying and saving…' : 'Verify & save payment settings'}
                  </button>
                </form>
              </section>

              <section className="hb-dashboard-panel">
                <div className="hb-dashboard-panel-heading">
                  <div>
                    <span className="hb-dashboard-overline">Manual verification</span>
                    <h2>Bank transfer submissions ({pendingSubmissions.length} pending)</h2>
                    <p>Verify each transfer against actual bank records before marking an order paid. Never rely on a customer receipt alone.</p>
                  </div>
                </div>
                {submissions.length ? (
                  <div className="hb-admin-payment-table-wrap">
                    <table className="hb-admin-payment-table">
                      <thead>
                        <tr>
                          <th>Order</th>
                          <th>Customer</th>
                          <th>Amount</th>
                          <th>Transfer reference</th>
                          <th>Receipt</th>
                          <th>Submitted</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {submissions.map((item) => (
                          <tr key={item.id}>
                            <td><strong>{item.order_number}</strong><small>{item.sellers || ''}</small></td>
                            <td><strong>{item.customer_name || 'Customer'}</strong><small>{item.customer_email || item.customer_phone || ''}</small></td>
                            <td><strong>{formatPrice(item.amount)}</strong></td>
                            <td className="hb-mono">{item.transfer_reference || '—'}</td>
                            <td>{item.receipt_url ? <a href={item.receipt_url} target="_blank" rel="noreferrer">View receipt</a> : 'None'}</td>
                            <td>{formatDateTime(item.submitted_at)}</td>
                            <td><span className={`hb-order-status is-${item.status}`}>{item.status}</span>{item.review_note ? <small>{item.review_note}</small> : null}</td>
                            <td>
                              {item.status === 'submitted' ? (
                                <div className="hb-admin-inline-actions">
                                  <button
                                    type="button"
                                    className="hb-btn hb-btn-primary hb-btn-sm"
                                    disabled={busySubmissionId === item.id}
                                    onClick={() => reviewSubmission(item, 'verify')}
                                  >
                                    Verify paid
                                  </button>
                                  <button
                                    type="button"
                                    className="hb-text-btn"
                                    disabled={busySubmissionId === item.id}
                                    onClick={() => reviewSubmission(item, 'reject')}
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <small>{formatDateTime(item.reviewed_at)}</small>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="hb-dashboard-muted">No bank transfer submissions yet.</p>
                )}
              </section>

              <section className="hb-dashboard-panel">
                <div className="hb-dashboard-panel-heading">
                  <div>
                    <span className="hb-dashboard-overline">Manual verification</span>
                    <h2>Cash on delivery orders ({codOrders.length} pending)</h2>
                    <p>Confirm cash collected by the courier before marking the order paid and crediting sellers.</p>
                  </div>
                </div>
                {codOrders.length ? (
                  <div className="hb-admin-payment-table-wrap">
                    <table className="hb-admin-payment-table">
                      <thead>
                        <tr>
                          <th>Order</th>
                          <th>Customer</th>
                          <th>Amount</th>
                          <th>Delivery address</th>
                          <th>Requested</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {codOrders.map((order) => (
                          <tr key={order.id}>
                            <td><strong>{order.order_number}</strong></td>
                            <td><strong>{order.customer_name || 'Customer'}</strong><small>{order.customer_phone || ''}</small></td>
                            <td><strong>{formatPrice(order.total_amount)}</strong></td>
                            <td>{order.delivery_address || '—'}</td>
                            <td>{formatDateTime(order.created_at)}</td>
                            <td>
                              <div className="hb-admin-inline-actions">
                                <button
                                  type="button"
                                  className="hb-btn hb-btn-primary hb-btn-sm"
                                  disabled={busyCodOrderId === order.id}
                                  onClick={() => reviewCod(order, 'verify')}
                                >
                                  Confirm cash received
                                </button>
                                <button
                                  type="button"
                                  className="hb-text-btn"
                                  disabled={busyCodOrderId === order.id}
                                  onClick={() => reviewCod(order, 'reject')}
                                >
                                  Reject
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="hb-dashboard-muted">No cash-on-delivery orders awaiting confirmation.</p>
                )}
              </section>

              <section className="hb-dashboard-panel">
                <div className="hb-dashboard-panel-heading">
                  <div>
                    <span className="hb-dashboard-overline">Earnings</span>
                    <h2>Fees, commissions & seller payouts</h2>
                    <p>Gateway charges are reported by Paystack and included in settlement reporting.</p>
                  </div>
                </div>
                <div className="hb-earning-grid">
                  <div><span>Paid orders</span><strong>{totals.paid_orders || 0}</strong></div>
                  <div><span>Gross sales</span><strong>{formatPrice(totals.gross_sales || 0)}</strong></div>
                  <div><span>Customer service fees</span><strong>{formatPrice(totals.service_fees || 0)}</strong></div>
                  <div><span>Seller commissions</span><strong>{formatPrice(totals.commissions || 0)}</strong></div>
                  <div><span>Gateway charges</span><strong>{formatPrice(totals.gateway_fees || 0)}</strong></div>
                  <div><span>Seller payouts</span><strong>{formatPrice(totals.seller_payouts || 0)}</strong></div>
                </div>
              </section>

              <section className="hb-dashboard-panel">
                <div className="hb-dashboard-panel-heading">
                  <div>
                    <span className="hb-dashboard-overline">Orders</span>
                    <h2>Order settlement breakdown</h2>
                  </div>
                </div>
                {(earnings.orders || []).length ? (
                  <div className="hb-admin-payment-table-wrap">
                    <table className="hb-admin-payment-table">
                      <thead>
                        <tr>
                          <th>Order</th>
                          <th>Payment</th>
                          <th>Items</th>
                          <th>Service fee</th>
                          <th>Commission</th>
                          <th>Delivery</th>
                          <th>Gateway fee</th>
                          <th>Seller payouts</th>
                          <th>Total</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(earnings.orders || []).map((order) => (
                          <tr key={order.id}>
                            <td><strong>{order.order_number}</strong><small>{formatDateTime(order.created_at)}</small></td>
                            <td><span className={`hb-order-status is-${order.payment_status}`}>{order.payment_status}</span></td>
                            <td>{formatPrice(order.items_subtotal)}</td>
                            <td>{formatPrice(order.service_fee)}</td>
                            <td>{formatPrice(order.commission_total)}</td>
                            <td>{formatPrice(order.delivery_fee || 0)}</td>
                            <td>{formatPrice(order.gateway_fee || 0)}</td>
                            <td>{formatPrice(order.seller_payout_total)}</td>
                            <td><strong>{formatPrice(order.total_amount)}</strong></td>
                            <td>
                              {order.payment_status === 'paid' ? (
                                <button type="button" className="hb-text-btn" disabled={busyOrderId === order.id} onClick={() => manageOrder(order, 'refund')}>Refund</button>
                              ) : ['unpaid', 'awaiting_seller', 'ready_to_pay', 'pending_verification', 'cod_pending'].includes(order.payment_status) ? (
                                <button type="button" className="hb-text-btn" disabled={busyOrderId === order.id} onClick={() => manageOrder(order, 'cancel')}>Cancel</button>
                              ) : null}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="hb-dashboard-muted">No orders yet.</p>
                )}
              </section>

              <section className="hb-dashboard-panel">
                <div className="hb-dashboard-panel-heading">
                  <div>
                    <span className="hb-dashboard-overline">Audit log</span>
                    <h2>Bank detail & fee changes</h2>
                  </div>
                </div>
                {(earnings.audit || []).length ? (
                  <ul className="hb-payment-audit">
                    {(earnings.audit || []).map((entry) => (
                      <li key={entry.id}>
                        <strong>{entry.actor_email || 'System'}</strong> · {entry.scope} · {entry.action}
                        <small>{formatDateTime(entry.created_at)}</small>
                      </li>
                    ))}
                  </ul>
                ) : <p className="hb-dashboard-muted">No bank detail changes recorded yet.</p>}
              </section>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
