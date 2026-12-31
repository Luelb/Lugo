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
