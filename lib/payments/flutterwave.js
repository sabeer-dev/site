import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

const FLUTTERWAVE_BASE = 'https://api.flutterwave.com/v3';

export function flutterwaveSecretKey() {
  return (process.env.FLUTTERWAVE_SECRET_KEY || '').trim();
}

export function flutterwaveModeError() {
  const key = flutterwaveSecretKey();
  if (!key) return 'Flutterwave is not configured on the server. Add FLUTTERWAVE_SECRET_KEY in Vercel.';
  if (!key.startsWith('FLWSECK_TEST-') && process.env.FLUTTERWAVE_ALLOW_LIVE !== 'true') {
    return 'Live Flutterwave keys are blocked. Use a test key (FLWSECK_TEST-) first, then set FLUTTERWAVE_ALLOW_LIVE=true after testing.';
  }
  return '';
}

export function newFlutterwaveReference(orderNumber) {
  const clean = String(orderNumber || 'HB').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  return `HB-FLW-${clean}-${randomBytes(4).toString('hex').toUpperCase()}`;
}

function safeEqualStrings(expected, actual) {
  const left = Buffer.from(String(expected || ''), 'utf8');
  const right = Buffer.from(String(actual || ''), 'utf8');
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function verifyFlutterwaveSignature(rawBody, signature) {
  const hash = (process.env.FLUTTERWAVE_SECRET_HASH || '').trim();
  if (!hash || typeof rawBody !== 'string' || typeof signature !== 'string') return false;
  const expected = createHmac('sha256', hash).update(rawBody, 'utf8').digest('hex');
  const actual = signature.trim();
  if (!/^[0-9a-f]{64}$/i.test(actual)) return false;
  return safeEqualStrings(expected.toLowerCase(), actual.toLowerCase());
}

export function verifyFlutterwaveWebhook(rawBody, headers) {
  const hash = (process.env.FLUTTERWAVE_SECRET_HASH || '').trim();
  if (!hash || typeof rawBody !== 'string') return false;
  const secretHash = headers.get('verif-hash');
  if (secretHash && safeEqualStrings(hash, secretHash.trim())) return true;
  const hmacSignature = headers.get('flutterwave-signature');
  return Boolean(hmacSignature && verifyFlutterwaveSignature(rawBody, hmacSignature));
}

async function flutterwaveRequest(path, { method = 'GET', body } = {}) {
  const modeError = flutterwaveModeError();
  if (modeError) throw new Error(modeError);

  const response = await fetch(`${FLUTTERWAVE_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${flutterwaveSecretKey()}`,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store'
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Flutterwave returned an unreadable response (${response.status}).`);
  }

  if (!response.ok || payload?.status !== 'success') {
    throw new Error(payload?.message || `Flutterwave request failed (${response.status}).`);
  }
  return payload.data;
}

export async function initializeFlutterwavePayment({
  email,
  amountNaira,
  reference,
  callbackUrl,
  orderNumber,
  customerName,
  metadata = {}
}) {
  return flutterwaveRequest('/payments', {
    method: 'POST',
    body: {
      tx_ref: reference,
      amount: Number(amountNaira),
      currency: 'NGN',
      redirect_url: callbackUrl,
      payment_options: 'card,ussd,banktransfer,mobilemoneyng',
      customer: {
        email: String(email || '').trim(),
        name: String(customerName || 'Harvest Basket customer').trim().slice(0, 120)
      },
      customizations: {
        title: 'Harvest Basket',
        description: `Order ${orderNumber}`,
        logo: ''
      },
      meta: {
        ...metadata,
        order_number: orderNumber
      }
    }
  });
}

export async function verifyFlutterwaveTransaction(reference) {
  const params = new URLSearchParams({ tx_ref: String(reference || '').trim() });
  return flutterwaveRequest(`/transactions/verify_by_reference?${params.toString()}`);
}
