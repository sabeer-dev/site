import { createSupabaseServerClient } from '../../../../lib/supabase/server';
import { createSupabaseServiceClient } from '../../../../lib/supabase/service';
import {
  createFlatPaymentSplit,
  initializePaystackTransaction,
  newPaymentReference,
  paystackModeError
} from '../../../../lib/payments/paystack';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const modeError = paystackModeError();
    if (modeError) return Response.json({ error: modeError }, { status: 503 });

    const supabase = await createSupabaseServerClient();
    if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return Response.json({ error: 'Please sign in before paying for your order.' }, { status: 401 });
    }

    const service = createSupabaseServiceClient();
    if (!service) {
      return Response.json({ error: 'Server payment verification is not configured yet.' }, { status: 503 });
    }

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
    if (order.status === 'cancelled' || order.status === 'fulfilled' || ['paid', 'refunded'].includes(order.payment_status)) {
      return Response.json({ error: 'This order is no longer awaiting payment.' }, { status: 409 });
    }
    if (!confirmations?.length || confirmations.some((row) => row.status !== 'confirmed')) {
      return Response.json({
        error: 'Sellers must confirm availability, price and delivery fee before you can pay.'
      }, { status: 409 });
    }

    const serviceFee = Number(settings?.customer_service_fee ?? 200);
    const commissionPercent = Number(settings?.seller_commission_percent ?? 5);
    const itemsSubtotal = Number(order.items_subtotal || 0);
    const deliveryFee = confirmations.reduce((sum, row) => sum + Number(row.delivery_fee || 0), 0);
    const totalNaira = itemsSubtotal + deliveryFee + serviceFee;
    if (totalNaira <= 0) return Response.json({ error: 'The order total is invalid.' }, { status: 400 });

    const sellerUserIds = confirmations.map((row) => row.seller_user_id);
    const { data: bankRows, error: bankError } = await service
      .from('seller_bank_accounts')
      .select('user_id, paystack_subaccount_code, account_name, bank_name')
      .in('user_id', sellerUserIds);

    if (bankError) return Response.json({ error: 'Could not load seller payout accounts.' }, { status: 500 });

    const bankMap = new Map((bankRows || []).map((row) => [row.user_id, row]));
    const splitEntries = [];
    const breakdown = [];

    for (const confirmation of confirmations) {
      const bank = bankMap.get(confirmation.seller_user_id);
      if (!bank?.paystack_subaccount_code) {
        return Response.json({
          error: 'A seller for this order has not completed Paystack payout setup yet. Please try again later.'
        }, { status: 409 });
      }
      const sellerItems = Number(confirmation.items_subtotal || 0);
      const sellerDelivery = Number(confirmation.delivery_fee || 0);
      const commission = Math.floor((sellerItems * commissionPercent) / 100);
      const sellerPayout = Math.max(0, sellerItems - commission + sellerDelivery);
      splitEntries.push({
        subaccount: bank.paystack_subaccount_code,
        amount: sellerPayout * 100
      });
      breakdown.push({
        seller_user_id: confirmation.seller_user_id,
        items_subtotal: sellerItems,
        delivery_fee: sellerDelivery,
        commission,
        seller_payout: sellerPayout
      });
    }

    if (splitEntries.reduce((sum, row) => sum + row.amount, 0) >= totalNaira * 100) {
      return Response.json({ error: 'The seller split exceeds the order total. Please contact support.' }, { status: 409 });
    }

    const split = await createFlatPaymentSplit({
      name: `Harvest Basket ${order.order_number}`,
      subaccounts: splitEntries
    });

    const reference = newPaymentReference(order.order_number);
    const origin = (process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin).replace(/\/$/, '');
    const callbackUrl = `${origin}/order/${order.receipt_token}?payment=return`;

    const { data: updatedOrder, error: updateError } = await service
      .from('orders')
      .update({
        payment_amount: totalNaira * 100,
        service_fee: serviceFee,
        delivery_fee: deliveryFee,
        paystack_reference: reference,
        payment_status: 'ready_to_pay'
      })
      .eq('id', orderId)
      .select('id')
      .maybeSingle();

    if (updateError || !updatedOrder) {
      return Response.json({ error: 'Could not prepare the order for payment.' }, { status: 500 });
    }

    const transaction = await initializePaystackTransaction({
      email: user.email,
      amount: totalNaira * 100,
      reference,
      callbackUrl,
      splitCode: split?.split_code,
      metadata: {
        order_id: order.id,
        order_number: order.order_number,
        receipt_token: order.receipt_token,
        customer_id: user.id,
        custom_fields: [
          { display_name: 'Order number', variable_name: 'order_number', value: order.order_number }
        ]
      }
    });

    return Response.json({
      authorization_url: transaction.authorization_url,
      reference,
      total: totalNaira,
      items_subtotal: itemsSubtotal,
      delivery_fee: deliveryFee,
      service_fee: serviceFee,
      breakdown
    });
  } catch (error) {
    console.error('[Harvest Basket] Payment initialization failed.', error.message);
    return Response.json({ error: error.message || 'Could not start Paystack payment.' }, { status: 502 });
  }
}
