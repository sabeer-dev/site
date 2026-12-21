'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { isSupabaseConfigured } from '../../lib/supabase/config';
import { isValidNigerianPhone, normalizeNigerianPhone } from '../../lib/nigeria';

function isMissingSetup(error) {
  return Boolean(error && ['PGRST202', 'PGRST205', '42P01', '42883'].includes(error.code));
}

export default function CustomerSetupForm({
  initialFullName = '',
  initialPhone = '',
  email = '',
  nextPath = '/account'
}) {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [values, setValues] = useState({ fullName: initialFullName, phone: initialPhone });
  const [status, setStatus] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);

  const update = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setStatus({ type: '', message: '' });

    if (values.fullName.trim().length < 2) {
      setStatus({ type: 'error', message: 'Enter your full name.' });
      return;
    }

    if (!isValidNigerianPhone(values.phone)) {
      setStatus({ type: 'error', message: 'Enter a valid Nigerian phone number, for example 0803 123 4567 or +234 803 123 4567.' });
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setStatus({ type: 'error', message: 'Supabase is not configured for this deployment.' });
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('complete_customer_setup', {
        p_full_name: values.fullName.trim(),
        p_phone: normalizeNigerianPhone(values.phone)
      });
      if (error) {
        if (isMissingSetup(error)) {
          throw new Error('Account setup is not ready yet. Ask the site owner to run supabase/account-roles.sql in Supabase.');
        }
        throw error;
      }
      if (data?.role !== 'customer') throw new Error('Customer setup could not be completed.');
      router.push(nextPath);
      router.refresh();
    } catch (error) {
      setStatus({ type: 'error', message: error.message || 'Could not complete customer setup.' });
      setLoading(false);
    }
  };

  return (
    <main className="hb-auth-page">
      <section className="hb-auth-card hb-setup-card" aria-labelledby="hb-customer-setup-title">
        <Link className="hb-auth-back" href="/account/select-role">← Back to account type</Link>
        <span className="hb-auth-eyebrow">Customer setup</span>
        <h1 id="hb-customer-setup-title">Complete your customer profile</h1>
        <p className="hb-auth-description">
          Add the details you’ll use for shopping and deliveries. You can update them later from your dashboard.
        </p>
        {email ? <p className="hb-role-email">Account email: <strong>{email}</strong></p> : null}

        <form className="hb-auth-form" onSubmit={submit}>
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
          </label>

          {status.message ? (
            <p className={`hb-auth-message is-${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>
              {status.message}
            </p>
          ) : null}

          <button className="hb-auth-submit" type="submit" disabled={loading}>
            {loading ? 'Saving…' : 'Finish customer setup'}
          </button>
        </form>
      </section>
    </main>
  );
}
