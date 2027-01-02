// Server-only: buys, prints and voids USPS labels through Shippo. Callers check the admin role first.
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { sendShippedEmail } from './orders.server';
import { trackingUrl } from './orders';
import { MAILER_IN, currentLabel, pickRate, type LabelRate, type LabelRecord } from './shipping';
import { ShippoError, buyRate, createShipment, getRate, getTransaction, refundLabel, type ShippoAddress } from './shippo.server';

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });
const reason = (e: unknown, fallback: string) => !(e instanceof ShippoError) ? fallback
  : e.status === 500 ? `Shippo isn’t connected: ${e.message}. Check the secret in Lovable.` : `${fallback} Shippo says: ${e.message}`;

async function loadOrder(id: string) {
  const { data } = await supabaseAdmin.from('orders')
    .select('*, order_events(event, note, created_at)').eq('id', id).maybeSingle();
  return data;
}

async function shipFrom(): Promise<ShippoAddress | null> {
  const { data: s } = await supabaseAdmin.from('shop_settings').select('*').eq('id', true).maybeSingle();
  if (!s?.ship_from_line1 || !s.ship_from_city || !s.ship_from_state || !s.ship_from_postal_code) return null;
  return {
    name: s.ship_from_name || 'Lugo Coffee', company: s.ship_from_name || 'Lugo Coffee', street1: s.ship_from_line1,
    ...(s.ship_from_line2 ? { street2: s.ship_from_line2 } : {}), city: s.ship_from_city, state: s.ship_from_state,
    zip: s.ship_from_postal_code, country: 'US', ...(s.ship_from_phone ? { phone: s.ship_from_phone } : {}),
  };
}

type OrderRow = NonNullable<Awaited<ReturnType<typeof loadOrder>>>;

function shipTo(o: OrderRow): ShippoAddress {
  return {
    name: o.customer_name || 'Customer', street1: o.ship_line1 ?? '', ...(o.ship_line2 ? { street2: o.ship_line2 } : {}),
    city: o.ship_city ?? '', state: o.ship_state ?? '', zip: o.ship_postal_code ?? '', country: 'US',
    email: o.customer_email, ...(o.customer_phone ? { phone: o.customer_phone } : {}), validate: true,
  };
}

const parcel = (weightOz: number) => ({
  length: String(MAILER_IN.length), width: String(MAILER_IN.width), height: String(MAILER_IN.height), distance_unit: 'in' as const,
  weight: weightOz.toFixed(1), mass_unit: 'oz' as const,
});

export type LabelQuote = { ok: true; rate: LabelRate; test: boolean; address_warning: string | null } | Fail;

/** Asks Shippo for today's USPS price for this order at this weight. Buys nothing. */
export async function quoteLabel(id: string, weightOz: number, test: boolean): Promise<LabelQuote> {
  const order = await loadOrder(id);
  if (!order) return fail('Order not found.');
  if (order.status !== 'paid' && order.status !== 'packed') return fail('Labels are bought for paid orders that haven’t shipped.');
  if (currentLabel(order.order_events)) return fail('This order already has a label.');
  const from = await shipFrom();
  if (!from) return fail('Add your ship-from address in Settings first.');
  try {
    const shipment = await createShipment(test, from, shipTo(order), parcel(weightOz), `Order #${order.order_number}`);
    const rate = pickRate(shipment.rates ?? []);
    if (!rate) {
      const why = (shipment.messages ?? []).map(m => m.text).filter(Boolean).join(' ');
      return fail(`USPS didn’t return a price for this address.${why ? ` Shippo says: ${why}` : ''}`);
    }
    const v = shipment.address_to?.validation_results;
    const address_warning = v && v.is_valid === false
      ? `USPS couldn’t confirm this address${v.messages?.length ? `: ${v.messages.map(m => m.text).join(' ')}` : '.'} Check it with the customer before buying.`
      : null;
    return { ok: true, rate, test, address_warning };
  } catch (e) {
    return fail(reason(e, 'Couldn’t get a label price.'));
  }
}

async function labelRecord(test: boolean, tx: string, rateId: string, weightOz: number): Promise<LabelRecord> {
  // The price comes from Shippo's own rate, kept with the label for the history.
  const rate = await getRate(test, rateId).then(r => pickRate([r])).catch(() => null);
  return { tx, service: rate?.service ?? 'USPS', amount_cents: rate?.amount_cents ?? 0, weight_oz: weightOz, test };
}

export type BuyResult = { ok: true; label_url: string; test: boolean } | Fail;

/**
 * Buys the label, marks the order shipped with its tracking number and emails the customer.
 * A test label only opens the sample PDF: the order, the customer and your card are left alone.
 */
export async function buyLabel(id: string, rateId: string, weightOz: number, test: boolean, actorId: string): Promise<BuyResult> {
  const order = await loadOrder(id);
  if (!order) return fail('Order not found.');
  if (currentLabel(order.order_events)) return fail('This order already has a label.');
  if (test) {
    try {
      const tx = await buyRate(true, rateId, `Test · order #${order.order_number}`);
      await supabaseAdmin.from('order_events').insert({ order_id: id, event: 'label_test', note: JSON.stringify(await labelRecord(true, tx.object_id, rateId, weightOz)), actor_id: actorId });
      return { ok: true, label_url: tx.label_url as string, test: true };
    } catch (e) {
      return fail(reason(e, 'The test label wasn’t made.'));
    }
  }
  // Claim the order first, so a second click or a second tab can never buy two labels.
  const claim = await supabaseAdmin.from('orders').update({ carrier: 'USPS' })
    .eq('id', id).in('status', ['paid', 'packed']).is('carrier', null).select('id');
  if (claim.error || !claim.data?.length) return fail('A label is already being bought for this order, or it has shipped. Refresh the page.');
  let tx;
  try {
    tx = await buyRate(false, rateId, `Order #${order.order_number}`);
  } catch (e) {
    await supabaseAdmin.from('orders').update({ carrier: null }).eq('id', id).eq('status', order.status);
    return fail(reason(e, 'The label wasn’t bought, and you weren’t charged for one.'));
  }
  const number = tx.tracking_number ?? null;
  await supabaseAdmin.from('order_events').insert({ order_id: id, event: 'label_bought', note: JSON.stringify(await labelRecord(false, tx.object_id, rateId, weightOz)), actor_id: actorId });
  const shipped = await supabaseAdmin.from('orders').update({
    status: 'shipped', shipped_at: new Date().toISOString(), carrier: 'USPS', tracking_number: number,
    tracking_url: number ? trackingUrl('USPS', number) : tx.tracking_url_provider ?? null,
  }).eq('id', id).select('id');
  if (shipped.error || !shipped.data?.length) return fail('The label was bought, but the order couldn’t be marked shipped. Refresh and mark it shipped by hand.');
  await supabaseAdmin.from('order_events').insert({ order_id: id, event: 'shipped', note: number ? `USPS ${number}` : null, actor_id: actorId });
  await sendShippedEmail(id);
  return { ok: true, label_url: tx.label_url as string, test: false };
}

/** A fresh link to the label PDF (Shippo's links expire). */
export async function labelLink(id: string) {
  const order = await loadOrder(id);
  const label = order && currentLabel(order.order_events);
  if (!label) return fail('This order has no label.');
  try {
    const tx = await getTransaction(label.test, label.tx);
    return tx.label_url ? { ok: true as const, label_url: tx.label_url } : fail('Shippo didn’t return the label file.');
  } catch (e) {
    return fail(reason(e, 'Couldn’t open the label.'));
  }
}

/** Asks Shippo to refund an unused label and puts the order back to packed. */
export async function voidLabel(id: string, actorId: string) {
  const order = await loadOrder(id);
  const label = order && currentLabel(order.order_events);
  if (!order || !label) return fail('This order has no label to void.');
  if (order.status !== 'shipped') return fail('Only a label on a shipped order that hasn’t been delivered can be voided.');
  try {
    const refund = await refundLabel(label.test, label.tx);
    if (refund.status === 'ERROR') return fail('Shippo refused to void this label. It may already be scanned by USPS.');
  } catch (e) {
    return fail(reason(e, 'The label wasn’t voided.'));
  }
  await supabaseAdmin.from('order_events').insert({ order_id: id, event: 'label_voided', note: 'Refund requested from Shippo', actor_id: actorId });
  await supabaseAdmin.from('orders').update({ status: 'packed', shipped_at: null, carrier: null, tracking_number: null, tracking_url: null, packed_at: order.packed_at ?? new Date().toISOString() })
    .eq('id', id).eq('status', 'shipped');
  return { ok: true as const };
}
