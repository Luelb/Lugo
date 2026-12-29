import { z } from 'zod';

export const contactSchema = z.object({
  name: z.string().trim().min(1, 'Please enter your name.').max(100, 'Please keep your name under 100 characters.'),
  email: z.string().trim().email('Please enter a valid email address.').max(254),
  message: z.string().trim().min(1, 'Please enter a message.').max(3000, 'Please keep your message under 3,000 characters.'),
  trap: z.string().max(200).default(''),
});

export type ContactInput = z.infer<typeof contactSchema>;
export type ContactResult =
  | { ok: false }
  | { ok: true; confirmation: 'sent' | 'unavailable' | 'suppressed' | 'skipped' };