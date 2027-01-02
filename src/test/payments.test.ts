import { describe, expect, it } from 'vitest';
import { signStripePayload, verifyStripeSignature } from '@/lib/stripe-signature';
import { stripeForm } from '@/lib/stripe.server';
import { nextStatuses, orderDescription, returnOrigin, sessionIdSchema, startCheckoutSchema, trackingUrl } from '@/lib/orders';

const secret = 'whsec_test_secret';
const body = JSON.stringify({ type: 'checkout.session.completed', data: { object: { id: 'cs_test_123' } } });
const now = 1_800_000_000;

describe('Stripe webhook signature', () => {
  it('accepts a message Stripe signed', async () => {
    expect(await verifyStripeSignature(body, await signStripePayload(body, secret, now), secret, now)).toBe(true);
  });
  it('rejects a changed body, the wrong secret, a missing or old signature', async () => {
    const header = await signStripePayload(body, secret, now);
    expect(await verifyStripeSignature(body.replace('completed', 'expired'), header, secret, now)).toBe(false);
    expect(await verifyStripeSignature(body, header, 'whsec_other', now)).toBe(false);
    expect(await verifyStripeSignature(body, null, secret, now)).toBe(false);
    expect(await verifyStripeSignature(body, 't=abc,v1=00', secret, now)).toBe(false);
    expect(await verifyStripeSignature(body, header, secret, now + 301)).toBe(false);
    expect(await verifyStripeSignature(body, header, '', now)).toBe(false);
  });
  it('accepts when any of several signatures matches (Stripe sends more during secret rotation)', async () => {
    const good = (await signStripePayload(body, secret, now)).split(',')[1];
    expect(await verifyStripeSignature(body, `t=${now},v1=deadbeef,${good}`, secret, now)).toBe(true);
  });
});

describe('Stripe request encoding', () => {
  it('flattens nested objects and arrays the way Stripe expects', () => {
    const form = stripeForm({ mode: 'payment', payment_method_types: ['card'], metadata: { order_id: 'x' }, line_items: [{ quantity: 1, price_data: { unit_amount: 2294 } }], skip: undefined });
    expect(form.toString()).toBe('mode=payment&payment_method_types%5B0%5D=card&metadata%5Border_id%5D=x&line_items%5B0%5D%5Bquantity%5D=1&line_items%5B0%5D%5Bprice_data%5D%5Bunit_amount%5D=2294');
  });
});

describe('Order rules', () => {
  it('only lets the admin move orders forward sensibly; payment only comes from Stripe', () => {
    expect(nextStatuses('pending')).toEqual(['cancelled']);
    expect(nextStatuses('paid')).toEqual(['packed', 'shipped', 'refunded']);
    expect(nextStatuses('refunded')).toEqual([]);
    expect(nextStatuses('cancelled')).not.toContain('paid');
    expect(nextStatuses('nonsense')).toEqual([]);
  });
  it('sends customers back only to this site', () => {
    expect(returnOrigin('https://lugocoffee.com')).toBe('https://lugocoffee.com');
    expect(returnOrigin('https://www.lugocoffee.com')).toBe('https://www.lugocoffee.com');
    expect(returnOrigin('http://localhost:5190')).toBe('http://localhost:5190');
    expect(returnOrigin('https://evil.example')).toBe('https://lugocoffee.com');
    expect(returnOrigin('https://lugocoffee.com.evil.example')).toBe('https://lugocoffee.com');
    expect(returnOrigin(null)).toBe('https://lugocoffee.com');
  });
  it('builds tracking links for known carriers only', () => {
    expect(trackingUrl('USPS', '9400 1000 0000')).toBe('https://tools.usps.com/go/TrackConfirmAction?tLabels=940010000000');
    expect(trackingUrl('Other', '123')).toBeNull();
    expect(trackingUrl('USPS', '')).toBeNull();
  });
  it('describes the order on the Stripe page', () => {
    const lines = [{ product_name: 'Lugo Dark Roast', size_grams: 250, form: 'whole_bean', quantity: 2, line_total_cents: 2998 }];
    expect(orderDescription(lines, 795, 300)).toMatch(/^2 × Lugo Dark Roast, 250 g.* · Discount −\$3\.00 · Shipping \$7\.95$/);
    expect(orderDescription(lines, 0, 0)).toMatch(/Free shipping$/);
  });
  it('checks checkout input and Stripe session ids', () => {
    const details = { email: 'a@b.co', name: 'A B', phone: '', line1: '1 Main St', line2: '', city: 'Alexandria', state: 'VA', postal_code: '22302' };
    const items = [{ variant_id: '7f1f2f3e-1111-4a4a-8b8b-123456789abc', quantity: 1 }];
    expect(startCheckoutSchema.safeParse({ items, details, idempotency_key: crypto.randomUUID() }).success).toBe(true);
    expect(startCheckoutSchema.safeParse({ items: [], details, idempotency_key: crypto.randomUUID() }).success).toBe(false);
    expect(startCheckoutSchema.safeParse({ items, details, idempotency_key: 'again' }).success).toBe(false);
    expect(sessionIdSchema.safeParse({ session_id: 'cs_live_a1B2c3D4e5F6g7' }).success).toBe(true);
    expect(sessionIdSchema.safeParse({ session_id: 'cs_live/../x' }).success).toBe(false);
  });
});
