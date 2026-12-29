import Link from 'next/link';
import { redirect } from 'next/navigation';
import ConversationInbox from '../../../components/marketplace/ConversationInbox';
import { destinationForRole, getAccountRoleContext } from '../../../lib/account-role';
import { isSupabaseConfigured } from '../../../lib/supabase/config';
import { createSupabaseServerClient } from '../../../lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AccountMessagesPage({ searchParams }) {
  if (!isSupabaseConfigured) {
    return (
      <main className="hb-auth-page">
        <section className="hb-auth-card" role="status">
          <h1>Messages unavailable</h1>
          <p className="hb-auth-description">Supabase is not configured for this deployment.</p>
        </section>
      </main>
    );
  }

  const params = await searchParams;
  const initialConversationId = typeof params?.conversation === 'string' ? params.conversation : '';
  const initialSupportOrderId = typeof params?.order === 'string' ? params.order : '';
  const initialSupportSubject = typeof params?.subject === 'string' ? params.subject.slice(0, 160) : '';
  const nextQuery = new URLSearchParams();
  if (initialConversationId) nextQuery.set('conversation', initialConversationId);
  if (initialSupportOrderId) nextQuery.set('order', initialSupportOrderId);
  if (initialSupportSubject) nextQuery.set('subject', initialSupportSubject);
  const nextPath = '/account/messages' + (nextQuery.toString() ? `?${nextQuery.toString()}` : '');

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);

  const roleContext = await getAccountRoleContext(supabase, user.id);
  if (roleContext.role === 'seller') redirect('/seller/dashboard');
  if (roleContext.role !== 'customer') redirect(destinationForRole(roleContext.role));

  return (
    <main className="hb-dashboard-page">
      <div className="hb-container hb-dashboard-shell" style={{ display: 'block' }}>
        <div className="hb-dashboard-content">
          <div className="hb-dashboard-topbar">
            <div>
              <span className="hb-dashboard-overline">Customer account</span>
              <h1>Messages</h1>
              <p className="hb-dashboard-muted">Chat privately with sellers about products and orders.</p>
            </div>
            <Link className="hb-btn hb-btn-ghost" href="/account">Back to dashboard</Link>
          </div>
          <section className="hb-dashboard-section">
            <ConversationInbox
              mode="customer"
              userId={user.id}
              initialConversationId={initialConversationId}
              initialSupportOrderId={initialSupportOrderId}
              initialSupportSubject={initialSupportSubject}
            />
          </section>
        </div>
      </div>
    </main>
  );
}
