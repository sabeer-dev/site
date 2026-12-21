import { redirect } from 'next/navigation';
import SellerSetupForm from '../../../../components/customer-auth/SellerSetupForm';
import { destinationForRole, getAccountRoleContext } from '../../../../lib/account-role';
import { isSupabaseConfigured } from '../../../../lib/supabase/config';
import { createSupabaseServerClient } from '../../../../lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Seller setup' };

export default async function SellerSetupPage() {
  if (!isSupabaseConfigured) redirect('/login');

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/account/setup/seller');

  const context = await getAccountRoleContext(supabase, user.id);
  if (context.role === 'seller') redirect('/seller/dashboard');
  if (context.role === 'customer') redirect(destinationForRole(context.role));

  const metadata = user.user_metadata || {};
  return (
    <SellerSetupForm
      initialFullName={metadata.full_name || ''}
      initialPhone={metadata.phone || ''}
      initialEmail={metadata.contact_email || user.email || ''}
    />
  );
}
