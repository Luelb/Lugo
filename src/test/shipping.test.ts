import { describe, expect, it } from 'vitest';
import { buyLabelSchema, currentLabel, estimateWeightOz, labelQuoteSchema, parseLabelRecord, pickRate } from '@/lib/shipping';
import { packingSlipHtml } from '@/components/admin/packing-slip';

const rate = (over: Record<string, unknown>) => ({ object_id: 'r'.repeat(32), amount: '9.00', currency: 'USD', provider: 'USPS', servicelevel: { token: 'usps_priority', name: 'Priority Mail' }, estimated_days: 2, duration_terms: null, ...over });

describe('package weight', () => {
  it('keeps one 340 g bag under a pound', () => {
    expect(estimateWeightOz([{ size_grams: 340, quantity: 1 }])).toBeLessThan(16);
  });
  it('adds bags and the mailer, rounded up to a tenth', () => {
    expect(estimateWeightOz([{ size_grams: 250, quantity: 2 }])).toBe(20.7);
    expect(estimateWeightOz([{ size_grams: 250, quantity: 1 }, { size_grams: 340, quantity: 1 }])).toBe(24);
  });
});

describe('choosing the rate', () => {
  it('prefers Ground Advantage over a cheaper service', () => {
    const r = pickRate([rate({ object_id: 'a'.repeat(32), amount: '5.00', servicelevel: { token: 'usps_media_mail', name: 'Media Mail' } }),
      rate({ object_id: 'b'.repeat(32), amount: '7.33', servicelevel: { token: 'usps_ground_advantage', name: 'Ground Advantage' } })]);
    expect(r).toMatchObject({ rate_id: 'b'.repeat(32), amount_cents: 733, service: 'USPS Ground Advantage' });
  });
  it('falls back to the cheapest USPS rate and ignores other carriers', () => {
    const r = pickRate([rate({ provider: 'UPS', amount: '3.00' }), rate({ object_id: 'c'.repeat(32), amount: '8.10' }), rate({ amount: '12.00' })]);
    expect(r?.rate_id).toBe('c'.repeat(32));
  });
  it('returns nothing without a USPS rate', () => {
    expect(pickRate([rate({ provider: 'UPS' })])).toBeNull();
  });
});

describe('label history', () => {
  const bought = (tx: string, at: string) => ({ event: 'label_bought', note: JSON.stringify({ tx, service: 'USPS Ground Advantage', amount_cents: 733, weight_oz: 14.4, test: false }), created_at: at });
  it('finds the label still in use', () => {
    expect(currentLabel([bought('t1', '2027-01-01T10:00:00Z')])?.tx).toBe('t1');
    expect(currentLabel([bought('t1', '2027-01-01T10:00:00Z'), { event: 'label_voided', note: null, created_at: '2027-01-01T11:00:00Z' }])).toBeNull();
    expect(currentLabel([{ event: 'label_voided', note: null, created_at: '2027-01-01T11:00:00Z' }, bought('t2', '2027-01-01T12:00:00Z'), bought('t1', '2027-01-01T10:00:00Z')])?.tx).toBe('t2');
  });
  it('ignores notes that are not label records', () => {
    expect(parseLabelRecord('USPS 9400')).toBeNull();
    expect(parseLabelRecord(null)).toBeNull();
  });
});

describe('label inputs', () => {
  it('checks weight limits and ids', () => {
    const id = '7b0c5f59-2b8f-4d5f-9a53-1a3b8c7d9e10';
    expect(labelQuoteSchema.safeParse({ id, weight_oz: 14.4 }).success).toBe(true);
    expect(labelQuoteSchema.parse({ id, weight_oz: 14.4 }).test).toBe(false);
    expect(labelQuoteSchema.parse({ id, weight_oz: 14.4, test: true }).test).toBe(true);
    expect(labelQuoteSchema.safeParse({ id, weight_oz: 0 }).success).toBe(false);
    expect(labelQuoteSchema.safeParse({ id, weight_oz: 2000 }).success).toBe(false);
    expect(buyLabelSchema.safeParse({ id, weight_oz: 14.4, rate_id: 'a'.repeat(32) }).success).toBe(true);
    expect(buyLabelSchema.safeParse({ id, weight_oz: 14.4, rate_id: '../x' }).success).toBe(false);
  });
});

describe('packing slip', () => {
  it('lists the items without prices and escapes customer text', () => {
    const html = packingSlipHtml({
      order_number: 1001, created_at: '2027-01-01T10:00:00Z', customer_name: 'Sam <b>Bekele</b>',
      ship_line1: '1 Main St', ship_line2: null, ship_city: 'Alexandria', ship_state: 'VA', ship_postal_code: '22302',
      order_items: [{ product_name: 'Lugo Dark Roast', size_grams: 340, form: 'ground', quantity: 2, line_total_cents: 3998 }],
    });
    expect(html).toContain('Order #1001');
    expect(html).toContain('2 × Lugo Dark Roast');
    expect(html).toContain('Sam &lt;b&gt;Bekele&lt;/b&gt;');
    expect(html).not.toContain('$39.98');
  });
});

describe('share images', () => {
  it('asks the image CDN for a 1200×630 JPEG crop', async () => {
    const { shareImage } = await import('@/lib/seo');
    expect(shareImage('/__l5e/assets-v1/abc/lugo-hero.webp', 'Bag')).toEqual({
      url: '/__l5e/assets-v1/abc/lugo-hero.webp?w=1200&h=630&fit=cover&format=jpg', width: 1200, height: 630, alt: 'Bag',
    });
  });
});
