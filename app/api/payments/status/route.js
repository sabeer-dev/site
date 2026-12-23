import { createSupabaseServerClient } from '../../../../lib/supabase/server';
import { createSupabaseServiceClient } from '../../../../lib/supabase/service';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return Response.json({ error: 'Please sign in.' }, { status: 401 });

  const reference = (request.nextUrl.searchParams.get('reference') || '').trim();
  const orderId = (request.nextUrl.searchParams.get('order_id') || '').trim();
  if (!reference && !orderId) {
    return Response.json({ error: 'A payment reference or order ID is required.' }, { status: 400 });
  }

  const service = createSupabaseServiceClient();
  if (!service) return Response.json({ error: 'Server payment configuration incomplete.' }, { status: 503 });

  let query = service
    .from('orders')
    .select('id, customer_id, order_number, status, payment_status, payment_amount, total_amount, paystack_reference, paid_at');

  query = reference ? query.eq('paystack_reference', reference) : query.eq('id', orderId);

  const { data: order, error } = await query.maybeSingle();
  if (error) return Response.json({ error: 'Could not load payment status.' }, { status: 500 });
  if (!order || order.customer_id !== user.id) {
    return Response.json({ error: 'Order not found.' }, { status: 404 });
  }

  return Response.json({
    order_id: order.id,
    order_number: order.order_number,
    status: order.status,
    payment_status: order.payment_status,
    total_amount: order.total_amount,
    payment_amount: order.payment_amount,
    paystack_reference: order.paystack_reference,
    paid_at: order.paid_at
  });
}
