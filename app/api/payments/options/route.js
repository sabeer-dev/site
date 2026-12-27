import { createSupabaseServiceClient } from '../../../../lib/supabase/service';
import { isPaystackConfigured } from '../../../../lib/payments/paystack';
import { flutterwaveSecretKey } from '../../../../lib/payments/flutterwave';

export const dynamic = 'force-dynamic';

export async function GET() {
  const service = createSupabaseServiceClient();
  const { data: settings } = service
    ? await service.from('payment_settings').select('cod_enabled, cod_instructions, bank_transfer_enabled').eq('id', true).maybeSingle()
    : { data: null };

  return Response.json({
    paystack_enabled: isPaystackConfigured(),
    flutterwave_enabled: Boolean(flutterwaveSecretKey()),
    cod_enabled: Boolean(settings?.cod_enabled),
    cod_instructions: String(settings?.cod_instructions || ''),
    bank_transfer_enabled: settings?.bank_transfer_enabled !== false
  });
}
