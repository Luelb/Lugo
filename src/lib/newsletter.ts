import { z } from 'zod';

export const newsletterSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(254),
  trap: z.string().max(200).default(''),
});

const FORMULA_START = /^[=+\-@\t\r]/;
const cell = (value: string) => {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** Spreadsheet-safe CSV of subscribers (formula characters are neutralised). */
export function subscribersCsv(rows: { email: string; created_at: string }[]) {
  return ['email,subscribed_on', ...rows.map(r => `${cell(r.email)},${cell(r.created_at.slice(0, 10))}`)].join('\n');
}
