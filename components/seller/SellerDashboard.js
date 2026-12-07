'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { Icon } from '../Icons';

function statusLabel(status) {
  if (status === 'active') return 'Active';
  if (status === 'suspended') return 'Suspended';
  return 'Pending verification';
}

export default function SellerDashboard({ email, profile }) {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [signingOut, setSigningOut] = useState(false);

  const signOut = async () => {
    if (!supabase || signingOut) return;
    setSigningOut(true);
    await supabase.auth.signOut();
    router.push('/account/login');
    router.refresh();
  };

  const storeName = profile?.business_name || 'Your seller store';
  const status = profile?.status || 'pending_verification';
  const categories = Array.isArray(profile?.food_categories) ? profile.food_categories : [];

  return (
    <main className="hb-customer-dashboard hb-seller-dashboard">
      <div className="hb-dashboard-shell hb-seller-shell">
        <aside className="hb-dashboard-sidebar" aria-label="Seller dashboard">
          <Link className="hb-dashboard-brand" href="/">
            <span className="hb-dashboard-brand-mark"><Icon name="sprout" /></span>
            <span>Harvest <strong>Basket</strong></span>
          </Link>

          <div className="hb-dashboard-side-profile">
            <span className="hb-dashboard-avatar"><Icon name="building" /></span>
            <span>
              <strong>{storeName}</strong>
              <small>Seller account</small>
            </span>
          </div>

          <nav className="hb-dashboard-nav" aria-label="Seller sections">
            <span className="hb-dashboard-nav-label">Seller workspace</span>
            <a className="is-active" href="#seller-overview"><Icon name="grid" /> Overview</a>
            <a href="#seller-store"><Icon name="building" /> Store profile</a>
            <a href="#seller-products"><Icon name="basket" /> Products</a>
            <a href="#seller-orders"><Icon name="cart" /> Orders</a>
            <button className="hb-dashboard-logout" type="button" onClick={signOut} disabled={signingOut}>
              <Icon name="close" /> {signingOut ? 'Signing out…' : 'Logout'}
            </button>
          </nav>

          <div className="hb-dashboard-sidebar-bottom">
            <Link href="/"><Icon name="arrow-right" /> Back to marketplace</Link>
          </div>
        </aside>

        <div className="hb-dashboard-content">
          <header className="hb-dashboard-mobile-head">
            <Link className="hb-dashboard-brand" href="/">
              <span className="hb-dashboard-brand-mark"><Icon name="sprout" /></span>
              <span>Harvest <strong>Basket</strong></span>
            </Link>
            <button className="hb-dashboard-mobile-signout" type="button" onClick={signOut} disabled={signingOut}>
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </header>

          <section className="hb-dashboard-page-heading" id="seller-overview">
            <div>
              <span className="hb-dashboard-overline">Seller dashboard</span>
              <h1>{storeName}</h1>
              <p>Manage your store profile and get ready to sell on Harvest Basket.</p>
            </div>
            <span className={`hb-seller-status is-${status}`}>{statusLabel(status)}</span>
          </section>

          <div className={`hb-auth-message ${status === 'active' ? 'is-success' : 'is-error'} hb-seller-status-note`} role="status">
            {status === 'active'
              ? 'Your seller account is active. You can manage your store details below.'
              : 'Your seller account is pending verification. Your store details are saved, and product/order management will be available after verification is completed.'}
          </div>

          <section className="hb-dashboard-stat-grid hb-seller-stat-grid" aria-label="Seller summary">
            <article>
              <span className="hb-dashboard-stat-icon"><Icon name="building" /></span>
              <span className="hb-dashboard-overline">Store</span>
              <strong className="hb-seller-stat-text">{storeName}</strong>
            </article>
            <article>
              <span className="hb-dashboard-stat-icon is-amber"><Icon name="shield" /></span>
              <span className="hb-dashboard-overline">Status</span>
              <strong className="hb-seller-stat-text">{statusLabel(status)}</strong>
            </article>
            <article>
              <span className="hb-dashboard-stat-icon is-blue"><Icon name="basket" /></span>
              <span className="hb-dashboard-overline">Categories</span>
              <strong>{categories.length}</strong>
            </article>
            <article>
              <span className="hb-dashboard-stat-icon is-pink"><Icon name="map-pin" /></span>
              <span className="hb-dashboard-overline">Location</span>
              <strong className="hb-seller-stat-text">{profile?.city || '—'}{profile?.state ? `, ${profile.state}` : ''}</strong>
            </article>
          </section>

          <div className="hb-dashboard-main-grid hb-seller-main-grid">
            <section className="hb-dashboard-panel" id="seller-store">
              <div className="hb-dashboard-panel-heading">
                <div>
                  <span className="hb-dashboard-overline">Store profile</span>
                  <h2>Business details</h2>
                </div>
              </div>
              <div className="hb-seller-details">
                <div><span>Business name</span><strong>{profile?.business_name || '—'}</strong></div>
                <div><span>Seller name</span><strong>{profile?.seller_full_name || '—'}</strong></div>
                <div><span>Phone number</span><strong>{profile?.phone || '—'}</strong></div>
                <div><span>Email address</span><strong>{profile?.email || email || '—'}</strong></div>
                <div><span>State</span><strong>{profile?.state || '—'}</strong></div>
                <div><span>City</span><strong>{profile?.city || '—'}</strong></div>
                <div className="is-wide"><span>Market / shop address</span><strong>{profile?.market_address || '—'}</strong></div>
                <div className="is-wide">
                  <span>Food categories sold</span>
                  <div className="hb-seller-tags">
                    {categories.length ? categories.map((category) => <span key={category} className="hb-seller-tag">{category}</span>) : <strong>—</strong>}
                  </div>
                </div>
                <div className="is-wide"><span>Business description</span><strong>{profile?.business_description || 'No description added yet.'}</strong></div>
              </div>
            </section>

            <section className="hb-dashboard-panel">
              <div className="hb-dashboard-panel-heading">
                <div>
                  <span className="hb-dashboard-overline">Next steps</span>
                  <h2>Seller workspace</h2>
                </div>
              </div>
              <div className="hb-seller-actions">
                <article className="hb-seller-action-card" id="seller-products">
                  <span className="hb-dashboard-stat-icon"><Icon name="basket" /></span>
                  <h3>Products</h3>
                  <p>Add and manage the food products you sell once your seller account is active.</p>
                </article>
                <article className="hb-seller-action-card">
                  <span className="hb-dashboard-stat-icon is-amber"><Icon name="tag" /></span>
                  <h3>Prices</h3>
                  <p>Keep your prices accurate so customers can compare and buy with confidence.</p>
                </article>
                <article className="hb-seller-action-card" id="seller-orders">
                  <span className="hb-dashboard-stat-icon is-blue"><Icon name="cart" /></span>
                  <h3>Orders</h3>
                  <p>Customer orders for your store will appear here when seller order management is enabled.</p>
                </article>
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
