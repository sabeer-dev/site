import { redirect } from 'next/navigation';
import AuthForm from '../../components/customer-auth/AuthForm';
import { destinationForRole, getAccountRoleContext } from '../../lib/account-role';
import { isSupabaseConfigured } from '../../lib/supabase/config';
import { createSupabaseServerClient } from '../../lib/supabase/server';

export const metadata = {
  title: 'Create account',
  description: 'Create a Harvest Basket buyer or seller account.'
};

export default async function RegisterPage() {
  if (isSupabaseConfigured) {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const context = await getAccountRoleContext(supabase, user.id, {
        requestedRole: user.user_metadata?.requested_role
      });
      redirect(destinationForRole(context.role, context));
    }
  }

  return <AuthForm mode="register" />;
}
