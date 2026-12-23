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
  const signupConsent = requestUrl.searchParams.get('signup_consent') === 'accepted';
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
        if (signupConsent) {
          const { error: consentError } = await supabase.rpc('record_account_terms_consent');
          if (consentError) {
            console.error('[Harvest Basket] Account terms consent could not be recorded.', consentError.code);
            return NextResponse.json(
              { error: 'Your account was not completed because the consent record could not be saved. Please contact support.' },
              { status: 503 }
            );
          }
        }

        if (requestedNext === '/account/reset-password') {
          return NextResponse.redirect(new URL('/account/reset-password', request.url));
        }

        if (requestedNext.startsWith('/account/setup/')) {
          return NextResponse.redirect(new URL(requestedNext, request.url));
        }

        const { data: { user } } = await supabase.auth.getUser();
        const isCustomerDestination = requestedNext === '/checkout'
          || requestedNext === '/shop'
          || requestedNext.startsWith('/shop?')
          || requestedNext === '/customer/dashboard'
          || requestedNext === '/account';
        if (
          user
          && isCustomerDestination
          && user.user_metadata?.requested_role === 'customer'
        ) {
          const { data: setupData, error: setupError } = await supabase.rpc('complete_customer_setup', {
            p_full_name: user.user_metadata.full_name || '',
            p_phone: user.user_metadata.phone || ''
          });
          if (!setupError && setupData?.role === 'customer') {
            return NextResponse.redirect(new URL(requestedNext, request.url));
          }

          console.error(
            '[Harvest Basket] Customer account setup after email confirmation failed.',
            setupError?.code || 'invalid_setup_response'
          );
          const setupUrl = new URL('/account/setup/customer', request.url);
          setupUrl.searchParams.set('next', requestedNext);
          return NextResponse.redirect(setupUrl);
        }

        const context = await getAccountRoleContext(supabase, user?.id, {
          requestedRole: user?.user_metadata?.requested_role
        });
        if (context.roleError) {
          return NextResponse.redirect(new URL('/login?auth=error', request.url));
        }
        const destination = context.role === 'customer'
          ? requestedNext || '/customer/dashboard'
          : destinationForRole(context.role, context);
        return NextResponse.redirect(new URL(destination, request.url));
      }
    }
  }

  return NextResponse.redirect(new URL('/login?auth=error', request.url));
}
