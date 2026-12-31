import { createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { RoastPage, RoastSection } from '@/components/roast';
import { AdminShell } from '@/components/admin/shell';
import { ADMIN_SECTIONS, type AdminSection } from '@/lib/admin';
import { getAdminAccess } from '@/lib/admin.functions';

// Not linked from the site. Kept out of search by noindex here and Disallow in robots.txt;
// the real protection is the admin role check in every admin server function.
export const Route = createFileRoute('/admin')({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { section: AdminSection } => ({
    section: ADMIN_SECTIONS.includes(search['section'] as AdminSection) ? search['section'] as AdminSection : 'overview',
  }),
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
      {/* Signed-out and signed-in screens share this page; the dashboard fills it edge to edge. */}
      {session === undefined ? <p className="soft">Loading…</p>
        : recovering && session ? <NewPassword onDone={() => setRecovering(false)} />
        : session ? <AdminGate email={session.user.email ?? ''} />
        : <SignIn />}
    </RoastSection></main>
  </RoastPage>;
}

// Sign-up is off: the admin account exists and new sign-ups are disabled in Lovable Cloud.
type Mode = 'signin' | 'forgot';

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
      : await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    setBusy(false);
    if (result.error) { setError(result.error.message); return; }
    if (mode === 'forgot') setNotice('If that email has an account, a reset link is on its way.');
  };
  const title = mode === 'signin' ? 'Sign in.' : 'Reset your password.';
  return <div className="admin-auth">
    <p className="admin-word">lugo admin</p>
    <h1>{title}</h1>
    <form className="contact-form" onSubmit={submit}>
      <label htmlFor="admin-email">Email</label>
      <input id="admin-email" name="email" type="email" autoComplete="email" required />
      {mode !== 'forgot' && <>
        <label htmlFor="admin-password">Password</label>
        <input id="admin-password" name="password" type="password" required autoComplete="current-password" />
      </>}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <button className="btn" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Send reset link'}</button>
    </form>
    <div className="admin-auth-links">
      {mode !== 'signin' && <button type="button" className="link" onClick={() => setMode('signin')}>Back to sign in</button>}
      {mode === 'signin' && <button type="button" className="link" onClick={() => setMode('forgot')}>Forgot password?</button>}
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
  const { section } = Route.useSearch();
  const navigate = Route.useNavigate();
  const signOut = () => supabase.auth.signOut();
  if (access.isPending) return <p className="soft">Checking access…</p>;
  if (access.isError || !access.data.isAdmin) return <div className="admin-auth">
    <p className="admin-word">lugo admin</p>
    <h1>No admin access.</h1>
    <p>{access.isError ? 'We couldn’t check your access. Please try again.' : `${email} isn’t an admin account.`}</p>
    <button type="button" className="link" onClick={signOut}>Sign out</button>
  </div>;
  return <AdminShell email={email} section={section} onSection={next => navigate({ search: { section: next } })} onSignOut={signOut} />;
}
