import { redirect } from 'next/navigation';
import RoleSelection from '../../../components/customer-auth/RoleSelection';
import { destinationForRole, getAccountRoleContext } from '../../../lib/account-role';
import { isSupabaseConfigured } from '../../../lib/supabase/config';
import { createSupabaseServerClient } from '../../../lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Choose account type' };

export default async function SelectRolePage() {
  if (!isSupabaseConfigured) redirect('/account/login');

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/account/login?next=/account/select-role');

  const context = await getAccountRoleContext(supabase, user.id);
  if (context.role) redirect(destinationForRole(context.role));

  return (
    <RoleSelection
      fullName={user.user_metadata?.full_name || ''}
      email={user.email || ''}
    />
  );
}
