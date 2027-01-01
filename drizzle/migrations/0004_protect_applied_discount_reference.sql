CREATE OR REPLACE FUNCTION public.protect_applied_order_discount() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $fn$
BEGIN
 IF OLD.stock_applied_at IS NOT NULL AND NEW.discount_code_id IS DISTINCT FROM OLD.discount_code_id
 AND (NEW.discount_code_id IS NOT NULL OR EXISTS(SELECT 1 FROM public.discount_codes WHERE id=OLD.discount_code_id)) THEN
  RAISE EXCEPTION 'Restore stock before changing the applied discount';
 END IF;
 RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION public.protect_applied_order_discount() FROM PUBLIC,anon,authenticated;