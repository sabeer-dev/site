import { redirect } from 'next/navigation';
import AuthForm from '../../components/customer-auth/AuthForm';
import { destinationForRole, getAccountRoleContext } from '../../lib/account-role';
import { isSupabaseConfigured } from '../../lib/supabase/config';
import { createSupabaseServerClient } from '../../lib/supabase/server';

export const metadata = {
  title: 'Sign in',
  description: 'Sign in to your Harvest Basket customer or seller account.'
};

function safeNextPath(value) {
  return typeof value === 'string'
    && value.startsWith('/')
    && !value.startsWith('//')
    && !value.includes('\\')
    ? value
    : '';
}

export default async function LoginPage({ searchParams }) {
  const params = (await searchParams) || {};
  const nextPath = safeNextPath(params.next);

  if (isSupabaseConfigured) {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const context = await getAccountRoleContext(supabase, user.id, {
        requestedRole: user.user_metadata?.requested_role
      });
      const destination = context.role === 'customer'
        ? (nextPath || '/customer/dashboard')
        : destinationForRole(context.role, context);
      redirect(destination);
    }
  }

  return <AuthForm mode="login" nextPath={nextPath} />;
}
