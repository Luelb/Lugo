import { useMemo, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, ChevronDown, Copy, ExternalLink, Search } from 'lucide-react';
import { dateFormat } from '@/lib/admin';
import { listOrders, saveOrderNotes, setOrderStatus } from '@/lib/admin.functions';
import { ORDER_STATUS_LABELS, lineText, nextStatuses, type OrderStatus } from '@/lib/orders';
import { formatPrice } from '@/lib/products';
import { KEYS, useRefresh } from './queries';

type Order = Awaited<ReturnType<typeof listOrders>>[number];

const VIEWS = [
  { id: 'ship', label: 'To ship', match: ['paid', 'packed'] },
  { id: 'shipped', label: 'Shipped', match: ['shipped', 'delivered'] },
  { id: 'unpaid', label: 'Not paid', match: ['pending', 'cancelled'] },
  { id: 'refunded', label: 'Refunded', match: ['refunded'] },
  { id: 'all', label: 'All', match: null },
] as const;
type View = (typeof VIEWS)[number]['id'];

const FLAGS = new Set(['stock_problem', 'payment_mismatch']);
const EVENT_LABELS: Record<string, string> = {
  created: 'Order started', paid: 'Paid', stock_problem: 'Stock problem', payment_mismatch: 'Payment didn’t match', payment_setup_failed: 'Payment page failed',
  packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded',
};

export function Orders() {
  const load = useServerFn(listOrders);
  const orders = useQuery({ queryKey: KEYS.orders, queryFn: () => load(), refetchInterval: 60_000 });
  const [view, setView] = useState<View>('ship');
  const [query, setQuery] = useState('');
  const rows = orders.data ?? [];
  const shown = useMemo(() => {
    const match = VIEWS.find(v => v.id === view)?.match;
    const q = query.trim().toLowerCase().replace(/^#/, '');
    return rows.filter(o => (!match || (match as readonly string[]).includes(o.status))
      && (!q || String(o.order_number).includes(q) || (o.customer_name ?? '').toLowerCase().includes(q) || o.customer_email.includes(q)))
      // The oldest paid order is packed first.
      .sort((a, b) => view === 'ship' ? a.created_at.localeCompare(b.created_at) : b.created_at.localeCompare(a.created_at));
  }, [rows, view, query]);
  const count = (id: View) => { const m = VIEWS.find(v => v.id === id)?.match; return m ? rows.filter(o => (m as readonly string[]).includes(o.status)).length : rows.length; };

  return <section>
    <h1 className="admin-title">Orders</h1>
    <p className="soft admin-lead">Paid orders appear here as soon as Stripe confirms them, oldest first under To ship. Refunds are made in Stripe; then mark the order refunded here.</p>
    {orders.isPending ? <p className="soft">Loading…</p>
      : orders.isError ? <p role="alert">Orders couldn’t be loaded. <button type="button" className="link" onClick={() => orders.refetch()}>Try again</button></p>
      : <>
        <div className="admin-filters">
          <div className="admin-chips" role="group" aria-label="Show">
            {VIEWS.map(v => <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}>{v.label} ({count(v.id)})</button>)}
          </div>
          <label className="admin-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search</span>
            <input type="search" placeholder="Order #, name or email" value={query} onChange={e => setQuery(e.target.value)} />
          </label>
        </div>
        <ul className="admin-list admin-orders">
          {shown.length === 0 && <li className="soft">{rows.length ? 'No orders here.' : 'No orders yet. They’ll appear here when customers pay.'}</li>}
          {shown.map(o => <OrderRow key={o.id} order={o} />)}
        </ul>
      </>}
  </section>;
}

function OrderRow({ order: o }: { order: Order }) {
  const [open, setOpen] = useState(false);
  const flagged = o.order_events.some(e => FLAGS.has(e.event));
  const bags = o.order_items.reduce((n, i) => n + i.quantity, 0);
  return <li className="admin-order" data-open={open}>
    <button type="button" className="admin-order-head" aria-expanded={open} onClick={() => setOpen(v => !v)}>
      <span className="admin-order-no">#{o.order_number}</span>
      <span className="admin-order-who"><strong>{o.customer_name ?? o.customer_email}</strong><span className="soft">{dateFormat.format(new Date(o.created_at))} · {bags} {bags === 1 ? 'bag' : 'bags'}</span></span>
      {flagged && <AlertTriangle size={16} className="admin-order-flag" aria-label="Needs attention" />}
      <span className={`admin-status admin-status-${o.status}`}>{ORDER_STATUS_LABELS[o.status as OrderStatus] ?? o.status}</span>
      <span className="admin-order-total">{formatPrice(o.total_cents)}</span>
      <ChevronDown size={18} aria-hidden="true" className="admin-order-chev" />
    </button>
    {open && <OrderDetail order={o} />}
  </li>;
}

function OrderDetail({ order: o }: { order: Order }) {
  const address = [o.customer_name, o.ship_line1, o.ship_line2, `${o.ship_city ?? ''}, ${o.ship_state ?? ''} ${o.ship_postal_code ?? ''}`].filter(Boolean).join('\n');
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(address); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ } };
  const flags = o.order_events.filter(e => FLAGS.has(e.event));
  const history = [...o.order_events].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return <div className="admin-order-body">
    {flags.map((f, i) => <p key={i} className="admin-order-alert" role="alert"><AlertTriangle size={16} aria-hidden="true" />{f.note ?? EVENT_LABELS[f.event]}</p>)}
    <div className="admin-order-grid">
      <div>
        <h3>Items</h3>
        <ul className="admin-order-items">{o.order_items.map((i, n) => <li key={n}><span>{lineText(i)}</span><span>{formatPrice(i.line_total_cents)}</span></li>)}</ul>
        <dl className="bag-totals admin-order-totals">
          <div><dt>Subtotal</dt><dd>{formatPrice(o.subtotal_cents)}</dd></div>
          {o.discount_cents > 0 && <div><dt>Discount</dt><dd>−{formatPrice(o.discount_cents)}</dd></div>}
          <div><dt>Shipping</dt><dd>{o.shipping_cents === 0 ? 'Free' : formatPrice(o.shipping_cents)}</dd></div>
          <div className="bag-total"><dt>Total</dt><dd>{formatPrice(o.total_cents)}</dd></div>
        </dl>
      </div>
      <div>
        <h3>Ship to</h3>
        <p className="admin-order-address">{address}</p>
        <button type="button" className="link" onClick={copy}><Copy size={14} /> {copied ? 'Copied' : 'Copy address'}</button>
        <p className="admin-order-contact"><a href={`mailto:${o.customer_email}`}>{o.customer_email}</a>{o.customer_phone && <><br /><a href={`tel:${o.customer_phone}`}>{o.customer_phone}</a></>}</p>
        {o.tracking_number && <p className="admin-order-contact">{o.carrier} {o.tracking_url ? <a href={o.tracking_url} target="_blank" rel="noopener noreferrer">{o.tracking_number}</a> : o.tracking_number}</p>}
        {o.stripe_payment_intent_id && <p className="admin-order-contact"><a href={`https://dashboard.stripe.com/payments/${o.stripe_payment_intent_id}`} target="_blank" rel="noopener noreferrer">Open payment in Stripe <ExternalLink size={13} /></a></p>}
      </div>
    </div>
    <StatusActions order={o} />
    <Notes order={o} />
    <details className="admin-order-history"><summary>History</summary>
      <ul>{history.map((e, i) => <li key={i}><span className="soft">{dateFormat.format(new Date(e.created_at))}</span> {EVENT_LABELS[e.event] ?? e.event}{e.note ? ` · ${e.note}` : ''}</li>)}</ul>
    </details>
  </div>;
}

function StatusActions({ order: o }: { order: Order }) {
  const update = useServerFn(setOrderStatus);
  const refresh = useRefresh();
  const [carrier, setCarrier] = useState('USPS');
  const [tracking, setTracking] = useState('');
  const [restock, setRestock] = useState(true);
  const [error, setError] = useState('');
  const change = useMutation({
    mutationFn: (status: 'paid' | 'packed' | 'shipped' | 'delivered' | 'cancelled' | 'refunded') =>
      update({ data: { id: o.id, status, carrier, tracking_number: tracking, restore_stock: restock } }),
    onSuccess: r => setError(r.ok ? '' : r.error),
    onError: () => setError('Not saved. Please try again.'),
    onSettled: () => refresh(KEYS.orders),
  });
  const next = nextStatuses(o.status);
  if (!next.length) return null;
  const busy = change.isPending;
  return <div className="admin-order-actions">
    {next.includes('packed') && <button type="button" className="btn admin-btn" disabled={busy} onClick={() => change.mutate('packed')}>Mark packed</button>}
    {next.includes('shipped') && <div className="admin-ship">
      <label><span className="sr-only">Carrier</span><select value={carrier} onChange={e => setCarrier(e.target.value)}>{['USPS', 'UPS', 'FedEx', 'Other'].map(c => <option key={c}>{c}</option>)}</select></label>
      <label><span className="sr-only">Tracking number</span><input placeholder="Tracking number (optional)" value={tracking} maxLength={60} onChange={e => setTracking(e.target.value)} /></label>
      <button type="button" className="btn admin-btn" disabled={busy} onClick={() => change.mutate('shipped')}>Mark shipped</button>
    </div>}
    {next.includes('delivered') && <button type="button" className="btn admin-btn" disabled={busy} onClick={() => change.mutate('delivered')}>Mark delivered</button>}
    {next.includes('paid') && <button type="button" className="link" disabled={busy} onClick={() => change.mutate('paid')}>Back to “to pack”</button>}
    {next.includes('cancelled') && <button type="button" className="link" disabled={busy} onClick={() => { if (window.confirm('Cancel this unpaid order?')) change.mutate('cancelled'); }}>Cancel order</button>}
    {next.includes('refunded') && <div className="admin-refund">
      <label className="admin-check"><input type="checkbox" checked={restock} onChange={e => setRestock(e.target.checked)} />Put the bags back in stock</label>
      <button type="button" className="link" disabled={busy} onClick={() => { if (window.confirm('Mark as refunded? Make the refund in Stripe first; this only records it here.')) change.mutate('refunded'); }}>Mark refunded</button>
    </div>}
    {error && <p role="alert" className="admin-error">{error}</p>}
  </div>;
}

function Notes({ order: o }: { order: Order }) {
  const save = useServerFn(saveOrderNotes);
  const refresh = useRefresh();
  const [notes, setNotes] = useState(o.admin_notes ?? '');
  const mutation = useMutation({ mutationFn: () => save({ data: { id: o.id, notes } }), onSettled: () => refresh(KEYS.orders) });
  const changed = notes !== (o.admin_notes ?? '');
  return <div className="admin-order-notes">
    <label htmlFor={`notes-${o.id}`}>Private notes</label>
    <textarea id={`notes-${o.id}`} rows={2} maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Only you see these" />
    {changed && <button type="button" className="link" disabled={mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending ? 'Saving…' : 'Save notes'}</button>}
    {mutation.data && !mutation.data.ok && <p role="alert" className="admin-error">{mutation.data.error}</p>}
  </div>;
}
