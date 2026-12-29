import type { ContactInput, ContactResult } from './contact';

interface ContactDependencies {
  save: (input: ContactInput) => Promise<string>;
  notify: (id: string, input: ContactInput) => Promise<void>;
  confirm: (id: string, email: string) => Promise<'sent' | 'suppressed' | 'unavailable'>;
}

export async function processContact(input: ContactInput, deps: ContactDependencies): Promise<ContactResult> {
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