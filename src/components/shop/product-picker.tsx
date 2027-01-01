import { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { bag, cart } from '@/lib/cart';
import { MAX_QUANTITY } from '@/lib/checkout';
import { formatPrice, formLabel, sizeLabel } from '@/lib/products';
import type { ShopProduct } from '@/lib/products.functions';
import { useShopAccess } from './use-shop';

const LOW = 5;

/** Choose size, whole bean or ground, and quantity for one coffee, then add it to the bag. */
export function ProductPicker({ product, image, onClose }: { product: ShopProduct | null; image: string; onClose: () => void }) {
  return <Dialog open={product !== null} onOpenChange={o => { if (!o) onClose(); }}>
    <DialogContent className="brand-dialog picker-dialog">
      {product && <Picker key={product.id} product={product} image={image} onClose={onClose} />}
    </DialogContent>
  </Dialog>;
}

function Picker({ product, image, onClose }: { product: ShopProduct; image: string; onClose: () => void }) {
  const { canBuy, preview } = useShopAccess();
  const variants = product.product_variants;
  const sizes = useMemo(() => [...new Set(variants.map(v => v.size_grams))].sort((a, b) => a - b), [variants]);
  const forms = useMemo(() => ['whole_bean', 'ground'].filter(f => variants.some(v => v.form === f)), [variants]);
  // Start on the first option that is in stock.
  const first = variants.find(v => v.stock > 0) ?? variants[0];
  const [size, setSize] = useState(first?.size_grams ?? sizes[0] ?? 0);
  const [form, setForm] = useState(first?.form ?? forms[0] ?? 'whole_bean');
  const [quantity, setQuantity] = useState(1);
  const variant = variants.find(v => v.size_grams === size && v.form === form) ?? null;
  const max = Math.min(MAX_QUANTITY, variant?.stock ?? 0);
  const qty = Math.min(quantity, Math.max(max, 1));

  return <div className="picker">
    <img className="picker-img" src={image} alt="" width={1152} height={1440} />
    <div className="picker-body">
      <DialogTitle className="font-display text-4xl font-medium tracking-tighter">{product.name}</DialogTitle>
      <DialogDescription>{product.description || 'Ethiopian coffee, roasted for every day.'}</DialogDescription>
      {variants.length === 0 ? <p className="soft">Sizes and prices will be confirmed soon.</p> : <>
        <fieldset className="picker-group"><legend>Size</legend>
          <div className="picker-chips">{sizes.map(g => <button key={g} type="button" aria-pressed={size === g} onClick={() => setSize(g)}>{sizeLabel(g)}</button>)}</div>
        </fieldset>
        <fieldset className="picker-group"><legend>Form</legend>
          <div className="picker-chips">{forms.map(f => {
            const exists = variants.some(v => v.size_grams === size && v.form === f);
            return <button key={f} type="button" aria-pressed={form === f} disabled={!exists} onClick={() => setForm(f)}>{formLabel(f)}</button>;
          })}</div>
        </fieldset>
        <div className="picker-buy">
          <p className="picker-price">{variant ? formatPrice(variant.price_cents * qty) : '—'}</p>
          <p className="picker-stock soft" aria-live="polite">
            {!variant ? 'Not available in this size and form.' : variant.stock === 0 ? 'Sold out' : variant.stock <= LOW ? `Only ${variant.stock} left` : 'In stock'}
          </p>
        </div>
        <div className="picker-actions">
          <div className="bag-qty" aria-label="Quantity">
            <button type="button" aria-label="One less" disabled={qty <= 1} onClick={() => setQuantity(Math.max(1, qty - 1))}><Minus size={14} /></button>
            <span>{qty}</span>
            <button type="button" aria-label="One more" disabled={qty >= max} onClick={() => setQuantity(qty + 1)}><Plus size={14} /></button>
          </div>
          <button type="button" className="btn" disabled={!canBuy || !variant || variant.stock === 0} onClick={() => {
            if (!variant) return;
            cart.add(variant.id, qty);
            onClose();
            bag.open();
          }}>{!canBuy ? 'Shop opens soon' : variant?.stock === 0 ? 'Sold out' : 'Add to bag'}</button>
        </div>
        {preview && <p className="bag-preview">Preview: the shop is closed to customers, but you can try the bag as the admin.</p>}
      </>}
    </div>
  </div>;
}
