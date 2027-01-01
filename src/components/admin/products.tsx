import { useState, type FormEvent } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ImagePlus, Plus } from 'lucide-react';
import { Options } from './product-options';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
import { deleteProduct, listAdminProducts, reorderProducts, saveProduct } from '@/lib/admin.functions';
import { PRODUCT_IMAGE_BUCKET, ROASTS, priceText, productSchema, slugify, type ProductInput } from '@/lib/products';
import { KEYS, useRefresh } from './queries';

type Variant = Database['public']['Tables']['product_variants']['Row'];
export type Product = Database['public']['Tables']['products']['Row'] & { product_variants: Variant[] };

const toInput = (p: Product): ProductInput => ({
  id: p.id, name: p.name, slug: p.slug, roast: p.roast as ProductInput['roast'], description: p.description ?? '',
  image_url: p.image_url ?? '', is_active: p.is_active,
});

function summary(p: Product) {
  const live = p.product_variants.filter(v => v.is_active);
  if (!p.product_variants.length) return 'No sizes yet';
  const stock = live.reduce((n, v) => n + v.stock, 0);
  return `${live.length} of ${p.product_variants.length} options on · ${priceText(live.map(v => v.price_cents))} · ${stock} bags in stock`;
}

export function Products() {
  const load = useServerFn(listAdminProducts);
  const products = useQuery({ queryKey: KEYS.products, queryFn: () => load() });
  const save = useServerFn(saveProduct);
  const reorder = useServerFn(reorderProducts);
  const refresh = useRefresh();
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const toggle = useMutation({ mutationFn: (p: Product) => save({ data: { ...toInput(p), is_active: !p.is_active } }), onSettled: () => refresh(KEYS.products) });
  const move = useMutation({ mutationFn: (ids: string[]) => reorder({ data: { ids } }), onSettled: () => refresh(KEYS.products) });
  const list = products.data ?? [];
  const shift = (index: number, by: -1 | 1) => {
    const ids = list.map(p => p.id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + by, 0, id!);
    move.mutate(ids);
  };
  return <section>
    <div className="admin-title-row">
      <h1 className="admin-title">Products</h1>
      <button type="button" className="btn admin-btn" onClick={() => setEditing('new')}><Plus size={16} />Add product</button>
    </div>
    <p className="soft admin-lead">Each coffee has its own sizes, whole bean or ground, prices and stock below it. Coffees switched on appear in the homepage coffee section, in this order. While none are on, the homepage shows the built-in Medium and Dark roast cards.</p>
    {products.isPending ? <p className="soft">Loading…</p>
      : products.isError ? <p role="alert">Products couldn’t be loaded. <button type="button" className="link" onClick={() => products.refetch()}>Try again</button></p>
      : <ul className="admin-list admin-products">
        {list.length === 0 && <li className="soft">No products yet. Use “Add product” to create your first one.</li>}
        {list.map((p, i) => <li key={p.id} className="admin-product-card"><div className="admin-product">
          <div className="admin-product-img">{p.image_url ? <img src={p.image_url} alt="" /> : <ImagePlus size={20} aria-hidden="true" />}</div>
          <div className="admin-product-main">
            <h2>{p.name}</h2>
            <p className="soft">{ROASTS.find(([k]) => k === p.roast)?.[1]} · {summary(p)}</p>
          </div>
          <label className="admin-switch">
            <input type="checkbox" role="switch" checked={toggle.isPending && toggle.variables?.id === p.id ? !p.is_active : p.is_active} disabled={toggle.isPending} onChange={() => toggle.mutate(p)} />
            <span>{p.is_active ? 'On the site' : 'Hidden'}</span>
          </label>
          <div className="admin-product-actions">
            <button type="button" aria-label={`Move ${p.name} up`} disabled={i === 0 || move.isPending} onClick={() => shift(i, -1)}><ArrowUp size={16} /></button>
            <button type="button" aria-label={`Move ${p.name} down`} disabled={i === list.length - 1 || move.isPending} onClick={() => shift(i, 1)}><ArrowDown size={16} /></button>
            <button type="button" className="link" onClick={() => setEditing(p)}>Edit</button>
          </div>
        </div>
        <Options product={p} />
        </li>)}
        {(toggle.isError || move.isError) && <li role="alert" className="admin-error">That change wasn’t saved. Please try again.</li>}
      </ul>}
    <Dialog open={editing !== null} onOpenChange={open => { if (!open) setEditing(null); }}>
      <DialogContent className="brand-dialog admin-dialog">
        {editing !== null && <ProductForm product={editing === 'new' ? null : editing} onDone={() => { setEditing(null); refresh(KEYS.products); }} />}
      </DialogContent>
    </Dialog>
  </section>;
}

function ProductForm({ product, onDone }: { product: Product | null; onDone: () => void }) {
  const start = product ? toInput(product) : null;
  const [imageUrl, setImageUrl] = useState(start?.image_url ?? '');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const save = useServerFn(saveProduct);
  const remove = useServerFn(deleteProduct);
  const saving = useMutation({ mutationFn: save });
  const deleting = useMutation({ mutationFn: remove });

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Please choose a JPG, PNG or WebP image.'); return; }
    if (file.size > 5 * 1024 * 1024) { setError('Please choose an image under 5 MB.'); return; }
    setUploading(true); setError('');
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error: failed } = await supabase.storage.from(PRODUCT_IMAGE_BUCKET).upload(path, file, { contentType: file.type, cacheControl: '31536000' });
    setUploading(false);
    if (failed) { setError('The photo couldn’t be uploaded. If photo storage isn’t set up yet, paste an image link instead.'); return; }
    setImageUrl(supabase.storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const name = String(f.get('name') ?? '');
    const result = productSchema.safeParse({
      id: product?.id,
      name, slug: slugify(name),
      roast: f.get('roast'),
      description: String(f.get('description') ?? ''),
      image_url: imageUrl.trim(),
      is_active: f.get('is_active') === 'on',
    });
    if (!result.success) { setError(result.error.issues[0]?.message ?? 'Please check the details.'); return; }
    setError('');
    const saved = await saving.mutateAsync({ data: result.data }).catch(() => null);
    if (!saved) { setError('The product couldn’t be saved. Please try again.'); return; }
    if (!saved.ok) { setError(saved.error); return; }
    onDone();
  };

  const busy = saving.isPending || deleting.isPending || uploading;
  return <>
    <DialogTitle className="font-display text-4xl font-medium tracking-tighter">{product ? 'Edit product' : 'Add product'}</DialogTitle>
    <DialogDescription className="soft">Name, roast, description and photo. Sizes, prices and stock are set under the product in the list.</DialogDescription>
    <form className="contact-form admin-form" onSubmit={submit}>
      <label htmlFor="p-name">Name</label>
      <input id="p-name" name="name" required maxLength={100} defaultValue={start?.name} placeholder="Medium roast" />
      <label htmlFor="p-roast">Roast</label>
      <select id="p-roast" name="roast" defaultValue={start?.roast ?? 'medium'}>{ROASTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      <label htmlFor="p-description">Description</label>
      <textarea id="p-description" name="description" rows={3} maxLength={1000} defaultValue={start?.description} />
      <label htmlFor="p-photo">Photo</label>
      <div className="admin-photo">
        <div className="admin-product-img">{imageUrl ? <img src={imageUrl} alt="Product photo preview" /> : <ImagePlus size={20} aria-hidden="true" />}</div>
        <div className="admin-photo-inputs">
          <input id="p-photo" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e => upload(e.target.files?.[0])} />
          <input aria-label="Or paste an image link" type="url" placeholder="…or paste an image link (https://)" value={imageUrl} onChange={e => setImageUrl(e.target.value)} />
          {uploading && <span className="soft">Uploading…</span>}
          {imageUrl && <button type="button" className="link" onClick={() => setImageUrl('')}>Remove photo</button>}
        </div>
      </div>
      <label className="admin-check admin-check-strong"><input type="checkbox" name="is_active" defaultChecked={start?.is_active ?? false} />Show on the site</label>
      {error && <p role="alert">{error}</p>}
      <div className="admin-form-actions">
        <button className="btn" type="submit" disabled={busy}>{saving.isPending ? 'Saving…' : 'Save product'}</button>
        {product && <button type="button" className="link admin-danger" disabled={busy} onClick={async () => {
          if (!window.confirm(`Delete “${product.name}”? This can’t be undone.`)) return;
          const ok = await deleting.mutateAsync({ data: { id: product.id } }).then(() => true, () => false);
          if (ok) onDone(); else setError('The product couldn’t be deleted. Please try again.');
        }}>Delete product</button>}
      </div>
    </form>
  </>;
}
