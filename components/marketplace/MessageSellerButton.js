'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';

export default function MessageSellerButton({ productId, sellerId }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const openConversation = async () => {
    if (busy) return;
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError('Messaging is unavailable because Supabase is not configured.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }

      const { data: conversationId, error: conversationError } = await supabase.rpc('start_seller_conversation', {
        p_product_id: productId,
        p_seller_id: Number(sellerId)
      });
      if (conversationError) throw conversationError;
      if (!conversationId) throw new Error('The conversation could not be opened.');
      router.push(`/account/messages?conversation=${encodeURIComponent(conversationId)}`);
    } catch (caught) {
      setError(caught.message || 'Could not open a conversation with this seller.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="hb-message-seller-action">
      <button type="button" className="hb-message-seller-button" onClick={openConversation} disabled={busy}>
        {busy ? 'Opening…' : 'Message seller'}
      </button>
      {error ? <span className="hb-message-seller-error" role="alert">{error}</span> : null}
    </span>
  );
}
