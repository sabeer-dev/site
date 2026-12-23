import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

const PAYSTACK_BASE = 'https://api.paystack.co';

export function paystackSecretKey() {
  return (process.env.PAYSTACK_SECRET_KEY || '').trim();
}

export function isPaystackConfigured() {
  return Boolean(paystackSecretKey());
}

export function isPaystackTestMode() {
  return paystackSecretKey().startsWith('sk_test_');
}

export function paystackModeError() {
  const key = paystackSecretKey();
  if (!key) return 'Paystack is not configured on the server. Add PAYSTACK_SECRET_KEY in Vercel.';
  if (!key.startsWith('sk_test_') && process.env.PAYSTACK_ALLOW_LIVE !== 'true') {
    return 'Live Paystack keys are blocked. Use a test key (sk_test_) first, then set PAYSTACK_ALLOW_LIVE=true after testing.';
  }
  return '';
}

export function newPaymentReference(orderNumber) {
  const clean = String(orderNumber || 'HB').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  return `${clean}-${randomBytes(4).toString('hex').toUpperCase()}`;
}

export async function paystackRequest(path, { method = 'GET', body } = {}) {
  const modeError = paystackModeError();
  if (modeError) throw new Error(modeError);

  const response = await fetch(`${PAYSTACK_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${paystackSecretKey()}`,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store'
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Paystack returned an unreadable response (${response.status}).`);
  }

  if (!response.ok || !payload?.status) {
    throw new Error(payload?.message || `Paystack request failed (${response.status}).`);
  }
  return payload.data;
}

export function verifyPaystackSignature(rawBody, signature) {
  const secret = paystackSecretKey();
  if (!secret || !signature || typeof rawBody !== 'string') return false;
  const expected = createHmac('sha512', secret).update(rawBody, 'utf8').digest('hex');
  const provided = String(signature);
  if (expected.length !== provided.length) return false;
  return timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(provided, 'hex'));
}

export async function resolvePaystackAccount(bankCode, accountNumber) {
  const params = new URLSearchParams({
    bank_code: String(bankCode).trim(),
    account_number: String(accountNumber).trim()
  });
  return paystackRequest(`/bank/resolve?${params.toString()}`);
}

export async function listPaystackBanks() {
  return paystackRequest('/bank?perPage=100');
}

export async function createPaystackSubaccount({
  accountNumber,
  bankCode,
  accountName,
  businessName,
  email,
  percentageCharge = 0
}) {
  return paystackRequest('/subaccount', {
    method: 'POST',
    body: {
      account_number: String(accountNumber).trim(),
      bank_code: String(bankCode).trim(),
      account_name: String(accountName).trim().toUpperCase(),
      business_name: String(businessName).trim(),
      settlement_bank: String(bankCode).trim(),
      percentage_charge: Number(percentageCharge) || 0,
      primary_contact_email: String(email || '').trim()
    }
  });
}

export async function createFlatPaymentSplit({ name, subaccounts }) {
  return paystackRequest('/split', {
    method: 'POST',
    body: {
      type: 'flat',
      currency: 'NGN',
      name: String(name).slice(0, 100),
      subaccounts: subaccounts.map((entry) => ({
        subaccount: entry.subaccount,
        flat_amount: entry.amount
      }))
    }
  });
}

export async function initializePaystackTransaction({
  email,
  amount,
  reference,
  callbackUrl,
  splitCode,
  metadata
}) {
  return paystackRequest('/transaction/initialize', {
    method: 'POST',
    body: {
      email,
      amount: Math.round(Number(amount)),
      currency: 'NGN',
      reference,
      callback_url: callbackUrl,
      ...(splitCode ? { split_code: splitCode } : {}),
      metadata
    }
  });
}

export async function verifyPaystackTransaction(reference) {
  return paystackRequest(`/transaction/verify/${encodeURIComponent(reference)}`);
}

export async function refundPaystackTransaction({ reference, amount, reason }) {
  return paystackRequest('/refund', {
    method: 'POST',
    body: {
      transaction: reference,
      ...(amount ? { amount: Math.round(Number(amount)) } : {}),
      reason: String(reason || '').slice(0, 200) || 'Order cancelled by Harvest Basket'
    }
  });
}
