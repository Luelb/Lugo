import { createServerFn } from '@tanstack/react-start';
import { newsletterSchema } from './newsletter';

export const subscribeNewsletter = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => newsletterSchema.parse(input))
  .handler(async ({ data }) => {
    // Bots that fill the hidden field get the same answer but nothing is saved.
    if (data.trap) return { ok: true as const };
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    // Signing up again after unsubscribing re-subscribes; the answer never reveals whether the email was already there.
    const { error } = await supabaseAdmin.from('newsletter_subscribers').upsert({ email: data.email, unsubscribed_at: null }, { onConflict: 'email' });
    if (error) {
      console.error('Newsletter sign-up could not be saved', { code: error.code });
      return { ok: false as const };
    }
    return { ok: true as const };
  });
