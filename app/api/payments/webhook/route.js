import { createSupabaseServiceClient } from '../../../../lib/supabase/service';
import { verifyPaystackSignature, verifyPaystackTransaction } from '../../../../lib/payments/paystack';
import {
  verifyFlutterwaveTransaction,
  verifyFlutterwaveWebhook
} from '../../../../lib/payments/flutterwave';

export const dynamic = 'force-dynamic';

async function handlePaystackEvent(event, service, eventId) {
  const eventType = String(event?.event || '');
  const payload = event?.data || {};
  const reference = String(payload?.reference || '');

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

    if (eventId) await service.from('payment_events').update({ order_id: order.id }).eq('event_id', eventId);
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

    if (eventId) await service.from('payment_events').update({ order_id: order.id }).eq('event_id', eventId);
    return Response.json({ received: true });
  }

  return Response.json({ received: true, ignored: eventType });
}

async function handleFlutterwaveEvent(event, service) {
  const eventType = String(event?.event || '');
  const payload = event?.data || {};
  const reference = String(payload?.tx_ref || '');
  const eventId = event?.id ? `flw_${String(event.id)}` : null;

  if (!['charge.completed', 'charge.failed'].includes(eventType)) {
    return Response.json({ received: true, ignored: eventType });
  }
  if (!reference) {
    return Response.json({ received: true, ignored: 'missing tx_ref' });
  }

  const { data: logged } = await service
    .from('payment_events')
    .upsert(
      {
        event_id: eventId,
        event_type: `flutterwave.${eventType}`,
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

  const { data: order } = await service
    .from('orders')
    .select('id, payment_status, status, flutterwave_reference')
    .eq('flutterwave_reference', reference)
    .maybeSingle();

  if (!order) {
    return Response.json({ received: true, ignored: 'unknown reference' });
  }
  if (['paid', 'refunded'].includes(order.payment_status)) {
    return Response.json({ received: true, duplicate: true });
  }

  if (eventType === 'charge.failed') {
    const { error } = await service
      .from('orders')
      .update({ payment_status: 'failed' })
      .eq('id', order.id)
      .eq('flutterwave_reference', reference)
      .in('payment_status', ['unpaid', 'awaiting_seller', 'ready_to_pay']);
    if (error) throw error;
    return Response.json({ received: true, failed: true });
  }

  const verification = await verifyFlutterwaveTransaction(reference);
  const status = String(verification?.status || '').toLowerCase();
  if (status !== 'successful' || String(verification?.tx_ref || '') !== reference) {
    return Response.json({ error: 'Flutterwave transaction did not verify as successful.' }, { status: 400 });
  }
  const amountKobo = Math.round(Number(verification.amount) * 100);
  if (!Number.isFinite(amountKobo) || amountKobo <= 0) {
    return Response.json({ error: 'Flutterwave did not report a valid payment amount.' }, { status: 400 });
  }
  if (String(verification.currency || '').toUpperCase() !== 'NGN') {
    return Response.json({ error: 'Unexpected payment currency.' }, { status: 400 });
  }

  const { error } = await service.rpc('verify_gateway_payment', {
    p_order_id: order.id,
    p_reference: reference,
    p_channel: 'flutterwave',
    p_expected_amount: amountKobo
  });
  if (error) throw error;

  if (eventId) await service.from('payment_events').update({ order_id: order.id }).eq('event_id', eventId);
  return Response.json({ received: true, paid: true });
}

export async function POST(request) {
  const rawBody = await request.text();
  const isFlutterwave = Boolean(
    request.headers.get('verif-hash') || request.headers.get('flutterwave-signature')
  );

  if (isFlutterwave && !verifyFlutterwaveWebhook(rawBody, request.headers)) {
    return Response.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }
  if (!isFlutterwave && !verifyPaystackSignature(rawBody, request.headers.get('x-paystack-signature'))) {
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

  try {
    return isFlutterwave
      ? await handleFlutterwaveEvent(event, service)
      : await handlePaystackEvent(event, service, event?.id ? String(event.id) : null);
  } catch (error) {
    console.error('[Harvest Basket] Webhook processing failed.', error.message);
    return Response.json({ error: error.message || 'Webhook processing failed.' }, { status: 500 });
  }
}
