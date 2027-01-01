import { z } from 'zod';

export const MAX_QUANTITY = 20;
export const MAX_LINES = 20;

export const cartItemsSchema = z.array(z.object({
  variant_id: z.string().uuid(),
  quantity: z.number().int().min(1).max(MAX_QUANTITY),
})).max(MAX_LINES);

export const quoteInputSchema = z.object({
  items: cartItemsSchema,
  discount_code: z.string().trim().toUpperCase().max(40).default(''),
});

export type CartItem = z.infer<typeof cartItemsSchema>[number];

export const US_STATES = [
  ['AL', 'Alabama'], ['AK', 'Alaska'], ['AZ', 'Arizona'], ['AR', 'Arkansas'], ['CA', 'California'], ['CO', 'Colorado'], ['CT', 'Connecticut'],
  ['DE', 'Delaware'], ['DC', 'District of Columbia'], ['FL', 'Florida'], ['GA', 'Georgia'], ['HI', 'Hawaii'], ['ID', 'Idaho'], ['IL', 'Illinois'],
  ['IN', 'Indiana'], ['IA', 'Iowa'], ['KS', 'Kansas'], ['KY', 'Kentucky'], ['LA', 'Louisiana'], ['ME', 'Maine'], ['MD', 'Maryland'],
  ['MA', 'Massachusetts'], ['MI', 'Michigan'], ['MN', 'Minnesota'], ['MS', 'Mississippi'], ['MO', 'Missouri'], ['MT', 'Montana'], ['NE', 'Nebraska'],
  ['NV', 'Nevada'], ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'], ['NY', 'New York'], ['NC', 'North Carolina'],
  ['ND', 'North Dakota'], ['OH', 'Ohio'], ['OK', 'Oklahoma'], ['OR', 'Oregon'], ['PA', 'Pennsylvania'], ['RI', 'Rhode Island'],
  ['SC', 'South Carolina'], ['SD', 'South Dakota'], ['TN', 'Tennessee'], ['TX', 'Texas'], ['UT', 'Utah'], ['VT', 'Vermont'], ['VA', 'Virginia'],
  ['WA', 'Washington'], ['WV', 'West Virginia'], ['WI', 'Wisconsin'], ['WY', 'Wyoming'],
] as const;

const STATE_CODES = US_STATES.map(([code]) => code) as [string, ...string[]];

export const shippingDetailsSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(254),
  name: z.string().trim().min(1, 'Please enter your full name.').max(100, 'Please keep your name under 100 characters.'),
  phone: z.string().trim().max(30, 'Please keep the phone number under 30 characters.'),
  line1: z.string().trim().min(1, 'Please enter your street address.').max(120),
  line2: z.string().trim().max(120),
  city: z.string().trim().min(1, 'Please enter your city.').max(80),
  state: z.enum(STATE_CODES, { message: 'Please choose your state.' }),
  postal_code: z.string().trim().regex(/^\d{5}(-\d{4})?$/, 'Please enter a 5-digit ZIP code.'),
});

export type ShippingDetails = z.infer<typeof shippingDetailsSchema>;

export type DiscountRow = {
  code: string; kind: string; value: number; min_subtotal_cents: number;
  starts_at: string | null; expires_at: string | null; max_uses: number | null; times_used: number; is_active: boolean;
};

/** Whether a discount code applies to this subtotal right now, and how many cents it takes off. */
export function checkDiscount(d: DiscountRow | null, subtotalCents: number, now = new Date()): { ok: true; cents: number } | { ok: false; error: string } {
  if (!d || !d.is_active) return { ok: false, error: 'This code isn’t valid.' };
  if (d.starts_at && new Date(d.starts_at) > now) return { ok: false, error: 'This code isn’t active yet.' };
  if (d.expires_at && new Date(d.expires_at) <= now) return { ok: false, error: 'This code has expired.' };
  if (d.max_uses != null && d.times_used >= d.max_uses) return { ok: false, error: 'This code has been fully used.' };
  if (subtotalCents < d.min_subtotal_cents) return { ok: false, error: `This code needs an order of at least $${(d.min_subtotal_cents / 100).toFixed(2)}.` };
  const raw = d.kind === 'percent' ? Math.round((subtotalCents * d.value) / 100) : d.value;
  return { ok: true, cents: Math.min(raw, subtotalCents) };
}

export type ShippingSettings = { flat_shipping_cents: number; free_shipping_threshold_cents: number | null };

/** Order totals. Prices already include sales tax, so tax is 0. Free shipping uses the total after discount. */
export function computeTotals(subtotalCents: number, discountCents: number, settings: ShippingSettings) {
  const discount = Math.min(Math.max(discountCents, 0), subtotalCents);
  const afterDiscount = subtotalCents - discount;
  const threshold = settings.free_shipping_threshold_cents;
  const free = threshold != null && afterDiscount >= threshold;
  const shipping = subtotalCents === 0 || free ? 0 : settings.flat_shipping_cents;
  return {
    subtotal_cents: subtotalCents,
    discount_cents: discount,
    shipping_cents: shipping,
    tax_cents: 0,
    total_cents: afterDiscount + shipping,
    free_shipping_remaining_cents: threshold != null && !free ? threshold - afterDiscount : 0,
  };
}
