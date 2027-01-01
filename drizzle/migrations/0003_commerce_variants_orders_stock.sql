CREATE TABLE public.product_variants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
 size_grams int NOT NULL CHECK(size_grams > 0), form text NOT NULL CHECK(form IN ('whole_bean','ground')),
 price_cents int NOT NULL CHECK(price_cents >= 0), stock int NOT NULL DEFAULT 0 CHECK(stock >= 0), sku text UNIQUE,
 is_active boolean NOT NULL DEFAULT true, sort_order int NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(product_id,size_grams,form)
);
CREATE INDEX product_variants_product_sort_idx ON public.product_variants(product_id,sort_order);
CREATE TRIGGER product_variants_set_updated_at BEFORE UPDATE ON public.product_variants FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TABLE public.discount_codes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text UNIQUE NOT NULL CHECK(code=upper(code)),
 kind text NOT NULL CHECK(kind IN ('percent','amount')), value int NOT NULL CHECK(value>0), CHECK(kind<>'percent' OR value<=100),
 min_subtotal_cents int NOT NULL DEFAULT 0 CHECK(min_subtotal_cents>=0), starts_at timestamptz, expires_at timestamptz,
 max_uses int CHECK(max_uses>0), times_used int NOT NULL DEFAULT 0 CHECK(times_used>=0), is_active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER discount_codes_set_updated_at BEFORE UPDATE ON public.discount_codes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TABLE public.lots (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), lot_code text UNIQUE NOT NULL, product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
 roast_date date, packed_date date, notes text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lots_product_id_idx ON public.lots(product_id);
CREATE SEQUENCE public.order_number_seq AS integer START WITH 1001;
CREATE TABLE public.orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_number int UNIQUE NOT NULL DEFAULT nextval('public.order_number_seq'),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), customer_name text, customer_email text NOT NULL, customer_phone text,
 ship_line1 text, ship_line2 text, ship_city text, ship_state text, ship_postal_code text, ship_country text NOT NULL DEFAULT 'US' CHECK(ship_country='US'),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','packed','shipped','delivered','cancelled','refunded')),
 subtotal_cents int NOT NULL DEFAULT 0 CHECK(subtotal_cents>=0), discount_cents int NOT NULL DEFAULT 0 CHECK(discount_cents>=0),
 shipping_cents int NOT NULL DEFAULT 0 CHECK(shipping_cents>=0), tax_cents int NOT NULL DEFAULT 0 CHECK(tax_cents>=0), total_cents int NOT NULL DEFAULT 0 CHECK(total_cents>=0),
 discount_code_id uuid REFERENCES public.discount_codes(id) ON DELETE SET NULL,
 stripe_checkout_session_id text UNIQUE, stripe_payment_intent_id text, idempotency_key text UNIQUE NOT NULL,
 paid_at timestamptz, packed_at timestamptz, shipped_at timestamptz, delivered_at timestamptz, stock_applied_at timestamptz,
 carrier text, tracking_number text, tracking_url text, admin_notes text
);
ALTER SEQUENCE public.order_number_seq OWNED BY public.orders.order_number;
CREATE INDEX orders_status_created_idx ON public.orders(status,created_at DESC);
CREATE INDEX orders_created_idx ON public.orders(created_at DESC);
CREATE INDEX orders_discount_code_idx ON public.orders(discount_code_id);
CREATE TRIGGER orders_set_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TABLE public.order_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
 variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL, product_name text NOT NULL, size_grams int NOT NULL,
 form text NOT NULL, unit_price_cents int NOT NULL CHECK(unit_price_cents>=0), quantity int NOT NULL CHECK(quantity>0),
 line_total_cents int NOT NULL CHECK(line_total_cents>=0), lot_id uuid REFERENCES public.lots(id) ON DELETE SET NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_items_order_idx ON public.order_items(order_id);
CREATE INDEX order_items_variant_idx ON public.order_items(variant_id);
CREATE INDEX order_items_lot_idx ON public.order_items(lot_id);
CREATE TABLE public.order_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(), event text NOT NULL, note text, actor_id uuid
);
COMMENT ON COLUMN public.order_events.actor_id IS 'Authentication actor UUID; intentionally no foreign key to managed auth.users.';
CREATE INDEX order_events_order_created_idx ON public.order_events(order_id,created_at DESC);
CREATE TABLE public.shop_settings (
 id boolean PRIMARY KEY DEFAULT true CHECK(id), flat_shipping_cents int NOT NULL DEFAULT 795 CHECK(flat_shipping_cents>=0),
 free_shipping_threshold_cents int CHECK(free_shipping_threshold_cents>=0), ship_from_name text, ship_from_line1 text, ship_from_line2 text,
 ship_from_city text, ship_from_state text, ship_from_postal_code text, ship_from_phone text,
 shop_open boolean NOT NULL DEFAULT false, announcement_text text, announcement_active boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER shop_settings_set_updated_at BEFORE UPDATE ON public.shop_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
INSERT INTO public.shop_settings(id) VALUES(true);
REVOKE ALL ON public.product_variants, public.discount_codes, public.lots, public.orders, public.order_items, public.order_events, public.shop_settings FROM anon, authenticated;
GRANT ALL ON public.product_variants, public.discount_codes, public.lots, public.orders, public.order_items, public.order_events, public.shop_settings TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.order_number_seq TO service_role;
GRANT SELECT ON public.product_variants TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_variants,public.discount_codes,public.lots TO authenticated;
GRANT SELECT ON public.orders,public.order_items,public.order_events,public.shop_settings TO authenticated;
GRANT UPDATE ON public.shop_settings TO authenticated;
GRANT UPDATE(lot_id) ON public.order_items TO authenticated;
GRANT INSERT ON public.order_events TO authenticated;
GRANT UPDATE(customer_name,customer_email,customer_phone,ship_line1,ship_line2,ship_city,ship_state,ship_postal_code,ship_country,status,subtotal_cents,discount_cents,shipping_cents,tax_cents,total_cents,discount_code_id,stripe_checkout_session_id,stripe_payment_intent_id,paid_at,packed_at,shipped_at,delivered_at,carrier,tracking_number,tracking_url,admin_notes) ON public.orders TO authenticated;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discount_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors read active variants of active products" ON public.product_variants FOR SELECT TO anon USING(is_active AND EXISTS(SELECT 1 FROM public.products p WHERE p.id=product_id AND p.is_active));
CREATE POLICY "Signed-in users read active variants and admins read all" ON public.product_variants FOR SELECT TO authenticated USING((is_active AND EXISTS(SELECT 1 FROM public.products p WHERE p.id=product_id AND p.is_active)) OR (SELECT public.has_role((SELECT auth.uid()),'admin')));
DO $policies$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['product_variants','discount_codes','lots'] LOOP
  IF t <> 'product_variants' THEN EXECUTE format('CREATE POLICY "Admins read" ON public.%I FOR SELECT TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), ''admin'')))',t); END IF;
  EXECUTE format('CREATE POLICY "Admins insert" ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), ''admin'')))',t);
  EXECUTE format('CREATE POLICY "Admins update" ON public.%I FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), ''admin''))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), ''admin'')))',t);
  EXECUTE format('CREATE POLICY "Admins delete" ON public.%I FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), ''admin'')))',t);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['orders','order_items','order_events','shop_settings'] LOOP
  EXECUTE format('CREATE POLICY "Admins read" ON public.%I FOR SELECT TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), ''admin'')))',t);
  IF t <> 'order_events' THEN EXECUTE format('CREATE POLICY "Admins update" ON public.%I FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), ''admin''))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), ''admin'')))',t); END IF;
 END LOOP;
END $policies$;
CREATE POLICY "Admins insert history" ON public.order_events FOR INSERT TO authenticated WITH CHECK((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE FUNCTION public.get_public_shop_settings() RETURNS TABLE(shop_open boolean,flat_shipping_cents int,free_shipping_threshold_cents int,announcement_text text,announcement_active boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $fn$
 SELECT s.shop_open,s.flat_shipping_cents,s.free_shipping_threshold_cents,s.announcement_text,s.announcement_active FROM public.shop_settings s WHERE s.id=true
$fn$;
REVOKE ALL ON FUNCTION public.get_public_shop_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_shop_settings() TO anon,authenticated,service_role;
CREATE FUNCTION public.protect_applied_order_discount() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $fn$
BEGIN
 IF OLD.stock_applied_at IS NOT NULL AND NEW.discount_code_id IS DISTINCT FROM OLD.discount_code_id AND NEW.discount_code_id IS NOT NULL THEN
  RAISE EXCEPTION 'Restore stock before changing the applied discount';
 END IF;
 RETURN NEW;
END $fn$;
CREATE TRIGGER orders_protect_applied_discount BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.protect_applied_order_discount();
REVOKE ALL ON FUNCTION public.protect_applied_order_discount() FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.apply_order_stock(_order_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $fn$
DECLARE o public.orders%ROWTYPE; item record;
BEGIN
 SELECT * INTO o FROM public.orders WHERE id=_order_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
 IF o.stock_applied_at IS NOT NULL THEN RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.order_items WHERE order_id=_order_id) THEN RAISE EXCEPTION 'Order has no items'; END IF;
 IF EXISTS(SELECT 1 FROM public.order_items WHERE order_id=_order_id AND variant_id IS NULL) THEN RAISE EXCEPTION 'Order variant no longer exists'; END IF;
 FOR item IN SELECT variant_id,sum(quantity)::bigint AS qty FROM public.order_items WHERE order_id=_order_id GROUP BY variant_id ORDER BY variant_id LOOP
  PERFORM 1 FROM public.product_variants WHERE id=item.variant_id FOR UPDATE;
  UPDATE public.product_variants SET stock=(stock-item.qty)::int WHERE id=item.variant_id AND stock>=item.qty;
  IF NOT FOUND THEN RAISE EXCEPTION 'Insufficient stock for variant %',item.variant_id; END IF;
 END LOOP;
 IF o.discount_code_id IS NOT NULL THEN UPDATE public.discount_codes SET times_used=times_used+1 WHERE id=o.discount_code_id; END IF;
 UPDATE public.orders SET stock_applied_at=now() WHERE id=_order_id;
END $fn$;
CREATE FUNCTION public.restore_order_stock(_order_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $fn$
DECLARE o public.orders%ROWTYPE; item record;
BEGIN
 SELECT * INTO o FROM public.orders WHERE id=_order_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
 IF o.stock_applied_at IS NULL THEN RETURN; END IF;
 FOR item IN SELECT variant_id,sum(quantity)::bigint AS qty FROM public.order_items WHERE order_id=_order_id AND variant_id IS NOT NULL GROUP BY variant_id ORDER BY variant_id LOOP
  PERFORM 1 FROM public.product_variants WHERE id=item.variant_id FOR UPDATE;
  UPDATE public.product_variants SET stock=(stock+item.qty)::int WHERE id=item.variant_id;
 END LOOP;
 IF o.discount_code_id IS NOT NULL THEN UPDATE public.discount_codes SET times_used=greatest(0,times_used-1) WHERE id=o.discount_code_id; END IF;
 UPDATE public.orders SET stock_applied_at=NULL WHERE id=_order_id;
END $fn$;
REVOKE ALL ON FUNCTION public.apply_order_stock(uuid),public.restore_order_stock(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.apply_order_stock(uuid),public.restore_order_stock(uuid) TO service_role;