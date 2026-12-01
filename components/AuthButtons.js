'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icon } from './Icons';
import { createSupabaseBrowserClient } from '../lib/supabase/browser';
import { isSupabaseConfigured } from '../lib/supabase/config';

export default function AuthButtons({ compact = false }) {
  const router = useRouter();
  const [userEmail, setUserEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [supabase] = useState(() => (isSupabaseConfigured ? createSupabaseBrowserClient() : null));

  useEffect(() => {
    if (!supabase) return undefined;
    let mounted = true;
    supabase.auth.getUser().then(({ data }) => {
      if (mounted) setUserEmail(data.user?.email || '');
    });
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email || '');
    });
    return () => {
      mounted = false;
      subscription?.subscription?.unsubscribe();
    };
  }, [supabase]);

  const handleSignOut = async () => {
    if (!supabase || busy) return;
    setBusy(true);
    await supabase.auth.signOut();
    setBusy(false);
    router.push('/');
    router.refresh();
  };

  if (userEmail) {
    return (
      <div className={`auth-actions${compact ? ' auth-actions-compact' : ''}`}>
        {!compact ? <span className="nav-user" title={userEmail}>{userEmail}</span> : null}
        <button className="btn btn-sm btn-secondary nav-auth-btn" type="button" onClick={handleSignOut} disabled={busy}>
          {busy ? 'Signing out...' : 'Sign out'}
        </button>
      </div>
    );
  }

  return (
    <div className={`auth-actions${compact ? ' auth-actions-compact' : ''}`}>
      <Link className="nav-auth-link" href="/login">Sign in</Link>
      <Link className="btn btn-sm btn-primary nav-auth-btn nav-register" href="/register">
        Register <Icon name="arrow-right" />
      </Link>
    </div>
  );
}
