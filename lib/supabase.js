import { createClient } from '@supabase/supabase-js';

const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();

const looksLikePlaceholder =
  /your[-_ ]?project|example|placeholder|paste/i.test(url) ||
  /your[-_ ]?anon|example|placeholder|paste/i.test(anonKey);

export const isSupabaseConfigured = Boolean(url && anonKey && !looksLikePlaceholder);

export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    })
  : null;
