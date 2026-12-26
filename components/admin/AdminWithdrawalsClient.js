'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDateTime, formatPrice } from '../../lib/format';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { Icon } from '../Icons';

export default function AdminWithdrawalsClient() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!supabase) {
      setError('Supabase is not configured.');
      setLoading(false);
      return;
    }
    const { data, error: loadError } = await supabase.rpc('admin_list_withdrawals');
    if (loadError) {
      setError(loadError.message || 'Could not load withdrawal requests.');
      setLoading(false);
      return;
    }
    setRequests(Array.isArray(data) ? data : []);
    setLoading(false);
    setError('');
  }, [supabase]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { void load(); }, 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  const review = async (request, action) => {
    setBusyId(request.id);
    setError('');
    setNotice('');
    try {
      let note = '';
      if (action === 'reject') {
        const answer = window.prompt(`Reason for rejecting ${formatPrice(request.amount)} to ${request.account_name}?`, 'Bank account details could not be verified');
        if (answer === null) return;
        note = answer.trim();
        if (!note) throw new Error('A rejection reason is required.');
      } else {
        const answer = window.prompt(`Confirm that ₦${Number(request.amount).toLocaleString('en-NG')} was sent to ${request.account_name} (${request.bank_code}/${request.account_number})? (optional note)`, 'Transferred via bank');
        if (answer === null) return;
        note = answer.trim();
      }
      const { error: reviewError } = await supabase.rpc('admin_review_withdrawal', {
        p_request_id: request.id,
        p_action: action,
        p_note: note
      });
      if (reviewError) throw reviewError;
      setNotice(action === 'approve'
        ? `Withdrawal of ${formatPrice(request.amount)} approved and recorded as paid.`
        : `Withdrawal of ${formatPrice(request.amount)} rejected and seller balance restored.`);
      await load();
    } catch (caught) {
      setError(caught.message || 'Could not review this withdrawal.');
    } finally {
      setBusyId('');
    }
  };

  const pending = requests.filter((item) => item.status === 'pending');

  return (
    <main className="admin-page">
      <div className="admin-shell">
        <aside className="admin-sidebar" aria-label="Admin navigation">
          <div className="admin-sidebar-brand">
            <span className="brand-mark"><Icon name="logo" /></span>
            <div><strong>Harvest Basket</strong><small>Admin workspace</small></div>
          </div>
          <nav className="admin-nav">
            <a href="/admin"><Icon name="grid" /> Dashboard</a>
            <a href="/admin/payments"><Icon name="card" /> Payments &amp; earnings</a>
            <a className="active" href="/admin/withdrawals"><Icon name="wallet" /> Withdrawals</a>
            <a href="/admin/messages"><Icon name="chat" /> Support inbox</a>
            <a href="/"><Icon name="house" /> View public site</a>
          </nav>
        </aside>

        <div className="admin-main">
          <header className="admin-topbar">
            <div>
              <span className="hb-dashboard-overline">Administrator</span>
              <h1>Seller withdrawals ({pending.length} pending)</h1>
              <p>Approve only after the transfer has actually been sent to the seller&apos;s bank account.</p>
            </div>
          </header>

          <div className="admin-content">
            {error ? <p className="hb-checkout-status is-error" role="alert">{error}</p> : null}
            {notice ? <p className="hb-checkout-status is-success">{notice}</p> : null}

            {loading ? (
              <p className="hb-dashboard-muted">Loading withdrawal requests…</p>
            ) : requests.length === 0 ? (
              <p className="hb-dashboard-muted">No withdrawal requests yet.</p>
            ) : (
              <div className="hb-admin-payment-table-wrap">
                <table className="hb-admin-payment-table">
                  <thead>
                    <tr>
                      <th>Requested</th>
                      <th>Seller</th>
                      <th>Amount</th>
                      <th>Destination account</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((item) => (
                      <tr key={item.id}>
                        <td>{formatDateTime(item.created_at)}</td>
                        <td>
                          <strong>{item.business_name || item.seller_email || 'Seller'}</strong>
                          <small>{item.seller_email || ''}{item.phone ? ` · ${item.phone}` : ''}</small>
                        </td>
                        <td><strong>{formatPrice(item.amount)}</strong></td>
                        <td>
                          <strong>{item.account_name}</strong>
                          <small className="hb-mono">{item.bank_code} / {item.account_number}</small>
                        </td>
                        <td>
                          <span className={`hb-order-status is-${item.status}`}>{item.status}</span>
                          {item.admin_note ? <small>{item.admin_note}</small> : null}
                          {item.reviewed_at ? <small>{formatDateTime(item.reviewed_at)}</small> : null}
                        </td>
                        <td>
                          {item.status === 'pending' ? (
                            <div className="hb-admin-inline-actions">
                              <button
                                type="button"
                                className="hb-btn hb-btn-primary hb-btn-sm"
                                disabled={busyId === item.id}
                                onClick={() => review(item, 'approve')}
                              >
                                Approve &amp; mark paid
                              </button>
                              <button
                                type="button"
                                className="hb-text-btn"
                                disabled={busyId === item.id}
                                onClick={() => review(item, 'reject')}
                              >
                                Reject
                              </button>
                            </div>
                          ) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
