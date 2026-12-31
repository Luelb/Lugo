import { z } from 'zod';

/** Weekly volume choices; keys match the wholesale_inquiries check constraint. */
export const WEEKLY_VOLUMES = [
  ['under_10_lb', 'Under 10 lb a week'],
  ['10_30_lb', '10–30 lb a week'],
  ['30_plus_lb', 'More than 30 lb a week'],
  ['not_sure', 'Not sure yet'],
] as const;

export const weeklyVolumeLabel = (value: string | null) => WEEKLY_VOLUMES.find(([key]) => key === value)?.[1] ?? 'Volume not given';

export const wholesaleSchema = z.object({
  name: z.string().trim().min(1, 'Please enter your name.').max(100, 'Please keep your name under 100 characters.'),
  business_name: z.string().trim().min(1, 'Please enter your business name.').max(150, 'Please keep the business name under 150 characters.'),
  email: z.string().trim().email('Please enter a valid email address.').max(254),
  location: z.string().trim().max(120, 'Please keep the location under 120 characters.').default(''),
  weekly_volume: z.enum(['under_10_lb', '10_30_lb', '30_plus_lb', 'not_sure'], { message: 'Please choose roughly how much coffee you use.' }),
  message: z.string().trim().max(3000, 'Please keep your message under 3,000 characters.').default(''),
  trap: z.string().max(200).default(''),
});

export type WholesaleInput = z.infer<typeof wholesaleSchema>;
