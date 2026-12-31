import { useMemo, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useMutation } from '@tanstack/react-query';
import { Reply, Search } from 'lucide-react';
import { CONTACT_STATUSES, STATUS_LABELS, WHOLESALE_STATUSES, dateFormat, replyLink } from '@/lib/admin';
import { setInboxStatus, setWholesaleNotes, type InboxStatusInput } from '@/lib/admin.functions';
import { weeklyVolumeLabel } from '@/lib/wholesale';
import { KEYS, useInbox, useRefresh } from './queries';

type Kind = 'wholesale' | 'contact';

function Filters({ kind, status, onStatus, query, onQuery, shown, total }: { kind: Kind; status: string; onStatus: (s: string) => void; query: string; onQuery: (q: string) => void; shown: number; total: number }) {
  const options = kind === 'wholesale' ? WHOLESALE_STATUSES : CONTACT_STATUSES;
  return <div className="admin-filters">
    <div className="admin-chips" role="group" aria-label="Filter by status">
      {['all', ...options].map(o => <button key={o} type="button" aria-pressed={status === o} onClick={() => onStatus(o)}>{o === 'all' ? 'All' : STATUS_LABELS[o as keyof typeof STATUS_LABELS]}</button>)}
    </div>
    <label className="admin-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search</span>
      <input type="search" placeholder="Search name, email or message" value={query} onChange={e => onQuery(e.target.value)} />
    </label>
    <p className="soft admin-shown">{shown === total ? `${total} total` : `${shown} of ${total}`}</p>
  </div>;
}

function useFiltered<T extends { status: string }>(rows: T[] | undefined, fields: (row: T) => (string | null)[]) {
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (rows ?? []).filter(r => (status === 'all' || r.status === status) && (!q || fields(r).some(f => f?.toLowerCase().includes(q))));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, status, query]);
  return { status, setStatus, query, setQuery, shown };
}

export function WholesaleInbox() {
  const inbox = useInbox();
  const f = useFiltered(inbox.data?.wholesale, r => [r.name, r.business_name, r.email, r.location, r.message, r.admin_notes]);
  return <section>
    <h1 className="admin-title">Café requests</h1>
    {inbox.isPending ? <p className="soft">Loading…</p>
      : inbox.isError ? <p role="alert">The requests couldn’t be loaded. <button type="button" className="link" onClick={() => inbox.refetch()}>Try again</button></p>
      : <>
        <Filters kind="wholesale" status={f.status} onStatus={f.setStatus} query={f.query} onQuery={f.setQuery} shown={f.shown.length} total={inbox.data.wholesale.length} />
        <ul className="admin-list">
          {f.shown.length === 0 && <li className="soft">{inbox.data.wholesale.length ? 'Nothing matches these filters.' : 'No café requests yet. They’ll appear here when someone uses “Wholesale & cafés” in the footer.'}</li>}
          {f.shown.map(row => <li key={row.id} className="admin-item">
            <div className="admin-item-head">
              <div><h2>{row.business_name}</h2><p className="soft">{row.name} · <a href={`mailto:${row.email}`}>{row.email}</a>{row.location ? ` · ${row.location}` : ''}</p></div>
              <StatusPicker kind="wholesale" id={row.id} status={row.status} />
            </div>
            <p className="admin-meta soft">{weeklyVolumeLabel(row.weekly_volume)} · {dateFormat.format(new Date(row.created_at))}</p>
            {row.message && <p className="admin-message">{row.message}</p>}
            <a className="admin-reply" href={replyLink(row.email, row.name, `Lugo Coffee for ${row.business_name}`, `Thank you for your interest in serving Lugo Coffee at ${row.business_name}.`)}><Reply size={16} />Reply</a>
            <Notes id={row.id} notes={row.admin_notes ?? ''} />
          </li>)}
        </ul>
      </>}
  </section>;
}

export function ContactInbox() {
  const inbox = useInbox();
  const f = useFiltered(inbox.data?.contacts, r => [r.name, r.email, r.message]);
  return <section>
    <h1 className="admin-title">Messages</h1>
    {inbox.isPending ? <p className="soft">Loading…</p>
      : inbox.isError ? <p role="alert">The messages couldn’t be loaded. <button type="button" className="link" onClick={() => inbox.refetch()}>Try again</button></p>
      : <>
        <Filters kind="contact" status={f.status} onStatus={f.setStatus} query={f.query} onQuery={f.setQuery} shown={f.shown.length} total={inbox.data.contacts.length} />
        <ul className="admin-list">
          {f.shown.length === 0 && <li className="soft">{inbox.data.contacts.length ? 'Nothing matches these filters.' : 'No messages yet.'}</li>}
          {f.shown.map(row => <li key={row.id} className="admin-item">
            <div className="admin-item-head">
              <div><h2>{row.name}</h2><p className="soft"><a href={`mailto:${row.email}`}>{row.email}</a></p></div>
              <StatusPicker kind="contact" id={row.id} status={row.status} />
            </div>
            <p className="admin-meta soft">{dateFormat.format(new Date(row.created_at))}</p>
            <p className="admin-message">{row.message}</p>
            <a className="admin-reply" href={replyLink(row.email, row.name, 'Re: your message to Lugo Coffee', 'Thank you for getting in touch with Lugo Coffee.')}><Reply size={16} />Reply</a>
          </li>)}
        </ul>
      </>}
  </section>;
}

function StatusPicker({ kind, id, status }: { kind: Kind; id: string; status: string }) {
  const save = useServerFn(setInboxStatus);
  const refresh = useRefresh();
  const mutation = useMutation({
    mutationFn: (next: string) => save({ data: { kind, id, status: next } as InboxStatusInput }),
    onSettled: () => refresh(KEYS.inbox),
  });
  const options = kind === 'wholesale' ? WHOLESALE_STATUSES : CONTACT_STATUSES;
  return <label className="admin-status">
    <span className="sr-only">Status</span>
    <select value={mutation.isPending ? mutation.variables : status} disabled={mutation.isPending} onChange={event => mutation.mutate(event.target.value)} data-status={mutation.isPending ? mutation.variables : status}>
      {options.map(o => <option key={o} value={o}>{STATUS_LABELS[o]}</option>)}
    </select>
    {mutation.isError && <span role="alert" className="admin-error">Not saved</span>}
  </label>;
}

function Notes({ id, notes }: { id: string; notes: string }) {
  const [value, setValue] = useState(notes);
  const save = useServerFn(setWholesaleNotes);
  const refresh = useRefresh();
  const mutation = useMutation({ mutationFn: () => save({ data: { id, notes: value } }), onSuccess: () => refresh(KEYS.inbox) });
  const changed = value.trim() !== notes.trim();
  return <div className="admin-notes">
    <label htmlFor={`notes-${id}`} className="soft">Your notes</label>
    <textarea id={`notes-${id}`} rows={2} maxLength={3000} value={value} onChange={event => setValue(event.target.value)} />
    {(changed || mutation.isPending) && <button type="button" className="link" disabled={mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending ? 'Saving…' : 'Save notes'}</button>}
    {mutation.isError && <span role="alert" className="admin-error">Notes not saved</span>}
  </div>;
}
