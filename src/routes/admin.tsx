import { createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { RoastPage, RoastSection } from '@/components/roast';
import { CONTACT_STATUSES, STATUS_LABELS, WHOLESALE_STATUSES } from '@/lib/admin';
import { getAdminAccess, getAdminInbox, setInboxStatus, setWholesaleNotes, type InboxStatusInput } from '@/lib/admin.functions';
import { weeklyVolumeLabel } from '@/lib/wholesale';

// Not linked from the site. Kept out of search by noindex here and Disallow in robots.txt;
// the real protection is the admin role check in every admin server function.
export const Route = createFileRoute('/admin')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Admin — Lugo Coffee' }, { name: 'robots', content: 'noindex, nofollow' }] }),
  component: Admin,
});

function Admin() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [recovering, setRecovering] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <RoastPage>
    <main id="main"><RoastSection roast="raw" className="admin-page">
      {session === undefined ? <p className="soft">Loading…</p>
        : recovering && session ? <NewPassword onDone={() => setRecovering(false)} />
        : session ? <AdminGate email={session.user.email ?? ''} />
        : <SignIn />}
    </RoastSection></main>
  </RoastPage>;
}

type Mode = 'signin' | 'signup' | 'forgot';

function SignIn() {
  const [mode, setMode] = useState<Mode>('signin');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get('email') ?? '').trim();
    const password = String(fields.get('password') ?? '');
    setBusy(true); setError(''); setNotice('');
    const redirectTo = `${window.location.origin}/admin`;
    const result = mode === 'signin' ? await supabase.auth.signInWithPassword({ email, password })
      : mode === 'signup' ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } })
      : await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    setBusy(false);
    if (result.error) { setError(result.error.message); return; }
    if (mode === 'signup') setNotice('Check your email and click the confirmation link, then sign in here.');
    if (mode === 'forgot') setNotice('If that email has an account, a reset link is on its way.');
  };
  const title = mode === 'signin' ? 'Sign in.' : mode === 'signup' ? 'Create the admin account.' : 'Reset your password.';
  return <div className="admin-auth">
    <p className="admin-word">lugo admin</p>
    <h1>{title}</h1>
    <form className="contact-form" onSubmit={submit}>
      <label htmlFor="admin-email">Email</label>
      <input id="admin-email" name="email" type="email" autoComplete="email" required />
      {mode !== 'forgot' && <>
        <label htmlFor="admin-password">Password</label>
        <input id="admin-password" name="password" type="password" required minLength={mode === 'signup' ? 8 : undefined} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />
      </>}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <button className="btn" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'}</button>
    </form>
    <div className="admin-auth-links">
      {mode !== 'signin' && <button type="button" className="link" onClick={() => setMode('signin')}>Back to sign in</button>}
      {mode === 'signin' && <button type="button" className="link" onClick={() => setMode('forgot')}>Forgot password?</button>}
      {mode === 'signin' && <button type="button" className="link" onClick={() => setMode('signup')}>First time? Create the account</button>}
    </div>
  </div>;
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return <div className="admin-auth">
    <p className="admin-word">lugo admin</p>
    <h1>Choose a new password.</h1>
    <form className="contact-form" onSubmit={async event => {
      event.preventDefault();
      const password = String(new FormData(event.currentTarget).get('password') ?? '');
      setBusy(true);
      const { error: failed } = await supabase.auth.updateUser({ password });
      setBusy(false);
      if (failed) setError(failed.message); else onDone();
    }}>
      <label htmlFor="admin-new-password">New password</label>
      <input id="admin-new-password" name="password" type="password" required minLength={8} autoComplete="new-password" />
      {error && <p role="alert">{error}</p>}
      <button className="btn" type="submit" disabled={busy}>Save password</button>
    </form>
  </div>;
}

function AdminGate({ email }: { email: string }) {
  const check = useServerFn(getAdminAccess);
  const access = useQuery({ queryKey: ['admin-access', email], queryFn: () => check() });
  const signOut = <button type="button" className="link" onClick={() => supabase.auth.signOut()}>Sign out</button>;
  if (access.isPending) return <p className="soft">Checking access…</p>;
  if (access.isError || !access.data.isAdmin) return <div className="admin-auth">
    <p className="admin-word">lugo admin</p>
    <h1>No admin access.</h1>
    <p>{access.isError ? 'We couldn’t check your access. Please try again.' : `${email} isn’t an admin account.`}</p>
    {signOut}
  </div>;
  return <Dashboard email={email} signOut={signOut} />;
}

type Tab = 'wholesale' | 'contact';
const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

function Dashboard({ email, signOut }: { email: string; signOut: ReactNode }) {
  const [tab, setTab] = useState<Tab>('wholesale');
  const load = useServerFn(getAdminInbox);
  const inbox = useQuery({ queryKey: ['admin-inbox'], queryFn: () => load() });
  const newWholesale = inbox.data?.wholesale.filter(r => r.status === 'new').length ?? 0;
  const newContacts = inbox.data?.contacts.filter(r => r.status === 'new').length ?? 0;
  return <div className="admin-dashboard">
    <header className="admin-top">
      <p className="admin-word">lugo admin</p>
      <div className="admin-top-right"><span className="soft">{email}</span>{signOut}</div>
    </header>
    <div className="admin-tabs" role="tablist" aria-label="Inbox">
      <button type="button" role="tab" aria-selected={tab === 'wholesale'} onClick={() => setTab('wholesale')}>Café requests{newWholesale > 0 && <span className="admin-count">{newWholesale}</span>}</button>
      <button type="button" role="tab" aria-selected={tab === 'contact'} onClick={() => setTab('contact')}>Messages{newContacts > 0 && <span className="admin-count">{newContacts}</span>}</button>
    </div>
    {inbox.isPending ? <p className="soft">Loading…</p>
      : inbox.isError ? <p role="alert">The inbox couldn’t be loaded. <button type="button" className="link" onClick={() => inbox.refetch()}>Try again</button></p>
      : tab === 'wholesale' ? <ul className="admin-list">
          {inbox.data.wholesale.length === 0 && <li className="soft">No café requests yet.</li>}
          {inbox.data.wholesale.map(row => <li key={row.id} className="admin-item">
            <div className="admin-item-head">
              <div><h2>{row.business_name}</h2><p className="soft">{row.name} · <a href={`mailto:${row.email}`}>{row.email}</a>{row.location ? ` · ${row.location}` : ''}</p></div>
              <StatusPicker kind="wholesale" id={row.id} status={row.status} />
            </div>
            <p className="admin-meta soft">{weeklyVolumeLabel(row.weekly_volume)} · {dateFormat.format(new Date(row.created_at))}</p>
            {row.message && <p className="admin-message">{row.message}</p>}
            <Notes id={row.id} notes={row.admin_notes ?? ''} />
          </li>)}
        </ul>
      : <ul className="admin-list">
          {inbox.data.contacts.length === 0 && <li className="soft">No messages yet.</li>}
          {inbox.data.contacts.map(row => <li key={row.id} className="admin-item">
            <div className="admin-item-head">
              <div><h2>{row.name}</h2><p className="soft"><a href={`mailto:${row.email}`}>{row.email}</a></p></div>
              <StatusPicker kind="contact" id={row.id} status={row.status} />
            </div>
            <p className="admin-meta soft">{dateFormat.format(new Date(row.created_at))}</p>
            <p className="admin-message">{row.message}</p>
          </li>)}
        </ul>}
  </div>;
}

function StatusPicker({ kind, id, status }: { kind: Tab; id: string; status: string }) {
  const save = useServerFn(setInboxStatus);
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: (next: string) => save({ data: { kind, id, status: next } as InboxStatusInput }),
    onSettled: () => client.invalidateQueries({ queryKey: ['admin-inbox'] }),
  });
  const options = kind === 'wholesale' ? WHOLESALE_STATUSES : CONTACT_STATUSES;
  return <label className="admin-status">
    <span className="sr-only">Status</span>
    <select value={mutation.isPending ? mutation.variables : status} disabled={mutation.isPending} onChange={event => mutation.mutate(event.target.value)} data-status={status}>
      {options.map(o => <option key={o} value={o}>{STATUS_LABELS[o]}</option>)}
    </select>
    {mutation.isError && <span role="alert" className="admin-error">Not saved</span>}
  </label>;
}

function Notes({ id, notes }: { id: string; notes: string }) {
  const [value, setValue] = useState(notes);
  const save = useServerFn(setWholesaleNotes);
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => save({ data: { id, notes: value } }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin-inbox'] }),
  });
  const changed = value.trim() !== notes.trim();
  return <div className="admin-notes">
    <label htmlFor={`notes-${id}`} className="soft">Your notes</label>
    <textarea id={`notes-${id}`} rows={2} maxLength={3000} value={value} onChange={event => setValue(event.target.value)} />
    {(changed || mutation.isPending) && <button type="button" className="link" disabled={mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending ? 'Saving…' : 'Save notes'}</button>}
    {mutation.isError && <span role="alert" className="admin-error">Notes not saved</span>}
  </div>;
}
