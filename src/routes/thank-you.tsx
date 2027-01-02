import { Link, createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { RoastPage, RoastSection } from '@/components/roast';
import { SiteHeader } from '@/components/site-header';
import { cart } from '@/lib/cart';
import { lineText } from '@/lib/orders';
import { confirmOrder } from '@/lib/orders.functions';
import { formatPrice } from '@/lib/products';

// Stripe sends the customer here after paying. Rendered in the browser and loaded by POST,
// so order details are never in cached HTML.
export const Route = createFileRoute('/thank-you')({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { session_id: string } => ({ session_id: typeof search['session_id'] === 'string' ? search['session_id'] : '' }),
  head: () => ({ meta: [{ title: 'Thank you — Lugo Coffee' }, { name: 'robots', content: 'noindex, nofollow' }, { name: 'referrer', content: 'no-referrer' }] }),
  component: ThankYou,
});

function ThankYou() {
  const { session_id } = Route.useSearch();
  const confirm = useServerFn(confirmOrder);
  const order = useQuery({
    queryKey: ['order-confirmation', session_id],
    queryFn: () => confirm({ data: { session_id } }),
    enabled: /^cs_/.test(session_id),
    retry: 2,
    // A card can take a moment to confirm: check again for up to a minute.
    refetchInterval: q => (q.state.data && !q.state.data.paid && q.state.dataUpdateCount < 12 ? 5000 : false),
  });
  const o = order.data;
  useEffect(() => { if (o?.paid) cart.clear(); }, [o?.paid]);

  return <RoastPage>
    <a className="skip-link" href="#main">Skip to content</a>
    <SiteHeader />
    <main id="main"><RoastSection roast="raw" className="checkout-page thanks-page">
      {!/^cs_/.test(session_id) || (order.isSuccess && !o)
        ? <><h1>Order not found</h1><p className="thanks-lead">We couldn’t find this order. If you paid, your confirmation email has the details.</p><Link to="/contact" className="link">Contact us</Link></>
        : order.isPending ? <><h1>One moment…</h1><p className="thanks-lead" role="status">Checking your payment.</p></>
        : order.isError ? <><h1>One moment…</h1><p className="thanks-lead" role="alert">We couldn’t check your payment just now. <button type="button" className="link" onClick={() => order.refetch()}>Try again</button></p></>
        : o && !o.paid ? <><h1>Almost there</h1><p className="thanks-lead" role="status">We haven’t received the payment for order #{o.order_number} yet. If you paid, it will appear in a moment and we’ll email you.</p><Link to="/checkout" className="link">Back to checkout</Link></>
        : o && <>
          <h1>Thank you{o.first_name ? `, ${o.first_name}` : ''}.</h1>
          <p className="thanks-lead">Order #{o.order_number} is paid. A confirmation is on its way to {o.email}. It ships within 2–3 business days, and we’ll email you the tracking link.</p>
          <div className="checkout-summary thanks-summary">
            <h2>Order #{o.order_number}</h2>
            <ul className="bag-lines">{o.lines.map((l, i) => <li key={i} className="bag-line"><span>{lineText(l)}</span><span>{formatPrice(l.line_total_cents)}</span></li>)}</ul>
            <dl className="bag-totals">
              <div><dt>Subtotal</dt><dd>{formatPrice(o.subtotal_cents)}</dd></div>
              {o.discount_cents > 0 && <div><dt>Discount</dt><dd>−{formatPrice(o.discount_cents)}</dd></div>}
              <div><dt>Shipping</dt><dd>{o.shipping_cents === 0 ? 'Free' : formatPrice(o.shipping_cents)}</dd></div>
              <div className="bag-total"><dt>Total <span className="soft">(tax included)</span></dt><dd>{formatPrice(o.total_cents)}</dd></div>
            </dl>
          </div>
          <Link to="/" className="btn">Back to Lugo</Link>
        </>}
    </RoastSection></main>
  </RoastPage>;
}
