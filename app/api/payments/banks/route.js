import { listPaystackBanks, paystackModeError } from '../../../../lib/payments/paystack';

export const dynamic = 'force-dynamic';

const FALLBACK_BANKS = [
  { code: '058', name: 'GTBank' },
  { code: '011', name: 'First Bank of Nigeria' },
  { code: '057', name: 'Zenith Bank' },
  { code: '033', name: 'UBA' },
  { code: '044', name: 'Access Bank' },
  { code: '070', name: 'Fidelity Bank' },
  { code: '221', name: 'Stanbic IBTC Bank' },
  { code: '035', name: 'Wema Bank' },
  { code: '232', name: 'Sterling Bank' },
  { code: '032', name: 'Union Bank' },
  { code: '214', name: 'First City Monument Bank' },
  { code: '050', name: 'Ecobank' },
  { code: '076', name: 'Polaris Bank' },
  { code: '50211', name: 'Kuda Bank' },
  { code: '50515', name: 'Moniepoint MFB' },
  { code: '999992', name: 'OPay' },
  { code: '565', name: 'Providus Bank' },
  { code: '023', name: 'Citibank Nigeria' }
];

export async function GET() {
  const modeError = paystackModeError();
  if (modeError) return Response.json({ banks: FALLBACK_BANKS, warning: modeError });

  try {
    const banks = await listPaystackBanks();
    const cleaned = (banks || [])
      .filter((bank) => bank?.code && bank?.name)
      .map((bank) => ({ code: String(bank.code), name: String(bank.name) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return Response.json({ banks: cleaned.length ? cleaned : FALLBACK_BANKS });
  } catch (error) {
    return Response.json({ banks: FALLBACK_BANKS, warning: error.message });
  }
}
