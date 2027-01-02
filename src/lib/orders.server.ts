// Server-only: creates orders and records payments with the service role.
import { notifyOwner } from '@lovable.dev/email-js';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { buildQuote } from './checkout.server';
import { sendTemplateEmail } from './email-templates/send-email';
import { MIN_CHARGE_CENTS, SUPPORT_EMAIL, lineText, orderDescription, returnOrigin, type OrderLine } from './orders';
import { formatPrice } from './products';
import { StripeError, createCheckoutSession, getCheckoutSession, type CheckoutSession } from './stripe.server';
import type { CartItem, ShippingDetails } from './checkout';

type StartInput = { items: CartItem[]; discount_code: string; details: ShippingDetails; idempotency_key: string };
export type StartResult = { ok: true; url: string } | { ok: false; error: string; retry?: boolean };

const event = (order_id: string, name: string, note?: string) =>
  supabaseAdmin.from('order_events').insert({ order_id, event: name, note: note ?? null });

/** Whether the request comes from the signed-in admin (they may try checkout while the shop is closed). */
export async function requestIsAdmin(authorization: string | null) {
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token || token.split('.').length !== 3) return false;
  const { data } = await supabaseAdmin.auth.getUser(token);
  if (!data.user) return false;
  const { data: admin, error } = await supabaseAdmin.rpc('has_role', { _user_id: data.user.id, _role: 'admin' });
  return !error && admin === true;
}

/** Saves the order as not paid yet, then opens a Stripe payment page for its stored total. */
export async function startCheckout(input: StartInput, origin: string | null, isAdmin: () => Promise<boolean>): Promise<StartResult> {
  // A repeated click sends the same key: reuse that order's payment page instead of making a second order.
  const existing = await supabaseAdmin.from('orders').select('id, status, stripe_checkout_session_id').eq('idempotency_key', input.idempotency_key).maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) {
    const sessionId = existing.data.stripe_checkout_session_id;
    if (existing.data.status === 'pending' && sessionId) {
      const session = await getCheckoutSession(sessionId);
      if (session.status === 'open' && session.url) return { ok: true, url: session.url };
    }
    return { ok: false, error: 'Please try again.', retry: true };
  }

  const quote = await buildQuote(input.items, input.discount_code);
  if (!quote.shop_open && !(await isAdmin())) return { ok: false, error: 'Our shop isn’t open yet.' };
  if (quote.lines.length === 0 || quote.removed.length > 0 || quote.lines.some(l => l.problem)) {
    return { ok: false, error: 'Your bag has changed. Please check it and try again.' };
  }
  if (input.discount_code && !quote.discount) return { ok: false, error: quote.discount_error ?? 'This code isn’t valid.' };
  if (quote.total_cents < MIN_CHARGE_CENTS) return { ok: false, error: 'This order is too small to pay by card.' };

  const d = input.details;
  const created = await supabaseAdmin.from('orders').insert({
    idempotency_key: input.idempotency_key, status: 'pending',
    customer_email: d.email, customer_name: d.name, customer_phone: d.phone || null,
    ship_line1: d.line1, ship_line2: d.line2 || null, ship_city: d.city, ship_state: d.state, ship_postal_code: d.postal_code, ship_country: 'US',
    subtotal_cents: quote.subtotal_cents, discount_cents: quote.discount_cents, shipping_cents: quote.shipping_cents,
    tax_cents: quote.tax_cents, total_cents: quote.total_cents, discount_code_id: quote.discount?.id ?? null,
  }).select('id, order_number').single();
  if (created.error) {
    // Two clicks at once: the other one made the order.
    if (created.error.code === '23505') return { ok: false, error: 'Please try again.', retry: true };
    throw created.error;
  }
  const order = created.data;

  const items = await supabaseAdmin.from('order_items').insert(quote.lines.map(l => ({
    order_id: order.id, variant_id: l.variant_id, product_name: l.product_name, size_grams: l.size_grams, form: l.form,
    unit_price_cents: l.unit_price_cents, quantity: l.quantity, line_total_cents: l.line_total_cents,
  })));
  if (items.error) {
    await supabaseAdmin.from('orders').delete().eq('id', order.id);
    throw items.error;
  }
  await event(order.id, 'created', quote.discount ? `Code ${quote.discount.code}` : undefined);

  const back = returnOrigin(origin);
  let session: CheckoutSession;
  try {
    session = await createCheckoutSession({
      mode: 'payment',
      payment_method_types: ['card'],
      customer_email: d.email,
      client_reference_id: order.id,
      metadata: { order_id: order.id, order_number: String(order.order_number) },
      payment_intent_data: { description: `Lugo Coffee order #${order.order_number}`, metadata: { order_id: order.id, order_number: String(order.order_number) } },
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'usd', unit_amount: quote.total_cents,
          product_data: { name: `Lugo Coffee order #${order.order_number}`, description: orderDescription(quote.lines, quote.shipping_cents, quote.discount_cents) },
        },
      }],
      success_url: `${back}/thank-you?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${back}/checkout`,
      expires_at: Math.floor(Date.now() / 1000) + 35 * 60,
    }, `checkout-${order.id}`);
  } catch (error) {
    const message = error instanceof StripeError ? error.message : 'Unknown error';
    console.error(`Stripe checkout could not be started for order ${order.order_number}: ${message}`);
    await supabaseAdmin.from('orders').update({ status: 'cancelled' }).eq('id', order.id);
    await event(order.id, 'payment_setup_failed', message.slice(0, 300));
    return { ok: false, error: 'Payment couldn’t be started. Please try again in a moment.' };
  }

  await supabaseAdmin.from('orders').update({ stripe_checkout_session_id: session.id }).eq('id', order.id);
  if (!session.url) return { ok: false, error: 'Payment couldn’t be started. Please try again in a moment.' };
  return { ok: true, url: session.url };
}

/**
 * The one path that marks an order paid, used by the thank-you page and the Stripe webhook.
 * Safe to run any number of times: only the first run changes anything or sends emails.
 */
export async function markOrderPaid(session: CheckoutSession) {
  if (session.payment_status !== 'paid') return null;
  const orderId = session.metadata?.['order_id'] ?? session.client_reference_id;
  if (!orderId) return null;
  const { data: order, error } = await supabaseAdmin.from('orders').select('*').eq('id', orderId).maybeSingle();
  if (error) throw error;
  if (!order || order.stripe_checkout_session_id !== session.id) return null;

  if (session.amount_total !== order.total_cents || session.currency !== 'usd') {
    await event(order.id, 'payment_mismatch', `Stripe charged ${session.amount_total} ${session.currency}; order total is ${order.total_cents}`);
    return order;
  }

  const flipped = await supabaseAdmin.from('orders')
    .update({ status: 'paid', paid_at: new Date().toISOString(), stripe_payment_intent_id: session.payment_intent })
    .eq('id', order.id).in('status', ['pending', 'cancelled']).select('id');
  if (flipped.error) throw flipped.error;
  if (!flipped.data.length) return order; // Already recorded.

  await event(order.id, 'paid', `${formatPrice(order.total_cents)} by card`);
  const stock = await supabaseAdmin.rpc('apply_order_stock', { _order_id: order.id });
  if (stock.error) await event(order.id, 'stock_problem', 'Paid, but stock could not be taken: a bag may have sold out. Check stock, then refund or substitute.');

  await sendOrderEmails(order.id);
  return { ...order, status: 'paid' };
}

/** A payment page that ran out of time: the order was never paid. */
export async function cancelExpiredSession(session: CheckoutSession) {
  const orderId = session.metadata?.['order_id'] ?? session.client_reference_id;
  if (!orderId) return;
  const { data } = await supabaseAdmin.from('orders').update({ status: 'cancelled' })
    .eq('id', orderId).eq('stripe_checkout_session_id', session.id).eq('status', 'pending').select('id');
  if (data?.length) await event(orderId, 'cancelled', 'Payment page expired without payment');
}

// Emails never stop a payment being recorded.
async function sendOrderEmails(orderId: string) {
  const [{ data: order }, { data: lines }] = await Promise.all([
    supabaseAdmin.from('orders').select('*').eq('id', orderId).single(),
    supabaseAdmin.from('order_items').select('product_name, size_grams, form, quantity, line_total_cents').eq('order_id', orderId),
  ]);
  if (!order || !lines) return;
  const items = lines.map((l: OrderLine) => ({ text: lineText(l), total: formatPrice(l.line_total_cents) }));
  const address = [order.customer_name, order.ship_line1, order.ship_line2, `${order.ship_city}, ${order.ship_state} ${order.ship_postal_code}`].filter(Boolean) as string[];
  const totals = {
    subtotal: formatPrice(order.subtotal_cents),
    discount: order.discount_cents > 0 ? `−${formatPrice(order.discount_cents)}` : null,
    shipping: order.shipping_cents === 0 ? 'Free' : formatPrice(order.shipping_cents),
    total: formatPrice(order.total_cents),
  };
  try {
    await sendTemplateEmail('order-confirmation', order.customer_email, {
      idempotencyKey: `order-confirmation-${order.id}`, essential: true, replyTo: SUPPORT_EMAIL,
      templateData: { orderNumber: order.order_number, firstName: (order.customer_name ?? '').split(' ')[0], items, address, ...totals },
    });
  } catch {
    console.error(`Order confirmation email could not be sent for order ${order.order_number}`);
  }
  try {
    await notifyOwner({
      subject: `New order #${order.order_number} — ${totals.total}`,
      text: [`Order #${order.order_number} is paid.`, '', ...items.map(i => `${i.text}  ${i.total}`), '', `Shipping: ${totals.shipping}`,
        ...(totals.discount ? [`Discount: ${totals.discount}`] : []), `Total: ${totals.total}`, '', 'Ship to:', ...address,
        order.customer_phone ? `Phone: ${order.customer_phone}` : '', `Email: ${order.customer_email}`, '', 'Open lugocoffee.com/admin?section=orders to pack it.'].join('\n'),
      replyTo: order.customer_email,
    }, { apiKey: process.env['LOVABLE_API_KEY'], idempotencyKey: `order-owner-${order.id}` });
  } catch {
    console.error(`New order alert could not be sent for order ${order.order_number}`);
  }
}

/** What the thank-you page shows. Checks with Stripe directly, so it works before the webhook is set up. */
export async function confirmFromReturn(sessionId: string) {
  const session = await getCheckoutSession(sessionId);
  const orderId = session.metadata?.['order_id'] ?? session.client_reference_id;
  if (!orderId) return null;
  await markOrderPaid(session);
  const [{ data: order }, { data: lines }] = await Promise.all([
    supabaseAdmin.from('orders').select('order_number, status, customer_name, customer_email, subtotal_cents, discount_cents, shipping_cents, total_cents, stripe_checkout_session_id').eq('id', orderId).maybeSingle(),
    supabaseAdmin.from('order_items').select('product_name, size_grams, form, quantity, line_total_cents').eq('order_id', orderId),
  ]);
  if (!order || order.stripe_checkout_session_id !== session.id) return null;
  return {
    paid: !['pending', 'cancelled'].includes(order.status),
    order_number: order.order_number,
    first_name: (order.customer_name ?? '').split(' ')[0] ?? '',
    email: order.customer_email,
    lines: (lines ?? []) as OrderLine[],
    subtotal_cents: order.subtotal_cents, discount_cents: order.discount_cents, shipping_cents: order.shipping_cents, total_cents: order.total_cents,
  };
}

/** Tells the customer their order is on its way. Sent once per tracking number; never throws. */
export async function sendShippedEmail(orderId: string) {
  try {
    const [{ data: order }, { data: lines }] = await Promise.all([
      supabaseAdmin.from('orders').select('*').eq('id', orderId).single(),
      supabaseAdmin.from('order_items').select('product_name, size_grams, form, quantity, line_total_cents').eq('order_id', orderId),
    ]);
    if (!order || order.status !== 'shipped') return;
    const address = [order.customer_name, order.ship_line1, order.ship_line2, `${order.ship_city}, ${order.ship_state} ${order.ship_postal_code}`].filter(Boolean) as string[];
    await sendTemplateEmail('order-shipped', order.customer_email, {
      idempotencyKey: `order-shipped-${order.id}-${order.tracking_number ?? 'none'}`, essential: true, replyTo: SUPPORT_EMAIL,
      templateData: {
        orderNumber: order.order_number, firstName: (order.customer_name ?? '').split(' ')[0],
        items: (lines ?? []).map((l: OrderLine) => lineText(l)), address,
        carrier: order.carrier, trackingNumber: order.tracking_number, trackingUrl: order.tracking_url,
      },
    });
  } catch {
    console.error(`Shipped email could not be sent for order ${orderId}`);
  }
}
