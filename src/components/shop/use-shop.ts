import { useEffect, useState } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { getAdminAccess } from '@/lib/admin.functions';
import { getCartQuote } from '@/lib/checkout.functions';
import type { CartItem } from '@/lib/checkout';

const root = getRouteApi('__root__');

/**
 * Whether this visitor can add to the bag and check out: everyone once the shop is open,
 * and the signed-in admin beforehand (a preview, so the flow can be tried while closed).
 */
export function useShopAccess() {
  const settings = root.useLoaderData();
  const [hasSession, setHasSession] = useState(false);
  useEffect(() => { supabase.auth.getSession().then(({ data }) => setHasSession(!!data.session)); }, []);
  const check = useServerFn(getAdminAccess);
  const admin = useQuery({ queryKey: ['shop-admin-preview'], queryFn: () => check(), enabled: hasSession && !settings?.shop_open, staleTime: 5 * 60_000, retry: false });
  const open = !!settings?.shop_open;
  const preview = !open && admin.data?.isAdmin === true;
  return { open, preview, canBuy: open || preview, settings };
}

export function useQuote(items: CartItem[], discountCode = '') {
  const quote = useServerFn(getCartQuote);
  return useQuery({
    queryKey: ['cart-quote', items, discountCode],
    queryFn: () => quote({ data: { items, discount_code: discountCode } }),
    enabled: items.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
}
