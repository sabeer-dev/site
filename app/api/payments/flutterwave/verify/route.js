import { createSupabaseServerClient } from '../../../../../lib/supabase/server';
import { createSupabaseServiceClient } from '../../../../../lib/supabase/service';
import {
  flutterwaveModeError,
  verifyFlutterwaveTransaction
} from '../../../../../lib/payments/flutterwave';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const modeError = flutterwaveModeError();
    if (modeError) return Response.json({ error: modeError }, { status: 503 });

    const supabase = await createSupabaseServerClient();
    if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) return Response.json({ error: 'Please sign in.' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const orderId = String(body?.order_id || '').trim();
    const reference = String(body?.reference || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(orderId) || !reference || reference.length > 120) {
      return Response.json({ error: 'A valid order and payment reference are required.' }, { status: 400 });
    }

    const service = createSupabaseServiceClient();
    if (!service) return Response.json({ error: 'Server payment verification is not configured.' }, { status: 503 });

    const { data: order, error: orderError } = await service
      .from('orders')
      .select('id, customer_id, payment_status, payment_amount, flutterwave_reference')
      .eq('id', orderId)
      .maybeSingle();

    if (orderError) return Response.json({ error: 'Could not load the order.' }, { status: 500 });
    if (!order || order.customer_id !== user.id) {
      return Response.json({ error: 'Order not found.' }, { status: 404 });
    }
    if (order.payment_status === 'paid' || order.payment_status === 'refunded') {
      return Response.json({ payment_status: order.payment_status });
    }
    if (order.flutterwave_reference !== reference) {
      return Response.json({ error: 'This payment reference does not match the order.' }, { status: 409 });
    }

    const verification = await verifyFlutterwaveTransaction(reference);
    const status = String(verification?.status || '').toLowerCase();
    if (String(verification?.tx_ref || '') !== reference) {
      return Response.json({ error: 'Flutterwave returned a different transaction reference.' }, { status: 400 });
    }

    if (status !== 'successful') {
      if (['failed', 'cancelled'].includes(status)) {
        const { error } = await service
          .from('orders')
          .update({ payment_status: 'failed' })
          .eq('id', order.id)
          .eq('flutterwave_reference', reference)
          .in('payment_status', ['unpaid', 'awaiting_seller', 'ready_to_pay']);
        if (error) throw error;
        return Response.json({ payment_status: 'failed' });
      }
      return Response.json({ payment_status: order.payment_status, provider_status: status });
    }

    const amountKobo = Math.round(Number(verification.amount) * 100);
    if (!Number.isFinite(amountKobo) || amountKobo <= 0) {
      return Response.json({ error: 'Flutterwave did not report a valid payment amount.' }, { status: 400 });
    }
    if (String(verification.currency || '').toUpperCase() !== 'NGN') {
      return Response.json({ error: 'Unexpected payment currency.' }, { status: 400 });
    }

    // verify_gateway_payment checks the amount against the confirmed order total and finalizes atomically.
    const { error: finalizeError } = await service.rpc('verify_gateway_payment', {
      p_order_id: order.id,
      p_reference: reference,
      p_channel: 'flutterwave',
      p_expected_amount: amountKobo
    });
    if (finalizeError) throw finalizeError;

    return Response.json({ payment_status: 'paid' });
  } catch (error) {
    console.error('[Harvest Basket] Flutterwave verification failed.', error.message);
    return Response.json({ error: error.message || 'Could not verify this payment.' }, { status: 502 });
  }
}
