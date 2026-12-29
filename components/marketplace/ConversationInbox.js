'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDateTime } from '../../lib/format';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { Icon } from '../Icons';

function messageError(error) {
  if (['PGRST202', 'PGRST205', '42883', '42P01'].includes(error?.code)) {
    return 'Messaging is not installed yet. Ask the site owner to run supabase/messaging.sql and supabase/support-messaging.sql.';
  }
  return error?.message || 'Messaging could not be loaded.';
}

export default function ConversationInbox({
  mode,
  userId,
  initialConversationId = '',
  initialSupportOrderId = '',
  initialSupportSubject = ''
}) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [inboxTab, setInboxTab] = useState(initialSupportOrderId || initialSupportSubject ? 'support' : 'sellers');
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(initialConversationId);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [threadLoading, setThreadLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const [supportThreads, setSupportThreads] = useState([]);
  const [selectedSupportId, setSelectedSupportId] = useState('');
  const [supportMessages, setSupportMessages] = useState([]);
  const [supportDraft, setSupportDraft] = useState('');
  const [supportSubject, setSupportSubject] = useState(initialSupportSubject || '');
  const [supportOrderId, setSupportOrderId] = useState(initialSupportOrderId || '');
  const [supportLoading, setSupportLoading] = useState(true);
  const [supportThreadLoading, setSupportThreadLoading] = useState(false);
  const [startingSupport, setStartingSupport] = useState(false);
  const [sendingSupport, setSendingSupport] = useState(false);
  const [supportError, setSupportError] = useState('');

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

  const loadSupportThreads = useCallback(async () => {
    if (!supabase) {
      setSupportLoading(false);
      return;
    }
    const { data, error: loadError } = await supabase.rpc('list_my_support_threads');
    if (loadError) {
      setSupportError(messageError(loadError));
      setSupportLoading(false);
      return;
    }
    const items = Array.isArray(data) ? data : [];
    setSupportThreads(items);
    setSelectedSupportId((current) => (
      current && items.some((item) => item.id === current) ? current : (items[0]?.id || '')
    ));
    setSupportLoading(false);
    setSupportError('');
  }, [supabase]);

  const loadSupportMessages = useCallback(async () => {
    if (!supabase || !selectedSupportId) return;
    const [readResult, messageResult] = await Promise.all([
      supabase.rpc('mark_support_thread_read', { p_thread_id: selectedSupportId }),
      supabase.rpc('get_support_thread_messages', { p_thread_id: selectedSupportId })
    ]);
    if (readResult.error || messageResult.error) {
      setSupportError(messageError(readResult.error || messageResult.error));
      return;
    }
    setSupportMessages(Array.isArray(messageResult.data) ? messageResult.data : []);
    setSupportError('');
    void loadSupportThreads();
  }, [supabase, selectedSupportId, loadSupportThreads]);

  useEffect(() => {
    void loadSupportThreads();
    const timer = window.setInterval(() => { void loadSupportThreads(); }, 10000);
    return () => window.clearInterval(timer);
  }, [loadSupportThreads]);

  useEffect(() => {
    if (!selectedSupportId) {
      setSupportMessages([]);
      setSupportThreadLoading(false);
      return undefined;
    }
    let active = true;
    setSupportThreadLoading(true);
    const refresh = async () => {
      if (!supabase) return;
      const [readResult, messageResult] = await Promise.all([
        supabase.rpc('mark_support_thread_read', { p_thread_id: selectedSupportId }),
        supabase.rpc('get_support_thread_messages', { p_thread_id: selectedSupportId })
      ]);
      if (!active) return;
      if (readResult.error || messageResult.error) {
        setSupportError(messageError(readResult.error || messageResult.error));
      } else {
        setSupportMessages(Array.isArray(messageResult.data) ? messageResult.data : []);
        setSupportError('');
        void loadSupportThreads();
      }
      setSupportThreadLoading(false);
    };
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [supabase, selectedSupportId, loadSupportThreads]);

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

  const startSupport = async (event) => {
    event.preventDefault();
    if (!supabase || !supportSubject.trim() || startingSupport) return;
    setStartingSupport(true);
    setSupportError('');
    try {
      const { data, error: startError } = await supabase.rpc('start_support_thread', {
        p_subject: supportSubject.trim(),
        p_order_id: supportOrderId || null
      });
      if (startError) throw startError;
      setSupportSubject('');
      setSupportOrderId('');
      setSelectedSupportId(data);
      await loadSupportThreads();
      await loadSupportMessages();
    } catch (caught) {
      setSupportError(messageError(caught));
    } finally {
      setStartingSupport(false);
    }
  };

  const sendSupportMessage = async (event) => {
    event.preventDefault();
    const body = supportDraft.trim();
    if (!supabase || !selectedSupportId || !body || sendingSupport) return;
    setSendingSupport(true);
    setSupportError('');
    try {
      const { error: sendError } = await supabase.rpc('send_support_message', {
        p_thread_id: selectedSupportId,
        p_body: body
      });
      if (sendError) throw sendError;
      setSupportDraft('');
      await loadSupportMessages();
    } catch (caught) {
      setSupportError(messageError(caught));
    } finally {
      setSendingSupport(false);
    }
  };

  const selected = conversations.find((item) => item.id === selectedId);
  const selectedSupport = supportThreads.find((item) => item.id === selectedSupportId);
  const supportUnread = supportThreads.reduce((sum, item) => sum + Number(item.unread_count || 0), 0);
  const sellerUnread = conversations.reduce((sum, item) => sum + Number(item.unread_count || 0), 0);

  return (
    <section className="hb-messaging" aria-label="Messages">
      <div className="hb-messaging-heading">
        <div>
          <span className="hb-dashboard-overline"><Icon name="chat" /> Private messages</span>
          <h2>{mode === 'seller' ? 'Customer conversations & support' : 'Messages with sellers & support'}</h2>
          <p>Messages are visible only to the people in each conversation.</p>
        </div>
        <div className="hb-messaging-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={inboxTab === 'sellers'}
            className={inboxTab === 'sellers' ? 'is-active' : ''}
            onClick={() => setInboxTab('sellers')}
          >
            {mode === 'seller' ? 'Customers' : 'Sellers'}
            {sellerUnread > 0 ? <span className="hb-tab-badge">{sellerUnread}</span> : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={inboxTab === 'support'}
            className={inboxTab === 'support' ? 'is-active' : ''}
            onClick={() => setInboxTab('support')}
          >
            Support
            {supportUnread > 0 ? <span className="hb-tab-badge">{supportUnread}</span> : null}
          </button>
        </div>
      </div>

      {inboxTab === 'sellers' ? (
        <>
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
        </>
      ) : (
        <>
          {supportError ? <p className="hb-checkout-status is-error" role="alert">{supportError}</p> : null}
          <form className="hb-support-start" onSubmit={startSupport}>
            <label>
              New support message
              <input
                maxLength={160}
                value={supportSubject}
                onChange={(event) => setSupportSubject(event.target.value)}
                placeholder="e.g. Help with my payment or delivery"
                required
              />
              {supportOrderId ? <small>This support thread will be linked to your selected order.</small> : null}
            </label>
            <button className="hb-btn hb-btn-primary" type="submit" disabled={startingSupport || !supportSubject.trim()}>
              {startingSupport ? 'Starting…' : 'Contact admin'}
            </button>
          </form>
          <div className="hb-messaging-layout">
            <nav className="hb-messaging-list" aria-label="Support threads">
              {supportLoading ? <p className="hb-dashboard-muted">Loading support conversations…</p> : null}
              {!supportLoading && supportThreads.length === 0 ? (
                <p className="hb-dashboard-muted">No support conversations yet. Send a message above if you need help.</p>
              ) : null}
              {supportThreads.map((thread) => (
                <button
                  type="button"
                  key={thread.id}
                  className={`hb-messaging-list-item${selectedSupportId === thread.id ? ' is-selected' : ''}`}
                  onClick={() => setSelectedSupportId(thread.id)}
                  aria-current={selectedSupportId === thread.id ? 'true' : undefined}
                >
                  <span className="hb-messaging-list-title">
                    <strong>{thread.subject}</strong>
                    {Number(thread.unread_count) > 0 ? <small>{thread.unread_count}</small> : null}
                  </span>
                  <span className="hb-messaging-product">Harvest Basket support · {thread.status}</span>
                  <span className="hb-messaging-preview">{thread.last_message || 'Support thread opened'}</span>
                  <time>{formatDateTime(thread.updated_at)}</time>
                </button>
              ))}
            </nav>

            <div className="hb-messaging-thread">
              {selectedSupport ? (
                <>
                  <header className="hb-messaging-thread-heading">
                    <div>
                      <strong>{selectedSupport.subject}</strong>
                      <span>Harvest Basket support · {selectedSupport.status}</span>
                    </div>
                  </header>
                  <div className="hb-messaging-messages" aria-live="polite">
                    {supportThreadLoading && !supportMessages.length ? <p className="hb-dashboard-muted">Loading messages…</p> : null}
                    {!supportThreadLoading && !supportMessages.length ? <p className="hb-dashboard-muted">Send a message to start the conversation.</p> : null}
                    {supportMessages.map((message) => (
                      <article className={`hb-message-bubble${message.sender_id === userId ? ' is-own' : ''}`} key={message.id}>
                        <p>{message.body}</p>
                        <time>{formatDateTime(message.created_at)}</time>
                      </article>
                    ))}
                  </div>
                  {selectedSupport.status === 'closed' ? (
                    <p className="hb-dashboard-muted">This support thread is closed. Start a new one above if you need more help.</p>
                  ) : (
                    <form className="hb-messaging-compose" onSubmit={sendSupportMessage}>
                      <label className="sr-only" htmlFor="hb-support-draft">Write a support message</label>
                      <textarea
                        id="hb-support-draft"
                        rows={2}
                        maxLength={3000}
                        value={supportDraft}
                        onChange={(event) => setSupportDraft(event.target.value)}
                        placeholder="Describe your issue…"
                        required
                      />
                      <button className="hb-btn hb-btn-primary" type="submit" disabled={sendingSupport || !supportDraft.trim()}>
                        {sendingSupport ? 'Sending…' : 'Send'} <Icon name="arrow-right" />
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <div className="hb-messaging-empty">
                  <Icon name="chat" />
                  <p>{supportLoading ? 'Loading support…' : 'Choose a support conversation or contact admin above.'}</p>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
