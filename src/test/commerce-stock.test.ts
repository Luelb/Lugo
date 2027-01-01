// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Run the shipped PostgreSQL migrations, not a JavaScript copy of stock logic.
const db = new PGlite();
const ids = {
  product: '10000000-0000-4000-8000-000000000001',
  variant: '10000000-0000-4000-8000-000000000002',
  scarce: '10000000-0000-4000-8000-000000000003',
  discount: '10000000-0000-4000-8000-000000000004',
  order: '10000000-0000-4000-8000-000000000005',
  other: '10000000-0000-4000-8000-000000000006',
  admin: '10000000-0000-4000-8000-000000000007',
  visitor: '10000000-0000-4000-8000-000000000008',
};
async function scalar(sql: string) {
  const result = await db.query<{ value: unknown }>(sql);
  return result.rows[0]?.value;
}
async function apply(order = ids.order) {
  await db.query('SELECT public.apply_order_stock($1)', [order]);
}
async function restore() {
  await db.query('SELECT public.restore_order_stock($1)', [ids.order]);
}
async function rejected(sql: string, message: RegExp) {
  await db.exec('SAVEPOINT expected_failure');
  try {
    await expect(db.exec(sql)).rejects.toThrow(message);
  } finally {
    await db.exec('ROLLBACK TO SAVEPOINT expected_failure; RELEASE SAVEPOINT expected_failure');
  }
}

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
    GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
    CREATE TYPE public.app_role AS ENUM ('admin');
    CREATE TABLE public.user_roles(user_id uuid, role public.app_role);
    INSERT INTO public.user_roles VALUES('${ids.admin}','admin');
    CREATE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean
      LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
      SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role)
    $$;
    REVOKE EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) FROM PUBLIC,anon;
    GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated,service_role;
    CREATE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
      BEGIN NEW.updated_at=now(); RETURN NEW; END $$;
    CREATE TABLE public.products(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL,is_active boolean NOT NULL DEFAULT false);
    GRANT SELECT ON public.products TO anon,authenticated;
    GRANT ALL ON public.products TO service_role;
    ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
    CREATE POLICY visitors ON public.products FOR SELECT TO anon USING(is_active);
    CREATE POLICY members ON public.products FOR SELECT TO authenticated
      USING(is_active OR (SELECT public.has_role((SELECT auth.uid()),'admin')));
  `);
  for (const file of ['0003_commerce_variants_orders_stock.sql', '0004_protect_applied_discount_reference.sql']) {
    await db.exec(readFileSync(new URL(`../../drizzle/migrations/${file}`, import.meta.url), 'utf8'));
  }
}, 30000);

beforeEach(async () => {
  await db.exec(`BEGIN;
    INSERT INTO public.products(id,name,is_active) VALUES('${ids.product}','Test coffee',true);
    INSERT INTO public.product_variants(id,product_id,size_grams,form,price_cents,stock) VALUES
      ('${ids.variant}','${ids.product}',340,'whole_bean',1800,10),
      ('${ids.scarce}','${ids.product}',340,'ground',1800,1);
    INSERT INTO public.discount_codes(id,code,kind,value) VALUES('${ids.discount}','TEST','percent',10);
    INSERT INTO public.orders(id,order_number,customer_email,idempotency_key,discount_code_id) VALUES
      ('${ids.order}',-1001,'test@example.invalid','test-order','${ids.discount}'),
      ('${ids.other}',-1002,'test@example.invalid','test-other',NULL);
    INSERT INTO public.order_items(order_id,variant_id,product_name,size_grams,form,unit_price_cents,quantity,line_total_cents) VALUES
      ('${ids.order}','${ids.variant}','Test coffee',340,'whole_bean',1800,2,3600),
      ('${ids.order}','${ids.variant}','Test coffee',340,'whole_bean',1800,3,5400);
  `);
});
afterEach(async () => { await db.exec('RESET ROLE; ROLLBACK'); });
afterAll(async () => { await db.close(); });

describe('Commerce PostgreSQL rules', () => {
  it('starts order numbers at 1001 and ships only to the US', async () => {
    expect(await scalar("INSERT INTO public.orders(customer_email,idempotency_key) VALUES('test@example.invalid','sequence-test') RETURNING order_number AS value")).toBe(1001);
    await rejected(`UPDATE public.orders SET ship_country='CA' WHERE id='${ids.order}'`, /check constraint/);
  });
  it('aggregates repeated variants and applies stock and discount usage exactly once', async () => {
    await apply(); await apply();
    expect(await scalar(`SELECT stock AS value FROM public.product_variants WHERE id='${ids.variant}'`)).toBe(5);
    expect(await scalar(`SELECT times_used AS value FROM public.discount_codes WHERE id='${ids.discount}'`)).toBe(1);
    expect(await scalar(`SELECT stock_applied_at IS NOT NULL AS value FROM public.orders WHERE id='${ids.order}'`)).toBe(true);
  });
  it('restores quantities and discount usage once, and supports applying again', async () => {
    await apply(); await restore(); await restore();
    expect(await scalar(`SELECT stock AS value FROM public.product_variants WHERE id='${ids.variant}'`)).toBe(10);
    expect(await scalar(`SELECT times_used AS value FROM public.discount_codes WHERE id='${ids.discount}'`)).toBe(0);
    expect(await scalar(`SELECT stock_applied_at IS NULL AS value FROM public.orders WHERE id='${ids.order}'`)).toBe(true);
    await apply();
    expect(await scalar(`SELECT stock AS value FROM public.product_variants WHERE id='${ids.variant}'`)).toBe(5);
  });
  it('rolls back all deductions if any variant has insufficient stock', async () => {
    await db.exec(`INSERT INTO public.order_items(order_id,variant_id,product_name,size_grams,form,unit_price_cents,quantity,line_total_cents)
      VALUES('${ids.order}','${ids.scarce}','Test coffee',340,'ground',1800,2,3600)`);
    await rejected(`SELECT public.apply_order_stock('${ids.order}')`, /Insufficient stock/);
    expect(await scalar(`SELECT stock AS value FROM public.product_variants WHERE id='${ids.variant}'`)).toBe(10);
    expect(await scalar(`SELECT stock AS value FROM public.product_variants WHERE id='${ids.scarce}'`)).toBe(1);
    expect(await scalar(`SELECT times_used AS value FROM public.discount_codes WHERE id='${ids.discount}'`)).toBe(0);
    expect(await scalar(`SELECT stock_applied_at IS NULL AS value FROM public.orders WHERE id='${ids.order}'`)).toBe(true);
  });
  it('does not invent stock for an unapplied order or allow an empty order to apply', async () => {
    await restore();
    expect(await scalar(`SELECT stock AS value FROM public.product_variants WHERE id='${ids.variant}'`)).toBe(10);
    await rejected(`SELECT public.apply_order_stock('${ids.other}')`, /Order has no items/);
  });
  it('keeps discount usage nonnegative and freezes applied discount references', async () => {
    await apply();
    await rejected(`UPDATE public.orders SET discount_code_id=NULL WHERE id='${ids.order}'`, /Restore stock before/);
    await db.exec(`UPDATE public.discount_codes SET times_used=0 WHERE id='${ids.discount}'`);
    await restore();
    expect(await scalar(`SELECT times_used AS value FROM public.discount_codes WHERE id='${ids.discount}'`)).toBe(0);
  });
  it('exposes only safe settings with the requested defaults and exactly one row', async () => {
    const settings = await db.query('SELECT * FROM public.get_public_shop_settings()');
    expect(settings.rows).toEqual([{ shop_open: false, flat_shipping_cents: 795, free_shipping_threshold_cents: null, announcement_text: null, announcement_active: false }]);
    await rejected('INSERT INTO public.shop_settings(id) VALUES(false)', /check constraint/);
    await rejected('INSERT INTO public.shop_settings(id) VALUES(true)', /unique constraint/);
  });
  it('limits stock execution to service_role', async () => {
    for (const fn of ['apply_order_stock', 'restore_order_stock']) {
      for (const role of ['anon','authenticated']) {
        expect(await scalar(`SELECT has_function_privilege('${role}','public.${fn}(uuid)','EXECUTE') AS value`)).toBe(false);
      }
      expect(await scalar(`SELECT has_function_privilege('service_role','public.${fn}(uuid)','EXECUTE') AS value`)).toBe(true);
    }
  });
  it('filters inactive variants and inactive products for anonymous visitors', async () => {
    await db.exec('SET LOCAL ROLE anon');
    expect(await scalar('SELECT count(*)::int AS value FROM public.product_variants')).toBe(2);
    await rejected('SELECT * FROM public.orders', /permission denied/);
    await rejected('SELECT * FROM public.shop_settings', /permission denied/);
    expect(await scalar('SELECT flat_shipping_cents AS value FROM public.get_public_shop_settings()')).toBe(795);
    await db.exec(`RESET ROLE; UPDATE public.product_variants SET is_active=false WHERE id='${ids.scarce}'; SET LOCAL ROLE anon`);
    expect(await scalar('SELECT count(*)::int AS value FROM public.product_variants')).toBe(1);
    await db.exec(`RESET ROLE; UPDATE public.products SET is_active=false; SET LOCAL ROLE anon`);
    expect(await scalar('SELECT count(*)::int AS value FROM public.product_variants')).toBe(0);
  });
  it('denies non-admin private reads and writes, while admins can assign lots but cannot overwrite stock markers', async () => {
    await db.exec(`SET LOCAL request.jwt.claim.sub='${ids.visitor}'; SET LOCAL ROLE authenticated`);
    for (const table of ['orders','order_items','order_events','discount_codes','lots','shop_settings']) {
      expect(await scalar(`SELECT count(*)::int AS value FROM public.${table}`)).toBe(0);
    }
    await rejected(`INSERT INTO public.discount_codes(code,kind,value) VALUES('DENIED','percent',10)`, /row-level security/);
    await db.exec(`RESET ROLE; SET LOCAL request.jwt.claim.sub='${ids.admin}'; SET LOCAL ROLE authenticated`);
    expect(await scalar('SELECT count(*)::int AS value FROM public.orders')).toBe(2);
    await db.exec('UPDATE public.order_items SET lot_id=NULL');
    await rejected('UPDATE public.order_items SET quantity=999', /permission denied/);
    await rejected('UPDATE public.orders SET stock_applied_at=now()', /permission denied/);
    await rejected("INSERT INTO public.orders(customer_email,idempotency_key) VALUES('test@example.invalid','denied')", /permission denied/);
  });
});
