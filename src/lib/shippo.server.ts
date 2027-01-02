// Server-only: talks to Shippo with SHIPPO_API_KEY. Never import from browser code.

export class ShippoError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

/** The test key makes free sample labels that can't be mailed; the live key buys real postage. */
function apiKey(test: boolean) {
  const name = test ? 'SHIPPO_TEST_API_KEY' : 'SHIPPO_API_KEY';
  const key = process.env[name];
  if (!key) throw new ShippoError(`${name} is not configured`, 500);
  return key;
}

type Message = { text?: string; code?: string };

function messageText(body: unknown) {
  if (!body || typeof body !== 'object') return '';
  const b = body as { detail?: string; messages?: Message[] } & Record<string, unknown>;
  if (typeof b.detail === 'string') return b.detail;
  if (Array.isArray(b.messages) && b.messages.length) return b.messages.map(m => m.text).filter(Boolean).join(' ');
  // Field errors come back as { field: ["problem"] } or nested objects.
  const parts: string[] = [];
  const walk = (v: unknown, path: string) => {
    if (typeof v === 'string') parts.push(path ? `${path}: ${v}` : v);
    else if (Array.isArray(v)) v.forEach(x => walk(x, path));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, k);
  };
  walk(body, '');
  return parts.slice(0, 3).join(' ');
}

async function shippo<T>(test: boolean, method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const response = await fetch(`https://api.goshippo.com/${path}`, {
    method,
    headers: { Authorization: `ShippoToken ${apiKey(test)}`, 'Content-Type': 'application/json' },
    body: body === undefined ? null : JSON.stringify(body),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new ShippoError(messageText(json) || `Shippo request failed (${response.status})`, response.status);
  return json as T;
}

export type ShippoAddress = {
  name: string; company?: string; street1: string; street2?: string; city: string; state: string; zip: string;
  country: 'US'; phone?: string; email?: string; validate?: boolean;
};

export type ShippoParcel = { length: string; width: string; height: string; distance_unit: 'in'; weight: string; mass_unit: 'oz' };

export type Rate = {
  object_id: string; amount: string; currency: string; provider: string;
  servicelevel?: { token?: string; name?: string }; estimated_days?: number | null; duration_terms?: string | null;
};

export type Shipment = {
  object_id: string; status: string; rates: Rate[]; messages?: Message[];
  address_to?: { validation_results?: { is_valid?: boolean; messages?: Message[] } };
};

export function createShipment(test: boolean, from: ShippoAddress, to: ShippoAddress, parcel: ShippoParcel, metadata: string) {
  return shippo<Shipment>(test, 'POST', 'shipments/', { address_from: from, address_to: to, parcels: [parcel], async: false, metadata });
}

export type Transaction = {
  object_id: string; status: string; tracking_number?: string | null; tracking_url_provider?: string | null;
  label_url?: string | null; messages?: Message[]; test?: boolean;
};

export async function buyRate(test: boolean, rateId: string, metadata: string) {
  const tx = await shippo<Transaction>(test, 'POST', 'transactions/', { rate: rateId, label_file_type: 'PDF_4x6', async: false, metadata });
  if (tx.status !== 'SUCCESS' || !tx.label_url) {
    throw new ShippoError(messageText(tx) || `The label wasn’t created (${tx.status}).`, 422);
  }
  return tx;
}

export function getRate(test: boolean, id: string) {
  return shippo<Rate>(test, 'GET', `rates/${encodeURIComponent(id)}`);
}

/** Label links expire, so each print asks Shippo for a fresh one. */
export function getTransaction(test: boolean, id: string) {
  return shippo<Transaction>(test, 'GET', `transactions/${encodeURIComponent(id)}`);
}

export function refundLabel(test: boolean, transactionId: string) {
  return shippo<{ object_id: string; status: 'QUEUED' | 'PENDING' | 'SUCCESS' | 'ERROR' }>(test, 'POST', 'refunds/', { transaction: transactionId, async: false });
}
