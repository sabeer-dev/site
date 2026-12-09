'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { formatPrice } from '../../lib/format';
import { Icon } from '../Icons';

function timestamp(value) {
  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC'
  }).format(new Date(value));
}

export default function RecentPrices({ products }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [result, setResult] = useState({ status: 'loading', rows: [], message: '' });
  const productNames = useMemo(() => new Map(products.map((product) => [product.id, product.name])), [products]);

  useEffect(() => {
    let active = true;
    if (!supabase) {
      setResult({
        status: 'error',
        rows: [],
        message: 'Configure Supabase and apply the customer-features migration to load verified updates.'
      });
      return () => { active = false; };
    }

    supabase
      .from('price_observations')
      .select('id, product_id, shop, location, price, observed_at')
      .eq('verification_status', 'verified')
      .order('observed_at', { ascending: false })
      .limit(6)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setResult({ status: 'error', rows: [], message: error.message });
          return;
        }
        setResult({ status: 'ready', rows: data || [], message: '' });
      })
      .catch((error) => {
        if (active) setResult({ status: 'error', rows: [], message: error.message || 'Recent prices could not be loaded.' });
      });

    return () => { active = false; };
  }, [supabase]);

  // Keep the homepage clean: hide the section until verified observations exist.
  if (result.status !== 'ready' || !result.rows.length) return null;

  return (
    <section className="hb-section hb-recent-prices" id="recent-prices">
      <div className="hb-container">
        <div className="hb-section-head" data-reveal>
          <div>
            <span className="hb-kicker"><Icon name="clock" /> Recently updated</span>
            <h2>Verified price updates</h2>
            <p>These updates appear only after a seller price has been reviewed and verified.</p>
          </div>
        </div>
        {result.status === 'loading' ? (
          <p className="hb-recent-status" role="status">Loading verified updates…</p>
        ) : null}
        {result.status === 'error' ? (
          <p className="hb-recent-status is-error" role="status">{result.message}</p>
        ) : null}
        {result.status === 'ready' && !result.rows.length ? (
          <p className="hb-recent-status">No verified price updates are available yet.</p>
        ) : null}
        {result.rows.length ? (
          <div className="hb-recent-grid">
            {result.rows.map((row) => (
              <article className="hb-recent-card" key={row.id}>
                <span className="hb-recent-icon"><Icon name="chart" /></span>
                <div>
                  {productNames.has(row.product_id) ? (
                    <Link href={`/product/${encodeURIComponent(row.product_id)}`}>{productNames.get(row.product_id)}</Link>
                  ) : <strong>Food product</strong>}
                  <p>{row.shop} · {row.location}</p>
                  <strong className="hb-recent-price">{formatPrice(row.price)}</strong>
                  <time dateTime={row.observed_at}>{timestamp(row.observed_at)} UTC</time>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
