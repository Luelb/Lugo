import { useServerFn } from '@tanstack/react-start';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getAdminInbox, getAdminOverview } from '@/lib/admin.functions';

export const KEYS = {
  overview: ['admin-overview'],
  orders: ['admin-orders'],
  inbox: ['admin-inbox'],
  products: ['admin-products'],
  discounts: ['admin-discounts'],
  subscribers: ['admin-subscribers'],
  settings: ['admin-settings'],
} as const;

export function useOverview() {
  const load = useServerFn(getAdminOverview);
  return useQuery({ queryKey: KEYS.overview, queryFn: () => load(), refetchInterval: 60_000 });
}

export function useInbox() {
  const load = useServerFn(getAdminInbox);
  return useQuery({ queryKey: KEYS.inbox, queryFn: () => load() });
}

/** Refreshes a section's list and the side-menu counts after a change. */
export function useRefresh() {
  const client = useQueryClient();
  return (key: readonly string[]) => Promise.all([client.invalidateQueries({ queryKey: key }), client.invalidateQueries({ queryKey: KEYS.overview })]);
}
