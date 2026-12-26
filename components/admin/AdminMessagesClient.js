'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDateTime } from '../../lib/format';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { Icon } from '../Icons';

export default function AdminMessagesClient({ adminUserId }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [threads, setThreads] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadThreads = useCallback(async () => {
    if (!supabase) {
      setError('Supabase is not configured.');
      setLoading(false);
      return;
    }
    const { data, error: loadError } = await supabase.rpc('admin_list_support_threads');
    if (loadError) {
      setError(loadError.message || 'Could not load support inbox.');
      setLoading(false);
      return;
    }
    const items = Array.isArray(data) ? data : [];
    setThreads(items);
    setSelectedId((current) => (current && items.some((item) => item.id === current) ? current : (items[0]?.id || '')));
    setLoading(false);
    setError('');
  }, [supabase]);

  const loadMessages = useCallback(async () => {
    if (!supabase || !selectedId) return;
    const [readResult, messageResult] = await Promise.all([
      supabase.rpc('mark_support_thread_read', { p_thread_id: selectedId }),
      supabase.rpc('get_support_thread_messages', { p_thread_id: selectedId })
    ]);
    if (readResult.error || messageResult.error) {
      setError(messageErrorText(readResult.error || messageResult.error));
      return;
    }
    setMessages(Array.isArray(messageResult.data) ? messageResult.data : []);
    void loadThreads();
  }, [supabase, selectedId, loadThreads]);

  useEffect(() => {
    void loadThreads();
    const timer = window.setInterval(() => { void loadThreads(); }, 10000);
    return () => window.clearInterval(timer);
  }, [loadThreads]);

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return undefined;
    }
    void loadMessages();
    const timer = window.setInterval(() => { void loadMessages(); }, 5000);
    return () => window.clearInterval(timer);
  }, [selectedId, loadMessages]);

  const sendReply = async (event) => {
    event.preventDefault();
    const body = draft.trim();
    if (!supabase || !selectedId || !body || sending) return;
    setSending(true);
    setError('');
    setNotice('');
    try {
      const { error: sendError } = await supabase.rpc('send_support_message', {
        p_thread_id: selectedId,
        p_body: body
      });
      if (sendError) throw sendError;
      setDraft('');
      await loadMessages();
      setNotice('Reply sent. The customer or seller was notified.');
    } catch (caught) {
      setError(messageErrorText(caught));
    } finally {
      setSending(false);
    }
  };

  const toggleStatus = async () => {
    if (!supabase || !selectedId || !selected) return;
    setError('');
    setNotice('');
    const next = selected.status === 'closed' ? 'open' : 'closed';
    const { error: statusError } = await supabase.rpc('admin_set_support_thread_status', {
      p_thread_id: selectedId,
      p_status: next
    });
    if (statusError) {
      setError(messageErrorText(statusError));
      return;
    }
    setNotice(`Support thread ${next}.`);
    await loadThreads();
  };

  const selected = threads.find((item) => item.id === selectedId);
  const pendingCount = threads.reduce((sum, item) => sum + Number(item.unread_count || 0), 0);

  return (
    <main className="admin-page">
      <div className="admin-shell">
        <aside className="admin-sidebar" aria-label="Admin navigation">
          <div className="admin-sidebar-brand">
            <span className="brand-mark"><Icon name="logo" /></span>
            <div><strong>Harvest Basket</strong><small>Admin workspace</small></div>
          </div>
          <nav className="admin-nav">
            <a href="/admin"><Icon name="grid" /> Dashboard</a>
            <a href="/admin/payments"><Icon name="card" /> Payments &amp; earnings</a>
            <a href="/admin/withdrawals"><Icon name="wallet" /> Withdrawals</a>
            <a className="active" href="/admin/messages"><Icon name="chat" /> Support inbox</a>
            <a href="/"><Icon name="house" /> View public site</a>
          </nav>
        </aside>

        <div className="admin-main">
          <header className="admin-topbar">
            <div>
              <span className="hb-dashboard-overline">Administrator</span>
              <h1>Support inbox {pendingCount > 0 ? `(${pendingCount} unread)` : ''}</h1>
              <p>Reply to customer and seller support conversations. Messages stay private.</p>
            </div>
          </header>

          <div className="admin-content">
            {error ? <p className="hb-checkout-status is-error" role="alert">{error}</p> : null}
            {notice ? <p className="hb-checkout-status is-success">{notice}</p> : null}

            <div className="hb-messaging-layout">
              <nav className="hb-messaging-list" aria-label="Support conversations">
                {loading ? <p className="hb-dashboard-muted">Loading conversations…</p> : null}
                {!loading && threads.length === 0 ? <p className="hb-dashboard-muted">No support conversations yet.</p> : null}
                {threads.map((thread) => (
                  <button
                    type="button"
                    key={thread.id}
                    className={`hb-messaging-list-item${selectedId === thread.id ? ' is-selected' : ''}`}
                    onClick={() => setSelectedId(thread.id)}
                    aria-current={selectedId === thread.id ? 'true' : undefined}
                  >
                    <span className="hb-messaging-list-title">
                      <strong>{thread.subject}</strong>
                      {Number(thread.unread_count) > 0 ? <small>{thread.unread_count}</small> : null}
                    </span>
                    <span className="hb-messaging-product">
                      {thread.user_role} · {thread.user_name} · {thread.status}
                    </span>
                    <span className="hb-messaging-preview">{thread.last_message || 'Thread opened'}</span>
                    <time>{formatDateTime(thread.updated_at)}</time>
                  </button>
                ))}
              </nav>

              <div className="hb-messaging-thread">
                {selected ? (
                  <>
                    <header className="hb-messaging-thread-heading">
                      <div>
                        <strong>{selected.subject}</strong>
                        <span>{selected.user_name} ({selected.user_role}) · {selected.user_email} · {selected.status}</span>
                      </div>
                      <button type="button" className="hb-btn hb-btn-ghost hb-btn-sm" onClick={toggleStatus}>
                        {selected.status === 'closed' ? 'Reopen' : 'Close thread'}
                      </button>
                    </header>
                    <div className="hb-messaging-messages" aria-live="polite">
                      {messages.length === 0 ? <p className="hb-dashboard-muted">No messages in this thread yet.</p> : null}
                      {messages.map((message) => (
                        <article className={`hb-message-bubble${message.sender_id === adminUserId ? ' is-own' : ''}`} key={message.id}>
                          <p>{message.body}</p>
                          <time>{formatDateTime(message.created_at)}</time>
                        </article>
                      ))}
                    </div>
                    {selected.status === 'closed' ? (
                      <p className="hb-dashboard-muted">Reopen this thread to reply again.</p>
                    ) : (
                      <form className="hb-messaging-compose" onSubmit={sendReply}>
                        <label className="sr-only" htmlFor="hb-admin-support-draft">Write a reply</label>
                        <textarea
                          id="hb-admin-support-draft"
                          rows={2}
                          maxLength={3000}
                          value={draft}
                          onChange={(event) => setDraft(event.target.value)}
                          placeholder="Reply to the customer or seller…"
                          required
                        />
                        <button className="hb-btn hb-btn-primary" type="submit" disabled={sending || !draft.trim()}>
                          {sending ? 'Sending…' : 'Send reply'} <Icon name="arrow-right" />
                        </button>
                      </form>
                    )}
                  </>
                ) : (
                  <div className="hb-messaging-empty">
                    <Icon name="chat" />
                    <p>{loading ? 'Loading support inbox…' : 'Choose a conversation to view messages.'}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

function messageErrorText(error) {
  if (['PGRST202', '42883'].includes(error?.code)) {
    return 'Support chat is not installed yet. Run supabase/support-messaging.sql.';
  }
  return error?.message || 'Could not load support messages.';
}
