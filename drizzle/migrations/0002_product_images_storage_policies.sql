create policy "product_images_admin_insert"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'product-images'
  and (select public.has_role((select auth.uid()), 'admin'))
);

create policy "product_images_admin_update"
on storage.objects for update to authenticated
using (
  bucket_id = 'product-images'
  and (select public.has_role((select auth.uid()), 'admin'))
)
with check (
  bucket_id = 'product-images'
  and (select public.has_role((select auth.uid()), 'admin'))
);

create policy "product_images_admin_delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'product-images'
  and (select public.has_role((select auth.uid()), 'admin'))
);