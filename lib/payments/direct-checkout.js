import { createSupabaseServiceClient } from '../supabase/service';
import {
  initializePaystackTransaction,
  newPaymentReference,
  paystackModeError
} from './paystack';

// Server-only. Creates a unique Paystack hosted-checkout link for an instant
// Buy Now order. Unlike /api/payments/initialize this does NOT require seller
// subaccounts or a split: the platform collects the payment and sellers are
// credited through the existing wallet/commission pipeline after verification.
//
// The amount is always read from the order row (payment_amount, in kobo), which
// the database computed from server-side listing prices. The browser never
// supplies an amount.
export async function createDirectPaystackLink({ orderId, origin }) {
  const modeError = paystackModeError();
  if (modeError) {
    const error = new Error(modeError);
    error.code = 'GATEWAY_UNAVAILABLE';
    throw error;
  }

  const service = createSupabaseServiceClient();
  if (!service) {
    const error = new Error('Server payment verification is not configured.');
    error.code = 'SERVICE_UNAVAILABLE';
    throw error;
  }

  const { data: order, error: orderError } = await service
    .from('orders')
    .select(`
      id, order_number, receipt_token, customer_id, customer_email,
      payment_status, status, payment_amount, checkout_mode
    `)
    .eq('id', orderId)
    .maybeSingle();

  if (orderError) throw new Error('Could not load the order for payment.');
  if (!order) {
    const error = new Error('Order not found.');
    error.code = 'NOT_FOUND';
    throw error;
  }
  if (order.checkout_mode !== 'buy_now') {
    const error = new Error('This order uses the standard seller-quote checkout.');
    error.code = 'UNSUPPORTED_ORDER';
    throw error;
  }
  if (['paid', 'refunded'].includes(order.payment_status)) {
    const error = new Error('This order has already been paid.');
    error.code = 'ALREADY_PAID';
    throw error;
  }
  if (order.status === 'cancelled' || order.status === 'rejected') {
    const error = new Error('This order was cancelled and can no longer be paid.');
    error.code = 'ORDER_CANCELLED';
    throw error;
  }
  if (!Number.isFinite(Number(order.payment_amount)) || Number(order.payment_amount) <= 0) {
    throw new Error('The order amount is not ready for payment.');
  }

  const reference = newPaymentReference(order.order_number);
  const siteOrigin = String(process.env.NEXT_PUBLIC_SITE_URL || origin || '').replace(/\/$/, '');
  const callbackUrl = `${siteOrigin}/order/${order.receipt_token}?payment=return&reference=${encodeURIComponent(reference)}`;

  const transaction = await initializePaystackTransaction({
    email: order.customer_email,
    amount: Math.round(Number(order.payment_amount)), // already kobo
    reference,
    callbackUrl,
    metadata: {
      order_id: order.id,
      order_number: order.order_number,
      receipt_token: order.receipt_token,
      checkout_mode: 'buy_now',
      custom_fields: [
        { display_name: 'Order number', variable_name: 'order_number', value: order.order_number }
      ]
    }
  });

  const authorizationUrl = String(transaction?.authorization_url || '').trim();
  if (!authorizationUrl) throw new Error('Paystack did not return a payment link.');

  const { error: updateError } = await service
    .from('orders')
    .update({
      paystack_reference: reference,
      paystack_authorization_url: authorizationUrl,
      payment_status: 'ready_to_pay',
      payment_channel: 'paystack'
    })
    .eq('id', order.id)
    .in('payment_status', ['unpaid', 'awaiting_seller', 'ready_to_pay', 'failed']);

  if (updateError) throw updateError;

  return { reference, authorization_url: authorizationUrl };
}
