import { createSupabaseServerClient } from '../../../../lib/supabase/server';
import { paystackModeError, resolvePaystackAccount } from '../../../../lib/payments/paystack';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return Response.json({ error: 'Please sign in.' }, { status: 401 });

  const { data: admin } = await supabase
    .from('admin_users')
    .select('email')
    .eq('email', user.email)
    .maybeSingle();
  if (!admin) return Response.json({ error: 'Only an administrator can view payment settings.' }, { status: 403 });

  const { data, error } = await supabase.rpc('admin_get_payment_settings');
  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ settings: data || {} });
}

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
    if (!admin) return Response.json({ error: 'Only an administrator can change payment settings.' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const customerServiceFee = Number(body?.customer_service_fee);
    const sellerCommissionPercent = Number(body?.seller_commission_percent);
    const bankCode = String(body?.company_bank_code || '').trim();
    const accountNumber = String(body?.company_account_number || '').trim();
    const accountName = String(body?.company_account_name || '').trim();

    if (!Number.isInteger(customerServiceFee) || customerServiceFee < 0 || customerServiceFee > 1000000
      || !Number.isFinite(sellerCommissionPercent) || sellerCommissionPercent < 0 || sellerCommissionPercent > 50
      || !bankCode || !/^[0-9]{10}$/.test(accountNumber)) {
      return Response.json({ error: 'Check the fee values and company bank account number.' }, { status: 400 });
    }

    let verifiedName = accountName.toUpperCase();
    if (!paystackModeError()) {
      const resolved = await resolvePaystackAccount(bankCode, accountNumber);
      const paystackName = String(resolved?.account_name || '').trim().toUpperCase();
      if (!paystackName) return Response.json({ error: 'Paystack could not verify this bank account.' }, { status: 400 });
      if (paystackName !== verifiedName) {
        return Response.json({
          error: `Verified account name is "${paystackName}". Confirm it before saving.`
        }, { status: 400 });
      }
      verifiedName = paystackName;
    }

    const { data, error } = await supabase.rpc('admin_update_payment_settings', {
      p_customer_service_fee: customerServiceFee,
      p_seller_commission_percent: sellerCommissionPercent,
      p_company_bank_code: bankCode,
      p_company_account_number: accountNumber,
      p_company_account_name: verifiedName,
      p_paystack_subaccount_code: String(body?.paystack_subaccount_code || '').trim()
    });
    if (error) throw error;

    if (body?.bank_transfer_enabled !== undefined || body?.bank_transfer_instructions !== undefined) {
      const { error: transferError } = await supabase.rpc('admin_update_bank_transfer_settings', {
        p_enabled: body.bank_transfer_enabled !== false,
        p_instructions: String(body.bank_transfer_instructions || ''),
        p_bank_name: String(body.company_bank_name || '')
      });
      if (transferError) throw transferError;
    }

    if (body?.cod_enabled !== undefined || body?.cod_instructions !== undefined) {
      const { error: codError } = await supabase.rpc('admin_update_payment_options', {
        p_cod_enabled: body.cod_enabled === true,
        p_cod_instructions: String(body.cod_instructions || '')
      });
      if (codError) throw codError;
    }

    if (body?.payment_phone !== undefined || body?.whatsapp_number !== undefined) {
      const { error: contactError } = await supabase.rpc('admin_update_payment_contacts', {
        p_payment_phone: String(body.payment_phone || '').trim(),
        p_whatsapp_number: String(body.whatsapp_number || '').trim()
      });
      if (contactError) throw contactError;
    }

    const refreshed = await supabase.rpc('admin_get_payment_settings');
    return Response.json({ status: 'ok', settings: refreshed.error ? data : refreshed.data });
  } catch (error) {
    console.error('[Harvest Basket] Admin payment settings update failed.', error.message);
    return Response.json({ error: error.message || 'Could not save payment settings.' }, { status: 502 });
  }
}
