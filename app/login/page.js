'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Icon } from '../../components/Icons';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { isSupabaseConfigured } from '../../lib/supabase/config';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const next = searchParams.get('next') || '/';
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/';
  const authError = searchParams.get('error') === 'auth';

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!supabase) return;
    setError('');
    setLoading(true);

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;
      router.push(safeNext);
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
          <span className="section-tag"><Icon name="shield" /> Account</span>
          <h1>Sign in is unavailable</h1>
          <p>Supabase is not configured for this site. Add your Supabase environment variables and try again.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="admin-auth">
      <div className="admin-auth-card">
        <Link className="admin-back" href="/"><Icon name="arrow-right" /> Back to site</Link>
        <span className="section-tag"><Icon name="shield" /> Customer account</span>
        <h1>Welcome back</h1>
        <p>Sign in to save your preferences and get a smoother shopping experience.</p>

        {authError ? (
          <p className="admin-error" role="status">Your sign-in link was invalid or expired. Please sign in again.</p>
        ) : null}

        <form className="admin-form" onSubmit={handleSubmit}>
          <label htmlFor="login-email">Email address</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />

          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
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

        <p className="auth-switch">
          Don&apos;t have an account? <Link href="/register">Create one</Link>
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="admin-auth"><div className="admin-auth-card"><p>Loading...</p></div></main>}>
      <LoginForm />
    </Suspense>
  );
}
