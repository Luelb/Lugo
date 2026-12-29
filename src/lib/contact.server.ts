import { notifyOwner } from '@lovable.dev/email-js';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { sendTemplateEmail } from './email-templates/send-email';
import { processContact } from './contact-workflow.server';
import type { ContactInput } from './contact';

export async function saveContact(input: ContactInput) {
  return processContact(input, {
    save: async ({ name, email, message }) => {
      const id = crypto.randomUUID();
      const { error } = await supabaseAdmin.from('contact_submissions').insert({ id, name, email, message });
      if (error) {
        console.error('Contact message could not be saved', { code: error.code });
        throw new Error('Contact save failed');
      }
      return id;
    },
    notify: async (id, { name, email, message }) => {
      await notifyOwner({
        subject: 'New contact message — Lugo Coffee',
        text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
        replyTo: email,
      }, { apiKey: process.env['LOVABLE_API_KEY'], idempotencyKey: `contact-owner-${id}` });
    },
    confirm: async (id, email) => {
      try {
        const result = await sendTemplateEmail('contact-confirmation', email, { idempotencyKey: `contact-confirm-${id}` });
        return result.sent ? 'sent' : result.reason === 'recipient_suppressed' ? 'suppressed' : 'unavailable';
      } catch {
        console.error('Contact confirmation could not be sent');
        return 'unavailable';
      }
    },
  });
}