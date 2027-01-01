import { describe, expect, it } from 'vitest';
import { dollarsToCents, formatPrice, formsLabel, priceText, productSchema, sizeLabel, slugify, variantSchema } from '@/lib/products';
import { shopSettingsSchema } from '@/lib/shop-settings';
import { newsletterSchema, subscribersCsv } from '@/lib/newsletter';
import { replyLink } from '@/lib/admin';

const product = { name: 'Medium roast', slug: 'medium-roast', roast: 'medium', description: '', image_url: '', is_active: true };
const variant = { product_id: '7f1f2f3e-1111-4a4a-8b8b-123456789abc', size_grams: 340, form: 'ground', price_cents: 1800, stock: 24, sku: '', is_active: true };
const settings = { flat_shipping_cents: 795, free_shipping_threshold_cents: null, ship_from_name: 'Lugo Coffee', ship_from_line1: '1 Main St', ship_from_line2: '', ship_from_city: 'Alexandria', ship_from_state: 'va', ship_from_postal_code: '22302', ship_from_phone: '', shop_open: false, announcement_text: '', announcement_active: false };

describe('Products', () => {
  it('turns typed prices into cents and rejects anything else', () => {
    expect(dollarsToCents('18')).toBe(1800);
    expect(dollarsToCents('$18.5')).toBe(1850);
    expect(dollarsToCents('  ')).toBeNull();
    expect(dollarsToCents('18.555')).toBeNaN();
    expect(dollarsToCents('eighteen')).toBeNaN();
    expect(formatPrice(1850)).toBe('$18.50');
  });
  it('makes web-safe slugs from names', () => {
    expect(slugify('Café Lugo — Dark Roast!')).toBe('cafe-lugo-dark-roast');
    expect(slugify('***')).toBe('');
  });
  it('accepts a full product and rejects bad ones', () => {
    expect(productSchema.safeParse(product).success).toBe(true);
    for (const change of [{ name: ' ' }, { slug: '' }, { image_url: 'http://example.com/a.jpg' }, { image_url: 'javascript:alert(1)' }, { roast: 'light' }]) {
      expect(productSchema.safeParse({ ...product, ...change }).success).toBe(false);
    }
  });
  it('describes forms in order', () => {
    expect(formsLabel(['ground', 'whole_bean'])).toBe('Whole roasted beans or Ground.');
    expect(formsLabel([])).toBe('');
  });
});

describe('Product options', () => {
  it('accepts a normal option and rejects bad sizes, prices and stock', () => {
    expect(variantSchema.safeParse(variant).success).toBe(true);
    for (const change of [{ size_grams: 0 }, { size_grams: 3.5 }, { form: 'instant' }, { price_cents: Number.NaN }, { price_cents: -1 }, { stock: -1 }, { stock: 2.5 }, { product_id: 'x' }]) {
      expect(variantSchema.safeParse({ ...variant, ...change }).success).toBe(false);
    }
  });
  it('shows one price, or "From" the lowest', () => {
    expect(priceText([1800, 1800])).toBe('$18.00');
    expect(priceText([1800, 1400])).toBe('From $14.00');
    expect(priceText([])).toBe('$—');
    expect(sizeLabel(340)).toBe('340 g / 12 oz');
  });
});

describe('Shop settings', () => {
  it('normalises the state and accepts empty optional fields', () => {
    const r = shopSettingsSchema.safeParse(settings);
    expect(r.success && r.data.ship_from_state).toBe('VA');
  });
  it('rejects bad ZIPs, states, fees and an empty announcement that is switched on', () => {
    for (const change of [{ ship_from_postal_code: '2230' }, { ship_from_state: 'Virginia' }, { flat_shipping_cents: Number.NaN }, { flat_shipping_cents: -5 }, { announcement_active: true }]) {
      expect(shopSettingsSchema.safeParse({ ...settings, ...change }).success).toBe(false);
    }
  });
});

describe('Newsletter', () => {
  it('normalises emails', () => {
    expect(newsletterSchema.parse({ email: ' Hello@Example.COM ' }).email).toBe('hello@example.com');
    expect(newsletterSchema.safeParse({ email: 'nope' }).success).toBe(false);
  });
  it('writes a spreadsheet-safe CSV', () => {
    const csv = subscribersCsv([{ email: 'a@example.com', created_at: '2026-12-31T10:00:00Z' }, { email: '=cmd@example.com', created_at: '2026-12-30T10:00:00Z' }]);
    expect(csv.split('\n')).toEqual(['email,subscribed_on', 'a@example.com,2026-12-31', "'=cmd@example.com,2026-12-30"]);
  });
});

describe('Reply links', () => {
  it('greets by first name and encodes the subject and body', () => {
    const link = replyLink('sam@example.com', 'Sam Bekele', 'Lugo Coffee for Bean & Co', 'Thanks.');
    expect(link.startsWith('mailto:sam@example.com?subject=Lugo%20Coffee%20for%20Bean%20%26%20Co&body=Hi%20Sam%2C')).toBe(true);
  });
});
