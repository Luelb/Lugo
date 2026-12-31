import { describe, expect, it } from 'vitest';
import { dollarsToCents, formatPrice, formsLabel, productSchema, slugify } from '@/lib/products';
import { newsletterSchema, subscribersCsv } from '@/lib/newsletter';
import { replyLink } from '@/lib/admin';

const product = { name: 'Medium roast', slug: 'medium-roast', roast: 'medium', description: '', forms: ['whole_bean'], size_grams: 340, price_cents: 1800, image_url: '', is_active: true };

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
    expect(productSchema.safeParse({ ...product, size_grams: null, price_cents: null }).success).toBe(true);
    for (const change of [{ name: ' ' }, { slug: '' }, { forms: [] }, { price_cents: Number.NaN }, { size_grams: 3.5 }, { image_url: 'http://example.com/a.jpg' }, { image_url: 'javascript:alert(1)' }, { roast: 'light' }]) {
      expect(productSchema.safeParse({ ...product, ...change }).success).toBe(false);
    }
  });
  it('describes forms in order', () => {
    expect(formsLabel(['ground', 'whole_bean'])).toBe('Whole roasted beans or Ground.');
    expect(formsLabel([])).toBe('');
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
