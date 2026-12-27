import { createSupabaseServerClient } from '../../../../lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    return Response.json({ error: 'Please sign in before choosing cash on delivery.' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const orderId = String(body?.order_id || '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) {
    return Response.json({ error: 'A valid order is required.' }, { status: 400 });
  }

  const { data, error } = await supabase.rpc('request_cod_payment', { p_order_id: orderId });
  if (error) return Response.json({ error: error.message }, { status: 400 });

  return Response.json({ status: 'cod_pending', order: data });
}
