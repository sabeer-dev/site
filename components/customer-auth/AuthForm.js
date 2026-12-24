'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { destinationForRole, getAccountRoleContext } from '../../lib/account-role';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { isSupabaseConfigured } from '../../lib/supabase/config';
import { isValidNigerianPhone, normalizeNigerianPhone } from '../../lib/nigeria';
import { Icon } from '../Icons';

const formCopy = {
  register: {
    eyebrow: 'Harvest Basket account',
    title: 'Create your account',
    description: 'Create one Harvest Basket account, then tell us whether you want to shop or sell.',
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

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function safeNextPath() {
  if (typeof window === 'undefined') return '';
  const next = new URLSearchParams(window.location.search).get('next');
  return next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\')
    ? next
    : '';
}

function validEmail(value) {
  return value.length <= 254 && EMAIL_PATTERN.test(value);
}

function friendlyAuthError(message) {
  const text = String(message || '').trim();
  if (/complete_customer_setup|function .* does not exist|could not find the function/i.test(text)) {
    return 'Customer account setup is not installed yet. Ask the site owner to run supabase/account-roles.sql.';
  }
  if (/invalid login credentials|invalid credentials|incorrect.*password/i.test(text)) {
    return 'The phone number or email and password did not match. Check your details and try again.';
  }
  if (/email not confirmed|email not verified|confirm your email/i.test(text)) {
    return 'Please confirm your email address before signing in. Check your inbox for the confirmation link.';
  }
  if (/phone not confirmed|phone not verified|confirm your phone/i.test(text)) {
    return 'Please confirm your phone number before signing in. Check your messages for a verification code.';
  }
  if (/already registered|already exists|user already|phone.*taken|phone number is already/i.test(text)) {
    return 'Those details are already registered. Sign in with your email or phone number, or use password recovery.';
  }
  if (/account_identifiers|lookup_email_by_phone/i.test(text)) {
    return 'Phone sign-in setup is not installed yet. Please sign in with your email or contact support.';
  }
  if (/password should be at least|password.*too short/i.test(text)) {
    return 'Choose a password with at least 8 characters.';
  }
  if (/unable to validate email|email address.*invalid/i.test(text)) {
    return 'Enter a valid email address.';
  }
  if (/email.*not.*configured|email provider|smtp|sending recovery email|sending confirmation/i.test(text)) {
    return 'The email service is not configured in Supabase, so this email could not be sent. Please contact support for help.';
  }
  if (/rate limit|too many requests|security purposes/i.test(text)) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  return text || 'That request could not be completed. Please try again.';
}

async function resolvePostAuthDestination(supabase, nextPath = '') {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return '/login';

  const context = await getAccountRoleContext(supabase, user.id, {
    requestedRole: user.user_metadata?.requested_role
  });
  if (context.roleError) return '/login?auth=error';
  if (context.role === 'customer') return nextPath || '/customer/dashboard';
  return destinationForRole(context.role, context);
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

function PasswordField({ label, name, value, onChange, autoComplete, show, onToggle, hint }) {
  return (
    <label>
      <span className="hb-password-label">
        {label}
        {hint ? <small>{hint}</small> : null}
      </span>
      <span className="hb-password-field">
        <input
          autoComplete={autoComplete}
          name={name}
          type={show ? 'text' : 'password'}
          minLength={8}
          maxLength={72}
          required
          value={value}
          onChange={onChange}
        />
        <button
          type="button"
          className="hb-password-toggle"
          onClick={onToggle}
          aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={show}
        >
          <Icon name={show ? 'eye-off' : 'eye'} />
        </button>
      </span>
    </label>
  );
}

export default function AuthForm({
  mode,
  nextPath: requestedNextPath = '',
  customerFlow = false,
  initialAccountType = 'customer'
}) {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const copy = formCopy[mode];
  const [values, setValues] = useState({
    fullName: '',
    email: '',
    phone: '',
    loginIdentifier: '',
    password: '',
    confirmPassword: '',
    accountType: initialAccountType === 'seller' ? 'seller' : 'customer',
    acceptTerms: false
  });
  const [status, setStatus] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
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
          : 'Your session could not be verified. Please sign in again.'
      });
    }
  }, [mode]);

  const update = (event) => {
    const { name, value, type, checked } = event.target;
    setValues((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const signInWithGoogle = async () => {
    if (loading || googleLoading) return;
    setStatus({ type: '', message: '' });
    if (mode === 'register' && !values.acceptTerms) {
      setStatus({ type: 'error', message: 'Please accept the Terms and Conditions and Privacy Policy to create an account.' });
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      setStatus({ type: 'error', message: 'Accounts are unavailable because Supabase is not configured.' });
      return;
    }
    setGoogleLoading(true);
    try {
      const origin = window.location.origin;
      const customerSetupNext = requestedNextPath === '/checkout'
        ? '/checkout'
        : requestedNextPath.startsWith('/shop')
          ? requestedNextPath
          : '/shop';
      const next = mode === 'register'
        ? values.accountType === 'customer' && customerFlow
          ? `/account/setup/customer?next=${encodeURIComponent(customerSetupNext)}`
          : `/account/setup/${values.accountType}`
        : '';
      const callbackUrl = new URL('/auth/callback', origin);
      if (next) callbackUrl.searchParams.set('next', next);
      if (mode === 'register') callbackUrl.searchParams.set('signup_consent', 'accepted');
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callbackUrl.toString(),
          queryParams: { prompt: 'select_account' }
        }
      });
      if (error) throw error;
      // Browser will redirect to Google.
    } catch (error) {
      setStatus({ type: 'error', message: friendlyAuthError(error.message) });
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

    if (mode === 'register') {
      if (values.fullName.trim().length < 2) {
        setStatus({ type: 'error', message: 'Enter your full name.' });
        return;
      }
      if (!validEmail(values.email.trim())) {
        setStatus({ type: 'error', message: 'Enter a valid email address.' });
        return;
      }
      if (!isValidNigerianPhone(values.phone)) {
        setStatus({ type: 'error', message: 'Phone number looks incomplete. Enter a Nigerian mobile number, such as 0803 123 4567.' });
        return;
      }
      if (values.password.length < 8) {
        setStatus({ type: 'error', message: 'Choose a password with at least 8 characters.' });
        return;
      }
      if (values.password !== values.confirmPassword) {
        setStatus({ type: 'error', message: 'The passwords do not match. Please re-enter them.' });
        return;
      }
      if (!values.acceptTerms) {
        setStatus({ type: 'error', message: 'Please accept the Terms and Conditions and Privacy Policy to create an account.' });
        return;
      }
    }

    if (mode === 'login') {
      const identifier = values.loginIdentifier.trim();
      if (!identifier) {
        setStatus({ type: 'error', message: 'Enter your phone number or account email.' });
        return;
      }
      if (identifier.includes('@') ? !validEmail(identifier) : !isValidNigerianPhone(identifier)) {
        setStatus({
          type: 'error',
          message: identifier.includes('@')
            ? 'Enter a valid email address.'
            : 'Phone number looks incomplete. Enter a Nigerian mobile number, such as 0803 123 4567.'
        });
        return;
      }
      if (!values.password) {
        setStatus({ type: 'error', message: 'Enter your password.' });
        return;
      }
    }

    if (mode === 'forgot' && !validEmail(values.email.trim())) {
      setStatus({ type: 'error', message: 'Enter a valid email address.' });
      return;
    }

    if (mode === 'reset') {
      if (values.password.length < 8) {
        setStatus({ type: 'error', message: 'Choose a password with at least 8 characters.' });
        return;
      }
      if (values.password !== values.confirmPassword) {
        setStatus({ type: 'error', message: 'The passwords do not match. Please re-enter them.' });
        return;
      }
    }

    setLoading(true);
    try {
      const origin = window.location.origin;
      if (mode === 'register') {
        const next = values.accountType === 'seller'
          ? '/account/setup/seller'
          : requestedNextPath === '/checkout'
            ? '/checkout'
            : '/customer/dashboard';
        const callbackUrl = new URL('/auth/callback', origin);
        callbackUrl.searchParams.set('next', next);
        callbackUrl.searchParams.set('signup_consent', 'accepted');
        const normalizedPhone = normalizeNigerianPhone(values.phone);
        const email = values.email.trim().toLowerCase();
        const { data, error } = await supabase.auth.signUp({
          email,
          password: values.password,
          options: {
            emailRedirectTo: callbackUrl.toString(),
            data: {
              full_name: values.fullName.trim(),
              phone: normalizedPhone,
              contact_email: email,
              terms_accepted: true,
              account_type: values.accountType,
              requested_role: values.accountType
            }
          }
        });
        if (error) throw error;

        // Supabase may return an obfuscated existing user (identities empty) when email already exists.
        if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setStatus({
            type: 'error',
            message: 'An account with that email already exists. Sign in or use password recovery.'
          });
          return;
        }

        if (data.session) {
          if (values.accountType === 'customer') {
            const { data: setupData, error: setupError } = await supabase.rpc('complete_customer_setup', {
              p_full_name: values.fullName.trim(),
              p_phone: normalizedPhone
            });
            if (setupError) throw setupError;
            if (setupData?.role !== 'customer') {
              throw new Error('Customer account setup could not be completed.');
            }
          }

          setRegistrationComplete(true);
          setStatus({
            type: 'success',
            message: values.accountType === 'seller'
              ? 'Your account is ready. Next, set up your seller store for review.'
              : 'Your account is ready. Opening your customer dashboard.'
          });
          router.replace(next);
          router.refresh();
          return;
        }

        setRegistrationComplete(true);
        setStatus({
          type: 'success',
          message: values.accountType === 'seller'
            ? 'Account created. Check your email for a confirmation link, then continue setting up your seller store.'
            : 'Account created. Check your email for a confirmation link, then sign in with your email or registered phone number.'
        });
      } else if (mode === 'login') {
        const identifier = values.loginIdentifier.trim();
        let email = '';
        if (identifier.includes('@')) {
          email = identifier;
        } else {
          const { data: lookupData, error: lookupError } = await supabase.rpc('lookup_email_by_phone', {
            p_phone: identifier
          });
          if (lookupError) throw lookupError;
          email = String(lookupData || '').trim();
          if (!email) {
            setStatus({
              type: 'error',
              message: 'No account matches that phone number. Sign in with your email or create an account.'
            });
            return;
          }
        }
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password: values.password
        });
        if (error) throw error;
        const nextPath = safeNextPath();
        const destination = nextPath || await resolvePostAuthDestination(supabase, requestedNextPath);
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
          message: 'If an account exists for that email, a password reset link has been sent. Check your inbox and spam folder.'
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
      setStatus({ type: 'error', message: friendlyAuthError(error?.message) });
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
            ? 'Your Harvest Basket account has been created. Check your email for a confirmation link if one was sent.'
            : mode === 'register' && customerFlow
              ? 'Create an account with your email and Nigerian phone number to continue. You can choose whether to buy or sell.'
              : mode === 'register'
                ? 'Create an account with your email and Nigerian phone number, then choose whether to buy or sell.'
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
              <Link href={requestedNextPath ? `/login?next=${encodeURIComponent(requestedNextPath)}` : '/login'}>
                Sign in to continue
              </Link>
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
                  <span>
                    {googleLoading
                      ? 'Connecting to Google…'
                      : mode === 'register' && values.accountType === 'seller'
                        ? 'Continue with Google as a seller'
                        : 'Continue with Google'}
                  </span>
                </button>
                <div className="hb-auth-divider" aria-hidden="true"><span>or</span></div>
              </div>
            ) : null}

            <form className="hb-auth-form" onSubmit={submit} noValidate>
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
                      minLength={11}
                      maxLength={20}
                      required
                      value={values.phone}
                      onChange={update}
                      placeholder="0803 123 4567"
                    />
                    <small>Nigerian mobile number. You can use 080… or +234 80….</small>
                  </label>
                  <fieldset className="hb-account-type">
                    <legend>How do you want to use Harvest Basket?</legend>
                    <div className="hb-account-type-grid">
                      <label className={`hb-account-type-card${values.accountType === 'customer' ? ' is-selected' : ''}`}>
                        <input
                          type="radio"
                          name="accountType"
                          value="customer"
                          checked={values.accountType === 'customer'}
                          onChange={update}
                        />
                        <span className="hb-account-type-icon"><Icon name="basket" /></span>
                        <span>
                          <strong>I want to buy</strong>
                          <small>Shop foodstuffs and track your orders.</small>
                        </span>
                      </label>
                      <label className={`hb-account-type-card${values.accountType === 'seller' ? ' is-selected' : ''}`}>
                        <input
                          type="radio"
                          name="accountType"
                          value="seller"
                          checked={values.accountType === 'seller'}
                          onChange={update}
                        />
                        <span className="hb-account-type-icon"><Icon name="building" /></span>
                        <span>
                          <strong>I want to sell</strong>
                          <small>List products and manage a store.</small>
                        </span>
                      </label>
                    </div>
                  </fieldset>
                </>
              ) : null}

              {mode === 'login' ? (
                <label>
                  Phone number or email
                  <input
                    autoComplete="username"
                    name="loginIdentifier"
                    type="text"
                    required
                    value={values.loginIdentifier}
                    onChange={update}
                    placeholder="0803 123 4567 or your account email"
                  />
                  <small>Use your registered Nigerian phone number or account email.</small>
                </label>
              ) : null}

              {mode === 'register' || mode === 'forgot' ? (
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
                  {mode === 'register' ? <small>Used for sign-in, confirmations and password resets.</small> : null}
                </label>
              ) : null}

              {mode === 'login' || mode === 'register' || mode === 'reset' ? (
                <PasswordField
                  label={mode === 'reset' ? 'New password' : 'Password'}
                  name="password"
                  value={values.password}
                  onChange={update}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  show={showPassword}
                  onToggle={() => setShowPassword((current) => !current)}
                  hint={mode === 'login' ? null : 'At least 8 characters'}
                />
              ) : null}

              {mode === 'register' || mode === 'reset' ? (
                <PasswordField
                  label="Confirm password"
                  name="confirmPassword"
                  value={values.confirmPassword}
                  onChange={update}
                  autoComplete="new-password"
                  show={showConfirm}
                  onToggle={() => setShowConfirm((current) => !current)}
                />
              ) : null}

              {mode === 'register' ? (
                <label className="hb-auth-check">
                  <input
                    type="checkbox"
                    name="acceptTerms"
                    checked={values.acceptTerms}
                    onChange={update}
                    required
                  />
                  <span>
                    I agree to the <Link href="/terms" target="_blank">Terms and Conditions</Link> and{' '}
                    <Link href="/privacy" target="_blank">Privacy Policy</Link>.
                  </span>
                </label>
              ) : null}

              {mode === 'forgot' ? (
                <p className="hb-auth-hint">
                  <Icon name="info" /> Password reset links are sent to your account email address.
                </p>
              ) : null}

              {mode === 'login' ? (
                <p className="hb-auth-hint">
                  <Icon name="info" /> Email confirmation may be required before your first sign-in.
                </p>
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
            {mode === 'register' ? (
              <Link href={requestedNextPath ? `/login?next=${encodeURIComponent(requestedNextPath)}` : '/login'}>
                Already have an account? Sign in
              </Link>
            ) : null}
            {mode === 'login' ? (
              <>
                <Link href="/account/forgot-password">Forgot password?</Link>
                <Link href={requestedNextPath ? `/register?next=${encodeURIComponent(requestedNextPath)}` : '/register'}>
                  Create an account
                </Link>
              </>
            ) : null}
            {mode === 'forgot' ? (
              <>
                <Link href="/login">Back to sign in</Link>
                <Link href="/contact">Contact support</Link>
              </>
            ) : null}
            {mode === 'reset' ? <Link href="/login">Return to sign in</Link> : null}
          </nav>
        ) : null}
      </section>
    </main>
  );
}

