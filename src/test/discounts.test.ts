import { describe, expect, it } from 'vitest';
import { checkDiscount } from '@/lib/checkout';
import { dayToIso, describeDiscount, discountSchema, discountStatus, isoToDay, randomCode } from '@/lib/discounts';

const base = { code: 'WELCOME15', kind: 'percent' as const, value: 15, min_subtotal_cents: 0, starts_at: null, expires_at: null, max_uses: null, is_active: true };
const row = { ...base, times_used: 0 };
const now = new Date('2027-01-10T12:00:00Z');

describe('discount form rules', () => {
  it('uppercases codes and accepts a plain percent code', () => {
    const r = discountSchema.safeParse({ ...base, code: ' welcome15 ' });
    expect(r.success && r.data.code).toBe('WELCOME15');
  });
  it('rejects bad codes and values', () => {
    for (const bad of [{ code: 'AB' }, { code: 'NO SPACES' }, { code: 'EMOJI☕' }, { value: 0 }, { value: 101 }, { kind: 'amount', value: 200_000 }, { max_uses: 0 }]) {
      expect(discountSchema.safeParse({ ...base, ...bad }).success).toBe(false);
    }
  });
  it('needs the end after the start', () => {
    expect(discountSchema.safeParse({ ...base, starts_at: '2027-02-01T05:00:00.000Z', expires_at: '2027-01-31T04:59:59.000Z' }).success).toBe(false);
    expect(discountSchema.safeParse({ ...base, starts_at: '2027-01-01T05:00:00.000Z', expires_at: '2027-01-31T04:59:59.000Z' }).success).toBe(true);
  });
});

describe('discount status matches checkout', () => {
  const cases = [
    [{}, 'active'], [{ is_active: false }, 'off'], [{ expires_at: '2027-01-09T00:00:00Z' }, 'expired'],
    [{ max_uses: 3, times_used: 3 }, 'used_up'], [{ starts_at: '2027-01-11T00:00:00Z' }, 'scheduled'],
  ] as const;
  it.each(cases)('%o is %s', (change, status) => {
    const d = { ...row, ...change };
    expect(discountStatus(d, now)).toBe(status);
    expect(checkDiscount(d, 5000, now).ok).toBe(status === 'active');
  });
});

describe('discount helpers', () => {
  it('describes the rules', () => {
    expect(describeDiscount({ ...row, min_subtotal_cents: 3000 })).toBe('15% off · orders of $30+');
    expect(describeDiscount({ ...row, kind: 'amount', value: 750 })).toBe('$7.50 off');
  });
  it('makes readable codes', () => {
    expect(randomCode('LUGO', () => 0)).toBe('LUGO-AAAAA');
    expect(randomCode()).toMatch(/^LUGO-[A-HJ-NP-Z2-9]{5}$/);
  });
  it('turns a calendar day into a whole day and back', () => {
    const start = dayToIso('2027-01-31', false)!; const end = dayToIso('2027-01-31', true)!;
    expect(new Date(end).getTime() - new Date(start).getTime()).toBe(86_399_000);
    expect(isoToDay(start)).toBe('2027-01-31');
    expect(isoToDay(end)).toBe('2027-01-31');
    expect(dayToIso('31/01/2027', false)).toBeNull();
  });
});
