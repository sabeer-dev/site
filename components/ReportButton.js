'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Icon } from './Icons';
import { createSupabaseBrowserClient } from '../lib/supabase/browser';

const REASONS = [
  'Suspicious or fraudulent listing',
  'Wrong / misleading price or information',
  'Counterfeit or prohibited product',
  'Seller unavailable or scam behaviour',
  'Offensive or inappropriate content',
  'Other issue'
];

export default function ReportButton({ targetType, targetId, label = 'Report', className = '', full = false }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const close = () => { if (!busy) setOpen(false); };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    if (!supabase) { setError('Reporting is unavailable in this deployment.'); return; }
    if (!targetId) { setError('Missing item to report.'); return; }
    setBusy(true);
    setError('');
    try {
      const { error: rpcError } = await supabase.rpc('create_marketplace_report', {
        p_target_type: targetType,
        p_target_id: String(targetId),
        p_reason: reason,
        p_details: details.trim()
      });
      if (rpcError) throw rpcError;
      setDone(true);
      window.setTimeout(() => { setOpen(false); setDone(false); setDetails(''); }, 1800);
    } catch (caught) {
      setError(caught?.message || 'Your report could not be submitted. Please sign in and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className={className || `hb-report-btn${full ? ' is-full' : ''}`}
        onClick={() => setOpen(true)}
      >
        <Icon name="warning" /> {label}
      </button>

      {open ? (
        <div className="hb-report-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
          <section className="hb-report-modal" role="dialog" aria-modal="true" aria-labelledby="hb-report-title">
            <div className="hb-report-head">
              <span className="hb-kicker"><Icon name="shield" /> Safety report</span>
              <button type="button" className="hb-report-close" aria-label="Close" onClick={close}><Icon name="close" /></button>
            </div>
            <h3 id="hb-report-title">Report this {targetType}</h3>
            <p>Our admin team reviews every report. Do not include payment details or passwords.</p>

            {done ? (
              <div className="hb-report-done" role="status">
                <Icon name="check-circle" />
                <strong>Report submitted</strong>
                <span>Thank you. Our team will review it shortly.</span>
              </div>
            ) : (
              <form onSubmit={submit} className="hb-report-form">
                <label>
                  Reason
                  <select value={reason} onChange={(e) => setReason(e.target.value)}>
                    {REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </label>
                <label>
                  Additional details (optional)
                  <textarea rows={4} maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Describe what happened, with dates or other context." />
                </label>
                {error ? <p className="hb-checkout-status is-error" role="alert">{error}</p> : null}
                {error && /sign in|42501|authenticated/i.test(error) ? (
                  <Link className="hb-btn hb-btn-outline hb-btn-sm" href="/login">Sign in to report</Link>
                ) : null}
                <div className="hb-report-actions">
                  <button type="button" className="hb-btn hb-btn-outline" onClick={close} disabled={busy}>Cancel</button>
                  <button type="submit" className="hb-btn hb-btn-primary" disabled={busy}>{busy ? 'Submitting…' : 'Submit report'}</button>
                </div>
              </form>
            )}
          </section>
        </div>
      ) : null}
    </>
  );
}
