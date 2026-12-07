'use client';

import { useMemo, useState } from 'react';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { Icon } from '../Icons';

export default function CustomerFeedbackForm({ productId, mode = 'review' }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [displayName, setDisplayName] = useState('');
  const [rating, setRating] = useState('5');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState({ type: 'idle', message: '' });
  const isReview = mode === 'review';

  const submit = async (event) => {
    event.preventDefault();
    if (!supabase) {
      setStatus({ type: 'error', message: 'Supabase is not configured. Your message has not been submitted.' });
      return;
    }
    if (status.type === 'submitting') return;
    const trimmedMessage = message.trim();
    if (trimmedMessage.length < 10) {
      setStatus({ type: 'error', message: 'Please enter at least 10 non-space characters.' });
      return;
    }

    setStatus({ type: 'submitting', message: '' });
    try {
      const { error } = await supabase.from('customer_feedback').insert({
        feedback_type: mode,
        product_id: productId || null,
        display_name: displayName.trim(),
        rating: isReview ? Number(rating) : null,
        message: trimmedMessage,
        status: 'pending'
      });
      if (error) throw error;

      setDisplayName('');
      setRating('5');
      setMessage('');
      setStatus({
        type: 'success',
        message: 'Thank you. Your submission is saved and will be reviewed before it is shown.'
      });
    } catch (error) {
      setStatus({ type: 'error', message: `Could not submit your message: ${error.message || 'network request failed.'}` });
    }
  };

  return (
    <form className="hb-feedback-form" onSubmit={submit}>
      <h3>{isReview ? 'Share your experience' : 'Report an incorrect price'}</h3>
      <p>
        {isReview
          ? 'Reviews are published only after moderation. Please share an honest experience.'
          : 'Describe the listing issue and, if possible, include the market and date you checked it.'}
      </p>
      <label>
        Display name <span>(optional)</span>
        <input
          type="text"
          value={displayName}
          maxLength={80}
          autoComplete="nickname"
          onChange={(event) => setDisplayName(event.target.value)}
        />
      </label>
      {isReview ? (
        <label>
          Rating
          <select value={rating} onChange={(event) => setRating(event.target.value)}>
            <option value="5">5 — Excellent</option>
            <option value="4">4 — Good</option>
            <option value="3">3 — Average</option>
            <option value="2">2 — Poor</option>
            <option value="1">1 — Very poor</option>
          </select>
        </label>
      ) : null}
      <label>
        {isReview ? 'Your review' : 'What is incorrect?'}
        <textarea
          required
          minLength={10}
          maxLength={1500}
          rows={4}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
      </label>
      {status.message ? (
        <p className={`hb-feedback-status is-${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>
          {status.type === 'success' ? <Icon name="check" /> : null}
          {status.message}
        </p>
      ) : null}
      <button className="hb-btn hb-btn-primary" type="submit" disabled={status.type === 'submitting'}>
        {status.type === 'submitting' ? 'Submitting…' : isReview ? 'Submit review' : 'Send price report'}
      </button>
    </form>
  );
}
