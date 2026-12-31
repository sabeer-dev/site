import { redirect } from 'next/navigation';
import SellerDashboard from '../../../components/seller/SellerDashboard';
import { destinationForRole, getAccountRoleContext } from '../../../lib/account-role';
import { isSupabaseConfigured } from '../../../lib/supabase/config';
import { createSupabaseServerClient } from '../../../lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Seller dashboard' };

export default async function SellerDashboardPage() {
  if (!isSupabaseConfigured) redirect('/login');

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/seller/dashboard');

  const context = await getAccountRoleContext(supabase, user.id, {
    requestedRole: user.user_metadata?.requested_role
  });
  if (context.role === 'customer') redirect('/account');
  if (context.role !== 'seller') redirect(destinationForRole(context.role, context));

  let sellerProfile = context.sellerProfile;
  if (!sellerProfile && !context.sellerTableMissing) {
    const { data } = await supabase
      .from('seller_profiles')
      .select('user_id, business_name, seller_full_name, phone, whatsapp, logo_url, email, state, city, market_address, food_categories, business_description, status')
      .eq('user_id', user.id)
      .maybeSingle();
    sellerProfile = data || null;
  }

  return <SellerDashboard email={user.email || ''} profile={sellerProfile} />;
}
