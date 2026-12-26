import { createSupabaseServerClient } from '../../../../lib/supabase/server';
import { createSupabaseServiceClient } from '../../../../lib/supabase/service';
import {
  paystackModeError,
  verifyPaystackTransaction
} from '../../../../lib/payments/paystack';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const modeError = paystackModeError();
    if (modeError) return Response.json({ error: modeError }, { status: 503 });

    const supabase = await createSupabaseServerClient();
    if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) return Response.json({ error: 'Please sign in.' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const orderId = String(body?.order_id || '').trim();
    const reference = String(body?.reference || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(orderId) || !reference || reference.length > 100) {
      return Response.json({ error: 'A valid order and payment reference are required.' }, { status: 400 });
    }

    const service = createSupabaseServiceClient();
    if (!service) return Response.json({ error: 'Server payment verification is not configured.' }, { status: 503 });

    const { data: order, error: orderError } = await service
      .from('orders')
      .select('id, customer_id, payment_status, payment_amount, paystack_reference')
      .eq('id', orderId)
      .maybeSingle();

    if (orderError) return Response.json({ error: 'Could not load the order.' }, { status: 500 });
    if (!order || order.customer_id !== user.id) {
      return Response.json({ error: 'Order not found.' }, { status: 404 });
    }
    if (order.payment_status === 'paid' || order.payment_status === 'refunded') {
      return Response.json({ payment_status: order.payment_status });
    }
    if (!order.paystack_reference || order.paystack_reference !== reference) {
      return Response.json({ error: 'This payment reference does not match the order.' }, { status: 409 });
    }

    const verification = await verifyPaystackTransaction(reference);
    if (verification?.reference !== reference) {
      return Response.json({ error: 'Paystack returned a different transaction reference.' }, { status: 400 });
    }

    if (verification.status !== 'success') {
      if (['failed', 'abandoned'].includes(verification.status)) {
        const { error } = await service
          .from('orders')
          .update({ payment_status: 'failed' })
          .eq('id', order.id)
          .eq('paystack_reference', reference)
          .in('payment_status', ['unpaid', 'awaiting_seller', 'ready_to_pay']);
        if (error) throw error;
        return Response.json({ payment_status: 'failed' });
      }

      return Response.json({ payment_status: order.payment_status, provider_status: verification.status });
    }

    if (
      Number(verification.amount) !== Number(order.payment_amount)
      || String(verification.currency || '').toUpperCase() !== 'NGN'
    ) {
      return Response.json({ error: 'Paystack amount or currency does not match the order.' }, { status: 400 });
    }

    const { error: finalizeError } = await service.rpc('finalize_order_payment', {
      p_order_id: order.id,
      p_reference: reference,
      p_channel: String(verification.channel || ''),
      p_gateway_fee: Math.max(0, Math.round(Number(verification.fees) || 0))
    });
    if (finalizeError) throw finalizeError;
    const { error: creditError } = await service.rpc('seller_credit_payout', { p_order_id: order.id });
    if (creditError) throw creditError;

    return Response.json({ payment_status: 'paid' });
  } catch (error) {
    console.error('[Harvest Basket] Payment return verification failed.', error.message);
    return Response.json({ error: error.message || 'Could not verify this payment.' }, { status: 502 });
  }
}
