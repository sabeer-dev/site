import { createSupabaseServerClient } from '../../../../lib/supabase/server';
import {
  createPaystackSubaccount,
  listPaystackBanks,
  paystackModeError,
  resolvePaystackAccount
} from '../../../../lib/payments/paystack';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return Response.json({ error: 'Please sign in.' }, { status: 401 });

  const { data, error } = await supabase.rpc('seller_get_bank_account');
  if (error) return Response.json({ error: error.message || 'Could not load bank details.' }, { status: 403 });

  return Response.json({ bank: data || {} });
}

export async function POST(request) {
  try {
    const modeError = paystackModeError();
    if (modeError) return Response.json({ error: modeError }, { status: 503 });

    const supabase = await createSupabaseServerClient();
    if (!supabase) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) return Response.json({ error: 'Please sign in.' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const bankCode = String(body?.bank_code || '').trim();
    const accountNumber = String(body?.account_number || '').trim();
    if (!bankCode || !/^[0-9]{10}$/.test(accountNumber)) {
      return Response.json({ error: 'Select a bank and enter a valid 10-digit account number.' }, { status: 400 });
    }

    const resolved = await resolvePaystackAccount(bankCode, accountNumber);
    const accountName = String(resolved?.account_name || '').trim().toUpperCase();
    if (!accountName) return Response.json({ error: 'Paystack could not verify this account number.' }, { status: 400 });

    const { data: profile, error: profileError } = await supabase
      .from('seller_profiles')
      .select('business_name, email')
      .eq('user_id', user.id)
      .maybeSingle();
    if (profileError || !profile) {
      return Response.json({ error: 'Complete your seller store profile first.' }, { status: 400 });
    }

    const { data: bankList } = await supabase.rpc('seller_get_bank_account');
    let subaccountCode = bankList?.paystack_subaccount_code || '';

    if (!subaccountCode) {
      const subaccount = await createPaystackSubaccount({
        accountNumber,
        bankCode,
        accountName,
        businessName: profile.business_name,
        email: profile.email || user.email,
        percentageCharge: 0
      });
      subaccountCode = String(subaccount?.subaccount_code || '').trim();
      if (!subaccountCode) {
        return Response.json({ error: 'Paystack did not return a subaccount code.' }, { status: 502 });
      }
    }

    let bankName = bankCode;
    try {
      const banks = await listPaystackBanks();
      const match = (banks || []).find((entry) => String(entry.code) === bankCode);
      if (match?.name) bankName = match.name;
    } catch {
      bankName = bankCode;
    }

    const { data, error } = await supabase.rpc('seller_update_bank_account', {
      p_bank_code: bankCode,
      p_bank_name: bankName,
      p_account_number: accountNumber,
      p_account_name: accountName,
      p_paystack_subaccount_code: subaccountCode
    });
    if (error) throw error;

    return Response.json({ status: 'ok', bank: data });
  } catch (error) {
    console.error('[Harvest Basket] Seller bank setup failed.', error.message);
    return Response.json({ error: error.message || 'Could not save seller bank details.' }, { status: 502 });
  }
}
