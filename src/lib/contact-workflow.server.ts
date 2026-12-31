import type { ContactInput, ContactResult } from './contact';

interface ContactDependencies<T> {
  save: (input: T) => Promise<string>;
  notify: (id: string, input: T) => Promise<void>;
  confirm: (id: string, email: string) => Promise<'sent' | 'suppressed' | 'unavailable'>;
}

/** Shared by the contact form and the wholesale (café) form: save first, then email. */
export async function processContact<T extends Pick<ContactInput, 'email' | 'trap'>>(input: T, deps: ContactDependencies<T>): Promise<ContactResult> {
  let id: string;
  try {
    id = await deps.save(input);
  } catch {
    return { ok: false };
  }
  // Automated checks and bots are stored but never cause an email.
  if (input.trap) return { ok: true, confirmation: 'skipped' };
  // An email failure must never lose the contact message or block the other email.
  const [, confirmation] = await Promise.allSettled([
    deps.notify(id, input),
    deps.confirm(id, input.email),
  ]);
  return { ok: true, confirmation: confirmation.status === 'fulfilled' ? confirmation.value : 'unavailable' };
}