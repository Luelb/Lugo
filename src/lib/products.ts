import { z } from 'zod';

export const ROASTS = [['medium', 'Medium roast'], ['dark', 'Dark roast']] as const;
export const FORMS = [['whole_bean', 'Whole roasted beans'], ['ground', 'Ground']] as const;
export const PRODUCT_IMAGE_BUCKET = 'product-images';

export const slugify = (name: string) =>
  name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

/** "12.5" or "$12.50" → 1250. Empty → null. Anything else → NaN (rejected by the schema). */
export function dollarsToCents(value: string): number | null {
  const clean = value.trim().replace(/^\$/, '');
  if (!clean) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return Number.NaN;
  return Math.round(Number(clean) * 100);
}

export const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export const formsLabel = (forms: readonly string[]) => {
  const labels = FORMS.filter(([key]) => forms.includes(key)).map(([, label]) => label);
  return labels.length ? `${labels.join(' or ')}.` : '';
};

export const productSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, 'Please enter a product name.').max(100, 'Please keep the name under 100 characters.'),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'The name needs at least one letter or number.').max(80),
  roast: z.enum(['medium', 'dark']),
  description: z.string().trim().max(1000, 'Please keep the description under 1,000 characters.'),
  forms: z.array(z.enum(['whole_bean', 'ground'])).min(1, 'Choose at least one form: whole beans or ground.'),
  size_grams: z.number({ message: 'Enter the bag size in grams, like 340.' }).int('Enter the bag size in whole grams, like 340.').min(1, 'Bag size must be at least 1 g.').max(10000, 'Bag size looks too large.').nullable(),
  price_cents: z.number({ message: 'Enter the price like 18 or 18.50.' }).int().min(0).max(100000, 'Price looks too high.').nullable(),
  image_url: z.union([z.literal(''), z.string().url('Enter a full image link starting with https://').startsWith('https://', 'Image links must start with https://').max(1000)]),
  is_active: z.boolean(),
});

export type ProductInput = z.infer<typeof productSchema>;
