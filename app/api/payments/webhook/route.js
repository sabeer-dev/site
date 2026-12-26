import { createSupabaseServiceClient } from '../../../../lib/supabase/service';
import { verifyPaystackSignature, verifyPaystackTransaction } from '../../../../lib/payments/paystack';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const rawBody = await request.text();
  const signature = request.headers.get('x-paystack-signature');

  if (!verifyPaystackSignature(rawBody, signature)) {
    return Response.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: 'Invalid webhook payload.' }, { status: 400 });
  }

  const service = createSupabaseServiceClient();
  if (!service) {
    console.error('[Harvest Basket] Webhook received without service-role database access.');
    return Response.json({ error: 'Server payment configuration incomplete.' }, { status: 503 });
  }

  const eventType = String(event?.event || '');
  const payload = event?.data || {};
  const reference = String(payload?.reference || '');
  const eventId = event?.id ? String(event.id) : null;

  const { data: logged } = await service
    .from('payment_events')
    .upsert(
      {
        event_id: eventId,
        event_type: eventType,
        paystack_reference: reference,
        payload
      },
      { onConflict: 'event_id', ignoreDuplicates: true }
    )
    .select('id')
    .maybeSingle();

  if (eventId && !logged) {
    return Response.json({ received: true, duplicate: true });
  }

  try {
    if (eventType === 'charge.success' && reference) {
      const { data: order } = await service
        .from('orders')
        .select('id, payment_amount, payment_status, status')
        .eq('paystack_reference', reference)
        .maybeSingle();

      if (!order) {
        return Response.json({ received: true, ignored: 'unknown reference' });
      }

      const verification = await verifyPaystackTransaction(reference);
      if (verification?.status !== 'success' || verification?.reference !== reference) {
        return Response.json({ error: 'Paystack transaction did not verify as successful.' }, { status: 400 });
      }
      if (Number(verification.amount) !== Number(order.payment_amount)) {
        return Response.json({ error: 'Paystack amount does not match the signed order total.' }, { status: 400 });
      }
      if (String(verification.currency || '').toUpperCase() !== 'NGN') {
        return Response.json({ error: 'Unexpected payment currency.' }, { status: 400 });
      }
      if (['paid', 'refunded'].includes(order.payment_status)) {
        return Response.json({ received: true, duplicate: true });
      }

      const gatewayFee = Number(payload?.fee || 0);
      const { error } = await service.rpc('finalize_order_payment', {
        p_order_id: order.id,
        p_reference: reference,
        p_channel: String(verification.channel || payload?.channel || ''),
        p_gateway_fee: Number.isFinite(gatewayFee) ? Math.max(0, Math.round(gatewayFee)) : 0
      });
      if (error) throw error;
      const { error: creditError } = await service.rpc('seller_credit_payout', { p_order_id: order.id });
      if (creditError) throw creditError;

      await service.from('payment_events').update({ order_id: order.id }).eq('event_id', eventId);
      return Response.json({ received: true, paid: true });
    }

    if (['refund.processed', 'refund.failed'].includes(eventType) && reference) {
      const { data: order } = await service
        .from('orders')
        .select('id')
        .eq('paystack_reference', reference)
        .maybeSingle();

      if (!order) return Response.json({ received: true, ignored: 'unknown reference' });

      if (eventType === 'refund.processed') {
        const { error } = await service.rpc('mark_order_refunded', {
          p_order_id: order.id,
          p_reason: 'Paystack refund processed'
        });
        if (error) throw error;
      }

      await service.from('payment_events').update({ order_id: order.id }).eq('event_id', eventId);
      return Response.json({ received: true });
    }

    return Response.json({ received: true, ignored: eventType });
  } catch (error) {
    console.error('[Harvest Basket] Webhook processing failed.', error.message);
    return Response.json({ error: error.message || 'Webhook processing failed.' }, { status: 500 });
  }
}
