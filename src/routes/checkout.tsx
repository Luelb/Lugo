import { Link, createFileRoute } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { RoastPage, RoastSection } from '@/components/roast';
import { SiteHeader } from '@/components/site-header';
import { useQuote, useShopAccess } from '@/components/shop/use-shop';
import { cart, useCart } from '@/lib/cart';
import { US_STATES, shippingDetailsSchema } from '@/lib/checkout';
import { formatPrice, formLabel, sizeLabel } from '@/lib/products';
import { startCheckout } from '@/lib/orders.functions';

// The bag is kept in this browser, so the page renders in the browser too.
export const Route = createFileRoute('/checkout')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Checkout — Lugo Coffee' }, { name: 'robots', content: 'noindex, nofollow' }] }),
  component: Checkout,
});

function Checkout() {
  const items = useCart();
  const { canBuy, preview } = useShopAccess();
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState('');
  const quote = useQuote(items, applied);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const start = useServerFn(startCheckout);
  const q = quote.data;
  const blocked = !q || q.lines.length === 0 || q.lines.some(l => l.problem === 'sold_out');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = shippingDetailsSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!result.success) { setError(result.error.issues[0]?.message ?? 'Please check your details.'); return; }
    if (blocked) { setError('Please fix the items in your bag first.'); return; }
    setError('');
    setPaying(true);
    try {
      // A fresh key per attempt; the server uses it so a retried request never makes a second order.
      const send = () => start({ data: { items, discount_code: applied, details: result.data, idempotency_key: crypto.randomUUID() } });
      let res = await send();
      if (!res.ok && res.retry) res = await send();
      if (res.ok) { window.location.assign(res.url); return; }
      setError(res.error);
      void quote.refetch();
    } catch {
      setError('Something went wrong. Please try again; you haven’t been charged.');
    }
    setPaying(false);
  };

  return <RoastPage>
    <a className="skip-link" href="#main">Skip to content</a>
    <SiteHeader />
    <main id="main"><RoastSection roast="raw" className="checkout-page">
      <h1>Checkout</h1>
      {!canBuy ? <div className="checkout-empty"><p>Our shop isn’t open yet. Your bag will be here when it opens.</p><Link to="/" className="link">Back to Lugo</Link></div>
        : items.length === 0 ? <div className="checkout-empty"><p>Your bag is empty.</p><Link to="/" hash="coffee" className="btn">Explore our coffee</Link></div>
        : <div className="checkout-grid">
          <form className="contact-form checkout-form" onSubmit={submit} noValidate>
            {preview && <p className="bag-preview">Preview: the shop is closed to customers.</p>}
            <h2>Contact</h2>
            <label htmlFor="c-email">Email</label><input id="c-email" name="email" type="email" autoComplete="email" required maxLength={254} />
            <label htmlFor="c-phone">Phone <span className="soft">(optional, for delivery questions)</span></label><input id="c-phone" name="phone" type="tel" autoComplete="tel" maxLength={30} />
            <h2>Shipping address</h2>
            <p className="soft checkout-hint">We ship within the United States, within 2–3 business days.</p>
            <label htmlFor="c-name">Full name</label><input id="c-name" name="name" autoComplete="name" required maxLength={100} />
            <label htmlFor="c-line1">Street address</label><input id="c-line1" name="line1" autoComplete="address-line1" required maxLength={120} />
            <label htmlFor="c-line2">Apartment, suite <span className="soft">(optional)</span></label><input id="c-line2" name="line2" autoComplete="address-line2" maxLength={120} />
            <div className="checkout-row">
              <div><label htmlFor="c-city">City</label><input id="c-city" name="city" autoComplete="address-level2" required maxLength={80} /></div>
              <div><label htmlFor="c-state">State</label>
                <select id="c-state" name="state" autoComplete="address-level1" required defaultValue="">
                  <option value="" disabled>Choose</option>
                  {US_STATES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                </select>
              </div>
              <div><label htmlFor="c-zip">ZIP code</label><input id="c-zip" name="postal_code" autoComplete="postal-code" inputMode="numeric" required maxLength={10} /></div>
            </div>
            {error && <p role="alert">{error}</p>}
            <button className="btn" type="submit" disabled={paying || (quote.isFetching && !q)}>{paying ? 'Opening secure payment…' : 'Continue to payment'}</button>
            <p className="soft checkout-hint checkout-secure">You’ll pay on Stripe’s secure page. Your card details never reach our site.</p>
          </form>

          <aside className="checkout-summary" aria-label="Order summary">
            <h2>Order summary</h2>
            {quote.isPending ? <p className="soft">Loading…</p>
              : quote.isError || !q ? <p role="alert">Your order couldn’t be priced. <button type="button" className="link" onClick={() => quote.refetch()}>Try again</button></p>
              : <>
                <ul className="bag-lines">
                  {q.lines.map(line => <li key={line.variant_id} className="bag-line">
                    <div className="bag-line-main">
                      <p className="bag-line-name">{line.product_name} <span className="soft">× {line.quantity}</span></p>
                      <p className="soft">{sizeLabel(line.size_grams)} · {formLabel(line.form)}</p>
                      {line.problem === 'sold_out' && <p className="bag-warn">Sold out. Remove it from your bag to continue.</p>}
                      {line.problem === 'reduced' && <p className="bag-warn">Only {line.stock} left, so we’ve lowered the quantity.</p>}
                    </div>
                    <div className="bag-line-side"><span>{formatPrice(line.line_total_cents)}</span></div>
                  </li>)}
                </ul>
                {q.removed.length > 0 && <p className="bag-warn">Some items are no longer available and were left out. <button type="button" className="link" onClick={() => q.removed.forEach(id => cart.remove(id))}>Remove them</button></p>}
                <form className="checkout-code" onSubmit={e => { e.preventDefault(); setApplied(code.trim().toUpperCase()); }}>
                  <label htmlFor="c-code" className="sr-only">Discount code</label>
                  <input id="c-code" placeholder="Discount code" value={code} maxLength={40} autoCapitalize="characters" onChange={e => setCode(e.target.value)} />
                  <button type="submit" className="link" disabled={!code.trim()}>Apply</button>
                </form>
                {applied && q.discount_error && <p role="alert" className="bag-warn">{q.discount_error}</p>}
                <dl className="bag-totals">
                  <div><dt>Subtotal</dt><dd>{formatPrice(q.subtotal_cents)}</dd></div>
                  {q.discount && <div><dt>Discount <span className="soft">({q.discount.code})</span> <button type="button" className="link" onClick={() => { setApplied(''); setCode(''); }}>Remove</button></dt><dd>−{formatPrice(q.discount_cents)}</dd></div>}
                  <div><dt>Shipping</dt><dd>{q.shipping_cents === 0 ? 'Free' : formatPrice(q.shipping_cents)}</dd></div>
                  <div className="bag-total"><dt>Total <span className="soft">(tax included)</span></dt><dd>{formatPrice(q.total_cents)}</dd></div>
                </dl>
                {q.free_shipping_remaining_cents > 0 && <p className="soft bag-note">Add {formatPrice(q.free_shipping_remaining_cents)} more for free shipping.</p>}
              </>}
          </aside>
        </div>}
    </RoastSection></main>
  </RoastPage>;
}
