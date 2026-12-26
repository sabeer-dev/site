'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDateTime } from '../../lib/format';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { Icon } from '../Icons';

function messageError(error) {
  if (['PGRST202', 'PGRST205', '42883', '42P01'].includes(error?.code)) {
    return 'Messaging is not installed yet. Ask the site owner to run supabase/messaging.sql.';
  }
  return error?.message || 'Messaging could not be loaded.';
}

export default function ConversationInbox({ mode, userId, initialConversationId = '' }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(initialConversationId);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [threadLoading, setThreadLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const loadConversations = useCallback(async () => {
    if (!supabase) {
      setError('Messaging is unavailable because Supabase is not configured.');
      setLoading(false);
      return;
    }
    const { data, error: loadError } = await supabase.rpc('list_my_conversations');
    if (loadError) {
      setError(messageError(loadError));
      setLoading(false);
      return;
    }
    const items = Array.isArray(data) ? data : [];
    setConversations(items);
    setSelectedId((current) => (
      current && items.some((item) => item.id === current)
        ? current
        : items.find((item) => item.id === initialConversationId)?.id || items[0]?.id || ''
    ));
    setLoading(false);
    setError('');
  }, [supabase, initialConversationId]);

  const loadThread = useCallback(async () => {
    if (!supabase || !selectedId) return;
    const [readResult, messageResult] = await Promise.all([
      supabase.rpc('mark_conversation_read', { p_conversation_id: selectedId }),
      supabase.rpc('get_conversation_messages', { p_conversation_id: selectedId })
    ]);
    if (readResult.error || messageResult.error) {
      setError(messageError(readResult.error || messageResult.error));
      return;
    }
    setMessages(Array.isArray(messageResult.data) ? messageResult.data : []);
    setError('');
    void loadConversations();
  }, [supabase, selectedId, loadConversations]);

  useEffect(() => {
    void loadConversations();
    const timer = window.setInterval(() => { void loadConversations(); }, 10000);
    return () => window.clearInterval(timer);
  }, [loadConversations]);

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      setThreadLoading(false);
      return undefined;
    }
    let active = true;
    setThreadLoading(true);
    const refresh = async () => {
      if (!supabase) return;
      const [readResult, messageResult] = await Promise.all([
        supabase.rpc('mark_conversation_read', { p_conversation_id: selectedId }),
        supabase.rpc('get_conversation_messages', { p_conversation_id: selectedId })
      ]);
      if (!active) return;
      if (readResult.error || messageResult.error) {
        setError(messageError(readResult.error || messageResult.error));
      } else {
        setMessages(Array.isArray(messageResult.data) ? messageResult.data : []);
        setError('');
        void loadConversations();
      }
      setThreadLoading(false);
    };
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [supabase, selectedId, loadConversations]);

  const sendMessage = async (event) => {
    event.preventDefault();
    const body = draft.trim();
    if (!supabase || !selectedId || !body || sending) return;
    setSending(true);
    setError('');
    try {
      const { error: sendError } = await supabase.rpc('send_marketplace_message', {
        p_conversation_id: selectedId,
        p_body: body
      });
      if (sendError) throw sendError;
      setDraft('');
      await loadThread();
    } catch (caught) {
      setError(messageError(caught));
    } finally {
      setSending(false);
    }
  };

  const selected = conversations.find((item) => item.id === selectedId);

  return (
    <section className="hb-messaging" aria-label="Messages">
      <div className="hb-messaging-heading">
        <div>
          <span className="hb-dashboard-overline"><Icon name="chat" /> Private messages</span>
          <h2>{mode === 'seller' ? 'Customer conversations' : 'Messages with sellers'}</h2>
          <p>Messages are visible only to the customer and seller in each conversation.</p>
        </div>
      </div>

      {error ? <p className="hb-checkout-status is-error" role="alert">{error}</p> : null}

      <div className="hb-messaging-layout">
        <nav className="hb-messaging-list" aria-label="Conversations">
          {loading ? <p className="hb-dashboard-muted">Loading conversations…</p> : null}
          {!loading && conversations.length === 0 ? (
            <p className="hb-dashboard-muted">No conversations yet. Message a seller from a live product listing.</p>
          ) : null}
          {conversations.map((conversation) => (
            <button
              type="button"
              key={conversation.id}
              className={`hb-messaging-list-item${selectedId === conversation.id ? ' is-selected' : ''}`}
              onClick={() => setSelectedId(conversation.id)}
              aria-current={selectedId === conversation.id ? 'true' : undefined}
            >
              <span className="hb-messaging-list-title">
                <strong>{conversation.other_party_name}</strong>
                {Number(conversation.unread_count) > 0 ? <small>{conversation.unread_count}</small> : null}
              </span>
              <span className="hb-messaging-product">{conversation.product_name}</span>
              <span className="hb-messaging-preview">{conversation.last_message || 'Conversation started'}</span>
              <time>{formatDateTime(conversation.updated_at)}</time>
            </button>
          ))}
        </nav>

        <div className="hb-messaging-thread">
          {selected ? (
            <>
              <header className="hb-messaging-thread-heading">
                <div>
                  <strong>{selected.other_party_name}</strong>
                  <span>{selected.product_name}</span>
                </div>
              </header>
              <div className="hb-messaging-messages" aria-live="polite">
                {threadLoading && !messages.length ? <p className="hb-dashboard-muted">Loading messages…</p> : null}
                {!threadLoading && !messages.length ? <p className="hb-dashboard-muted">Send a message to start the conversation.</p> : null}
                {messages.map((message) => {
                  const ownMessage = message.sender_id === userId;
                  return (
                    <article className={`hb-message-bubble${ownMessage ? ' is-own' : ''}`} key={message.id}>
                      <p>{message.body}</p>
                      <time>{formatDateTime(message.created_at)}</time>
                    </article>
                  );
                })}
              </div>
              <form className="hb-messaging-compose" onSubmit={sendMessage}>
                <label className="sr-only" htmlFor="hb-message-draft">Write a message</label>
                <textarea
                  id="hb-message-draft"
                  rows={2}
                  maxLength={3000}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Write a message…"
                  required
                />
                <button className="hb-btn hb-btn-primary" type="submit" disabled={sending || !draft.trim()}>
                  {sending ? 'Sending…' : 'Send'} <Icon name="arrow-right" />
                </button>
              </form>
            </>
          ) : (
            <div className="hb-messaging-empty">
              <Icon name="chat" />
              <p>{loading ? 'Loading your inbox…' : 'Choose a conversation to view messages.'}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
