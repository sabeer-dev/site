import { createSupabaseServerClient } from '../../../../../lib/supabase/server';
import { createSupabaseServiceClient } from '../../../../../lib/supabase/service';
import {
  flutterwaveModeError,
  initializeFlutterwavePayment,
  newFlutterwaveReference
} from '../../../../../lib/payments/flutterwave';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const modeError = flutterwaveModeError();
    if (modeError) return Response.json({ error: modeError }, { status: 503 });

    const supabase = await createSupabaseServerClient();
    if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return Response.json({ error: 'Please sign in before paying for your order.' }, { status: 401 });
    }

    const service = createSupabaseServiceClient();
    if (!service) return Response.json({ error: 'Server payment verification is not configured.' }, { status: 503 });

    const body = await request.json().catch(() => ({}));
    const orderId = String(body?.order_id || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(orderId)) {
      return Response.json({ error: 'A valid order is required.' }, { status: 400 });
    }

    const [{ data: order, error: orderError }, { data: settings }, { data: confirmations, error: confirmError }] = await Promise.all([
      service.from('orders').select('*').eq('id', orderId).maybeSingle(),
      service.from('payment_settings').select('*').eq('id', true).maybeSingle(),
      service.from('seller_order_confirmations').select('*').eq('order_id', orderId)
    ]);

    if (orderError || !order) return Response.json({ error: 'Order not found.' }, { status: 404 });
    if (confirmError) return Response.json({ error: 'Could not load seller confirmations.' }, { status: 500 });
    if (order.customer_id !== user.id) {
      return Response.json({ error: 'This order does not belong to your account.' }, { status: 403 });
    }
    if (['paid', 'refunded'].includes(order.payment_status) || ['cancelled', 'rejected', 'completed', 'fulfilled'].includes(order.status)) {
      return Response.json({ error: 'This order is no longer awaiting payment.' }, { status: 409 });
    }
    if (!confirmations?.length || confirmations.some((row) => row.status !== 'confirmed')) {
      return Response.json({
        error: 'Sellers must confirm availability, price and delivery fee before you can pay.'
      }, { status: 409 });
    }

    const serviceFee = Number(settings?.customer_service_fee ?? 200);
    const deliveryFee = confirmations.reduce((sum, row) => sum + Number(row.delivery_fee || 0), 0);
    const totalNaira = Number(order.items_subtotal || 0) + deliveryFee + serviceFee;
    if (totalNaira <= 0) return Response.json({ error: 'The order total is invalid.' }, { status: 400 });

    const reference = newFlutterwaveReference(order.order_number);
    const origin = (process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin).replace(/\/$/, '');
    const callbackUrl = `${origin}/order/${order.receipt_token}?payment=return&reference=${encodeURIComponent(reference)}`;

    // Mark the exact expected amount before redirecting so the verified amount can be checked server-side.
    const { error: updateError } = await service
      .from('orders')
      .update({
        payment_amount: totalNaira * 100,
        service_fee: serviceFee,
        delivery_fee: deliveryFee,
        flutterwave_reference: reference,
        payment_status: 'ready_to_pay'
      })
      .eq('id', orderId);
    if (updateError) return Response.json({ error: 'Could not prepare the order for payment.' }, { status: 500 });

    const transaction = await initializeFlutterwavePayment({
      email: user.email,
      amountNaira: totalNaira,
      reference,
      callbackUrl,
      orderNumber: order.order_number,
      customerName: order.customer_name,
      metadata: { order_id: order.id, customer_id: user.id, receipt_token: order.receipt_token }
    });

    if (!transaction?.link) {
      return Response.json({ error: 'Flutterwave did not return a checkout link.' }, { status: 502 });
    }

    return Response.json({
      authorization_url: transaction.link,
      reference,
      total: totalNaira,
      items_subtotal: Number(order.items_subtotal || 0),
      delivery_fee: deliveryFee,
      service_fee: serviceFee
    });
  } catch (error) {
    console.error('[Harvest Basket] Flutterwave initialization failed.', error.message);
    return Response.json({ error: error.message || 'Could not start Flutterwave payment.' }, { status: 502 });
  }
}
