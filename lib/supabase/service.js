import { createClient } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from './config';

// Server-only admin client. Requires SUPABASE_SERVICE_ROLE_KEY in server environment.
// Never import this module from a Client Component.
export function createSupabaseServiceClient() {
  const serviceKey = (
    process.env.SUPABASE_SECRET_KEY
    || process.env.SUPABASE_SERVICE_ROLE_KEY
    || ''
  ).trim();
  if (!isSupabaseConfigured || !serviceKey) return null;

  return createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}
