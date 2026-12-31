import { createSupabaseServerClient } from '../../../../lib/supabase/server';
import { createSupabaseServiceClient } from '../../../../lib/supabase/service';
import { createDirectPaystackLink } from '../../../../lib/payments/direct-checkout';

export const dynamic = 'force-dynamic';

// Creates a fresh unique Paystack checkout link for an existing Buy Now order.
// Called by the secure /pay/[token] page when a link is missing or expired.
export async function POST(request) {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) return Response.json({ error: 'Please sign in to pay.' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const orderId = String(body?.order_id || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(orderId)) {
      return Response.json({ error: 'A valid order is required.' }, { status: 400 });
    }

    // Ownership check with the privileged client (orders are not directly
    // readable by the browser role).
    const service = createSupabaseServiceClient();
    if (!service) return Response.json({ error: 'Server payment configuration is incomplete.' }, { status: 503 });

    const { data: order, error: orderError } = await service
      .from('orders')
      .select('id, customer_id, checkout_mode')
      .eq('id', orderId)
      .maybeSingle();

    if (orderError) return Response.json({ error: 'Could not load the order.' }, { status: 500 });
    if (!order || order.customer_id !== user.id) {
      return Response.json({ error: 'Order not found.' }, { status: 404 });
    }
    if (order.checkout_mode !== 'buy_now') {
      return Response.json({ error: 'This order uses the standard checkout.' }, { status: 409 });
    }

    const origin = request.nextUrl?.origin || new URL(request.url).origin;
    const payment = await createDirectPaystackLink({ orderId, origin });
    return Response.json({ status: 'ok', ...payment });
  } catch (error) {
    const status = error.code === 'GATEWAY_UNAVAILABLE' || error.code === 'SERVICE_UNAVAILABLE'
      ? 503
      : error.code === 'ALREADY_PAID'
        ? 409
        : error.code === 'ORDER_CANCELLED'
          ? 409
          : 502;
    console.error('[Harvest Basket] Direct Paystack init failed.', error.message);
    return Response.json({ error: error.message || 'Could not start Paystack checkout.' }, { status });
  }
}
