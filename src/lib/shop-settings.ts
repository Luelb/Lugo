import { z } from 'zod';

const text = (max: number, label: string) => z.string().trim().max(max, `Please keep ${label} under ${max} characters.`);

export const shopSettingsSchema = z.object({
  flat_shipping_cents: z.number({ message: 'Enter the shipping fee like 7.95.' }).int().min(0, 'Shipping can’t be negative.').max(10000, 'Shipping fee looks too high.'),
  free_shipping_threshold_cents: z.number({ message: 'Enter the free-shipping amount like 45, or leave it empty.' }).int().min(0).max(1000000).nullable(),
  ship_from_name: text(100, 'the name'),
  ship_from_line1: text(120, 'the address'),
  ship_from_line2: text(120, 'the address'),
  ship_from_city: text(80, 'the city'),
  ship_from_state: z.union([z.literal(''), z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, 'Use the two-letter state code, like VA.')]),
  ship_from_postal_code: z.union([z.literal(''), z.string().trim().regex(/^\d{5}(-\d{4})?$/, 'Enter a US ZIP code, like 22302.')]),
  ship_from_phone: text(30, 'the phone number'),
  shop_open: z.boolean(),
  announcement_text: text(160, 'the announcement'),
  announcement_active: z.boolean(),
}).refine(s => !s.announcement_active || s.announcement_text.length > 0, { message: 'Write the announcement text before turning it on.', path: ['announcement_text'] });

export type ShopSettingsInput = z.infer<typeof shopSettingsSchema>;
