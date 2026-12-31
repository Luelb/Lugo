import { useMemo, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Download, Search } from 'lucide-react';
import { dateFormat } from '@/lib/admin';
import { listSubscribers, setSubscribed } from '@/lib/admin.functions';
import { subscribersCsv } from '@/lib/newsletter';
import { KEYS, useRefresh } from './queries';

export function Newsletter() {
  const load = useServerFn(listSubscribers);
  const subscribers = useQuery({ queryKey: KEYS.subscribers, queryFn: () => load() });
  const update = useServerFn(setSubscribed);
  const refresh = useRefresh();
  const change = useMutation({ mutationFn: (v: { id: string; subscribed: boolean }) => update({ data: v }), onSettled: () => refresh(KEYS.subscribers) });
  const [view, setView] = useState<'active' | 'unsubscribed'>('active');
  const [query, setQuery] = useState('');
  const rows = subscribers.data ?? [];
  const active = rows.filter(r => !r.unsubscribed_at);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(r => (view === 'active' ? !r.unsubscribed_at : r.unsubscribed_at) && (!q || r.email.includes(q)));
  }, [rows, view, query]);
  const download = () => {
    const blob = new Blob([subscribersCsv(active)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: `lugo-newsletter-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };
  return <section>
    <div className="admin-title-row">
      <h1 className="admin-title">Newsletter</h1>
      <button type="button" className="btn admin-btn" disabled={!active.length} onClick={download}><Download size={16} />Download list</button>
    </div>
    <p className="soft admin-lead">People who signed up on the homepage. The download is a spreadsheet file (CSV) of current subscribers, ready for an email service.</p>
    {subscribers.isPending ? <p className="soft">Loading…</p>
      : subscribers.isError ? <p role="alert">Subscribers couldn’t be loaded. <button type="button" className="link" onClick={() => subscribers.refetch()}>Try again</button></p>
      : <>
        <div className="admin-filters">
          <div className="admin-chips" role="group" aria-label="Show">
            <button type="button" aria-pressed={view === 'active'} onClick={() => setView('active')}>Subscribed ({active.length})</button>
            <button type="button" aria-pressed={view === 'unsubscribed'} onClick={() => setView('unsubscribed')}>Unsubscribed ({rows.length - active.length})</button>
          </div>
          <label className="admin-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search</span>
            <input type="search" placeholder="Search email" value={query} onChange={e => setQuery(e.target.value)} />
          </label>
        </div>
        <ul className="admin-list">
          {shown.length === 0 && <li className="soft">{rows.length ? 'No one here.' : 'No sign-ups yet. They’ll appear here when people join from the homepage.'}</li>}
          {shown.map(r => <li key={r.id} className="admin-sub">
            <div><a href={`mailto:${r.email}`}>{r.email}</a><p className="soft">Joined {dateFormat.format(new Date(r.created_at))}{r.unsubscribed_at ? ` · Unsubscribed ${dateFormat.format(new Date(r.unsubscribed_at))}` : ''}</p></div>
            <button type="button" className="link" disabled={change.isPending} onClick={() => change.mutate({ id: r.id, subscribed: !!r.unsubscribed_at })}>{r.unsubscribed_at ? 'Resubscribe' : 'Unsubscribe'}</button>
          </li>)}
          {change.isError && <li role="alert" className="admin-error">That change wasn’t saved. Please try again.</li>}
        </ul>
      </>}
  </section>;
}
