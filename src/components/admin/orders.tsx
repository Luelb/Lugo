import { useMemo, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, ChevronDown, Copy, ExternalLink, Printer, Search, Tag } from 'lucide-react';
import { dateFormat } from '@/lib/admin';
import { buyLabel, getLabelLink, listOrders, quoteLabel, saveOrderNotes, setOrderStatus, voidLabel } from '@/lib/admin.functions';
import { ORDER_STATUS_LABELS, lineText, nextStatuses, type OrderStatus } from '@/lib/orders';
import { formatPrice } from '@/lib/products';
import { ONE_POUND_OZ, currentLabel, estimateWeightOz, parseLabelRecord } from '@/lib/shipping';
import { printPackingSlip } from './packing-slip';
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
  label_bought: 'Label bought', label_voided: 'Label voided', label_test: 'Test label made',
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
        <p className="admin-order-contact"><button type="button" className="link" onClick={() => printPackingSlip(o)}><Printer size={14} /> Print packing slip</button></p>
        {o.stripe_payment_intent_id && <p className="admin-order-contact"><a href={`https://dashboard.stripe.com/payments/${o.stripe_payment_intent_id}`} target="_blank" rel="noopener noreferrer">Open payment in Stripe <ExternalLink size={13} /></a></p>}
      </div>
    </div>
    <LabelPanel order={o} />
    <StatusActions order={o} />
    <Notes order={o} />
    <details className="admin-order-history"><summary>History</summary>
      <ul>{history.map((e, i) => <li key={i}><span className="soft">{dateFormat.format(new Date(e.created_at))}</span> {EVENT_LABELS[e.event] ?? e.event}{eventNote(e) ? ` · ${eventNote(e)}` : ''}</li>)}</ul>
    </details>
  </div>;
}

function eventNote(e: { event: string; note: string | null }) {
  if (e.event !== 'label_bought' && e.event !== 'label_test') return e.note;
  const r = parseLabelRecord(e.note);
  return r ? `${r.service}${r.amount_cents ? ` ${formatPrice(r.amount_cents)}` : ''} · ${r.weight_oz} oz${r.test ? ' · test label' : ''}` : null;
}

/** A tab opened during the click itself, so the browser doesn't block it; it's pointed at the PDF once it's ready. */
function openTab() {
  const tab = window.open('', '_blank');
  if (tab) { tab.opener = null; tab.document.title = 'Preparing label…'; tab.document.body.textContent = 'Preparing label…'; }
  return tab;
}
function sendTab(tab: Window | null, url: string | null) {
  if (!url) { tab?.close(); return; }
  if (tab) tab.location.href = url; else window.open(url, '_blank', 'noopener');
}

function LabelPanel({ order: o }: { order: Order }) {
  const quote = useServerFn(quoteLabel);
  const buy = useServerFn(buyLabel);
  const link = useServerFn(getLabelLink);
  const voidIt = useServerFn(voidLabel);
  const refresh = useRefresh();
  const label = currentLabel(o.order_events);
  const [weight, setWeight] = useState(() => String(estimateWeightOz(o.order_items)));
  const [error, setError] = useState('');
  const [test, setTest] = useState(false);
  const [done, setDone] = useState('');
  const oz = Number(weight);
  const price = useMutation({
    mutationFn: () => { setDone(''); return quote({ data: { id: o.id, weight_oz: oz, test } }); },
    onSuccess: r => setError(r.ok ? '' : r.error),
    onError: () => setError('Couldn’t get a price. Please try again.'),
  });
  const rate = price.data?.ok ? price.data : null;
  const purchase = useMutation({
    mutationFn: async (tab: Window | null) => {
      if (!rate) { tab?.close(); return; }
      try {
        const r = await buy({ data: { id: o.id, rate_id: rate.rate.rate_id, weight_oz: oz, test: rate.test } });
        setError(r.ok ? '' : r.error);
        setDone(r.ok && r.test ? 'Test label opened in a new tab. The order wasn’t changed and nobody was emailed.' : '');
        sendTab(tab, r.ok ? r.label_url : null);
      } catch (e) { tab?.close(); throw e; }
    },
    onError: () => setError('Something went wrong. Refresh before trying again, in case the label was bought.'),
    onSettled: () => { price.reset(); refresh(KEYS.orders); },
  });
  const print = useMutation({
    mutationFn: async (tab: Window | null) => {
      try {
        const r = await link({ data: { id: o.id } });
        setError(r.ok ? '' : r.error);
        sendTab(tab, r.ok ? r.label_url : null);
      } catch (e) { tab?.close(); throw e; }
    },
    onError: () => setError('Couldn’t open the label. Please try again.'),
  });
  const cancel = useMutation({
    mutationFn: () => voidIt({ data: { id: o.id } }),
    onSuccess: r => setError(r.ok ? '' : r.error),
    onError: () => setError('The label wasn’t voided. Please try again.'),
    onSettled: () => refresh(KEYS.orders),
  });

  if (label) {
    if (o.status !== 'shipped') return null;
    return <div className="admin-label">
      <p><Tag size={16} aria-hidden="true" /> <strong>{label.service} label</strong>{label.amount_cents ? ` · ${formatPrice(label.amount_cents)}` : ''}{label.test && <span className="admin-label-test">Test label, can’t be mailed</span>}</p>
      <div className="admin-label-row">
        <button type="button" className="btn admin-btn" disabled={print.isPending} onClick={() => print.mutate(openTab())}><Printer size={16} /> {print.isPending ? 'Opening…' : 'Print label'}</button>
        <button type="button" className="link" disabled={cancel.isPending} onClick={() => { if (window.confirm('Void this label? Only do this if it hasn’t been mailed. Shippo refunds unused USPS labels, which can take a few weeks. The order goes back to “Packed”.')) cancel.mutate(); }}>{cancel.isPending ? 'Voiding…' : 'Void label'}</button>
      </div>
      {error && <p role="alert" className="admin-error">{error}</p>}
    </div>;
  }
  if (o.status !== 'paid' && o.status !== 'packed') return null;
  const busy = price.isPending || purchase.isPending;
  return <div className="admin-label">
    <p><Tag size={16} aria-hidden="true" /> <strong>USPS label</strong></p>
    <div className="admin-label-row">
      <label className="admin-label-weight">Packed weight
        <input type="number" inputMode="decimal" min={0.5} max={1120} step={0.1} value={weight} disabled={busy}
          onChange={e => { setWeight(e.target.value); price.reset(); setError(''); }} /> oz
      </label>
      <label className="admin-check"><input type="checkbox" checked={test} disabled={busy} onChange={e => { setTest(e.target.checked); price.reset(); setError(''); }} />Test label (free, can’t be mailed)</label>
      {!rate && <button type="button" className="btn admin-btn" disabled={busy || !(oz >= 0.5)} onClick={() => price.mutate()}>{price.isPending ? 'Checking…' : 'Get USPS price'}</button>}
    </div>
    {oz >= ONE_POUND_OZ - 0.5 && oz < ONE_POUND_OZ && <p className="soft admin-label-note">Close to 1 lb. At 16 oz and over, the label costs more.</p>}
    {rate && <div className="admin-label-quote">
      <p>{rate.rate.service} · <strong>{formatPrice(rate.rate.amount_cents)}</strong>{rate.rate.terms ? ` · ${rate.rate.terms}` : rate.rate.days ? ` · about ${rate.rate.days} days` : ''}</p>
      {rate.test && <p className="admin-label-test">Test: makes a free sample label. The order stays as it is and nobody is emailed.</p>}
      {rate.address_warning && <p className="admin-order-alert" role="alert"><AlertTriangle size={16} aria-hidden="true" />{rate.address_warning}</p>}
      <div className="admin-label-row">
        <button type="button" className="btn admin-btn" disabled={busy} onClick={() => purchase.mutate(openTab())}>{purchase.isPending ? 'Buying…' : rate.test ? 'Make test label' : `Buy label · ${formatPrice(rate.rate.amount_cents)}`}</button>
        <button type="button" className="link" disabled={busy} onClick={() => price.reset()}>Change weight</button>
      </div>
      {!rate.test && <p className="soft admin-label-note">Buying charges your Shippo card, marks the order shipped and emails the customer their tracking link.</p>}
    </div>}
    {done && <p role="status" className="soft admin-label-note">{done}</p>}
    {error && <p role="alert" className="admin-error">{error}</p>}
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
      <button type="button" className="btn admin-btn admin-btn-quiet" disabled={busy} onClick={() => change.mutate('shipped')}>Mark shipped (label bought elsewhere)</button>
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
