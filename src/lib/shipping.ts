import { z } from 'zod';

/**
 * Estimated packed weights, in ounces. Coffee plus its bag, and the empty mailer.
 * Replace these with the weights from your kitchen scale once you have them.
 */
export const BAG_PACKED_OZ: Record<number, number> = { 250: 9.6, 340: 12.9 };
const OTHER_BAG_OZ = (grams: number) => grams / 28.35 + 1;
export const MAILER_OZ = 1.5;
/** The mailer's outside size in inches. */
export const MAILER_IN = { length: 10, width: 8, height: 3 };

/** USPS prices Ground Advantage by weight tier: 15.99 oz and under is the cheapest. */
export const ONE_POUND_OZ = 16;

type Bag = { size_grams: number; quantity: number };

export function estimateWeightOz(items: Bag[]) {
  const coffee = items.reduce((oz, i) => oz + (BAG_PACKED_OZ[i.size_grams] ?? OTHER_BAG_OZ(i.size_grams)) * i.quantity, 0);
  return Math.ceil((coffee + MAILER_OZ) * 10) / 10;
}

export type LabelRate = {
  rate_id: string; amount_cents: number; service: string; days: number | null; terms: string | null;
};

type ShippoRate = {
  object_id: string; amount: string; currency: string; provider: string;
  servicelevel?: { token?: string; name?: string }; servicelevel_token?: string; servicelevel_name?: string;
  estimated_days?: number | null; duration_terms?: string | null;
};

const token = (r: ShippoRate) => r.servicelevel?.token ?? r.servicelevel_token ?? '';
const cents = (amount: string) => Math.round(Number(amount) * 100);

/** USPS Ground Advantage when offered, otherwise the cheapest USPS rate in dollars. */
export function pickRate(rates: ShippoRate[]): LabelRate | null {
  const usps = rates.filter(r => r.provider.toUpperCase() === 'USPS' && r.currency.toUpperCase() === 'USD' && Number.isFinite(Number(r.amount)));
  if (!usps.length) return null;
  const chosen = usps.find(r => token(r) === 'usps_ground_advantage') ?? [...usps].sort((a, b) => Number(a.amount) - Number(b.amount))[0]!;
  return {
    rate_id: chosen.object_id, amount_cents: cents(chosen.amount),
    service: `USPS ${chosen.servicelevel?.name ?? chosen.servicelevel_name ?? 'Ground Advantage'}`.replace(/^USPS USPS/, 'USPS'),
    days: chosen.estimated_days ?? null, terms: chosen.duration_terms ?? null,
  };
}

/** What is saved in the order history when a label is bought, so it can be printed or voided later. */
export type LabelRecord = { tx: string; service: string; amount_cents: number; weight_oz: number; test: boolean };

export function parseLabelRecord(note: string | null | undefined): LabelRecord | null {
  if (!note) return null;
  try {
    const r = JSON.parse(note) as Partial<LabelRecord>;
    return typeof r.tx === 'string' && typeof r.amount_cents === 'number' ? r as LabelRecord : null;
  } catch { return null; }
}

/** The label that is still in use: the last one bought, unless it was voided after. */
export function currentLabel(events: { event: string; note: string | null; created_at: string }[]) {
  const sorted = [...events].sort((a, b) => a.created_at.localeCompare(b.created_at));
  let label: LabelRecord | null = null;
  for (const e of sorted) {
    if (e.event === 'label_bought') label = parseLabelRecord(e.note);
    if (e.event === 'label_voided') label = null;
  }
  return label;
}

export const labelQuoteSchema = z.object({
  id: z.string().uuid(),
  weight_oz: z.number().min(0.5, 'Weight must be at least 0.5 oz.').max(1120, 'That’s over the 70 lb USPS limit.'),
  /** A free sample label from Shippo's test account: nothing is charged, mailed or emailed. */
  test: z.boolean().default(false),
});
export const buyLabelSchema = labelQuoteSchema.extend({ rate_id: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/) });
export const orderIdSchema = z.object({ id: z.string().uuid() });
