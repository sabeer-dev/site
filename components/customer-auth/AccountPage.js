import Link from 'next/link';
import { redirect } from 'next/navigation';
import CustomerDashboard from './CustomerDashboard';
import { fetchCatalog } from '../../lib/data-source';
import { destinationForRole, getAccountRoleContext } from '../../lib/account-role';
import { isSupabaseConfigured } from '../../lib/supabase/config';
import { createSupabaseServerClient } from '../../lib/supabase/server';

function AccountUnavailable({ message }) {
  return (
    <main className="hb-auth-page">
      <section className="hb-auth-card" role="status">
        <Link className="hb-auth-back" href="/">← Back to Harvest Basket</Link>
        <span className="hb-auth-eyebrow">Customer account</span>
        <h1>Account setup needed</h1>
        <p className="hb-auth-description">{message}</p>
        <p className="hb-auth-description">Run <code>supabase/customer-auth.sql</code> in your Supabase SQL Editor, then reload this page.</p>
      </section>
    </main>
  );
}

export default async function AccountPage({ nextPath = '/account' }) {
  if (!isSupabaseConfigured) {
    return <AccountUnavailable message="Supabase is not configured for this deployment." />;
  }

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  if (authError) {
    console.error('[Harvest Basket] Customer session verification failed.', authError.message);
    return <AccountUnavailable message="We could not verify your session. Please try signing in again." />;
  }

  const roleContext = await getAccountRoleContext(supabase, user.id);
  if (roleContext.roleError) {
    console.error('[Harvest Basket] Account role could not be loaded.', roleContext.roleError.code);
  }
  if (roleContext.role === 'seller') redirect('/seller/dashboard');
  if (roleContext.role !== 'customer') redirect(destinationForRole(roleContext.role));

  const [profileResult, ordersResult, addressesResult, wishlistResult, catalog] = await Promise.all([
    supabase
      .from('customer_profiles')
      .select('full_name, phone')
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('orders')
      .select('id, order_number, receipt_token, created_at, total_amount, status, payment_status, payment_channel, order_items(id, product_name, product_description, product_image, category_label, seller_name, seller_location, quantity, unit_price, line_total)')
      .eq('customer_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('customer_addresses')
      .select('id, label, recipient_name, phone, address_line, city, state, postal_code, is_default, created_at, updated_at')
      .eq('user_id', user.id)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('customer_wishlist')
      .select('product_id, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    fetchCatalog()
  ]);

  if (profileResult.error) {
    console.error('[Harvest Basket] Customer profile could not be loaded.', profileResult.error.code);
    return <AccountUnavailable message="The customer profile table is unavailable or could not be loaded." />;
  }

  const metadata = user.user_metadata || {};
  return (
    <CustomerDashboard
      userId={user.id}
      email={user.email || ''}
      initialProfile={{
        full_name: profileResult.data?.full_name || metadata.full_name || '',
        phone: profileResult.data?.phone || metadata.phone || ''
      }}
      initialOrders={ordersResult.data || []}
      initialAddresses={addressesResult.data || []}
      initialWishlist={(wishlistResult.data || []).map((item) => item.product_id)}
      catalogProducts={catalog.source === 'supabase' ? catalog.products : []}
      dataErrors={{
        orders: ordersResult.error?.code || '',
        addresses: addressesResult.error?.code || '',
        wishlist: wishlistResult.error?.code || ''
      }}
    />
  );
}
