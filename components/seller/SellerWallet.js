'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDateTime, formatPrice } from '../../lib/format';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { Icon } from '../Icons';

const EMPTY_WALLET = {
  total_earnings: 0,
  pending_earnings: 0,
  available_earnings: 0,
  completed_withdrawals: 0,
  total_commission: 0,
  transactions: [],
  withdrawals: []
};

export default function SellerWallet({ userId }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [wallet, setWallet] = useState(EMPTY_WALLET);
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({ amount: '', bank_code: '', account_number: '', account_name: '' });

  const load = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    const [walletResult, banksResult] = await Promise.all([
      supabase.rpc('get_seller_wallet'),
      fetch('/api/payments/banks', { cache: 'no-store' }).then((res) => res.json().catch(() => ({ banks: [] })))
    ]);
    if (walletResult.error) {
      setError(walletResult.error.message || 'Could not load your wallet.');
    } else {
      setWallet(walletResult.data || EMPTY_WALLET);
      setError('');
    }
    setBanks(Array.isArray(banksResult?.banks) ? banksResult.banks : []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { void load(); }, 20000);
    return () => window.clearInterval(timer);
  }, [load]);

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const requestWithdrawal = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const { error: requestError } = await supabase.rpc('request_seller_withdrawal', {
        p_amount: Number(form.amount),
        p_bank_code: String(form.bank_code),
        p_account_number: String(form.account_number).trim(),
        p_account_name: String(form.account_name).trim()
      });
      if (requestError) throw requestError;
      setForm({ amount: '', bank_code: '', account_number: '', account_name: '' });
      setNotice('Withdrawal request submitted. An administrator will review and pay it.');
      await load();
    } catch (caught) {
      setError(caught.message || 'Could not submit your withdrawal request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="hb-dashboard-section">
      <section className="hb-dashboard-stat-grid" aria-label="Wallet summary">
        <article>
          <span className="hb-dashboard-stat-icon"><Icon name="wallet" /></span>
          <span className="hb-dashboard-overline">Available to withdraw</span>
          <strong className="hb-seller-stat-text">{formatPrice(wallet.available_earnings)}</strong>
        </article>
        <article>
          <span className="hb-dashboard-stat-icon is-amber"><Icon name="clock" /></span>
          <span className="hb-dashboard-overline">Pending earnings</span>
          <strong className="hb-seller-stat-text">{formatPrice(wallet.pending_earnings)}</strong>
        </article>
        <article>
          <span className="hb-dashboard-stat-icon is-blue"><Icon name="tag" /></span>
          <span className="hb-dashboard-overline">Total earnings</span>
          <strong className="hb-seller-stat-text">{formatPrice(wallet.total_earnings)}</strong>
        </article>
        <article>
          <span className="hb-dashboard-stat-icon is-blue"><Icon name="percent" /></span>
          <span className="hb-dashboard-overline">Platform commission</span>
          <strong className="hb-seller-stat-text">{formatPrice(wallet.total_commission)}</strong>
        </article>
        <article>
          <span className="hb-dashboard-stat-icon"><Icon name="check-circle" /></span>
          <span className="hb-dashboard-overline">Paid withdrawals</span>
          <strong className="hb-seller-stat-text">{formatPrice(wallet.completed_withdrawals)}</strong>
        </article>
      </section>

      {error ? <p className="hb-checkout-status is-error" role="alert">{error}</p> : null}
      {notice ? <p className="hb-checkout-status is-success">{notice}</p> : null}

      <div className="hb-wallet-grid">
        <section className="hb-dashboard-panel hb-dashboard-form-panel">
          <div className="hb-dashboard-panel-heading">
            <div>
              <span className="hb-dashboard-overline">Payouts</span>
              <h2>Request a withdrawal</h2>
              <p>Minimum ₦1,000. Only approved sellers with available earnings can request a payout.</p>
            </div>
          </div>
          <form className="hb-dashboard-form" onSubmit={requestWithdrawal}>
            <label>
              Amount (₦)
              <input
                name="amount"
                type="number"
                min="1000"
                step="0.01"
                inputMode="decimal"
                required
                value={form.amount}
                onChange={update}
                placeholder="e.g. 5000"
              />
            </label>
            <label>
              Bank
              <select name="bank_code" required value={form.bank_code} onChange={update}>
                <option value="">Select your bank</option>
                {banks.map((bank) => <option key={bank.code} value={bank.code}>{bank.name}</option>)}
              </select>
            </label>
            <label>
              Account number
              <input name="account_number" inputMode="numeric" pattern="[0-9]{8,20}" maxLength={20} required value={form.account_number} onChange={update} placeholder="0123456789" />
            </label>
            <label>
              Account name
              <input name="account_name" maxLength={160} required value={form.account_name} onChange={update} placeholder="Name on bank account" />
            </label>
            <button className="hb-btn hb-btn-primary" type="submit" disabled={submitting || loading || Number(wallet.available_earnings) < 1000}>
              {submitting ? 'Submitting…' : 'Request withdrawal'}
            </button>
          </form>
        </section>

        <section className="hb-dashboard-panel">
          <div className="hb-dashboard-panel-heading">
            <div>
              <span className="hb-dashboard-overline">History</span>
              <h2>Withdrawal requests</h2>
            </div>
          </div>
          {loading ? <p className="hb-dashboard-muted">Loading wallet…</p> : null}
          {!loading && wallet.withdrawals.length === 0 ? (
            <p className="hb-dashboard-muted">No withdrawals yet.</p>
          ) : (
            <div className="hb-wallet-list">
              {wallet.withdrawals.map((item) => (
                <article className="hb-wallet-row" key={item.id}>
                  <div>
                    <strong>{formatPrice(item.amount)}</strong>
                    <small>{item.bank_code} / {item.account_number} · {item.account_name}</small>
                    <small>{formatDateTime(item.created_at)}</small>
                    {item.admin_note ? <small>Admin note: {item.admin_note}</small> : null}
                  </div>
                  <span className={`hb-order-status is-${item.status}`}>{item.status}</span>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="hb-dashboard-panel">
        <div className="hb-dashboard-panel-heading">
          <div>
            <span className="hb-dashboard-overline">Ledger</span>
            <h2>Earnings &amp; withdrawal transactions</h2>
          </div>
        </div>
        {!loading && wallet.transactions.length === 0 ? (
          <p className="hb-dashboard-muted">No wallet transactions yet. Earnings appear once an order payment is verified.</p>
        ) : (
          <div className="hb-wallet-list">
            {wallet.transactions.map((item) => (
              <article className="hb-wallet-row" key={item.id}>
                <div>
                  <strong>{item.type === 'withdrawal' ? 'Withdrawal' : 'Order earning'} · {formatPrice(item.amount)}</strong>
                  <small>{item.note || item.reference}</small>
                  <small>{formatDateTime(item.created_at)}</small>
                </div>
                <span className={`hb-order-status is-${item.status}`}>{item.status}</span>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
