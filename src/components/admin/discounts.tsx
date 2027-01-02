import { useState, type FormEvent } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Copy, Pencil, Plus, Shuffle, Trash2 } from 'lucide-react';
import type { Database } from '@/integrations/supabase/types';
import { deleteDiscount, listDiscounts, saveDiscount, setDiscountActive } from '@/lib/admin.functions';
import {
  DISCOUNT_STATUS_LABELS, dayToIso, describeDiscount, discountSchema, discountStatus, isoToDay, randomCode, type DiscountStatus,
} from '@/lib/discounts';
import { dollarsToCents } from '@/lib/products';
import { KEYS, useRefresh } from './queries';

type Discount = Database['public']['Tables']['discount_codes']['Row'];

const VIEWS: { id: 'live' | 'all'; label: string }[] = [{ id: 'live', label: 'Active & scheduled' }, { id: 'all', label: 'All' }];

export function Discounts() {
  const load = useServerFn(listDiscounts);
  const codes = useQuery({ queryKey: KEYS.discounts, queryFn: () => load() });
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<'live' | 'all'>('live');
  const rows = codes.data ?? [];
  const shown = view === 'all' ? rows : rows.filter(d => ['active', 'scheduled'].includes(discountStatus(d)));

  return <section>
    <div className="admin-title-row">
      <h1 className="admin-title">Discounts</h1>
      {!adding && <button type="button" className="btn admin-btn" onClick={() => setAdding(true)}><Plus size={16} />New code</button>}
    </div>
    <p className="soft admin-lead">Customers type a code at checkout. Discounts come off the coffee, not shipping. A code counts as used once its order is paid.</p>
    {adding && <div className="admin-panel admin-discount-new"><DiscountForm onDone={() => setAdding(false)} /></div>}
    {codes.isPending ? <p className="soft">Loading…</p>
      : codes.isError ? <p role="alert">Codes couldn’t be loaded. <button type="button" className="link" onClick={() => codes.refetch()}>Try again</button></p>
      : <>
        {rows.length > 0 && <div className="admin-filters"><div className="admin-chips" role="group" aria-label="Show">
          {VIEWS.map(v => <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}>{v.label}</button>)}
        </div></div>}
        <ul className="admin-list admin-discounts">
          {shown.length === 0 && <li className="soft">{rows.length ? 'No active codes. Switch to All to see the rest.' : 'No codes yet. Make one with New code.'}</li>}
          {shown.map(d => <DiscountRow key={`${d.id}-${d.updated_at}`} discount={d} />)}
        </ul>
      </>}
  </section>;
}

function DiscountRow({ discount: d }: { discount: Discount }) {
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const toggle = useServerFn(setDiscountActive);
  const remove = useServerFn(deleteDiscount);
  const refresh = useRefresh();
  const status: DiscountStatus = discountStatus(d);
  const onOff = useMutation({
    mutationFn: (on: boolean) => toggle({ data: { id: d.id, is_active: on } }),
    onSuccess: r => setError(r.ok ? '' : r.error), onError: () => setError('Not saved. Please try again.'),
    onSettled: () => refresh(KEYS.discounts),
  });
  const del = useMutation({
    mutationFn: () => remove({ data: { id: d.id } }),
    onSuccess: r => setError(r.ok ? '' : r.error), onError: () => setError('Not deleted. Please try again.'),
    onSettled: () => refresh(KEYS.discounts),
  });
  const copy = async () => { try { await navigator.clipboard.writeText(d.code); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ } };

  if (editing) return <li><DiscountForm discount={d} onDone={() => setEditing(false)} /></li>;
  return <li className="admin-discount">
    <div className="admin-discount-main">
      <p className="admin-discount-code">
        <strong>{d.code}</strong>
        <button type="button" className="link" onClick={copy} aria-label={`Copy ${d.code}`}><Copy size={14} />{copied ? 'Copied' : 'Copy'}</button>
      </p>
      <p>{describeDiscount(d)}</p>
      <p className="soft">Used {d.times_used}{d.max_uses != null ? ` of ${d.max_uses}` : ''} {d.times_used === 1 && d.max_uses == null ? 'time' : 'times'}</p>
    </div>
    <span className={`admin-status admin-discount-${status}`}>{DISCOUNT_STATUS_LABELS[status]}</span>
    <div className="admin-discount-actions">
      <label className="admin-switch"><input type="checkbox" checked={d.is_active} disabled={onOff.isPending} onChange={e => onOff.mutate(e.target.checked)} />On</label>
      <button type="button" className="link" onClick={() => setEditing(true)}><Pencil size={14} />Edit</button>
      {d.times_used === 0 && <button type="button" className="link" disabled={del.isPending} onClick={() => { if (window.confirm(`Delete ${d.code}? This can’t be undone.`)) del.mutate(); }}><Trash2 size={14} />Delete</button>}
    </div>
    {error && <p role="alert" className="admin-error">{error}</p>}
  </li>;
}

const centsText = (cents: number) => cents ? (cents / 100).toFixed(cents % 100 ? 2 : 0) : '';

function DiscountForm({ discount: d, onDone }: { discount?: Discount; onDone: () => void }) {
  const save = useServerFn(saveDiscount);
  const refresh = useRefresh();
  const [kind, setKind] = useState(d?.kind ?? 'percent');
  const [code, setCode] = useState(d?.code ?? '');
  const [error, setError] = useState('');
  const mutation = useMutation({ mutationFn: save });

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const str = (k: string) => String(f.get(k) ?? '').trim();
    const valueText = str('value');
    const value = kind === 'percent' ? Number(valueText) : dollarsToCents(valueText);
    const min = str('min') ? dollarsToCents(str('min')) : 0;
    if (value === null || Number.isNaN(value) || !valueText) { setError(kind === 'percent' ? 'Enter the percent, like 15.' : 'Enter the amount, like 5 or 7.50.'); return; }
    if (kind === 'percent' && !Number.isInteger(value)) { setError('Use a whole percent, like 15.'); return; }
    if (min === null || Number.isNaN(min)) { setError('Enter the minimum order like 30, or leave it empty.'); return; }
    const uses = str('max_uses');
    const result = discountSchema.safeParse({
      ...(d ? { id: d.id } : {}), code, kind, value, min_subtotal_cents: min,
      starts_at: str('starts') ? dayToIso(str('starts'), false) : null,
      expires_at: str('ends') ? dayToIso(str('ends'), true) : null,
      max_uses: uses ? Number(uses) : null,
      is_active: f.get('is_active') === 'on',
    });
    if (!result.success) { setError(result.error.issues[0]?.message ?? 'Please check the code.'); return; }
    setError('');
    const r = await mutation.mutateAsync({ data: result.data }).catch(() => null);
    if (!r) { setError('The code couldn’t be saved. Please try again.'); return; }
    if (!r.ok) { setError(r.error); return; }
    await refresh(KEYS.discounts);
    onDone();
  };

  return <form className="contact-form admin-form admin-discount-form" onSubmit={submit} noValidate>
    <label htmlFor={`dc-code-${d?.id ?? 'new'}`}>Code</label>
    <div className="admin-discount-coderow">
      <input id={`dc-code-${d?.id ?? 'new'}`} value={code} maxLength={30} autoCapitalize="characters" spellCheck={false} placeholder="WELCOME15"
        onChange={e => setCode(e.target.value.toUpperCase().replace(/\s+/g, ''))} />
      <button type="button" className="link" onClick={() => setCode(randomCode())}><Shuffle size={14} />Make one</button>
    </div>
    <fieldset className="admin-fieldset">
      <legend>Discount</legend>
      <label className="admin-check"><input type="radio" name="kind" checked={kind === 'percent'} onChange={() => setKind('percent')} />Percent off</label>
      <label className="admin-check"><input type="radio" name="kind" checked={kind === 'amount'} onChange={() => setKind('amount')} />Dollar amount off</label>
    </fieldset>
    <div className="admin-form-row">
      <div><label htmlFor={`dc-value-${d?.id ?? 'new'}`}>{kind === 'percent' ? 'Percent off' : 'Amount off'}</label>
        <span className="admin-money">{kind === 'amount' && <span>$</span>}
          <input key={kind} id={`dc-value-${d?.id ?? 'new'}`} name="value" inputMode="decimal" placeholder={kind === 'percent' ? '15' : '5.00'}
            defaultValue={d && d.kind === kind ? (kind === 'percent' ? String(d.value) : centsText(d.value)) : ''} />
          {kind === 'percent' && <span>%</span>}</span></div>
      <div><label htmlFor={`dc-min-${d?.id ?? 'new'}`}>Minimum order (optional)</label>
        <span className="admin-money"><span>$</span><input id={`dc-min-${d?.id ?? 'new'}`} name="min" inputMode="decimal" placeholder="None" defaultValue={centsText(d?.min_subtotal_cents ?? 0)} /></span></div>
    </div>
    <div className="admin-form-row">
      <div><label htmlFor={`dc-start-${d?.id ?? 'new'}`}>Starts (optional)</label><input id={`dc-start-${d?.id ?? 'new'}`} name="starts" type="date" defaultValue={isoToDay(d?.starts_at ?? null)} /></div>
      <div><label htmlFor={`dc-end-${d?.id ?? 'new'}`}>Last day (optional)</label><input id={`dc-end-${d?.id ?? 'new'}`} name="ends" type="date" defaultValue={isoToDay(d?.expires_at ?? null)} /></div>
    </div>
    <label htmlFor={`dc-uses-${d?.id ?? 'new'}`}>Total uses allowed (optional)</label>
    <input id={`dc-uses-${d?.id ?? 'new'}`} name="max_uses" type="number" min={1} inputMode="numeric" placeholder="No limit" defaultValue={d?.max_uses ?? ''} />
    <label className="admin-check admin-check-strong"><input type="checkbox" name="is_active" defaultChecked={d?.is_active ?? true} />Code is on</label>
    {error && <p role="alert" className="admin-error">{error}</p>}
    <div className="admin-form-actions">
      <button type="button" className="link" onClick={onDone}>Cancel</button>
      <button className="btn admin-btn" type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : d ? 'Save code' : 'Create code'}</button>
    </div>
  </form>;
}
