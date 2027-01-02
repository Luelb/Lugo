// Server-only: talks to Stripe's API with STRIPE_SECRET_KEY. Never import from browser code.

type Params = Record<string, unknown>;

/** Turns nested objects and arrays into Stripe's form encoding, e.g. line_items[0][price_data][currency]=usd. */
export function stripeForm(params: Params, prefix = '', out = new URLSearchParams()) {
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    const name = prefix ? `${prefix}[${key}]` : key;
    if (Array.isArray(value)) value.forEach((v, i) => typeof v === 'object' && v !== null ? stripeForm(v as Params, `${name}[${i}]`, out) : out.append(`${name}[${i}]`, String(v)));
    else if (typeof value === 'object') stripeForm(value as Params, name, out);
    else out.append(name, String(value));
  }
  return out;
}

export class StripeError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) { super(message); }
}

async function stripe<T>(method: 'GET' | 'POST', path: string, params?: Params, idempotencyKey?: string): Promise<T> {
  const key = process.env['STRIPE_SECRET_KEY'];
  if (!key) throw new StripeError('STRIPE_SECRET_KEY is not configured', 500);
  const headers: Record<string, string> = { Authorization: `Bearer ${key}` };
  if (method === 'POST') headers['Content-Type'] = 'application/x-www-form-urlencoded';
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method, headers, body: method === 'POST' && params ? stripeForm(params).toString() : null,
  });
  const body = await response.json().catch(() => ({})) as { error?: { message?: string; code?: string } };
  if (!response.ok) throw new StripeError(body.error?.message ?? `Stripe request failed (${response.status})`, response.status, body.error?.code);
  return body as T;
}

export type CheckoutSession = {
  id: string; url: string | null; status: 'open' | 'complete' | 'expired' | null;
  payment_status: 'paid' | 'unpaid' | 'no_payment_required'; amount_total: number | null; currency: string | null;
  payment_intent: string | null; metadata: Record<string, string> | null; client_reference_id: string | null;
};

export const createCheckoutSession = (params: Params, idempotencyKey: string) =>
  stripe<CheckoutSession>('POST', 'checkout/sessions', params, idempotencyKey);

export const getCheckoutSession = (id: string) =>
  stripe<CheckoutSession>('GET', `checkout/sessions/${encodeURIComponent(id)}`);
