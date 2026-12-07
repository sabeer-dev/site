'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';

export default function ProfileForm({ userId, email, initialProfile }) {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [fullName, setFullName] = useState(initialProfile.full_name || '');
  const [phone, setPhone] = useState(initialProfile.phone || '');
  const [status, setStatus] = useState({ type: '', message: '' });
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const save = async (event) => {
    event.preventDefault();
    if (!supabase || saving) return;
    setSaving(true);
    setStatus({ type: '', message: '' });
    try {
      const { error } = await supabase
        .from('customer_profiles')
        .upsert({
          user_id: userId,
          full_name: fullName.trim(),
          phone: phone.trim()
        }, { onConflict: 'user_id' });
      if (error) throw error;
      setStatus({ type: 'success', message: 'Your profile has been saved.' });
      router.refresh();
    } catch (error) {
      setStatus({ type: 'error', message: error.message || 'Could not save your profile.' });
    } finally {
      setSaving(false);
    }
  };

  const signOut = async () => {
    if (!supabase || signingOut) return;
    setSigningOut(true);
    setStatus({ type: '', message: '' });
    const { error } = await supabase.auth.signOut();
    if (error) {
      setStatus({ type: 'error', message: error.message || 'Could not sign out. Please try again.' });
      setSigningOut(false);
      return;
    }
    router.replace('/account/login');
    router.refresh();
  };

  return (
    <main className="hb-auth-page hb-account-page">
      <section className="hb-auth-card hb-profile-card" aria-labelledby="hb-profile-title">
        <Link className="hb-auth-back" href="/">← Back to Harvest Basket</Link>
        <span className="hb-auth-eyebrow">Customer account</span>
        <h1 id="hb-profile-title">Your profile</h1>
        <p className="hb-auth-description">Manage the contact details used for your account.</p>

        <form className="hb-auth-form" onSubmit={save}>
          <label>
            Email address
            <input type="email" value={email || ''} readOnly aria-describedby="hb-profile-email-note" />
            <small id="hb-profile-email-note">Email is managed by Supabase Authentication.</small>
          </label>
          <label>
            Full name
            <input
              autoComplete="name"
              minLength={2}
              maxLength={120}
              required
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
            />
          </label>
          <label>
            Phone number
            <input
              autoComplete="tel"
              inputMode="tel"
              type="tel"
              minLength={7}
              maxLength={25}
              pattern="[0-9+\(\) .\-]{7,25}"
              required
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </label>
          {status.message ? (
            <p className={`hb-auth-message is-${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>
              {status.message}
            </p>
          ) : null}
          <button className="hb-auth-submit" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save profile'}
          </button>
        </form>

        <div className="hb-profile-footer">
          <Link href="/account/forgot-password">Change password</Link>
          <button type="button" className="hb-auth-signout" onClick={signOut} disabled={signingOut}>
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </section>
    </main>
  );
}
