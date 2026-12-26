import { createSupabaseServerClient } from '../../../../lib/supabase/server';
import { createSupabaseServiceClient } from '../../../../lib/supabase/service';

export const dynamic = 'force-dynamic';

const MAX_RECEIPT_BYTES = 3 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

export async function GET(request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return Response.json({ error: 'Please sign in to view payment instructions.' }, { status: 401 });

  const orderId = String(new URL(request.url).searchParams.get('order_id') || '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) {
    return Response.json({ error: 'A valid order is required.' }, { status: 400 });
  }

  const { data, error } = await supabase.rpc('get_bank_transfer_checkout', { p_order_id: orderId });
  if (error) return Response.json({ error: error.message }, { status: 400 });
  return Response.json({ checkout: data });
}

export async function POST(request) {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) return Response.json({ error: 'Please sign in to submit payment.' }, { status: 401 });

    const contentType = request.headers.get('content-type') || '';
    let orderId = '';
    let transferReference = '';
    let receiptFile = null;

    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      orderId = String(form.get('order_id') || '').trim();
      transferReference = String(form.get('transfer_reference') || '').trim();
      const file = form.get('receipt');
      if (file && typeof file === 'object' && typeof file.arrayBuffer === 'function' && file.size > 0) {
        receiptFile = file;
      }
    } else {
      const body = await request.json().catch(() => ({}));
      orderId = String(body?.order_id || '').trim();
      transferReference = String(body?.transfer_reference || '').trim();
    }

    if (!/^[0-9a-f-]{36}$/i.test(orderId)) {
      return Response.json({ error: 'A valid order is required.' }, { status: 400 });
    }
    if (transferReference.length < 4 || transferReference.length > 120) {
      return Response.json({ error: 'Enter the transfer reference from your bank transfer (at least 4 characters).' }, { status: 400 });
    }

    const { data: checkout, error: checkoutError } = await supabase.rpc('get_bank_transfer_checkout', {
      p_order_id: orderId
    });
    if (checkoutError) return Response.json({ error: checkoutError.message }, { status: 400 });
    if (!checkout?.bank?.enabled) {
      return Response.json({ error: 'Bank transfer is not enabled for this store right now.' }, { status: 409 });
    }
    if (!checkout.bank.account_number || !checkout.bank.account_name) {
      return Response.json({ error: 'The administrator has not configured a bank transfer account yet.' }, { status: 503 });
    }
    if (['paid', 'refunded'].includes(checkout.payment_status) || checkout.payment_status === 'pending_verification') {
      return Response.json({ error: 'This order is already paid, refunded, or awaiting verification.' }, { status: 409 });
    }
    if (Number(checkout.amount) <= 0) {
      return Response.json({ error: 'The final amount is not ready yet. Wait for seller confirmation.' }, { status: 409 });
    }

    let receiptPath = '';
    if (receiptFile) {
      if (receiptFile.size > MAX_RECEIPT_BYTES) {
        return Response.json({ error: 'The receipt must be smaller than 3 MB.' }, { status: 400 });
      }
      if (!ALLOWED_TYPES.has(receiptFile.type)) {
        return Response.json({ error: 'Upload a JPG, PNG, WebP or PDF receipt.' }, { status: 400 });
      }
      const ext = receiptFile.type === 'application/pdf' ? 'pdf'
        : receiptFile.type === 'image/png' ? 'png'
          : receiptFile.type === 'image/webp' ? 'webp' : 'jpg';
      receiptPath = `${user.id}/${orderId}-${crypto.randomUUID()}.${ext}`;
      const service = createSupabaseServiceClient();
      if (!service) return Response.json({ error: 'Receipt storage is not configured.' }, { status: 503 });
      const bytes = new Uint8Array(await receiptFile.arrayBuffer());
      const { error: uploadError } = await service.storage
        .from('payment-receipts')
        .upload(receiptPath, bytes, { contentType: receiptFile.type, upsert: false });
      if (uploadError) {
        return Response.json({ error: `Could not upload the receipt: ${uploadError.message}` }, { status: 502 });
      }
    }

    const { data, error } = await supabase.rpc('submit_bank_transfer_payment', {
      p_order_id: orderId,
      p_transfer_reference: transferReference,
      p_receipt_path: receiptPath
    });
    if (error) return Response.json({ error: error.message }, { status: 400 });
    return Response.json({ submission: data });
  } catch (error) {
    console.error('[Harvest Basket] Bank transfer submission failed.', error.message);
    return Response.json({ error: error.message || 'Could not submit payment.' }, { status: 500 });
  }
}
