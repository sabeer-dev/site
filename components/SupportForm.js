'use client';

import { useMemo, useState } from 'react';
import { createSupabaseBrowserClient } from '../lib/supabase/browser';
import { isSupabaseConfigured } from '../lib/supabase/config';
import { Icon } from './Icons';

const initialValues = { name: '', email: '', message: '' };

function isMissingColumn(error) {
  return Boolean(error && (error.code === 'PGRST204' || /contact_email/i.test(error.message || '')));
}

export default function SupportForm() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [values, setValues] = useState(initialValues);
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

    if (values.name.trim().length < 2) {
      setStatus({ type: 'error', message: 'Enter your name so the support team knows who to reply to.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      setStatus({ type: 'error', message: 'Enter a valid email address.' });
      return;
    }
    if (values.message.trim().length < 10) {
      setStatus({ type: 'error', message: 'Tell us a little more about your question (at least 10 characters).' });
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setStatus({ type: 'error', message: 'Support messages are unavailable because Supabase is not configured.' });
      return;
    }

    setLoading(true);
    try {
      const base = {
        feedback_type: 'support',
        display_name: values.name.trim().slice(0, 80),
        message: values.message.trim(),
        status: 'pending'
      };
      let { error } = await supabase.from('customer_feedback').insert({
        ...base,
        contact_email: values.email.trim()
      });

      // Older databases may not have the contact_email column yet. Keep the
      // email inside the message so the message is still actionable.
      if (error && isMissingColumn(error)) {
        const retry = await supabase.from('customer_feedback').insert({
          ...base,
          message: `Contact email: ${values.email.trim()}\n\n${base.message}`
        });
        error = retry.error;
      }

      if (error) throw error;

      setValues(initialValues);
      setStatus({
        type: 'success',
        message: 'Your message has been sent to the Harvest Basket support team. Keep your order number handy if your question is about an order.'
      });
    } catch (error) {
      setStatus({
        type: 'error',
        message: /row-level security|permission/i.test(error?.message || '')
          ? 'Support messages are not enabled yet. Please try again later.'
          : error?.message || 'Your message could not be sent. Please try again.'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="hb-support-form" onSubmit={submit} noValidate>
      <div className="hb-support-grid">
        <label>
          Your name
          <input autoComplete="name" name="name" maxLength={80} required value={values.name} onChange={update} placeholder="e.g. Ada Okafor" />
        </label>
        <label>
          Email address
          <input autoComplete="email" name="email" type="email" maxLength={254} required value={values.email} onChange={update} placeholder="you@example.com" />
        </label>
      </div>
      <label>
        How can we help?
        <textarea
          name="message"
          rows={6}
          minLength={10}
          maxLength={1500}
          required
          value={values.message}
          onChange={update}
          placeholder="Include your order number if your question is about an order."
        />
        <small>{values.message.trim().length}/1500 characters</small>
      </label>

      {status.message ? (
        <p className={`hb-auth-message is-${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>
          {status.message}
        </p>
      ) : null}

      <button className="hb-auth-submit" type="submit" disabled={loading}>
        {loading ? 'Sending…' : <><Icon name="mail" /> Send message</>}
      </button>
      <p className="hb-support-note">
        <Icon name="shield" /> Messages are stored securely and reviewed by the Harvest Basket team. We never ask for card details or passwords.
      </p>
    </form>
  );
}
