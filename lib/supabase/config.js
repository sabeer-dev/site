export const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
export const supabaseAnonKey = (
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  || ''
).trim();

const looksLikePlaceholder =
  /your[-_ ]?project|example|placeholder|paste/i.test(supabaseUrl) ||
  /your[-_ ]?anon|example|placeholder|paste/i.test(supabaseAnonKey);

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseAnonKey && !looksLikePlaceholder
);
