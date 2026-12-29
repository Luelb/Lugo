import { createServerFn } from '@tanstack/react-start';
import { contactSchema } from './contact';

export const submitContact = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => contactSchema.parse(input))
  .handler(async ({ data }) => {
    const { saveContact } = await import('./contact.server');
    return saveContact(data);
  });