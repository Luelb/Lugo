import { createServerFn } from '@tanstack/react-start';

export type ShopProduct = { id: string; name: string; roast: string; description: string | null; forms: string[]; size_grams: number | null; price_cents: number | null; image_url: string | null };

/** Products switched on in the admin, for the homepage. Never throws: the page falls back to its built-in list. */
export const listActiveProducts = createServerFn({ method: 'GET' }).handler(async (): Promise<ShopProduct[]> => {
  try {
    const { supabasePublic } = await import('@/integrations/supabase/client.server');
    const { data, error } = await supabasePublic.from('products')
      .select('id, name, roast, description, forms, size_grams, price_cents, image_url')
      .eq('is_active', true).order('sort_order').order('created_at').limit(24);
    if (error) throw error;
    return data;
  } catch {
    console.error('Active products could not be loaded');
    return [];
  }
});
