import { useState, type FormEvent } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQuery } from '@tanstack/react-query';
import { getShopSettings, saveShopSettings } from '@/lib/admin.functions';
import { dollarsToCents } from '@/lib/products';
import { shopSettingsSchema } from '@/lib/shop-settings';
import { KEYS, useRefresh } from './queries';

type Settings = Awaited<ReturnType<typeof getShopSettings>>;
const money = (cents: number | null) => (cents == null ? '' : (cents / 100).toFixed(2));

export function ShopSettings() {
  const load = useServerFn(getShopSettings);
  const settings = useQuery({ queryKey: KEYS.settings, queryFn: () => load() });
  return <section>
    <h1 className="admin-title">Shop settings</h1>
    {settings.isPending ? <p className="soft">Loading…</p>
      : settings.isError ? <p role="alert">Settings couldn’t be loaded. <button type="button" className="link" onClick={() => settings.refetch()}>Try again</button></p>
      : <SettingsForm key={settings.data.updated_at} settings={settings.data} />}
  </section>;
}

function SettingsForm({ settings }: { settings: Settings }) {
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const save = useServerFn(saveShopSettings);
  const refresh = useRefresh();
  const mutation = useMutation({ mutationFn: save });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const str = (k: string) => String(f.get(k) ?? '');
    const flat = dollarsToCents(str('flat_shipping'));
    const result = shopSettingsSchema.safeParse({
      flat_shipping_cents: flat ?? Number.NaN,
      free_shipping_threshold_cents: dollarsToCents(str('free_threshold')),
      ship_from_name: str('ship_from_name'), ship_from_line1: str('ship_from_line1'), ship_from_line2: str('ship_from_line2'),
      ship_from_city: str('ship_from_city'), ship_from_state: str('ship_from_state'), ship_from_postal_code: str('ship_from_postal_code'),
      ship_from_phone: str('ship_from_phone'),
      shop_open: f.get('shop_open') === 'on',
      announcement_text: str('announcement_text'), announcement_active: f.get('announcement_active') === 'on',
    });
    setSaved(false);
    if (!result.success) { setError(result.error.issues[0]?.message ?? 'Please check the settings.'); return; }
    setError('');
    const r = await mutation.mutateAsync({ data: result.data }).catch(() => null);
    if (!r) { setError('Settings couldn’t be saved. Please try again.'); return; }
    if (!r.ok) { setError(r.error); return; }
    setSaved(true);
    refresh(KEYS.settings);
  };

  return <form className="contact-form admin-form admin-settings" onSubmit={submit} onChange={() => setSaved(false)}>
    <fieldset className="admin-panel">
      <legend>Shop</legend>
      <label className="admin-check admin-check-strong"><input type="checkbox" name="shop_open" defaultChecked={settings.shop_open} />Shop is open for orders</label>
      <p className="soft admin-hint">Keep this off until checkout and payments are ready. While it’s off, nobody can buy.</p>
    </fieldset>

    <fieldset className="admin-panel">
      <legend>Shipping (United States)</legend>
      <div className="admin-form-row">
        <div><label htmlFor="s-flat">Flat shipping fee</label><span className="admin-money"><span>$</span><input id="s-flat" name="flat_shipping" inputMode="decimal" defaultValue={money(settings.flat_shipping_cents)} /></span></div>
        <div><label htmlFor="s-free">Free shipping on orders over</label><span className="admin-money"><span>$</span><input id="s-free" name="free_threshold" inputMode="decimal" placeholder="Leave empty for none" defaultValue={money(settings.free_shipping_threshold_cents)} /></span></div>
      </div>
    </fieldset>

    <fieldset className="admin-panel">
      <legend>Ship-from address</legend>
      <p className="soft admin-hint">Printed on labels and packing slips. It’s never shown on the website.</p>
      <label htmlFor="s-name">Name or business</label><input id="s-name" name="ship_from_name" autoComplete="organization" maxLength={100} defaultValue={settings.ship_from_name ?? ''} />
      <label htmlFor="s-line1">Street address</label><input id="s-line1" name="ship_from_line1" autoComplete="address-line1" maxLength={120} defaultValue={settings.ship_from_line1 ?? ''} />
      <label htmlFor="s-line2">Apartment, suite (optional)</label><input id="s-line2" name="ship_from_line2" autoComplete="address-line2" maxLength={120} defaultValue={settings.ship_from_line2 ?? ''} />
      <div className="admin-form-row admin-form-row-3">
        <div><label htmlFor="s-city">City</label><input id="s-city" name="ship_from_city" autoComplete="address-level2" maxLength={80} defaultValue={settings.ship_from_city ?? ''} /></div>
        <div><label htmlFor="s-state">State</label><input id="s-state" name="ship_from_state" autoComplete="address-level1" maxLength={2} placeholder="VA" defaultValue={settings.ship_from_state ?? ''} /></div>
        <div><label htmlFor="s-zip">ZIP code</label><input id="s-zip" name="ship_from_postal_code" autoComplete="postal-code" inputMode="numeric" maxLength={10} defaultValue={settings.ship_from_postal_code ?? ''} /></div>
      </div>
      <label htmlFor="s-phone">Phone (optional, some carriers ask for it)</label><input id="s-phone" name="ship_from_phone" type="tel" autoComplete="tel" maxLength={30} defaultValue={settings.ship_from_phone ?? ''} />
    </fieldset>

    <fieldset className="admin-panel">
      <legend>Announcement bar</legend>
      <p className="soft admin-hint">A short line shown at the top of every page, like “Free shipping this week.”</p>
      <label htmlFor="s-ann">Text</label><input id="s-ann" name="announcement_text" maxLength={160} defaultValue={settings.announcement_text ?? ''} />
      <label className="admin-check"><input type="checkbox" name="announcement_active" defaultChecked={settings.announcement_active} />Show the announcement bar</label>
    </fieldset>

    {error && <p role="alert">{error}</p>}
    {saved && <p role="status">Settings saved.</p>}
    <button className="btn" type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : 'Save settings'}</button>
  </form>;
}
