/** Status values allowed by the database check constraints. */
export const WHOLESALE_STATUSES = ['new', 'contacted', 'closed'] as const;
export const CONTACT_STATUSES = ['new', 'replied', 'closed'] as const;

export type WholesaleStatus = (typeof WHOLESALE_STATUSES)[number];
export type ContactStatus = (typeof CONTACT_STATUSES)[number];

export const STATUS_LABELS: Record<WholesaleStatus | ContactStatus, string> = {
  new: 'New',
  contacted: 'Contacted',
  replied: 'Replied',
  closed: 'Closed',
};

export const ADMIN_SECTIONS = ['overview', 'orders', 'wholesale', 'messages', 'products', 'discounts', 'newsletter', 'settings'] as const;
export type AdminSection = (typeof ADMIN_SECTIONS)[number];

export const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

/** Opens the admin's email app with a short greeting ready to finish. */
export function replyLink(email: string, name: string, subject: string, opening: string) {
  const first = name.trim().split(/\s+/)[0] ?? '';
  const body = `Hi ${first},\n\n${opening}\n\n\n\nWarm regards,\nLugo Coffee`;
  return `mailto:${email.replace(/[?&#\s]/g, "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
