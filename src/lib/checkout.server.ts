import { supabaseAdmin, supabasePublic } from '@/integrations/supabase/client.server';
import { checkDiscount, computeTotals, type CartItem } from './checkout';

export type QuoteLine = {
  variant_id: string; product_name: string; roast: string; image_url: string | null;
  size_grams: number; form: string; unit_price_cents: number; quantity: number; line_total_cents: number;
  stock: number; problem: 'sold_out' | 'reduced' | null;
};

/**
 * Prices a cart from the database. Only options that are on, of coffees that are on, are priced;
 * anything else is listed in `removed`. Quantities above stock are lowered and flagged.
 */
export async function buildQuote(items: CartItem[], discountCode: string) {
  const ids = [...new Set(items.map(i => i.variant_id))];
  const [variants, settingsResult] = await Promise.all([
    ids.length
      ? supabasePublic.from('product_variants').select('id, size_grams, form, price_cents, stock, products(name, roast, image_url)').in('id', ids)
      : Promise.resolve({ data: [], error: null }),
    supabasePublic.rpc('get_public_shop_settings'),
  ]);
  if (variants.error || settingsResult.error) throw new Error('Quote could not be built');
  const settings = settingsResult.data[0];
  if (!settings) throw new Error('Shop settings missing');

  const byId = new Map(variants.data.map(v => [v.id, v]));
  const lines: QuoteLine[] = [];
  const removed: string[] = [];
  for (const item of items) {
    const v = byId.get(item.variant_id);
    const product = v?.products;
    if (!v || !product) { removed.push(item.variant_id); continue; }
    const quantity = Math.min(item.quantity, v.stock);
    lines.push({
      variant_id: v.id, product_name: product.name, roast: product.roast, image_url: product.image_url,
      size_grams: v.size_grams, form: v.form, unit_price_cents: v.price_cents, quantity,
      line_total_cents: v.price_cents * quantity, stock: v.stock,
      problem: v.stock === 0 ? 'sold_out' : quantity < item.quantity ? 'reduced' : null,
    });
  }
  const subtotal = lines.reduce((sum, l) => sum + l.line_total_cents, 0);

  let discount: { id: string; code: string; cents: number } | null = null;
  let discountError: string | null = null;
  if (discountCode) {
    try {
      const { data, error } = await supabaseAdmin.from('discount_codes')
        .select('id, code, kind, value, min_subtotal_cents, starts_at, expires_at, max_uses, times_used, is_active')
        .eq('code', discountCode).maybeSingle();
      if (error) throw error;
      const result = checkDiscount(data, subtotal);
      if (!result.ok) discountError = result.error; else if (data) discount = { id: data.id, code: discountCode, cents: result.cents };
    } catch {
      discountError = 'Codes can’t be checked right now. Please try again.';
    }
  }

  return {
    lines,
    removed,
    discount,
    discount_error: discountError,
    shop_open: settings.shop_open,
    flat_shipping_cents: settings.flat_shipping_cents,
    free_shipping_threshold_cents: settings.free_shipping_threshold_cents,
    ...computeTotals(subtotal, discount?.cents ?? 0, settings),
  };
}

export type Quote = Awaited<ReturnType<typeof buildQuote>>;
