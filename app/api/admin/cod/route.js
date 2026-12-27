import { createSupabaseServerClient } from '../../../../lib/supabase/server';

export const dynamic = 'force-dynamic';

async function requireAdmin(supabase) {
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return { error: Response.json({ error: 'Please sign in.' }, { status: 401 }) };
  const { data: admin } = await supabase
    .from('admin_users')
    .select('email')
    .eq('email', user.email)
    .maybeSingle();
  if (!admin) return { error: Response.json({ error: 'Only an administrator can review cash on delivery.' }, { status: 403 }) };
  return {};
}

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });
  const auth = await requireAdmin(supabase);
  if (auth.error) return auth.error;

  const { data, error } = await supabase.rpc('admin_get_cod_orders');
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ orders: Array.isArray(data) ? data : [] });
}

export async function POST(request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });
  const auth = await requireAdmin(supabase);
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => ({}));
  const orderId = String(body?.order_id || '').trim();
  const action = String(body?.action || '').trim().toLowerCase();
  const note = String(body?.note || '').trim().slice(0, 1000);
  if (!/^[0-9a-f-]{36}$/i.test(orderId) || !['verify', 'reject'].includes(action)) {
    return Response.json({ error: 'A valid order and review action are required.' }, { status: 400 });
  }

  const { data, error } = await supabase.rpc('admin_review_cod_payment', {
    p_order_id: orderId,
    p_action: action,
    p_note: note
  });
  if (error) return Response.json({ error: error.message }, { status: 400 });
  return Response.json({ status: 'ok', review: data });
}
