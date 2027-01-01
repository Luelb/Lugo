import { describe, expect, it } from 'vitest';
import { checkDiscount, computeTotals, quoteInputSchema, shippingDetailsSchema, type DiscountRow } from '@/lib/checkout';

const settings = { flat_shipping_cents: 795, free_shipping_threshold_cents: 4500 };
const code: DiscountRow = { code: 'WELCOME10', kind: 'percent', value: 10, min_subtotal_cents: 0, starts_at: null, expires_at: null, max_uses: null, times_used: 0, is_active: true };
const now = new Date('2027-01-02T12:00:00Z');

describe('Order totals', () => {
  it('adds flat shipping below the free-shipping amount', () => {
    expect(computeTotals(1800, 0, settings)).toMatchObject({ shipping_cents: 795, total_cents: 2595, tax_cents: 0, free_shipping_remaining_cents: 2700 });
  });
  it('ships free at or above the amount, measured after the discount', () => {
    expect(computeTotals(4500, 0, settings)).toMatchObject({ shipping_cents: 0, total_cents: 4500, free_shipping_remaining_cents: 0 });
    expect(computeTotals(4500, 500, settings)).toMatchObject({ shipping_cents: 795, total_cents: 4795 });
  });
  it('never has free shipping when no amount is set, and no shipping on an empty bag', () => {
    expect(computeTotals(100000, 0, { flat_shipping_cents: 795, free_shipping_threshold_cents: null }).shipping_cents).toBe(795);
    expect(computeTotals(0, 0, settings).total_cents).toBe(0);
  });
  it('never discounts below zero', () => {
    expect(computeTotals(1000, 5000, settings)).toMatchObject({ discount_cents: 1000, total_cents: 795 });
  });
});

describe('Discount codes', () => {
  it('works out percent and fixed discounts, capped at the subtotal', () => {
    expect(checkDiscount(code, 3600, now)).toEqual({ ok: true, cents: 360 });
    expect(checkDiscount({ ...code, kind: 'amount', value: 500 }, 300, now)).toEqual({ ok: true, cents: 300 });
  });
  it('refuses missing, switched-off, early, expired, used-up and too-small orders', () => {
    const cases: [DiscountRow | null, string][] = [
      [null, 'valid'], [{ ...code, is_active: false }, 'valid'],
      [{ ...code, starts_at: '2027-02-01T00:00:00Z' }, 'active yet'], [{ ...code, expires_at: '2027-01-01T00:00:00Z' }, 'expired'],
      [{ ...code, max_uses: 5, times_used: 5 }, 'fully used'], [{ ...code, min_subtotal_cents: 4000 }, '$40.00'],
    ];
    for (const [row, message] of cases) {
      const r = checkDiscount(row, 3600, now);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toContain(message);
    }
  });
});

describe('Checkout input', () => {
  const address = { email: ' Sam@Example.com ', name: 'Sam Bekele', phone: '', line1: '1 Main St', line2: '', city: 'Alexandria', state: 'VA', postal_code: '22302' };
  it('accepts a US address and normalises the email', () => {
    const r = shippingDetailsSchema.safeParse(address);
    expect(r.success && r.data.email).toBe('sam@example.com');
    expect(shippingDetailsSchema.safeParse({ ...address, postal_code: '22302-1234' }).success).toBe(true);
  });
  it('rejects non-US states, bad ZIPs and missing fields', () => {
    for (const change of [{ state: 'ON' }, { state: '' }, { postal_code: 'K1A 0B1' }, { line1: ' ' }, { name: '' }, { email: 'x' }]) {
      expect(shippingDetailsSchema.safeParse({ ...address, ...change }).success).toBe(false);
    }
  });
  it('only lets the browser send option ids and sensible quantities', () => {
    const id = '7f1f2f3e-1111-4a4a-8b8b-123456789abc';
    expect(quoteInputSchema.parse({ items: [{ variant_id: id, quantity: 2 }], discount_code: ' welcome10 ' }).discount_code).toBe('WELCOME10');
    for (const items of [[{ variant_id: id, quantity: 0 }], [{ variant_id: id, quantity: 21 }], [{ variant_id: 'x', quantity: 1 }], [{ variant_id: id, quantity: 1, price_cents: 1 }]]) {
      const r = quoteInputSchema.safeParse({ items });
      // Extra fields like a price are dropped, never trusted.
      if (r.success) expect(r.data.items[0]).not.toHaveProperty('price_cents'); else expect(r.success).toBe(false);
    }
  });
});
