import { z } from 'zod';
import { cartItemsSchema, shippingDetailsSchema } from './checkout';
import { formLabel, sizeLabel } from './products';

export const ORDER_STATUSES = ['pending', 'paid', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Not paid', paid: 'Paid · to pack', packed: 'Packed · to ship', shipped: 'Shipped',
  delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded',
};

/** The changes the admin may make from each status. Payment itself only ever comes from Stripe. */
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  pending: ['cancelled'],
  paid: ['packed', 'shipped', 'refunded'],
  packed: ['shipped', 'paid', 'refunded'],
  shipped: ['delivered', 'refunded'],
  delivered: ['refunded'],
  cancelled: [],
  refunded: [],
};

export function nextStatuses(status: string): OrderStatus[] {
  return NEXT[status as OrderStatus] ?? [];
}

export const startCheckoutSchema = z.object({
  items: cartItemsSchema.min(1),
  discount_code: z.string().trim().toUpperCase().max(40).default(''),
  details: shippingDetailsSchema,
  idempotency_key: z.string().uuid(),
});

export const sessionIdSchema = z.object({ session_id: z.string().regex(/^cs_[A-Za-z0-9_]{10,250}$/) });

export const orderStatusSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['paid', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded']),
  carrier: z.string().trim().max(40).default(''),
  tracking_number: z.string().trim().max(60).default(''),
  restore_stock: z.boolean().default(false),
});

export const orderNotesSchema = z.object({ id: z.string().uuid(), notes: z.string().max(2000) });

/** Stripe's smallest card charge is 50 cents. */
export const MIN_CHARGE_CENTS = 50;

/** Where customer replies to order emails go. */
export const SUPPORT_EMAIL = 'support@lugocoffee.com';

const SITE = 'https://lugocoffee.com';
/** Where Stripe sends the customer back to: this site's own address, never one a request makes up. */
export function returnOrigin(origin: string | null | undefined) {
  if (!origin) return SITE;
  return /^https:\/\/(www\.)?lugocoffee\.com$/.test(origin) || /^https:\/\/[a-z0-9-]+\.lovable\.app$/.test(origin) || /^http:\/\/localhost:\d{2,5}$/.test(origin) ? origin : SITE;
}

export function trackingUrl(carrier: string, number: string) {
  if (!number) return null;
  const n = encodeURIComponent(number.replace(/\s+/g, ''));
  const c = carrier.toLowerCase();
  if (c === 'usps') return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${n}`;
  if (c === 'ups') return `https://www.ups.com/track?tracknum=${n}`;
  if (c === 'fedex') return `https://www.fedex.com/fedextrack/?trknbr=${n}`;
  return null;
}

export type OrderLine = { product_name: string; size_grams: number; form: string; quantity: number; line_total_cents: number };

export function lineText(l: OrderLine) {
  return `${l.quantity} × ${l.product_name}, ${sizeLabel(l.size_grams)}, ${formLabel(l.form)}`;
}

/** What the card statement's Stripe page shows under the order name. */
export function orderDescription(lines: OrderLine[], shippingCents: number, discountCents: number) {
  const parts = lines.map(lineText);
  if (discountCents > 0) parts.push(`Discount −$${(discountCents / 100).toFixed(2)}`);
  parts.push(shippingCents === 0 ? 'Free shipping' : `Shipping $${(shippingCents / 100).toFixed(2)}`);
  return parts.join(' · ').slice(0, 500);
}
