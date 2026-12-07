import { redirect } from 'next/navigation';
import AuthForm from '../../../components/customer-auth/AuthForm';
import { isSupabaseConfigured } from '../../../lib/supabase/config';
import { createSupabaseServerClient } from '../../../lib/supabase/server';

export const metadata = { title: 'Choose a new password' };

export default async function ResetPasswordPage() {
  if (isSupabaseConfigured) {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect('/account/login?next=/account/reset-password');
  }

  return <AuthForm mode="reset" />;
}
