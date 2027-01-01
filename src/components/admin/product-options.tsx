import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useMutation } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import type { Database } from '@/integrations/supabase/types';
import { addStandardVariants, deleteVariant, saveVariant } from '@/lib/admin.functions';
import { BAG_SIZES, FORMS, dollarsToCents, variantSchema } from '@/lib/products';
import { KEYS, useRefresh } from './queries';

type Variant = Database['public']['Tables']['product_variants']['Row'];
type Product = { id: string; name: string; product_variants: Variant[] };

const LOW_STOCK = 5;
const bySizeThenForm = (a: Variant, b: Variant) => a.size_grams - b.size_grams || a.form.localeCompare(b.form) * -1;

/** Sizes, forms, prices and stock for one coffee. */
export function Options({ product }: { product: Product }) {
  const [adding, setAdding] = useState(false);
  const variants = [...product.product_variants].sort(bySizeThenForm);
  return <div className="admin-options">
    {variants.length === 0 && !adding ? <QuickSetup productId={product.id} onCustom={() => setAdding(true)} /> : <>
      <div className="admin-options-head" aria-hidden="true">
        <span>Size</span><span>Form</span><span>Price</span><span>Stock</span><span>SKU</span><span>On</span><span />
      </div>
      <ul>
        {variants.map(v => <OptionRow key={`${v.id}-${v.updated_at}`} productId={product.id} variant={v} />)}
        {adding && <OptionRow productId={product.id} onDone={() => setAdding(false)} />}
      </ul>
      {!adding && <button type="button" className="link admin-options-add" onClick={() => setAdding(true)}><Plus size={14} />Add option</button>}
    </>}
  </div>;
}

function QuickSetup({ productId, onCustom }: { productId: string; onCustom: () => void }) {
  const [prices, setPrices] = useState<Record<number, string>>({});
  const [error, setError] = useState('');
  const add = useServerFn(addStandardVariants);
  const refresh = useRefresh();
  const mutation = useMutation({ mutationFn: add, onSuccess: r => { if (r.ok) refresh(KEYS.products); else setError(r.error); } });
  return <div className="admin-quick">
    <p>No sizes yet. Add <strong>250 g</strong> and <strong>340 g</strong>, each as whole bean and ground (4 options, stock starts at 0):</p>
    <div className="admin-quick-row">
      {BAG_SIZES.map(([grams, label]) => <label key={grams}><span className="soft">{label} price</span>
        <span className="admin-money"><span>$</span><input inputMode="decimal" placeholder="0.00" value={prices[grams] ?? ''} onChange={e => setPrices(p => ({ ...p, [grams]: e.target.value }))} /></span>
      </label>)}
      <button type="button" className="btn admin-btn" disabled={mutation.isPending} onClick={() => {
        const list = BAG_SIZES.map(([grams]) => ({ size_grams: grams, price_cents: dollarsToCents(prices[grams] ?? '') }));
        if (list.some(p => p.price_cents === null || Number.isNaN(p.price_cents))) { setError('Enter both prices, like 14 or 18.50.'); return; }
        setError('');
        mutation.mutate({ data: { product_id: productId, prices: list as { size_grams: number; price_cents: number }[] } });
      }}>{mutation.isPending ? 'Adding…' : 'Add 4 options'}</button>
    </div>
    {error && <p role="alert" className="admin-error">{error}</p>}
    <button type="button" className="link" onClick={onCustom}>Or add one option at a time</button>
  </div>;
}

function OptionRow({ productId, variant, onDone }: { productId: string; variant?: Variant; onDone?: () => void }) {
  const standard = BAG_SIZES.some(([g]) => g === variant?.size_grams);
  const [size, setSize] = useState(variant ? String(variant.size_grams) : '340');
  const [customSize, setCustomSize] = useState(!!variant && !standard);
  const [form, setForm] = useState(variant?.form ?? 'whole_bean');
  const [price, setPrice] = useState(variant ? (variant.price_cents / 100).toFixed(2) : '');
  const [stock, setStock] = useState(variant ? String(variant.stock) : '0');
  const [sku, setSku] = useState(variant?.sku ?? '');
  const [active, setActive] = useState(variant?.is_active ?? true);
  const [error, setError] = useState('');
  const save = useServerFn(saveVariant);
  const remove = useServerFn(deleteVariant);
  const refresh = useRefresh();
  const saving = useMutation({ mutationFn: save });
  const deleting = useMutation({ mutationFn: remove });

  const changed = !variant || String(variant.size_grams) !== size || variant.form !== form || (variant.price_cents / 100).toFixed(2) !== price
    || String(variant.stock) !== stock || (variant.sku ?? '') !== sku || variant.is_active !== active;
  const stockNumber = Number(stock);

  const submit = async (nextActive = active) => {
    const result = variantSchema.safeParse({
      id: variant?.id, product_id: productId,
      size_grams: /^\d+$/.test(size.trim()) ? Number(size) : Number.NaN,
      form, price_cents: dollarsToCents(price) ?? Number.NaN,
      stock: /^\d+$/.test(stock.trim()) ? Number(stock) : Number.NaN,
      sku, is_active: nextActive,
    });
    if (!result.success) { setError(result.error.issues[0]?.message ?? 'Please check this option.'); return; }
    setError('');
    const saved = await saving.mutateAsync({ data: result.data }).catch(() => null);
    if (!saved) { setError('Not saved. Please try again.'); return; }
    if (!saved.ok) { setError(saved.error); return; }
    await refresh(KEYS.products);
    onDone?.();
  };

  return <li className="admin-option" data-off={!active}>
    <label className="admin-option-size"><span className="sr-only">Size</span>
      {customSize
        ? <span className="admin-money"><input inputMode="numeric" value={size} onChange={e => setSize(e.target.value)} aria-label="Size in grams" /><span>g</span></span>
        : <select value={size} onChange={e => { if (e.target.value === 'other') { setCustomSize(true); setSize(''); } else setSize(e.target.value); }}>
            {BAG_SIZES.map(([g, l]) => <option key={g} value={g}>{l}</option>)}
            <option value="other">Other size…</option>
          </select>}
    </label>
    <label><span className="sr-only">Form</span>
      <select value={form} onChange={e => setForm(e.target.value)}>{FORMS.map(([k, l]) => <option key={k} value={k}>{k === 'whole_bean' ? 'Whole bean' : l}</option>)}</select>
    </label>
    <label><span className="sr-only">Price</span><span className="admin-money"><span>$</span><input inputMode="decimal" placeholder="0.00" value={price} onChange={e => setPrice(e.target.value)} /></span></label>
    <label className="admin-option-stock"><span className="sr-only">Stock</span>
      <input inputMode="numeric" value={stock} onChange={e => setStock(e.target.value)} />
      {variant && !Number.isNaN(stockNumber) && (stockNumber === 0 ? <span className="admin-badge admin-badge-out">Sold out</span> : stockNumber <= LOW_STOCK ? <span className="admin-badge">Low</span> : null)}
    </label>
    <label><span className="sr-only">SKU</span><input placeholder="Optional" value={sku} maxLength={60} onChange={e => setSku(e.target.value)} /></label>
    <label className="admin-option-on"><span className="sr-only">Sell this option</span>
      <input type="checkbox" role="switch" checked={active} onChange={e => { setActive(e.target.checked); if (variant && !changed) void submit(e.target.checked); }} />
    </label>
    <div className="admin-option-actions">
      {changed && <button type="button" className="link" disabled={saving.isPending} onClick={() => submit()}>{saving.isPending ? 'Saving…' : variant ? 'Save' : 'Add'}</button>}
      {!variant && <button type="button" className="link" onClick={onDone}>Cancel</button>}
      {variant && <button type="button" className="admin-icon-btn" aria-label="Delete option" disabled={deleting.isPending} onClick={async () => {
        if (!window.confirm('Delete this option? This can’t be undone.')) return;
        const r = await deleting.mutateAsync({ data: { id: variant.id } }).catch(() => null);
        if (!r) setError('Not deleted. Please try again.'); else if (!r.ok) setError(r.error); else refresh(KEYS.products);
      }}><Trash2 size={15} /></button>}
    </div>
    {error && <p role="alert" className="admin-error admin-option-error">{error}</p>}
  </li>;
}
