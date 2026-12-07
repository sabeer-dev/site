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

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" focusable="false">
      <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.2-.9 2.2-2 2.9l3.2 2.5c1.9-1.8 3-4.4 3-7.5 0-.7-.1-1.4-.2-2H12z" />
      <path fill="#34A853" d="M12 22c2.7 0 5-0.9 6.6-2.5l-3.2-2.5c-.9.6-2 .9-3.4.9-2.6 0-4.8-1.8-5.6-4.2H3.1v2.6C4.7 19.7 8.1 22 12 22z" />
      <path fill="#4A90E2" d="M6.4 13.7c-.2-.6-.3-1.2-.3-1.7s.1-1.2.3-1.7V7.7H3.1C2.4 9 2 10.5 2 12s.4 3 1.1 4.3l3.3-2.6z" />
      <path fill="#FBBC05" d="M12 5.9c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8.1 2 4.7 4.3 3.1 7.7l3.3 2.6c.8-2.4 3-4.4 5.6-4.4z" />
    </svg>
  );
}

export default function AuthForm({ mode }) {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const copy = formCopy[mode];
  const [values, setValues] = useState({ fullName: '', email: '', phone: '', password: '' });
  const [status, setStatus] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [registrationComplete, setRegistrationComplete] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authError = params.get('auth');
    const oauthError = params.get('error_description') || params.get('error');
    if (authError === 'error' || oauthError) {
      setStatus({
        type: 'error',
        message: oauthError
          ? decodeURIComponent(oauthError.replace(/\+/g, ' '))
          : 'The sign-in link could not be verified. Please try again.'
      });
    }
  }, []);

  const update = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  };

  const signInWithGoogle = async () => {
    if (loading || googleLoading) return;
    setStatus({ type: '', message: '' });
    if (!isSupabaseConfigured || !supabase) {
      setStatus({ type: 'error', message: 'Accounts are unavailable because Supabase is not configured.' });
      return;
    }
    setGoogleLoading(true);
    try {
      const origin = window.location.origin;
      const next = safeNextPath();
      const callback = new URL('/auth/callback', origin);
      if (next) callback.searchParams.set('next', next);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callback.toString(),
          queryParams: { prompt: 'select_account' }
        }
      });
      if (error) throw error;
      // Browser will redirect to Google.
    } catch (error) {
      setStatus({ type: 'error', message: error.message || 'Could not start Google sign-in. Please try again.' });
      setGoogleLoading(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (loading || googleLoading) return;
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

        // Supabase may return an obfuscated existing user (identities empty) when email already exists.
        if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setStatus({
            type: 'error',
            message: 'An account with this email already exists. Please sign in instead.'
          });
          return;
        }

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
        router.push(destination);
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
      const message = error?.message || 'That request could not be completed. Please try again.';
      const alreadyExists = /already registered|already exists|user already/i.test(message);
      setStatus({
        type: 'error',
        message: alreadyExists
          ? 'An account with this email already exists. Please sign in instead.'
          : message
      });
    } finally {
      setLoading(false);
    }
  };

  if (!copy) return null;
  const showGoogle = (mode === 'login' || mode === 'register') && !registrationComplete;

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
          <>
            {showGoogle ? (
              <div className="hb-auth-social">
                <button
                  type="button"
                  className="hb-auth-google"
                  onClick={signInWithGoogle}
                  disabled={loading || googleLoading}
                >
                  <GoogleIcon />
                  <span>{googleLoading ? 'Connecting to Google…' : 'Continue with Google'}</span>
                </button>
                <div className="hb-auth-divider" aria-hidden="true"><span>or</span></div>
              </div>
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
                      pattern="[0-9+() .\\-]{7,25}"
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

              <button className="hb-auth-submit" type="submit" disabled={loading || googleLoading}>
                {loading ? 'Please wait…' : copy.submit}
              </button>
            </form>
          </>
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
