import { redirect } from 'next/navigation';
import CustomerSetupForm from '../../../../components/customer-auth/CustomerSetupForm';
import { destinationForRole, getAccountRoleContext } from '../../../../lib/account-role';
import { isSupabaseConfigured } from '../../../../lib/supabase/config';
import { createSupabaseServerClient } from '../../../../lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Customer setup' };

export default async function CustomerSetupPage() {
  if (!isSupabaseConfigured) redirect('/account/login');

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/account/login?next=/account/setup/customer');

  const context = await getAccountRoleContext(supabase, user.id);
  if (context.role === 'customer') redirect('/account');
  if (context.role === 'seller') redirect(destinationForRole(context.role));

  const { data: profile } = await supabase
    .from('customer_profiles')
    .select('full_name, phone')
    .eq('user_id', user.id)
    .maybeSingle();

  const metadata = user.user_metadata || {};
  return (
    <CustomerSetupForm
      initialFullName={profile?.full_name || metadata.full_name || ''}
      initialPhone={profile?.phone || metadata.phone || ''}
      email={user.email || ''}
    />
  );
}
