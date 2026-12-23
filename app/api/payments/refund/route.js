import { createSupabaseServerClient } from '../../../../lib/supabase/server';
import { createSupabaseServiceClient } from '../../../../lib/supabase/service';
import { paystackModeError, refundPaystackTransaction } from '../../../../lib/payments/paystack';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) return Response.json({ error: 'Please sign in.' }, { status: 401 });

    const { data: admin } = await supabase
      .from('admin_users')
      .select('email')
      .eq('email', user.email)
      .maybeSingle();
    if (!admin) return Response.json({ error: 'Only an administrator can refund or cancel orders.' }, { status: 403 });

    const service = createSupabaseServiceClient();
    if (!service) return Response.json({ error: 'Server payment configuration incomplete.' }, { status: 503 });

    const body = await request.json().catch(() => ({}));
    const orderId = String(body?.order_id || '').trim();
    const reason = String(body?.reason || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(orderId)) {
      return Response.json({ error: 'A valid order is required.' }, { status: 400 });
    }

    const { data: order, error: orderError } = await service
      .from('orders')
      .select('id, order_number, status, payment_status, paystack_reference, payment_amount')
      .eq('id', orderId)
      .maybeSingle();

    if (orderError || !order) return Response.json({ error: 'Order not found.' }, { status: 404 });

    if (body?.action === 'cancel') {
      if (!['unpaid', 'awaiting_seller', 'ready_to_pay'].includes(order.payment_status)) {
        return Response.json({ error: 'Only unpaid orders can be cancelled here. Refund paid orders instead.' }, { status: 409 });
      }
      const { error } = await service
        .from('orders')
        .update({
          status: 'cancelled',
          payment_status: 'failed',
          cancellation_reason: reason || 'Cancelled by administrator'
        })
        .eq('id', order.id);
      if (error) throw error;
      return Response.json({ status: 'ok', action: 'cancelled' });
    }

    if (order.payment_status !== 'paid' || !order.paystack_reference) {
      return Response.json({ error: 'Only a paid order with a Paystack reference can be refunded.' }, { status: 409 });
    }

    const modeError = paystackModeError();
    if (modeError) return Response.json({ error: modeError }, { status: 503 });

    const amount = body?.amount ? Math.round(Number(body.amount) * 100) : undefined;
    if (amount !== undefined && (!Number.isFinite(amount) || amount <= 0 || amount > Number(order.payment_amount))) {
      return Response.json({ error: 'Invalid refund amount.' }, { status: 400 });
    }

    const refund = await refundPaystackTransaction({
      reference: order.paystack_reference,
      amount,
      reason: reason || `Cancelled order ${order.order_number}`
    });

    if (!amount) {
      const { error } = await service.rpc('mark_order_refunded', {
        p_order_id: order.id,
        p_reason: reason || 'Refunded by administrator'
      });
      if (error) throw error;
    }

    return Response.json({ status: 'ok', action: 'refund', refund_id: refund?.id || refund?.reference || null });
  } catch (error) {
    console.error('[Harvest Basket] Refund/cancel failed.', error.message);
    return Response.json({ error: error.message || 'Could not process the refund or cancellation.' }, { status: 502 });
  }
}
