import { redirect } from 'next/navigation';
import AuthForm from '../../../components/customer-auth/AuthForm';
import { destinationForRole, getAccountRoleContext } from '../../../lib/account-role';
import { isSupabaseConfigured } from '../../../lib/supabase/config';
import { createSupabaseServerClient } from '../../../lib/supabase/server';

export const metadata = { title: 'Reset your password' };

export default async function ForgotPasswordPage() {
  if (isSupabaseConfigured) {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const context = await getAccountRoleContext(supabase, user.id);
      redirect(destinationForRole(context.role));
    }
  }

  return <AuthForm mode="forgot" />;
}
