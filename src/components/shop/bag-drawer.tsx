import { Link } from '@tanstack/react-router';
import { Minus, Plus, X } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { bag, cart, cartCount, useBagOpen, useCart } from '@/lib/cart';
import { MAX_QUANTITY } from '@/lib/checkout';
import { formatPrice, formLabel, sizeLabel } from '@/lib/products';
import { useQuote, useShopAccess } from './use-shop';

export function BagButton() {
  const items = useCart();
  const count = cartCount(items);
  return <>
    <button type="button" onClick={bag.open} aria-label={`Shopping bag, ${count} ${count === 1 ? 'item' : 'items'}`}>Bag ({count})</button>
    <BagDrawer />
  </>;
}

function BagDrawer() {
  const open = useBagOpen();
  const items = useCart();
  const { canBuy, preview } = useShopAccess();
  const quote = useQuote(items);
  const q = quote.data;
  return <Sheet open={open} onOpenChange={o => (o ? bag.open() : bag.close())}>
    <SheetContent side="right" className="bag-drawer">
      <SheetTitle className="bag-title">Your bag</SheetTitle>
      {items.length === 0 ? <>
        <SheetDescription className="bag-empty">{canBuy ? 'Your bag is empty.' : 'Good things are brewing. Our shop opens soon; for now, explore Medium and Dark roast.'}</SheetDescription>
        <Link to="/" hash="coffee" className="btn bag-cta" onClick={bag.close}>Explore our coffee</Link>
      </> : <>
        <SheetDescription className="sr-only">Items in your bag</SheetDescription>
        {preview && <p className="bag-preview">Preview: the shop is closed to customers.</p>}
        {quote.isPending ? <p className="soft">Loading…</p>
          : quote.isError || !q ? <p role="alert">Your bag couldn’t be loaded. <button type="button" className="link" onClick={() => quote.refetch()}>Try again</button></p>
          : <>
            <ul className="bag-lines">
              {q.lines.map(line => <li key={line.variant_id} className="bag-line">
                <div className="bag-line-main">
                  <p className="bag-line-name">{line.product_name}</p>
                  <p className="soft">{sizeLabel(line.size_grams)} · {formLabel(line.form)}</p>
                  {line.problem === 'sold_out' && <p className="bag-warn">Sold out. Please remove it.</p>}
                  {line.problem === 'reduced' && <p className="bag-warn">Only {line.stock} left.</p>}
                  <div className="bag-qty">
                    <button type="button" aria-label="One less" onClick={() => cart.set(line.variant_id, (items.find(i => i.variant_id === line.variant_id)?.quantity ?? 1) - 1)}><Minus size={14} /></button>
                    <span aria-live="polite">{items.find(i => i.variant_id === line.variant_id)?.quantity ?? line.quantity}</span>
                    <button type="button" aria-label="One more" disabled={(items.find(i => i.variant_id === line.variant_id)?.quantity ?? 0) >= Math.min(MAX_QUANTITY, line.stock)} onClick={() => cart.add(line.variant_id, 1)}><Plus size={14} /></button>
                  </div>
                </div>
                <div className="bag-line-side">
                  <span>{formatPrice(line.line_total_cents)}</span>
                  <button type="button" className="bag-remove" aria-label={`Remove ${line.product_name}`} onClick={() => cart.remove(line.variant_id)}><X size={16} /></button>
                </div>
              </li>)}
            </ul>
            {q.removed.length > 0 && <p className="bag-warn">Some items are no longer available and were left out. <button type="button" className="link" onClick={() => q.removed.forEach(id => cart.remove(id))}>Remove them</button></p>}
            <dl className="bag-totals">
              <div><dt>Subtotal</dt><dd>{formatPrice(q.subtotal_cents)}</dd></div>
              <div><dt>Shipping</dt><dd>{q.shipping_cents === 0 ? 'Free' : formatPrice(q.shipping_cents)}</dd></div>
            </dl>
            {q.free_shipping_remaining_cents > 0 && <p className="soft bag-note">Add {formatPrice(q.free_shipping_remaining_cents)} more for free shipping.</p>}
            {canBuy
              ? <Link to="/checkout" className="btn bag-cta" onClick={bag.close} disabled={q.lines.every(l => l.quantity === 0)}>Checkout</Link>
              : <p className="bag-note">Our shop opens soon. Your bag will be here when it does.</p>}
          </>}
      </>}
    </SheetContent>
  </Sheet>;
}
