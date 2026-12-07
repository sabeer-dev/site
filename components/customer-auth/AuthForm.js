'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { isSupabaseConfigured } from '../../lib/supabase/config';

const formCopy = {
  register: {
    title: 'Create your account',
    description: 'Save your details for a simpler Harvest Basket experience.',
    submit: 'Create account'
  },
  login: {
    title: 'Welcome back',
    description: 'Sign in to manage your customer account.',
    submit: 'Sign in'
  },
  forgot: {
    title: 'Reset your password',
    description: 'We’ll send a password reset link to your email address.',
    submit: 'Send reset link'
  },
  reset: {
    title: 'Choose a new password',
    description: 'Use at least 8 characters for your new password.',
    submit: 'Save new password'
  }
};

function safeNextPath() {
  if (typeof window === 'undefined') return '/account';
  const next = new URLSearchParams(window.location.search).get('next');
  return next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\')
    ? next
    : '/account';
}

export default function AuthForm({ mode }) {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const copy = formCopy[mode];
  const [values, setValues] = useState({ fullName: '', email: '', phone: '', password: '' });
  const [status, setStatus] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);
  const [callbackError, setCallbackError] = useState(false);

  useEffect(() => {
    setCallbackError(new URLSearchParams(window.location.search).get('auth') === 'error');
  }, []);

  const update = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setStatus({ type: '', message: '' });

    if (!isSupabaseConfigured || !supabase) {
      setStatus({ type: 'error', message: 'Customer accounts are unavailable because Supabase is not configured.' });
      return;
    }

    setLoading(true);
    try {
      const origin = window.location.origin;
      if (mode === 'register') {
        const { error: profileSchemaError } = await supabase
          .from('customer_profiles')
          .select('user_id')
          .limit(0);
        if (profileSchemaError && ['PGRST205', '42P01'].includes(profileSchemaError.code)) {
          throw new Error('Customer accounts are not ready yet. Ask the site owner to run supabase/customer-auth.sql.');
        }
        if (profileSchemaError && profileSchemaError.code !== '42501') throw profileSchemaError;

        const { data, error } = await supabase.auth.signUp({
          email: values.email.trim(),
          password: values.password,
          options: {
            data: {
          account_type: 'customer',
              full_name: values.fullName.trim(),
              phone: values.phone.trim()
            },
            emailRedirectTo: `${origin}/auth/callback?next=/account`
          }
        });
        if (error) throw error;
        if (data.session) {
          router.push('/account');
          router.refresh();
          return;
        }
        setStatus({
          type: 'success',
          message: 'Account created. Check your email to confirm your address, then sign in.'
        });
      } else if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: values.email.trim(),
          password: values.password
        });
        if (error) throw error;
        router.push(safeNextPath());
        router.refresh();
        return;
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(values.email.trim(), {
          redirectTo: `${origin}/auth/callback?next=/account/reset-password`
        });
        if (error) throw error;
        setStatus({
          type: 'success',
          message: 'If an account exists for that email, a password reset link has been sent.'
        });
      } else if (mode === 'reset') {
        const { error } = await supabase.auth.updateUser({ password: values.password });
        if (error) throw error;
        setStatus({ type: 'success', message: 'Password updated. Your account is ready.' });
        router.push('/account');
        router.refresh();
      }
    } catch (error) {
      setStatus({
        type: 'error',
        message: error.message || 'That request could not be completed. Please try again.'
      });
    } finally {
      setLoading(false);
    }
  };

  if (!copy) return null;

  return (
    <main className="hb-auth-page">
      <section className="hb-auth-card" aria-labelledby="hb-auth-title">
        <Link className="hb-auth-back" href="/">← Back to Harvest Basket</Link>
        <span className="hb-auth-eyebrow">Customer account</span>
        <h1 id="hb-auth-title">{copy.title}</h1>
        <p className="hb-auth-description">{copy.description}</p>

        {mode === 'login' && callbackError ? (
            <p className="hb-auth-message is-error" role="alert">
              The email link could not be verified. Request a fresh link and try again.
            </p>
          ) : null}

        <form className="hb-auth-form" onSubmit={submit}>
          {mode === 'register' ? (
            <>
              <label>
                Full name
                <input
                  autoComplete="name"
                  name="fullName"
                  minLength={2}
                  maxLength={120}
                  required
                  value={values.fullName}
                  onChange={update}
                />
              </label>
              <label>
                Phone number
                <input
                  autoComplete="tel"
                  inputMode="tel"
                  name="phone"
                  type="tel"
                  minLength={7}
                  maxLength={25}
                  pattern="[0-9+\(\) .\-]{7,25}"
                  required
                  value={values.phone}
                  onChange={update}
                />
              </label>
            </>
          ) : null}

          {mode !== 'reset' ? (
            <label>
              Email address
              <input
                autoComplete="email"
                name="email"
                type="email"
                maxLength={254}
                required
                value={values.email}
                onChange={update}
              />
            </label>
          ) : null}

          {mode === 'login' || mode === 'register' || mode === 'reset' ? (
            <label>
              {mode === 'reset' ? 'New password' : 'Password'}
              <input
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                name="password"
                type="password"
                minLength={8}
                maxLength={72}
                required
                value={values.password}
                onChange={update}
              />
              {mode !== 'login' ? <small>At least 8 characters.</small> : null}
            </label>
          ) : null}

          {status.message ? (
            <p className={`hb-auth-message is-${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>
              {status.message}
            </p>
          ) : null}

          <button className="hb-auth-submit" type="submit" disabled={loading}>
            {loading ? 'Please wait…' : copy.submit}
          </button>
        </form>

        <nav className="hb-auth-links" aria-label="Account options">
          {mode === 'register' ? <Link href="/account/login">Already have an account? Sign in</Link> : null}
          {mode === 'login' ? (
            <>
              <Link href="/account/forgot-password">Forgot password?</Link>
              <Link href="/account/register">Create an account</Link>
            </>
          ) : null}
          {mode === 'forgot' ? <Link href="/account/login">Back to sign in</Link> : null}
          {mode === 'reset' ? <Link href="/account/login">Return to sign in</Link> : null}
        </nav>
      </section>
    </main>
  );
}
