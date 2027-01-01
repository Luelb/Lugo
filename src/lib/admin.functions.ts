import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { CONTACT_STATUSES, WHOLESALE_STATUSES } from './admin';
import { productSchema, standardVariantsSchema, variantSchema } from './products';
import { shopSettingsSchema } from './shop-settings';


// Every admin function re-checks the admin role on the server. The tables' access
// rules check it again, so a signed-in visitor without the role sees nothing.
async function isAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase.rpc('has_role', { _user_id: userId, _role: 'admin' });
  return !error && data === true;
}

export const getAdminAccess = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => ({ isAdmin: await isAdmin(context.supabase, context.userId) }));

export const getAdminInbox = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const [wholesale, contacts] = await Promise.all([
      context.supabase.from('wholesale_inquiries').select('*').order('created_at', { ascending: false }).limit(200),
      context.supabase.from('contact_submissions').select('*').order('created_at', { ascending: false }).limit(200),
    ]);
    if (wholesale.error || contacts.error) throw new Error('Inbox could not be loaded');
    return { wholesale: wholesale.data, contacts: contacts.data };
  });

const statusInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('wholesale'), id: z.string().uuid(), status: z.enum(WHOLESALE_STATUSES) }),
  z.object({ kind: z.literal('contact'), id: z.string().uuid(), status: z.enum(CONTACT_STATUSES) }),
]);
export type InboxStatusInput = z.infer<typeof statusInput>;

export const setInboxStatus = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => statusInput.parse(input))
  .handler(async ({ context, data }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const table = data.kind === 'wholesale' ? 'wholesale_inquiries' : 'contact_submissions';
    const { data: rows, error } = await context.supabase.from(table).update({ status: data.status }).eq('id', data.id).select('id');
    if (error || !rows?.length) throw new Error('Status could not be saved');
    return { ok: true as const };
  });

export const setWholesaleNotes = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), notes: z.string().max(3000) }).parse(input))
  .handler(async ({ context, data }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const notes = data.notes.trim();
    const { data: rows, error } = await context.supabase.from('wholesale_inquiries').update({ admin_notes: notes || null }).eq('id', data.id).select('id');
    if (error || !rows?.length) throw new Error('Notes could not be saved');
    return { ok: true as const };
  });

export const getAdminOverview = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const db = context.supabase;
    const count = { count: 'exact' as const, head: true };
    const [wholesale, contacts, subscribers, products, live] = await Promise.all([
      db.from('wholesale_inquiries').select('id', count).eq('status', 'new'),
      db.from('contact_submissions').select('id', count).eq('status', 'new'),
      db.from('newsletter_subscribers').select('id', count).is('unsubscribed_at', null),
      db.from('products').select('id', count),
      db.from('products').select('id', count).eq('is_active', true),
    ]);
    const failed = [wholesale, contacts, subscribers, products, live].find(r => r.error);
    if (failed) throw new Error('Overview could not be loaded');
    return {
      newWholesale: wholesale.count ?? 0,
      newContacts: contacts.count ?? 0,
      subscribers: subscribers.count ?? 0,
      products: products.count ?? 0,
      liveProducts: live.count ?? 0,
    };
  });

export const listAdminProducts = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const { data, error } = await context.supabase.from('products').select('*, product_variants(*)').order('sort_order').order('created_at');
    if (error) throw new Error('Products could not be loaded');
    return data;
  });

export const saveProduct = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => productSchema.parse(input))
  .handler(async ({ context, data }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const { id, ...fields } = data;
    const row = { ...fields, description: fields.description || null, image_url: fields.image_url || null };
    const db = context.supabase.from('products');
    let result;
    if (id) {
      result = await db.update(row).eq('id', id).select('id');
    } else {
      // New products go to the end of the list.
      const { data: last } = await context.supabase.from('products').select('sort_order').order('sort_order', { ascending: false }).limit(1);
      result = await db.insert({ ...row, sort_order: (last?.[0]?.sort_order ?? -1) + 1 }).select('id');
    }
    if (result.error?.code === '23505') return { ok: false as const, error: 'Another product already has this name. Please choose a different one.' };
    if (result.error || !result.data?.length) return { ok: false as const, error: 'The product couldn’t be saved. Please try again.' };
    return { ok: true as const, id: result.data[0]!.id };
  });

export const deleteProduct = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const { data: rows, error } = await context.supabase.from('products').delete().eq('id', data.id).select('id');
    if (error || !rows?.length) throw new Error('Product could not be deleted');
    return { ok: true as const };
  });

export const reorderProducts = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ ids: z.array(z.string().uuid()).min(1).max(200) }).parse(input))
  .handler(async ({ context, data }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const results = await Promise.all(data.ids.map((id, index) => context.supabase.from('products').update({ sort_order: index }).eq('id', id)));
    if (results.some(r => r.error)) throw new Error('Order could not be saved');
    return { ok: true as const };
  });

export const listSubscribers = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const { data, error } = await context.supabase.from('newsletter_subscribers').select('*').order('created_at', { ascending: false }).limit(5000);
    if (error) throw new Error('Subscribers could not be loaded');
    return data;
  });

export const setSubscribed = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), subscribed: z.boolean() }).parse(input))
  .handler(async ({ context, data }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const { data: rows, error } = await context.supabase.from('newsletter_subscribers')
      .update({ unsubscribed_at: data.subscribed ? null : new Date().toISOString() }).eq('id', data.id).select('id');
    if (error || !rows?.length) throw new Error('Subscriber could not be updated');
    return { ok: true as const };
  });

export const saveVariant = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => variantSchema.parse(input))
  .handler(async ({ context, data }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const { id, ...fields } = data;
    const row = { ...fields, sku: fields.sku || null };
    const db = context.supabase.from('product_variants');
    const result = id ? await db.update(row).eq('id', id).select('id') : await db.insert(row).select('id');
    if (result.error?.code === '23505') {
      return { ok: false as const, error: result.error.message.includes('sku') ? 'Another option already uses this SKU.' : 'This product already has that size and form. Edit the existing option instead.' };
    }
    if (result.error || !result.data?.length) return { ok: false as const, error: 'The option couldn’t be saved. Please try again.' };
    return { ok: true as const };
  });

export const addStandardVariants = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => standardVariantsSchema.parse(input))
  .handler(async ({ context, data }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const rows = data.prices.flatMap(({ size_grams, price_cents }, i) => (['whole_bean', 'ground'] as const).map((form, j) => ({
      product_id: data.product_id, size_grams, form, price_cents, stock: 0, sort_order: i * 2 + j,
    })));
    // Existing size/form pairs are left as they are.
    const { error } = await context.supabase.from('product_variants').upsert(rows, { onConflict: 'product_id,size_grams,form', ignoreDuplicates: true });
    if (error) return { ok: false as const, error: 'The options couldn’t be added. Please try again.' };
    return { ok: true as const };
  });

export const deleteVariant = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    // Options that appear in orders are kept so order records and stock changes stay intact.
    const { count, error: countError } = await context.supabase.from('order_items').select('id', { count: 'exact', head: true }).eq('variant_id', data.id);
    if (countError) return { ok: false as const, error: 'The option couldn’t be deleted. Please try again.' };
    if ((count ?? 0) > 0) return { ok: false as const, error: 'This option is in past orders, so it can’t be deleted. Switch it off instead.' };
    const { data: rows, error } = await context.supabase.from('product_variants').delete().eq('id', data.id).select('id');
    if (error || !rows?.length) return { ok: false as const, error: 'The option couldn’t be deleted. Please try again.' };
    return { ok: true as const };
  });

export const getShopSettings = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const { data, error } = await context.supabase.from('shop_settings').select('*').eq('id', true).single();
    if (error) throw new Error('Settings could not be loaded');
    return data;
  });

export const saveShopSettings = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => shopSettingsSchema.parse(input))
  .handler(async ({ context, data }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const blankToNull = (v: string) => v || null;
    const row = {
      ...data,
      ship_from_name: blankToNull(data.ship_from_name), ship_from_line1: blankToNull(data.ship_from_line1), ship_from_line2: blankToNull(data.ship_from_line2),
      ship_from_city: blankToNull(data.ship_from_city), ship_from_state: blankToNull(data.ship_from_state), ship_from_postal_code: blankToNull(data.ship_from_postal_code),
      ship_from_phone: blankToNull(data.ship_from_phone), announcement_text: blankToNull(data.announcement_text),
    };
    const { data: rows, error } = await context.supabase.from('shop_settings').update(row).eq('id', true).select('id');
    if (error || !rows?.length) return { ok: false as const, error: 'Settings couldn’t be saved. Please try again.' };
    return { ok: true as const };
  });
