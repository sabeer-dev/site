import { createSupabaseServerClient } from '../../../../lib/supabase/server';
import { createDirectPaystackLink } from '../../../../lib/payments/direct-checkout';

export const dynamic = 'force-dynamic';

function missingMigration(error) {
  return Boolean(error && ['PGRST202', 'PGRST205', '42883', '42P01'].includes(error.code));
}

export async function POST(request) {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return Response.json({ error: 'Supabase is not configured for this deployment.' }, { status: 503 });
    }

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return Response.json({ error: 'Please sign in to buy now.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));

    const productId = String(body?.product_id || '').trim();
    const sellerId = Number(body?.seller_id);
    const quantity = Math.floor(Number(body?.quantity));
    const customerName = String(body?.customer_name || '').trim();
    const customerPhone = String(body?.customer_phone || '').trim();
    const customerEmail = String(body?.customer_email || '').trim();
    const deliveryAddress = String(body?.delivery_address || '').trim();
    const customerWhatsapp = String(body?.customer_whatsapp || '').trim();
    const deliveryState = String(body?.delivery_state || '').trim();
    const deliveryCity = String(body?.delivery_city || '').trim();

    if (!productId || !Number.isInteger(sellerId) || sellerId <= 0) {
      return Response.json({ error: 'Choose a valid product and seller.' }, { status: 400 });
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
      return Response.json({ error: 'Enter a quantity between 1 and 999.' }, { status: 400 });
    }

    // Price is NOT accepted here: create_buy_now_order re-reads it from the
    // catalogue tables and computes every total inside the database.
    const { data: order, error: rpcError } = await supabase.rpc('create_buy_now_order', {
      p_product_id: productId,
      p_seller_id: sellerId,
      p_quantity: quantity,
      p_customer_name: customerName,
      p_customer_phone: customerPhone,
      p_customer_email: customerEmail,
      p_delivery_address: deliveryAddress,
      p_customer_whatsapp: customerWhatsapp,
      p_delivery_state: deliveryState,
      p_delivery_city: deliveryCity
    });

    if (rpcError) {
      const message = missingMigration(rpcError)
        ? 'Instant checkout is being updated. Ask the site owner to run supabase/buy-now-payment-links.sql.'
        : rpcError.message || 'Could not create your order.';
      const status = missingMigration(rpcError) ? 503 : 400;
      return Response.json({ error: message, code: rpcError.code }, { status });
    }
    if (!order?.order_id || !order?.payment_token) {
      return Response.json({ error: 'The server did not return a valid order. Please try again.' }, { status: 502 });
    }

    // Generate the unique Paystack payment link immediately. If the gateway is
    // not configured yet, the order and its secure /pay/[token] page still exist
    // and the payment page offers a retry / alternative methods.
    let payment = null;
    let gatewayError = '';
    try {
      const origin = request.nextUrl?.origin || new URL(request.url).origin;
      payment = await createDirectPaystackLink({ orderId: order.order_id, origin });
    } catch (gatewayFailure) {
      gatewayError = gatewayFailure.message || 'Payment gateway is unavailable.';
    }

    return Response.json({
      status: 'ok',
      order,
      payment,
      gateway_error: gatewayError
    }, { status: 201 });
  } catch (error) {
    console.error('[Harvest Basket] Buy Now order creation failed.', error.message);
    return Response.json({ error: error.message || 'Could not start your order.' }, { status: 500 });
  }
}
