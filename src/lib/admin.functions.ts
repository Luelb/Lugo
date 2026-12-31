import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { CONTACT_STATUSES, WHOLESALE_STATUSES } from './admin';


// Every admin function re-checks the admin role on the server. The tables' access
// rules check it again, so a signed-in visitor without the role sees nothing.
async function isAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase.rpc('has_role', { _user_id: userId, _role: 'admin' });
  return !error && data === true;
}

export const getAdminAccess = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => ({ isAdmin: await isAdmin(context.supabase, context.userId) }));

export const getAdminInbox = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const [wholesale, contacts] = await Promise.all([
      context.supabase.from('wholesale_inquiries').select('*').order('created_at', { ascending: false }).limit(200),
      context.supabase.from('contact_submissions').select('*').order('created_at', { ascending: false }).limit(200),
    ]);
    if (wholesale.error || contacts.error) throw new Error('Inbox could not be loaded');
    return { wholesale: wholesale.data, contacts: contacts.data };
  });

const statusInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('wholesale'), id: z.string().uuid(), status: z.enum(WHOLESALE_STATUSES) }),
  z.object({ kind: z.literal('contact'), id: z.string().uuid(), status: z.enum(CONTACT_STATUSES) }),
]);
export type InboxStatusInput = z.infer<typeof statusInput>;

export const setInboxStatus = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => statusInput.parse(input))
  .handler(async ({ context, data }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const table = data.kind === 'wholesale' ? 'wholesale_inquiries' : 'contact_submissions';
    const { data: rows, error } = await context.supabase.from(table).update({ status: data.status }).eq('id', data.id).select('id');
    if (error || !rows?.length) throw new Error('Status could not be saved');
    return { ok: true as const };
  });

export const setWholesaleNotes = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), notes: z.string().max(3000) }).parse(input))
  .handler(async ({ context, data }) => {
    if (!(await isAdmin(context.supabase, context.userId))) throw new Error('Forbidden');
    const notes = data.notes.trim();
    const { data: rows, error } = await context.supabase.from('wholesale_inquiries').update({ admin_notes: notes || null }).eq('id', data.id).select('id');
    if (error || !rows?.length) throw new Error('Notes could not be saved');
    return { ok: true as const };
  });
