import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '../../../lib/supabase/server';
import { destinationForRole, getAccountRoleContext } from '../../../lib/account-role';

function safeNextPath(value) {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')
    ? value
    : '';
}

export async function GET(request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const requestedNext = safeNextPath(requestUrl.searchParams.get('next'));
  const oauthError = requestUrl.searchParams.get('error_description') || requestUrl.searchParams.get('error');

  if (oauthError) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('auth', 'error');
    loginUrl.searchParams.set('error_description', oauthError);
    return NextResponse.redirect(loginUrl);
  }

  if (code) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        if (requestedNext === '/account/reset-password') {
          return NextResponse.redirect(new URL('/account/reset-password', request.url));
        }

        if (requestedNext.startsWith('/account/setup/')) {
          return NextResponse.redirect(new URL(requestedNext, request.url));
        }

        const { data: { user } } = await supabase.auth.getUser();
        const context = await getAccountRoleContext(supabase, user?.id, {
          requestedRole: user?.user_metadata?.requested_role
        });
        const destination = destinationForRole(context.role, context);
        return NextResponse.redirect(new URL(destination, request.url));
      }
    }
  }

  return NextResponse.redirect(new URL('/login?auth=error', request.url));
}
