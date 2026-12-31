import { createSupabaseServerClient } from '../../../../lib/supabase/server';

export const dynamic = 'force-dynamic';

async function requireAdmin(supabase) {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return { error: Response.json({ error: 'Please sign in.' }, { status: 401 }) };
  }
  const { data: admin } = await supabase
    .from('admin_users')
    .select('email')
    .eq('email', user.email)
    .maybeSingle();
  if (!admin) {
    return { error: Response.json({ error: 'Only an administrator can view payment links.' }, { status: 403 }) };
  }
  return { user };
}

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });

  const guard = await requireAdmin(supabase);
  if (guard.error) return guard.error;

  const { data: links, error } = await supabase.rpc('admin_list_payment_links', { p_limit: 300 });
  if (error) {
    const missing = ['PGRST202', 'PGRST205', '42883', '42P01'].includes(error.code);
    return Response.json({
      error: missing
        ? 'Payment links are not installed yet. Run supabase/buy-now-payment-links.sql in Supabase.'
        : error.message
    }, { status: missing ? 503 : 500 });
  }

  return Response.json({ links: Array.isArray(links) ? links : [] });
}

export async function POST(request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });

  const guard = await requireAdmin(supabase);
  if (guard.error) return guard.error;

  const body = await request.json().catch(() => ({}));
  const enabled = body?.buy_now_enabled !== false;
  const deliveryFee = Math.floor(Number(body?.buy_now_delivery_fee));

  if (!Number.isInteger(deliveryFee) || deliveryFee < 0 || deliveryFee > 1000000) {
    return Response.json({ error: 'Enter a valid delivery fee between ₦0 and ₦1,000,000.' }, { status: 400 });
  }

  const { data, error } = await supabase.rpc('admin_update_buy_now_settings', {
    p_enabled: enabled,
    p_delivery_fee: deliveryFee
  });
  if (error) return Response.json({ error: error.message || 'Could not save Buy Now settings.' }, { status: 400 });

  return Response.json({ status: 'ok', settings: data });
}
