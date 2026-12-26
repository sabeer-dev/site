'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDateTime } from '../../lib/format';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { Icon } from '../Icons';

const STEPS = ['confirmed', 'processing', 'shipped', 'delivered', 'completed'];

function stepIndex(status) {
  if (status === 'fulfilled') return STEPS.length - 1;
  return STEPS.indexOf(String(status || '').toLowerCase());
}

export default function OrderTracking({ orderId, status, paymentStatus, trackingNumber, carrier, refundRequestedAt, refundReason, showRefund = true }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [timeline, setTimeline] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    if (!supabase || !orderId) return;
    setLoading(true);
    const { data, error: loadError } = await supabase.rpc('get_order_timeline', { p_order_id: orderId });
    setLoading(false);
    if (loadError) {
      setError(loadError.message || 'Tracking is not available.');
      return;
    }
    setTimeline(data || null);
    setError('');
  }, [supabase, orderId]);

  useEffect(() => { void load(); }, [load]);

  const requestRefund = async (event) => {
    event.preventDefault();
    if (!supabase || !orderId) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { error: refundError } = await supabase.rpc('request_order_refund', {
        p_order_id: orderId,
        p_reason: reason.trim()
      });
      if (refundError) throw refundError;
      setReason('');
      setNotice('Refund request sent to our administrators. We will review it and update you.');
      await load();
    } catch (caught) {
      setError(caught.message || 'Could not submit your refund request.');
    } finally {
      setBusy(false);
    }
  };

  const currentStep = stepIndex(status);
  const isCancelled = ['cancelled', 'rejected'].includes(String(status || '').toLowerCase());

  return (
    <div className="hb-order-tracking">
      <div className="hb-dashboard-panel-heading">
        <div>
          <span className="hb-dashboard-overline">Order progress</span>
          <h3>Tracking &amp; support</h3>
        </div>
      </div>

      {!isCancelled ? (
        <ol className="hb-tracking-steps">
          {STEPS.map((step, index) => (
            <li key={step} className={currentStep >= index ? 'is-done' : ''}>
              <span className="hb-tracking-dot">{currentStep >= index ? <Icon name="check" /> : index + 1}</span>
              <span>{step.charAt(0).toUpperCase() + step.slice(1)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="hb-dashboard-muted">This order is {status}. No further delivery steps are active.</p>
      )}

      {(timeline?.tracking_number || timeline?.carrier || trackingNumber || carrier) ? (
        <p className="hb-tracking-number">
          <strong>Delivery details:</strong> {[timeline?.carrier || carrier, timeline?.tracking_number || trackingNumber].filter(Boolean).join(' · ')}
        </p>
      ) : null}

      {error ? <p className="hb-checkout-status is-error" role="alert">{error}</p> : null}
      {notice ? <p className="hb-checkout-status is-success">{notice}</p> : null}

      {loading ? <p className="hb-dashboard-muted">Loading tracking history…</p> : null}
      {!loading && timeline?.events?.length ? (
        <ul className="hb-tracking-events">
          {timeline.events.map((event) => (
            <li key={event.id}>
              <strong>{event.status}</strong>
              {event.note ? <span>{event.note}</span> : null}
              {event.tracking_number ? <span>Tracking: {event.tracking_number}</span> : null}
              <small>{formatDateTime(event.created_at)}</small>
            </li>
          ))}
        </ul>
      ) : null}

      {(timeline?.refund_requested_at || refundRequestedAt) ? (
        <p className="hb-checkout-status is-pending">
          Refund requested{timeline?.refund_reason || refundReason ? `: ${timeline?.refund_reason || refundReason}` : ''}. An administrator is reviewing your request.
        </p>
      ) : null}

      {showRefund && paymentStatus === 'paid' && !timeline?.refund_requested_at && !refundRequestedAt ? (
        <form className="hb-refund-form" onSubmit={requestRefund}>
          <label>
            Need a refund? Tell us what went wrong (at least 10 characters)
            <textarea
              required
              minLength={10}
              maxLength={1000}
              rows={2}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Describe the issue with your order"
            />
          </label>
          <button type="submit" className="hb-btn hb-btn-outline hb-btn-sm" disabled={busy}>
            {busy ? 'Submitting…' : 'Request refund'}
          </button>
        </form>
      ) : null}
    </div>
  );
}
