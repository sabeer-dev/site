'use client';

import { useEffect, useMemo, useState } from 'react';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { formatPrice } from '../../lib/format';
import { Icon } from '../Icons';

const ranges = [
  { value: '7d', label: '7 days', days: 7 },
  { value: '30d', label: '30 days', days: 30 }
];

function formatDate(value) {
  return new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' }).format(new Date(value));
}

export default function PriceHistory({ productId }) {
  const [range, setRange] = useState('30d');
  const [selectedMarket, setSelectedMarket] = useState('');
  const [result, setResult] = useState({ status: 'loading', rows: [], message: '' });
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const selectedRange = ranges.find((item) => item.value === range) || ranges[1];

  useEffect(() => {
    let active = true;
    if (!supabase) {
      setResult({
        status: 'error',
        rows: [],
        message: 'Configure Supabase and apply the customer-features migration to load verified price history.'
      });
      return () => { active = false; };
    }

    setResult({ status: 'loading', rows: [], message: '' });
    const cutoff = new Date(Date.now() - selectedRange.days * 24 * 60 * 60 * 1000).toISOString();
    supabase
      .from('price_observations')
      .select('id, price, observed_at, shop, location')
      .eq('product_id', productId)
      .eq('verification_status', 'verified')
      .gte('observed_at', cutoff)
      .order('observed_at', { ascending: true })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setResult({ status: 'error', rows: [], message: error.message });
          return;
        }
        setResult({ status: 'ready', rows: data || [], message: '' });
      })
      .catch((error) => {
        if (active) setResult({ status: 'error', rows: [], message: error.message || 'Price history could not be loaded.' });
      });

    return () => { active = false; };
  }, [productId, selectedRange.days, supabase]);

  const marketGroups = useMemo(() => {
    const groups = new Map();
    result.rows.forEach((row) => {
      const key = `${row.shop}::${row.location}`;
      const group = groups.get(key) || { key, shop: row.shop, location: row.location, rows: [] };
      group.rows.push(row);
      groups.set(key, group);
    });
    return [...groups.values()].sort((a, b) => a.shop.localeCompare(b.shop) || a.location.localeCompare(b.location));
  }, [result.rows]);
  const activeMarket = marketGroups.find((group) => group.key === selectedMarket)
    || marketGroups.find((group) => group.rows.length >= 2)
    || marketGroups[0];
  const chart = useMemo(() => {
    if (!activeMarket || activeMarket.rows.length < 2) return null;
    const width = 640;
    const height = 220;
    const padding = 28;
    const values = activeMarket.rows.map((row) => Number(row.price));
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || Math.max(max * 0.1, 1);
    const points = activeMarket.rows.map((row, index) => {
      const x = padding + (index / (activeMarket.rows.length - 1)) * (width - padding * 2);
      const y = height - padding - ((Number(row.price) - min) / span) * (height - padding * 2);
      return { x, y, row };
    });
    return { width, height, points, first: values[0], last: values[values.length - 1] };
  }, [activeMarket]);

  return (
    <section className="detail-history" aria-labelledby="price-history-title">
      <div className="section-heading heading-split">
        <div>
          <span className="section-tag"><Icon name="chart" /> Verified price history</span>
          <h2 id="price-history-title">Price trends</h2>
          <p>Only seller prices explicitly verified by an administrator are shown.</p>
        </div>
        <div className="hb-history-ranges" role="group" aria-label="Price history date range">
          {ranges.map((item) => (
            <button
              type="button"
              key={item.value}
              className={range === item.value ? 'is-active' : ''}
              aria-pressed={range === item.value}
              onClick={() => setRange(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="hb-history-panel" aria-live="polite">
        {result.status === 'loading' ? (
          <p className="hb-history-message"><Icon name="clock" /> Loading verified price records…</p>
        ) : null}
        {result.status === 'error' ? (
          <p className="hb-history-message is-error"><Icon name="info" /> {result.message}</p>
        ) : null}
        {result.status === 'ready' && !result.rows.length ? (
          <p className="hb-history-message"><Icon name="chart" /> No verified price records for this period yet.</p>
        ) : null}
        {result.status === 'ready' && marketGroups.length ? (
          <label className="hb-history-market-select">
            Compare seller
            <select
              value={activeMarket?.key || ''}
              onChange={(event) => setSelectedMarket(event.target.value)}
            >
              {marketGroups.map((group) => (
                <option key={group.key} value={group.key}>
                  {group.shop} · {group.location} ({group.rows.length} record{group.rows.length === 1 ? '' : 's'})
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {result.status === 'ready' && marketGroups.length === 1 && activeMarket?.rows.length === 1 ? (
          <p className="hb-history-message">
            <Icon name="clock" /> One verified listing: {formatPrice(activeMarket.rows[0].price)} at {activeMarket.shop}, {activeMarket.location} on {formatDate(activeMarket.rows[0].observed_at)}. A trend needs at least two records for the same seller.
          </p>
        ) : null}
        {result.status === 'ready' && marketGroups.length > 1 && !chart ? (
          <p className="hb-history-message">
            <Icon name="clock" /> This seller has one verified listing. A trend needs at least two records for the same seller.
          </p>
        ) : null}
        {chart ? (
          <>
            <div className="hb-history-summary">
              <span>{formatPrice(chart.first)} <small>earliest at {activeMarket.shop}</small></span>
              <span>{formatPrice(chart.last)} <small>latest at {activeMarket.shop}</small></span>
              <span className={chart.last <= chart.first ? 'is-down' : 'is-up'}>
                {chart.last === chart.first ? 'No change' : `${chart.last < chart.first ? 'Down' : 'Up'} ${formatPrice(Math.abs(chart.last - chart.first))}`}
                <small>listed-price difference</small>
              </span>
            </div>
            <div className="hb-history-chart">
              <svg viewBox={`0 0 ${chart.width} ${chart.height}`} role="img" aria-label={`Verified seller prices across the last ${selectedRange.days} days`}>
                <line x1="28" y1="192" x2="612" y2="192" />
                <polyline points={chart.points.map(({ x, y }) => `${x},${y}`).join(' ')} />
                {chart.points.map(({ x, y, row }) => (
                  <circle key={row.id} cx={x} cy={y} r="5">
                    <title>{`${formatPrice(row.price)} · ${row.shop}, ${row.location} · ${formatDate(row.observed_at)}`}</title>
                  </circle>
                ))}
              </svg>
            </div>
            <p className="hb-history-source">Latest record: {formatDate(activeMarket.rows[activeMarket.rows.length - 1].observed_at)} · {activeMarket.location}</p>
          </>
        ) : null}
      </div>
    </section>
  );
}
