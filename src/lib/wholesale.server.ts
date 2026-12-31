import { notifyOwner } from '@lovable.dev/email-js';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { sendTemplateEmail } from './email-templates/send-email';
import { processContact } from './contact-workflow.server';
import { weeklyVolumeLabel, type WholesaleInput } from './wholesale';

export async function saveWholesale(input: WholesaleInput) {
  return processContact(input, {
    save: async ({ name, business_name, email, location, weekly_volume, message }) => {
      const id = crypto.randomUUID();
      const { error } = await supabaseAdmin.from('wholesale_inquiries').insert({
        id, name, business_name, email, weekly_volume, location: location || null, message: message || null,
      });
      if (error) {
        console.error('Wholesale inquiry could not be saved', { code: error.code });
        throw new Error('Wholesale save failed');
      }
      return id;
    },
    notify: async (id, { name, business_name, email, location, weekly_volume, message }) => {
      await notifyOwner({
        subject: `New café request — ${business_name}`,
        text: `Business: ${business_name}\nName: ${name}\nEmail: ${email}\nLocation: ${location || 'Not given'}\nVolume: ${weeklyVolumeLabel(weekly_volume)}\n\n${message || '(No message)'}`,
        replyTo: email,
      }, { apiKey: process.env['LOVABLE_API_KEY'], idempotencyKey: `wholesale-owner-${id}` });
    },
    confirm: async (id, email) => {
      try {
        const result = await sendTemplateEmail('contact-confirmation', email, { idempotencyKey: `wholesale-confirm-${id}` });
        return result.sent ? 'sent' : result.reason === 'recipient_suppressed' ? 'suppressed' : 'unavailable';
      } catch {
        console.error('Wholesale confirmation could not be sent');
        return 'unavailable';
      }
    },
  });
}
