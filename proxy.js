import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from './lib/supabase/config';

export async function proxy(request) {
  if (!isSupabaseConfigured) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      }
    }
  });

  // Refresh the auth cookie before rendering protected routes.
  await supabase.auth.getUser();

  return response;
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/account/:path*',
    '/auth/:path*',
    '/checkout/:path*',
    '/customer/:path*',
    '/login',
    '/order/:path*',
    '/pay/:path*',
    '/buy-now/:path*',
    '/register',
    '/seller/:path*',
    '/shop/:path*'
  ]
};
