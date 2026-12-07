'use client';

import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../Icons';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import CustomerFeedbackForm from './CustomerFeedbackForm';

function reviewDate(value) {
  return new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' }).format(new Date(value));
}

export default function Reviews() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [result, setResult] = useState({ status: 'loading', reviews: [], message: '' });

  useEffect(() => {
    let active = true;
    if (!supabase) {
      setResult({
        status: 'error',
        reviews: [],
        message: 'Configure Supabase and apply the customer-features migration to load and submit reviews.'
      });
      return () => { active = false; };
    }

    supabase
      .from('customer_feedback')
      .select('id, display_name, rating, message, created_at')
      .eq('feedback_type', 'review')
      .eq('status', 'approved')
      .order('created_at', { ascending: false })
      .limit(12)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setResult({ status: 'error', reviews: [], message: error.message });
          return;
        }
        setResult({ status: 'ready', reviews: data || [], message: '' });
      })
      .catch((error) => {
        if (active) setResult({ status: 'error', reviews: [], message: error.message || 'Reviews could not be loaded.' });
      });

    return () => { active = false; };
  }, [supabase]);

  return (
    <section className="hb-section hb-reviews" id="reviews">
      <div className="hb-container">
        <div className="hb-reviews-shell" data-reveal>
          <div className="hb-reviews-copy">
            <span className="hb-kicker"><Icon name="star" /> Customer reviews</span>
            <h2>Real voices, only when they&apos;re real</h2>
            <p>Customer-submitted reviews appear here only after moderation. We do not publish invented testimonials.</p>
            <span className="hb-reviews-badge"><Icon name="shield" /> Approved reviews only</span>
            {result.status === 'loading' ? <p className="hb-review-feedback">Loading approved reviews…</p> : null}
            {result.status === 'error' ? <p className="hb-review-feedback is-error" role="status">{result.message}</p> : null}
            {result.status === 'ready' && !result.reviews.length ? (
              <p className="hb-review-feedback">No approved customer reviews yet.</p>
            ) : null}
            {result.reviews.map((review) => (
              <article className="hb-customer-review" key={review.id}>
                <div className="hb-customer-review-stars" aria-label={`${review.rating} out of 5 stars`}>
                  {'★'.repeat(review.rating)}
                </div>
                <p>“{review.message}”</p>
                <span>{review.display_name || 'Customer'} · {reviewDate(review.created_at)}</span>
              </article>
            ))}
          </div>
          <CustomerFeedbackForm mode="review" />
        </div>
      </div>
    </section>
  );
}
