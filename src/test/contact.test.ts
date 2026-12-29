import { describe, expect, it, vi } from 'vitest';
import { contactSchema } from '@/lib/contact';
import { processContact } from '@/lib/contact-workflow.server';

const input = { name: 'Contact test', email: 'test@example.com', message: 'A contact message.', trap: '' };
function dependencies() {
  return { save: vi.fn().mockResolvedValue('submission-1'), notify: vi.fn().mockResolvedValue(undefined), confirm: vi.fn().mockResolvedValue('sent') };
}
describe('Contact confirmations', () => {
  it('saves the message before notifying and confirming to its sender', async () => {
    const deps = dependencies();
    expect(await processContact(input, deps)).toEqual({ ok: true, confirmation: 'sent' });
    expect(deps.confirm).toHaveBeenCalledWith('submission-1', input.email);
    expect(deps.notify).toHaveBeenCalledWith('submission-1', input);
    expect(deps.save.mock.invocationCallOrder[0]).toBeLessThan(deps.confirm.mock.invocationCallOrder[0]!);
  });
  it('sends no email when saving fails', async () => {
    const deps = dependencies(); deps.save.mockRejectedValue(new Error('save failed'));
    expect(await processContact(input, deps)).toEqual({ ok: false });
    expect(deps.notify).not.toHaveBeenCalled(); expect(deps.confirm).not.toHaveBeenCalled();
  });
  it('retains a saved message when the confirmation fails', async () => {
    const deps = dependencies(); deps.confirm.mockRejectedValue(new Error('email failed'));
    expect(await processContact(input, deps)).toEqual({ ok: true, confirmation: 'unavailable' });
    expect(deps.notify).toHaveBeenCalled();
  });
  it('still confirms when owner notification fails', async () => {
    const deps = dependencies(); deps.notify.mockRejectedValue(new Error('owner failed'));
    expect(await processContact(input, deps)).toEqual({ ok: true, confirmation: 'sent' });
  });
  it('never emails a honeypot submission', async () => {
    const deps = dependencies();
    expect(await processContact({ ...input, trap: 'automated check' }, deps)).toEqual({ ok: true, confirmation: 'skipped' });
    expect(deps.save).toHaveBeenCalled(); expect(deps.notify).not.toHaveBeenCalled(); expect(deps.confirm).not.toHaveBeenCalled();
  });
  it('rejects empty, invalid, or oversized contact details', () => {
    for (const change of [{ name: ' ' }, { email: 'invalid' }, { message: '' }, { message: 'a'.repeat(3001) }]) {
      expect(contactSchema.safeParse({ ...input, ...change }).success).toBe(false);
    }
  });
});