import type { AdminSection } from '@/lib/admin';
import { useOverview } from './queries';

export function Overview({ onSection }: { onSection: (s: AdminSection) => void }) {
  const overview = useOverview();
  if (overview.isPending) return <p className="soft">Loading…</p>;
  if (overview.isError) return <p role="alert">The overview couldn’t be loaded. <button type="button" className="link" onClick={() => overview.refetch()}>Try again</button></p>;
  const o = overview.data;
  const cards: { section: AdminSection; value: number; label: string; note: string }[] = [
    { section: 'orders', value: o.toShip, label: o.toShip === 1 ? 'Order to ship' : 'Orders to ship', note: 'Paid and waiting' },
    { section: 'wholesale', value: o.newWholesale, label: o.newWholesale === 1 ? 'New café request' : 'New café requests', note: 'Waiting for a reply' },
    { section: 'messages', value: o.newContacts, label: o.newContacts === 1 ? 'New message' : 'New messages', note: 'From the contact form' },
    { section: 'newsletter', value: o.subscribers, label: o.subscribers === 1 ? 'Subscriber' : 'Subscribers', note: 'On the newsletter list' },
    { section: 'products', value: o.liveProducts, label: 'Products on the site', note: `${o.products} in total` },
  ];
  return <section>
    <h1 className="admin-title">Overview</h1>
    <div className="admin-cards">
      {cards.map(card => <button key={card.section} type="button" className="admin-card" onClick={() => onSection(card.section)}>
        <span className="admin-card-value">{card.value}</span>
        <span className="admin-card-label">{card.label}</span>
        <span className="soft">{card.note}</span>
      </button>)}
    </div>
    {o.liveProducts === 0 && <p className="admin-tip">The homepage is showing the built-in Medium and Dark roast cards. Add products and switch them on to replace those. <button type="button" className="link" onClick={() => onSection('products')}>Go to Products</button></p>}
  </section>;
}
