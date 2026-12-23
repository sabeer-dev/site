import { createSupabaseServerClient } from '../../../../lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return Response.json({ error: 'Please sign in.' }, { status: 401 });

  const { data: admin } = await supabase
    .from('admin_users')
    .select('email')
    .eq('email', user.email)
    .maybeSingle();
  if (!admin) return Response.json({ error: 'Only an administrator can view earnings.' }, { status: 403 });

  const { data, error } = await supabase.rpc('admin_get_earnings');
  if (error) return Response.json({ error: error.message || 'Could not load earnings.' }, { status: 500 });

  return Response.json(data || { orders: [], totals: {}, audit: [] });
}
