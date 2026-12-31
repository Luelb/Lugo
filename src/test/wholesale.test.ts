import { describe, expect, it, vi } from 'vitest';
import { wholesaleSchema, weeklyVolumeLabel } from '@/lib/wholesale';
import { processContact } from '@/lib/contact-workflow.server';

const input = { name: 'Café test', business_name: 'Test Café', email: 'test@example.com', location: 'Richmond, VA', weekly_volume: '10_30_lb', message: '', trap: '' };

describe('Wholesale requests', () => {
  it('accepts a request without the optional location and message', () => {
    const result = wholesaleSchema.safeParse({ ...input, location: undefined, message: undefined });
    expect(result.success && result.data.location).toBe('');
  });
  it('rejects missing business details or an unknown volume', () => {
    for (const change of [{ business_name: ' ' }, { email: 'invalid' }, { weekly_volume: 'a_lot' }, { weekly_volume: '' }, { message: 'a'.repeat(3001) }]) {
      expect(wholesaleSchema.safeParse({ ...input, ...change }).success).toBe(false);
    }
  });
  it('saves before emailing and never emails a honeypot submission', async () => {
    const data = wholesaleSchema.parse({ ...input, trap: 'bot' });
    const deps = { save: vi.fn().mockResolvedValue('w-1'), notify: vi.fn(), confirm: vi.fn() };
    expect(await processContact(data, deps)).toEqual({ ok: true, confirmation: 'skipped' });
    expect(deps.save).toHaveBeenCalledWith(data);
    expect(deps.notify).not.toHaveBeenCalled();
  });
  it('labels volumes for the admin inbox', () => {
    expect(weeklyVolumeLabel('30_plus_lb')).toBe('More than 30 lb a week');
    expect(weeklyVolumeLabel(null)).toBe('Volume not given');
  });
});
