import { createServerFn } from '@tanstack/react-start';

export type ShopVariant = { id: string; size_grams: number; form: string; price_cents: number; stock: number };
export type ShopProduct = { id: string; name: string; roast: string; description: string | null; image_url: string | null; product_variants: ShopVariant[] };

/** Products switched on in the admin, with their options that are on. Never throws: the page falls back to its built-in list. */
export const listActiveProducts = createServerFn({ method: 'GET' }).handler(async (): Promise<ShopProduct[]> => {
  try {
    const { supabasePublic } = await import('@/integrations/supabase/client.server');
    // Access rules only return active options of active products to the public.
    const { data, error } = await supabasePublic.from('products')
      .select('id, name, roast, description, image_url, product_variants(id, size_grams, form, price_cents, stock)')
      .eq('is_active', true).order('sort_order').order('created_at').limit(24);
    if (error) throw error;
    return data;
  } catch {
    console.error('Active products could not be loaded');
    return [];
  }
});

export type PublicShopSettings = { shop_open: boolean; flat_shipping_cents: number; free_shipping_threshold_cents: number | null; announcement_text: string | null; announcement_active: boolean };

/** Public shop settings (never the ship-from address). Never throws. */
export const getPublicShopSettings = createServerFn({ method: 'GET' }).handler(async (): Promise<PublicShopSettings | null> => {
  try {
    const { supabasePublic } = await import('@/integrations/supabase/client.server');
    const { data, error } = await supabasePublic.rpc('get_public_shop_settings');
    if (error) throw error;
    return data[0] ?? null;
  } catch {
    console.error('Shop settings could not be loaded');
    return null;
  }
});
