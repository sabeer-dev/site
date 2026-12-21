'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { isSupabaseConfigured } from '../../lib/supabase/config';
import { NIGERIAN_STATES, SELLER_CATEGORY_OPTIONS, isValidNigerianPhone, normalizeNigerianPhone } from '../../lib/nigeria';

function isMissingSetup(error) {
  return Boolean(error && ['PGRST202', 'PGRST205', '42P01', '42883'].includes(error.code));
}

export default function SellerSetupForm({ initialFullName = '', initialPhone = '', initialEmail = '' }) {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [values, setValues] = useState({
    businessName: '',
    sellerFullName: initialFullName,
    phone: initialPhone,
    email: initialEmail,
    state: '',
    city: '',
    marketAddress: '',
    businessDescription: ''
  });
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);

  const update = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  };

  const toggleCategory = (category) => {
    setCategories((current) => (
      current.includes(category) ? current.filter((item) => item !== category) : [...current, category]
    ));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setStatus({ type: '', message: '' });

    if (values.businessName.trim().length < 2) {
      setStatus({ type: 'error', message: 'Enter your business or shop name.' });
      return;
    }
    if (values.sellerFullName.trim().length < 2) {
      setStatus({ type: 'error', message: 'Enter your full name.' });
      return;
    }
    if (!isValidNigerianPhone(values.phone)) {
      setStatus({ type: 'error', message: 'Enter a valid Nigerian phone number, for example 0803 123 4567 or +234 803 123 4567.' });
      return;
    }
    if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      setStatus({ type: 'error', message: 'Enter a valid email address or leave it blank.' });
      return;
    }
    if (!values.state || values.city.trim().length < 2) {
      setStatus({ type: 'error', message: 'Select your state and enter your city.' });
      return;
    }
    if (values.marketAddress.trim().length < 8) {
      setStatus({ type: 'error', message: 'Enter your market or shop address.' });
      return;
    }
    if (categories.length === 0) {
      setStatus({ type: 'error', message: 'Select at least one food category you sell.' });
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setStatus({ type: 'error', message: 'Supabase is not configured for this deployment.' });
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('complete_seller_setup', {
        p_business_name: values.businessName.trim(),
        p_seller_full_name: values.sellerFullName.trim(),
        p_phone: normalizeNigerianPhone(values.phone),
        p_email: values.email.trim(),
        p_state: values.state.trim(),
        p_city: values.city.trim(),
        p_market_address: values.marketAddress.trim(),
        p_food_categories: categories,
        p_business_description: values.businessDescription.trim()
      });
      if (error) {
        if (isMissingSetup(error)) {
          throw new Error('Seller setup is not ready yet. Ask the site owner to run supabase/account-roles.sql in Supabase.');
        }
        throw error;
      }
      if (data?.role !== 'seller') throw new Error('Seller setup could not be completed.');
      router.push('/seller/dashboard');
      router.refresh();
    } catch (error) {
      setStatus({ type: 'error', message: error.message || 'Could not complete seller setup.' });
      setLoading(false);
    }
  };

  return (
    <main className="hb-auth-page">
      <section className="hb-auth-card hb-setup-card hb-setup-card-wide" aria-labelledby="hb-seller-setup-title">
        <Link className="hb-auth-back" href="/account/select-role">← Back to account type</Link>
        <span className="hb-auth-eyebrow">Seller setup</span>
        <h1 id="hb-seller-setup-title">Set up your seller store</h1>
        <p className="hb-auth-description">
          Tell customers about your business. Your seller account will be reviewed before it is fully activated.
        </p>

        <form className="hb-auth-form hb-setup-form" onSubmit={submit}>
          <div className="hb-setup-form-grid">
            <label>
              Business or shop name
              <input name="businessName" minLength={2} maxLength={160} required value={values.businessName} onChange={update} placeholder="e.g. Mama T Fresh Foods" />
            </label>
            <label>
              Seller full name
              <input autoComplete="name" name="sellerFullName" minLength={2} maxLength={120} required value={values.sellerFullName} onChange={update} />
            </label>
            <label>
              Phone number
              <input autoComplete="tel" inputMode="tel" name="phone" type="tel" minLength={11} maxLength={20} required value={values.phone} onChange={update} placeholder="0803 123 4567" />
            </label>
            <label>
              Email address (optional)
              <input autoComplete="email" name="email" type="email" maxLength={254} value={values.email} onChange={update} />
            </label>
            <label>
              State
              <select name="state" required value={values.state} onChange={update}>
                <option value="">Select a state</option>
                {NIGERIAN_STATES.map((state) => <option key={state} value={state}>{state}</option>)}
              </select>
            </label>
            <label>
              City
              <input name="city" minLength={2} maxLength={100} required value={values.city} onChange={update} placeholder="e.g. Ikeja" />
            </label>
          </div>

          <label>
            Market or shop address
            <input name="marketAddress" minLength={8} maxLength={300} required value={values.marketAddress} onChange={update} placeholder="Market name, shop number, or street address" />
          </label>

          <fieldset className="hb-setup-fieldset">
            <legend>Food categories sold</legend>
            <p className="hb-setup-help">Select all that apply.</p>
            <div className="hb-setup-categories">
              {SELLER_CATEGORY_OPTIONS.map((category) => {
                const checked = categories.includes(category);
                return (
                  <label key={category} className={`hb-setup-category${checked ? ' is-selected' : ''}`}>
                    <input type="checkbox" checked={checked} onChange={() => toggleCategory(category)} />
                    <span>{category}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <label>
            Short business description
            <textarea name="businessDescription" rows={4} maxLength={1000} value={values.businessDescription} onChange={update} placeholder="Tell customers what you sell and what makes your store reliable." />
            <small>Optional, up to 1000 characters.</small>
          </label>

          {status.message ? (
            <p className={`hb-auth-message is-${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>
              {status.message}
            </p>
          ) : null}

          <button className="hb-auth-submit" type="submit" disabled={loading}>
            {loading ? 'Saving…' : 'Create seller account'}
          </button>
        </form>
      </section>
    </main>
  );
}
