import { redirect } from 'next/navigation';
import { getAccountRoleContext } from './account-role';
import { isSupabaseConfigured } from './supabase/config';
import { createSupabaseServerClient } from './supabase/server';

export async function requireCustomerAccess(nextPath) {
  const loginPath = `/login?next=${encodeURIComponent(nextPath)}`;
  if (!isSupabaseConfigured) redirect(loginPath);

  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(loginPath);

  const { data: { user }, error } = await supabase.auth.getUser();
  if (error && error.name !== 'AuthSessionMissingError') {
    console.error('[Harvest Basket] Customer session verification failed.', error.message);
    redirect(`${loginPath}&auth=error`);
  }
  if (!user) redirect(loginPath);

  const context = await getAccountRoleContext(supabase, user.id, {
    requestedRole: user.user_metadata?.requested_role
  });
  if (context.roleError) {
    console.error('[Harvest Basket] Customer account role could not be loaded.', context.roleError.code);
    redirect(`${loginPath}&auth=error`);
  }
  if (context.role === 'seller') redirect('/seller/dashboard');
  if (context.role !== 'customer') redirect('/account/select-role');

  return { supabase, user };
}
