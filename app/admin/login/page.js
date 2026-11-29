'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icon } from '../../../components/Icons';
import { createSupabaseBrowserClient } from '../../../lib/supabase/browser';
import { isSupabaseConfigured } from '../../../lib/supabase/config';

export default function AdminLoginPage() {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;
      router.push('/admin');
      router.refresh();
    } catch (signInError) {
      setError(signInError.message || 'Unable to sign in. Check your details and try again.');
      setLoading(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <main className="admin-auth">
        <div className="admin-auth-card">
          <Link className="admin-back" href="/"><Icon name="arrow-right" /> Back to site</Link>
          <span className="section-tag"><Icon name="shield" /> Admin</span>
          <h1>Supabase is not configured</h1>
          <p>
            Add your real Supabase URL and anon key to <code>.env.local</code>, restart the dev server,
            then return to this page.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="admin-auth">
      <div className="admin-auth-card">
        <Link className="admin-back" href="/"><Icon name="arrow-right" /> Back to site</Link>
        <span className="section-tag"><Icon name="shield" /> Admin access</span>
        <h1>Sign in to manage food prices</h1>
        <p>Use the Supabase Auth account that has been added to the admin allowlist.</p>

        <form className="admin-form" onSubmit={handleSubmit}>
          <label htmlFor="admin-email">Email address</label>
          <input
            id="admin-email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />

          <label htmlFor="admin-password">Password</label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />

          {error ? <p className="admin-error" role="alert">{error}</p> : null}

          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign in'} <Icon name="arrow-right" />
          </button>
        </form>
      </div>
    </main>
  );
}
