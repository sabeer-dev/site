'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Icon } from '../../components/Icons';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { isSupabaseConfigured } from '../../lib/supabase/config';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const next = searchParams.get('next') || '/';
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/';

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!supabase) return;
    setError('');
    setMessage('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName.trim() },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`
        }
      });
      if (signUpError) throw signUpError;

      if (data.session) {
        router.push(safeNext);
        router.refresh();
        return;
      }

      setMessage('Account created. Please check your email to confirm your account, then sign in.');
      setLoading(false);
    } catch (signUpError) {
      setError(signUpError.message || 'Unable to create your account. Please try again.');
      setLoading(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <main className="admin-auth">
        <div className="admin-auth-card">
          <Link className="admin-back" href="/"><Icon name="arrow-right" /> Back to site</Link>
          <span className="section-tag"><Icon name="shield" /> Account</span>
          <h1>Registration is unavailable</h1>
          <p>Supabase is not configured for this site. Add your Supabase environment variables and try again.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="admin-auth">
      <div className="admin-auth-card">
        <Link className="admin-back" href="/"><Icon name="arrow-right" /> Back to site</Link>
        <span className="section-tag"><Icon name="sparkles" /> Customer account</span>
        <h1>Create your account</h1>
        <p>Register to save favourites, compare prices faster and get a more personal Naija Food Prices experience.</p>

        <form className="admin-form" onSubmit={handleSubmit}>
          <label htmlFor="register-name">Full name</label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            required
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
          />

          <label htmlFor="register-email">Email address</label>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />

          <label htmlFor="register-password">Password</label>
          <input
            id="register-password"
            type="password"
            autoComplete="new-password"
            minLength={6}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />

          <label htmlFor="register-confirm-password">Confirm password</label>
          <input
            id="register-confirm-password"
            type="password"
            autoComplete="new-password"
            minLength={6}
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />

          {error ? <p className="admin-error" role="alert">{error}</p> : null}
          {message ? <p className="admin-success" role="status">{message}</p> : null}

          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? 'Creating account...' : 'Create account'} <Icon name="arrow-right" />
          </button>
        </form>

        <p className="auth-switch">
          Already have an account? <Link href="/login">Sign in</Link>
        </p>
      </div>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<main className="admin-auth"><div className="admin-auth-card"><p>Loading...</p></div></main>}>
      <RegisterForm />
    </Suspense>
  );
}
