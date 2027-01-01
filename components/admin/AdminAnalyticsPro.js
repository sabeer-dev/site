'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icon } from '../Icons';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { formatDateTime, formatPrice } from '../../lib/format';

const EMPTY_METRICS = {
  customers: 0, sellers: 0, approved_sellers: 0, pending_sellers: 0,
  products: 0, pending_products: 0, orders: 0, pending_orders: 0, completed_orders: 0,
  verified_payments: 0, verified_revenue: 0, pending_transfers: 0, pending_withdrawals: 0,
  open_reports: 0, restricted_customers: 0, recent_orders: [], recent_sellers: [], recent_reports: []
};

const METRIC_CARDS = [
  { key: 'verified_revenue', label: 'Verified revenue', money: true, icon: 'wallet', tone: 'green' },
  { key: 'verified_payments', label: 'Paid orders', icon: 'check-circle', tone: 'green' },
  { key: 'orders', label: 'Total orders', icon: 'cart', tone: 'blue' },
  { key: 'pending_orders', label: 'Pending orders', icon: 'clock', tone: 'amber' },
  { key: 'completed_orders', label: 'Completed', icon: 'package', tone: 'blue' },
  { key: 'customers', label: 'Customers', icon: 'user', tone: 'blue' },
  { key: 'sellers', label: 'Sellers', icon: 'building', tone: 'green' },
  { key: 'pending_sellers', label: 'Pending sellers', icon: 'clock', tone: 'amber' },
  { key: 'products', label: 'Products', icon: 'basket', tone: 'blue' },
  { key: 'pending_products', label: 'Pending products', icon: 'warning', tone: 'amber' },
  { key: 'open_reports', label: 'Open reports', icon: 'warning', tone: 'red' },
  { key: 'pending_withdrawals', label: 'Pending payouts', icon: 'wallet', tone: 'amber' }
];

const REPORT_STATUS = ['open', 'investigating', 'resolved', 'dismissed'];
const LEVELS = ['info', 'success', 'warning', 'urgent'];

export default function AdminAnalyticsPro() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [metrics, setMetrics] = useState(EMPTY_METRICS);
  const [daily, setDaily] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [topSellers, setTopSellers] = useState([]);
  const [growth, setGrowth] = useState([]);
  const [reports, setReports] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [audit, setAudit] = useState([]);
  const [busy, setBusy] = useState('');
  const [reportFilter, setReportFilter] = useState('open');
  const [annForm, setAnnForm] = useState({ id: '', title: '', body: '', level: 'info', is_active: true });

  const load = useCallback(async () => {
    if (!supabase) { setError('Supabase is not configured.'); setLoading(false); return; }
    setLoading(true);
    setError('');
    const call = (fn, args = {}) => supabase.rpc(fn, args).then((r) => (r.error ? { __error: r.error.message } : r.data));
    const [m, d, tp, ts, g, rp, an, au] = await Promise.all([
      call('admin_get_dashboard_metrics'),
      call('admin_get_sales_daily', { p_days: 30 }),
      call('admin_get_top_products', { p_limit: 6 }),
      call('admin_get_top_sellers', { p_limit: 6 }),
      call('admin_get_growth_daily', { p_days: 30 }),
      call('admin_list_reports', { p_status: null, p_limit: 100 }),
      call('admin_list_announcements'),
      call('admin_list_audit_log', { p_limit: 40, p_entity_type: null })
    ]);
    if (m && !m.__error) setMetrics({ ...EMPTY_METRICS, ...m });
    if (Array.isArray(d)) setDaily(d);
    if (Array.isArray(tp)) setTopProducts(tp);
    if (Array.isArray(ts)) setTopSellers(ts);
    if (Array.isArray(g)) setGrowth(g);
    if (Array.isArray(rp)) setReports(rp);
    if (Array.isArray(an)) setAnnouncements(an);
    if (Array.isArray(au)) setAudit(au);
    const firstError = [m, d, tp, ts, g, rp, an, au].find((x) => x && x.__error);
    if (firstError) setError(firstError.__error);
    setLoading(false);
  }, [supabase]);

  useEffect(() => { void load(); }, [load]);

  const maxDaily = Math.max(1, ...daily.map((d) => Number(d.revenue) || 0));
  const growthTotals = useMemo(() => growth.reduce((acc, d) => ({
    customers: acc.customers + (Number(d.customers) || 0),
    sellers: acc.sellers + (Number(d.sellers) || 0)
  }), { customers: 0, sellers: 0 }), [growth]);

  const visibleReports = useMemo(
    () => reports.filter((r) => reportFilter === 'all' || r.status === reportFilter),
    [reports, reportFilter]
  );

  const resolveReport = async (report, status) => {
    if (!supabase || busy) return;
    const note = status === 'resolved'
      ? (window.prompt('Resolution note (optional):', report.admin_note || '') || '')
      : (window.prompt('Admin note (optional):', report.admin_note || '') || '');
    setBusy(`report:${report.id}`);
    setNotice('');
    try {
      const { error: rpcError } = await supabase.rpc('admin_resolve_report', {
        p_report_id: report.id, p_status: status, p_admin_note: note
      });
      if (rpcError) throw rpcError;
      setNotice(`Report marked ${status}.`);
      await load();
    } catch (e) {
      setError(e.message || 'Could not update report.');
    } finally { setBusy(''); }
  };

  const saveAnnouncement = async (event) => {
    event.preventDefault();
    if (!supabase || busy) return;
    if (annForm.title.trim().length < 2) { setError('Announcement title is required.'); return; }
    setBusy('announcement');
    setError('');
    try {
      const { error: rpcError } = await supabase.rpc('admin_upsert_announcement', {
        p_id: annForm.id || null,
        p_title: annForm.title.trim(),
        p_body: annForm.body.trim(),
        p_level: annForm.level,
        p_is_active: annForm.is_active,
        p_starts_at: new Date().toISOString(),
        p_ends_at: null
      });
      if (rpcError) throw rpcError;
      setAnnForm({ id: '', title: '', body: '', level: 'info', is_active: true });
      setNotice('Announcement saved.');
      await load();
    } catch (e) {
      setError(e.message || 'Could not save announcement.');
    } finally { setBusy(''); }
  };

  const editAnnouncement = (a) => setAnnForm({ id: a.id, title: a.title, body: a.body || '', level: a.level, is_active: a.is_active });
  const deleteAnnouncement = async (a) => {
    if (!supabase || busy || !window.confirm(`Delete announcement "${a.title}"?`)) return;
    setBusy(`ann:${a.id}`);
    try {
      const { error: rpcError } = await supabase.rpc('admin_delete_announcement', { p_id: a.id });
      if (rpcError) throw rpcError;
      setNotice('Announcement deleted.');
      await load();
    } catch (e) { setError(e.message || 'Could not delete announcement.'); }
    finally { setBusy(''); }
  };

  if (loading) {
    return (
      <div className="ap-center" role="status">
        <span className="ap-spinner" aria-hidden="true" />
        <p>Loading live marketplace analytics…</p>
      </div>
    );
  }

  return (
    <div className="ap-wrap">
      <div className="ap-head">
        <div>
          <span className="ap-kicker"><Icon name="chart" /> Analytics &amp; governance</span>
          <h2>Marketplace command center</h2>
          <p>Every figure is calculated from live Supabase records.</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()} disabled={busy === 'refresh'}>
          <Icon name="refresh" /> Refresh
        </button>
      </div>

      {error ? <p className="admin-error" role="alert"><Icon name="info" /> {error}</p> : null}
      {notice ? <p className="admin-success" role="status"><Icon name="check-circle" /> {notice}</p> : null}

      <div className="ap-metrics">
        {METRIC_CARDS.map((card) => (
          <article className={`ap-metric ap-tone-${card.tone}`} key={card.key}>
            <span className="ap-metric-icon"><Icon name={card.icon} /></span>
            <div>
              <small>{card.label}</small>
              <strong>{card.money ? formatPrice(metrics[card.key] || 0) : Number(metrics[card.key] || 0).toLocaleString()}</strong>
            </div>
          </article>
        ))}
      </div>

      <div className="ap-grid ap-grid-charts">
        <section className="admin-panel ap-panel">
          <div className="ap-panel-head"><h3>Revenue · last 30 days</h3><span>Paid orders by payment date</span></div>
          <div className="ap-bars">
            {daily.map((d) => (
              <div className="ap-bar-col" key={d.day} title={`${d.day}: ${formatPrice(d.revenue)} · ${d.orders} paid`}>
                <div className="ap-bar-track"><div className="ap-bar" style={{ height: `${Math.max(3, Math.round((Number(d.revenue) / maxDaily) * 150))}px` }} /></div>
                <small>{new Date(d.day).getDate()}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="admin-panel ap-panel">
          <div className="ap-panel-head"><h3>Growth · 30 days</h3><span>New accounts</span></div>
          <div className="ap-growth">
            <div><strong>{growthTotals.customers}</strong><span>New customers</span></div>
            <div><strong>{growthTotals.sellers}</strong><span>New sellers</span></div>
          </div>
          <div className="ap-mini-list">
            {growth.slice(-7).map((g) => (
              <div key={g.day} className="ap-mini-row">
                <span>{new Date(g.day).toLocaleDateString(undefined, { weekday: 'short' })}</span>
                <span className="ap-dot ap-dot-c" title="Customers" /> <b>{g.customers}</b>
                <span className="ap-dot ap-dot-s" title="Sellers" /> <b>{g.sellers}</b>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="ap-grid ap-grid-rank">
        <section className="admin-panel ap-panel">
          <div className="ap-panel-head"><h3>Top products</h3><span>By units sold</span></div>
          {topProducts.length ? (
            <ul className="ap-rank-list">
              {topProducts.map((p, i) => (
                <li key={p.name}>
                  <span className="ap-rank-no">{i + 1}</span>
                  <span className="ap-rank-name">{p.name}</span>
                  <span className="ap-rank-meta">{p.quantity} sold · {formatPrice(p.revenue)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="admin-empty-note">No paid product sales yet.</p>}
        </section>
        <section className="admin-panel ap-panel">
          <div className="ap-panel-head"><h3>Best sellers</h3><span>By paid revenue</span></div>
          {topSellers.length ? (
            <ul className="ap-rank-list">
              {topSellers.map((s, i) => (
                <li key={s.name}>
                  <span className="ap-rank-no">{i + 1}</span>
                  <span className="ap-rank-name">{s.name}</span>
                  <span className="ap-rank-meta">{s.orders} orders · {formatPrice(s.revenue)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="admin-empty-note">No paid seller sales yet.</p>}
        </section>
      </div>

      <section className="admin-panel ap-panel">
        <div className="ap-panel-head ap-panel-head-row">
          <div><h3>Reports &amp; complaints</h3><span>Seller, product, order and user reports</span></div>
          <div className="admin-filter-chips">
            {['open', 'investigating', 'resolved', 'dismissed', 'all'].map((s) => (
              <button key={s} type="button" className={reportFilter === s ? 'is-active' : ''} onClick={() => setReportFilter(s)}>{s}</button>
            ))}
          </div>
        </div>
        {visibleReports.length ? (
          <div className="hb-admin-payment-table-wrap">
            <table className="hb-admin-payment-table ap-table">
              <thead><tr><th>Target</th><th>Reason</th><th>Reporter</th><th>Status</th><th>When</th><th>Actions</th></tr></thead>
              <tbody>
                {visibleReports.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.target_type}</strong><small className="hb-mono">{String(r.target_id).slice(0, 18)}</small></td>
                    <td>{r.reason}{r.details ? <small>{r.details}</small> : null}</td>
                    <td><small>{r.reporter_email || 'Signed-in user'}</small></td>
                    <td><span className={`admin-status ${r.status === 'resolved' ? 'is-success' : r.status === 'dismissed' ? '' : 'is-pending'}`}>{r.status}</span></td>
                    <td><small>{formatDateTime(r.created_at)}</small></td>
                    <td><div className="hb-admin-inline-actions">
                      {r.status !== 'investigating' ? <button className="hb-btn hb-btn-outline hb-btn-sm" disabled={busy === `report:${r.id}`} onClick={() => resolveReport(r, 'investigating')}>Investigate</button> : null}
                      {r.status !== 'resolved' ? <button className="hb-btn hb-btn-primary hb-btn-sm" disabled={busy === `report:${r.id}`} onClick={() => resolveReport(r, 'resolved')}>Resolve</button> : null}
                      {r.status !== 'dismissed' ? <button className="hb-text-btn" disabled={busy === `report:${r.id}`} onClick={() => resolveReport(r, 'dismissed')}>Dismiss</button> : null}
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="admin-empty"><Icon name="check-circle" /><h3>No {reportFilter === 'all' ? '' : reportFilter} reports</h3><p>New customer reports will queue here.</p></div>}
      </section>

      <div className="ap-grid ap-grid-2">
        <section className="admin-panel ap-panel">
          <div className="ap-panel-head"><h3>Announcements</h3><span>Shown on the marketplace</span></div>
          <form className="admin-form ap-ann-form" onSubmit={saveAnnouncement}>
            <input value={annForm.title} onChange={(e) => setAnnForm((f) => ({ ...f, title: e.target.value }))} placeholder="Announcement title" maxLength={160} />
            <textarea value={annForm.body} onChange={(e) => setAnnForm((f) => ({ ...f, body: e.target.value }))} placeholder="Message (optional)" rows={3} maxLength={2000} />
            <div className="ap-ann-row">
              <select value={annForm.level} onChange={(e) => setAnnForm((f) => ({ ...f, level: e.target.value }))}>
                {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
              <label className="ap-check"><input type="checkbox" checked={annForm.is_active} onChange={(e) => setAnnForm((f) => ({ ...f, is_active: e.target.checked }))} /> Active</label>
              <button className="btn btn-primary btn-sm" type="submit" disabled={busy === 'announcement'}>{annForm.id ? 'Update' : 'Publish'}</button>
              {annForm.id ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAnnForm({ id: '', title: '', body: '', level: 'info', is_active: true })}>Cancel edit</button> : null}
            </div>
          </form>
          <ul className="ap-ann-list">
            {announcements.map((a) => (
              <li key={a.id} className={`ap-ann ap-ann-${a.level}${a.is_active ? '' : ' is-off'}`}>
                <div><strong>{a.title}</strong>{a.body ? <p>{a.body}</p> : null}<small>{a.level} · {a.is_active ? 'active' : 'inactive'} · {formatDateTime(a.created_at)}</small></div>
                <span className="ap-ann-actions">
                  <button type="button" className="text-btn" onClick={() => editAnnouncement(a)}>Edit</button>
                  <button type="button" className="text-btn danger" onClick={() => deleteAnnouncement(a)}>Delete</button>
                </span>
              </li>
            ))}
            {!announcements.length ? <p className="admin-empty-note">No announcements yet.</p> : null}
          </ul>
        </section>

        <section className="admin-panel ap-panel">
          <div className="ap-panel-head"><h3>Admin audit log</h3><span>Latest privileged actions</span></div>
          {audit.length ? (
            <ul className="ap-audit">
              {audit.map((a) => (
                <li key={a.id}>
                  <span className="ap-audit-action">{a.action}</span>
                  <span className="ap-audit-meta">{a.entity_type}{a.entity_id ? ` · ${String(a.entity_id).slice(0, 12)}` : ''} · {a.actor_email || 'admin'}</span>
                  <time>{formatDateTime(a.created_at)}</time>
                </li>
              ))}
            </ul>
          ) : <p className="admin-empty-note">No recorded admin actions yet.</p>}
        </section>
      </div>
    </div>
  );
}
