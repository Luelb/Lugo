import { z } from 'zod';

export const DISCOUNT_KINDS = ['percent', 'amount'] as const;
export type DiscountKind = (typeof DISCOUNT_KINDS)[number];

const isoOrNull = z.string().datetime({ offset: true }).nullable();

export const discountSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().toUpperCase()
    .min(3, 'Codes need at least 3 characters.').max(30, 'Keep codes under 30 characters.')
    .regex(/^[A-Z0-9-]+$/, 'Use only letters, numbers and dashes.'),
  kind: z.enum(DISCOUNT_KINDS),
  value: z.number({ message: 'Enter the discount amount.' }).int().positive('The discount must be more than 0.'),
  min_subtotal_cents: z.number().int().min(0).max(1_000_000),
  starts_at: isoOrNull,
  expires_at: isoOrNull,
  max_uses: z.number().int().positive('Use limit must be at least 1.').max(1_000_000).nullable(),
  is_active: z.boolean(),
})
  .refine(d => d.kind !== 'percent' || d.value <= 100, { message: 'A percent discount can’t be more than 100%.', path: ['value'] })
  .refine(d => d.kind !== 'amount' || d.value <= 100_000, { message: 'That discount looks too high.', path: ['value'] })
  .refine(d => !d.starts_at || !d.expires_at || new Date(d.expires_at) > new Date(d.starts_at), { message: 'The end date must be after the start date.', path: ['expires_at'] });

export type DiscountInput = z.infer<typeof discountSchema>;

type Row = {
  kind: string; value: number; min_subtotal_cents: number; starts_at: string | null; expires_at: string | null;
  max_uses: number | null; times_used: number; is_active: boolean;
};

const money = (cents: number) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** "15% off" or "$5 off". */
export function discountAmount(d: Pick<Row, 'kind' | 'value'>) {
  return d.kind === 'percent' ? `${d.value}% off` : `${money(d.value)} off`;
}

/** One line with the rules, like "15% off · orders of $30+ · ends Jan 31, 2027". */
export function describeDiscount(d: Row) {
  const parts = [discountAmount(d)];
  if (d.min_subtotal_cents > 0) parts.push(`orders of ${money(d.min_subtotal_cents)}+`);
  if (d.starts_at && new Date(d.starts_at) > new Date()) parts.push(`starts ${day.format(new Date(d.starts_at))}`);
  if (d.expires_at) parts.push(`ends ${day.format(new Date(d.expires_at))}`);
  return parts.join(' · ');
}

export type DiscountStatus = 'active' | 'off' | 'scheduled' | 'expired' | 'used_up';

export const DISCOUNT_STATUS_LABELS: Record<DiscountStatus, string> = {
  active: 'Active', off: 'Off', scheduled: 'Scheduled', expired: 'Ended', used_up: 'Used up',
};

/** Matches the rules checkout uses, so the admin sees whether a code works right now. */
export function discountStatus(d: Row, now = new Date()): DiscountStatus {
  if (!d.is_active) return 'off';
  if (d.expires_at && new Date(d.expires_at) <= now) return 'expired';
  if (d.max_uses != null && d.times_used >= d.max_uses) return 'used_up';
  if (d.starts_at && new Date(d.starts_at) > now) return 'scheduled';
  return 'active';
}

/** A code that's easy to read aloud: no 0/O or 1/I. */
export function randomCode(prefix = 'LUGO', random: () => number = Math.random) {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let tail = '';
  for (let i = 0; i < 5; i++) tail += letters[Math.floor(random() * letters.length)];
  return `${prefix}-${tail}`;
}

/** The start of a calendar day, or its last second, in the admin's own time zone. */
export function dayToIso(value: string, end: boolean) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const date = end ? new Date(+m[1]!, +m[2]! - 1, +m[3]!, 23, 59, 59) : new Date(+m[1]!, +m[2]! - 1, +m[3]!, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function isoToDay(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
