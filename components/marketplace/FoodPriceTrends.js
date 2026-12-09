'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { formatPrice } from '../../lib/format';
import { Icon } from '../Icons';

const ranges = [
  { value: '7d', label: '7 days', days: 7 },
  { value: '30d', label: '30 days', days: 30 }
];

function formatDate(value) {
  return new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value));
}

export default function FoodPriceTrends({ products }) {
  const [range, setRange] = useState('30d');
  const [productId, setProductId] = useState(products[0]?.id || '');
  const [marketKey, setMarketKey] = useState('');
  const [result, setResult] = useState({ status: 'loading', rows: [], message: '' });
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const selectedRange = ranges.find((item) => item.value === range) || ranges[1];
  const product = products.find((item) => item.id === productId);

  useEffect(() => {
    let active = true;
    if (!productId) {
      setResult({ status: 'ready', rows: [], message: '' });
      return () => { active = false; };
    }
    if (!supabase) {
      setResult({
        status: 'error',
        rows: [],
        message: 'Configure Supabase and apply the customer-features migration to load verified price trends.'
      });
      return () => { active = false; };
    }

    setResult({ status: 'loading', rows: [], message: '' });
    const cutoff = new Date(Date.now() - selectedRange.days * 24 * 60 * 60 * 1000).toISOString();
    const loadTrends = async () => {
      try {
        const { data, error } = await supabase
          .from('price_observations')
          .select('id, seller_id, price, observed_at, shop, location')
          .eq('product_id', productId)
          .eq('verification_status', 'verified')
          .gte('observed_at', cutoff)
          .order('observed_at', { ascending: true });
        if (!active) return;
        if (error) {
          setResult({ status: 'error', rows: [], message: error.message });
          return;
        }
        setResult({ status: 'ready', rows: data || [], message: '' });
      } catch (error) {
        if (active) setResult({ status: 'error', rows: [], message: error.message || 'Price trends could not be loaded.' });
      }
    };
    loadTrends();

    return () => { active = false; };
  }, [productId, selectedRange.days, supabase]);

  const markets = useMemo(() => {
    const groups = new Map();
    result.rows.forEach((row) => {
      const key = `${row.seller_id}`;
      const group = groups.get(key) || { key, shop: row.shop, location: row.location, rows: [] };
      group.rows.push(row);
      groups.set(key, group);
    });
    return [...groups.values()].sort((a, b) => a.shop.localeCompare(b.shop) || a.location.localeCompare(b.location));
  }, [result.rows]);
  const activeMarket = markets.find((market) => market.key === marketKey)
    || markets.find((market) => market.rows.length >= 2)
    || markets[0];
  const chart = useMemo(() => {
    if (!activeMarket || activeMarket.rows.length < 2) return null;
    const width = 640;
    const height = 220;
    const padding = 28;
    const values = activeMarket.rows.map((row) => Number(row.price));
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || Math.max(max * .1, 1);
    const points = activeMarket.rows.map((row, index) => ({
      x: padding + (index / (activeMarket.rows.length - 1)) * (width - padding * 2),
      y: height - padding - ((Number(row.price) - min) / span) * (height - padding * 2),
      row
    }));
    return { width, height, points, first: values[0], last: values[values.length - 1] };
  }, [activeMarket]);

  // Hide the chart until at least one seller has two verified observations.
  if (result.status !== 'ready' || !chart) return null;

  return (
    <section className="hb-section hb-price-trends" id="price-trends">
      <div className="hb-container">
        <div className="hb-section-head" data-reveal>
          <div>
            <span className="hb-kicker"><Icon name="chart" /> Food price trends</span>
            <h2>Track verified price changes</h2>
            <p>Charts use only administrator-verified seller observations. Catalogue sample prices are not included.</p>
          </div>
          <div className="hb-history-ranges" role="group" aria-label="Homepage price trend date range">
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

        <div className="hb-home-trend-panel" aria-live="polite">
          <div className="hb-home-trend-controls">
            <label>
              Food item
              <select value={productId} onChange={(event) => { setProductId(event.target.value); setMarketKey(''); }}>
                {products.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
              </select>
            </label>
            {markets.length > 1 ? (
              <label>
                Seller
                <select value={activeMarket?.key || ''} onChange={(event) => setMarketKey(event.target.value)}>
                  {markets.map((market) => (
                    <option value={market.key} key={market.key}>{market.shop} · {market.location}</option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>

          {result.status === 'loading' ? <p className="hb-history-message"><Icon name="clock" /> Loading verified price records…</p> : null}
          {result.status === 'error' ? <p className="hb-history-message is-error" role="status"><Icon name="info" /> {result.message}</p> : null}
          {result.status === 'ready' && !result.rows.length ? (
            <p className="hb-history-message"><Icon name="chart" /> No verified price records for {product?.name || 'this item'} in this period yet.</p>
          ) : null}
          {result.status === 'ready' && result.rows.length > 0 && !chart ? (
            <p className="hb-history-message"><Icon name="clock" /> One verified listing is available. A trend needs at least two records from the same seller.</p>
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
                <svg viewBox={`0 0 ${chart.width} ${chart.height}`} role="img" aria-label={`${product?.name || 'Food'} verified prices over ${selectedRange.days} days`}>
                  <line x1="28" y1="192" x2="612" y2="192" />
                  <polyline points={chart.points.map(({ x, y }) => `${x},${y}`).join(' ')} />
                  {chart.points.map(({ x, y, row }) => (
                    <circle key={row.id} cx={x} cy={y} r="5">
                      <title>{`${formatPrice(row.price)} · ${row.shop}, ${row.location} · ${formatDate(row.observed_at)}`}</title>
                    </circle>
                  ))}
                </svg>
              </div>
              <p className="hb-history-source">
                Latest observation: {formatDate(activeMarket.rows[activeMarket.rows.length - 1].observed_at)} · {activeMarket.location}
              </p>
              {product ? <Link className="hb-trend-detail-link" href={`/product/${encodeURIComponent(product.id)}`}>View product and seller prices <Icon name="arrow-right" /></Link> : null}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
