'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { isSupabaseConfigured } from '../../lib/supabase/config';

const formCopy = {
  register: {
    eyebrow: 'Harvest Basket account',
    title: 'Create your account',
    description: 'Create one Harvest Basket account, then choose whether you want to shop or sell.',
    submit: 'Create account'
  },
  login: {
    eyebrow: 'Harvest Basket account',
    title: 'Welcome back',
    description: 'Sign in to continue to your Harvest Basket account.',
    submit: 'Sign in'
  },
  forgot: {
    eyebrow: 'Account help',
    title: 'Reset your password',
    description: 'We’ll send a password reset link to your email address.',
    submit: 'Send reset link'
  },
  reset: {
    eyebrow: 'Account help',
    title: 'Choose a new password',
    description: 'Use at least 8 characters for your new password.',
    submit: 'Save new password'
  }
};

function safeNextPath() {
  if (typeof window === 'undefined') return '';
  const next = new URLSearchParams(window.location.search).get('next');
  return next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\')
    ? next
    : '';
}

function isMissingTable(error) {
  return Boolean(error && ['PGRST205', '42P01'].includes(error.code));
}

async function resolvePostAuthDestination(supabase) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return '/account/login';

  const [roleResult, customerResult, sellerResult] = await Promise.all([
    supabase.from('account_roles').select('role').eq('user_id', user.id).maybeSingle(),
    supabase.from('customer_profiles').select('user_id').eq('user_id', user.id).maybeSingle(),
    supabase.from('seller_profiles').select('user_id').eq('user_id', user.id).maybeSingle()
  ]);

  let role = roleResult.data?.role || null;
  if (!role && customerResult.data?.user_id) role = 'customer';
  if (!role && sellerResult.data?.user_id) role = 'seller';

  // If the role tables are not installed yet, preserve existing customer access.
  if (!role && (isMissingTable(roleResult.error) || isMissingTable(sellerResult.error))) {
    if (customerResult.data?.user_id) return '/account';
    return '/account/select-role';
  }

  if (role === 'seller') return '/seller/dashboard';
  if (role === 'customer') return '/account';
  return '/account/select-role';
}

export default function AuthForm({ mode }) {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const copy = formCopy[mode];
  const [values, setValues] = useState({ fullName: '', email: '', phone: '', password: '' });
  const [status, setStatus] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);
  const [callbackError, setCallbackError] = useState(false);
  const [registrationComplete, setRegistrationComplete] = useState(false);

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
      setStatus({ type: 'error', message: 'Accounts are unavailable because Supabase is not configured.' });
      return;
    }

    setLoading(true);
    try {
      const origin = window.location.origin;
      if (mode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email: values.email.trim(),
          password: values.password,
          options: {
            data: {
              full_name: values.fullName.trim(),
              phone: values.phone.trim()
            },
            emailRedirectTo: `${origin}/auth/callback?next=/account/select-role`
          }
        });
        if (error) throw error;

        if (data.session) {
          setRegistrationComplete(true);
          setStatus({
            type: 'success',
            message: 'Your account has been created. Next, choose how you want to use Harvest Basket.'
          });
          router.push('/account/select-role');
          router.refresh();
          return;
        }

        setRegistrationComplete(true);
        setStatus({
          type: 'success',
          message: 'Account created successfully. Please confirm your email address, then sign in to choose your account type.'
        });
      } else if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: values.email.trim(),
          password: values.password
        });
        if (error) throw error;
        const destination = await resolvePostAuthDestination(supabase);
        const requested = safeNextPath();
        const next = requested && requested !== '/account' ? requested : destination;
        router.push(next);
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
        setStatus({ type: 'success', message: 'Password updated. Redirecting to your account...' });
        const destination = await resolvePostAuthDestination(supabase);
        router.push(destination);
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

  const showRegisterFields = mode === 'register' && !registrationComplete;

  return (
    <main className="hb-auth-page">
      <section className="hb-auth-card" aria-labelledby="hb-auth-title">
        <Link className="hb-auth-back" href="/">← Back to Harvest Basket</Link>
        <span className="hb-auth-eyebrow">{copy.eyebrow}</span>
        <h1 id="hb-auth-title">{registrationComplete ? 'Account created' : copy.title}</h1>
        <p className="hb-auth-description">
          {registrationComplete
            ? 'Your Harvest Basket account is ready. The next step is to choose how you want to use the platform.'
            : copy.description}
        </p>

        {mode === 'login' && callbackError ? (
          <p className="hb-auth-message is-error" role="alert">
            The email link could not be verified. Request a fresh link and try again.
          </p>
        ) : null}

        {registrationComplete && mode === 'register' ? (
          <div className="hb-auth-success">
            {status.message ? (
              <p className={`hb-auth-message is-${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>
                {status.message}
              </p>
            ) : null}
            <div className="hb-auth-links" aria-label="Next steps">
              <Link href="/account/login">Sign in to continue</Link>
              <Link href="/">Return to home</Link>
            </div>
          </div>
        ) : (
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
                    pattern="[0-9+() .\-]{7,25}"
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
        )}

        {!registrationComplete ? (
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
        ) : null}
      </section>
    </main>
  );
}
