import { useState, type ReactNode } from 'react';
import { Coffee, Inbox, LayoutGrid, LogOut, Mail, Menu, Package, Settings, Store, TicketPercent, X } from 'lucide-react';
import type { AdminSection } from '@/lib/admin';
import { useOverview } from './queries';
import { ContactInbox, WholesaleInbox } from './inbox';
import { Overview } from './overview';
import { Orders } from './orders';
import { Products } from './products';
import { Newsletter } from './newsletter';
import { Discounts } from './discounts';
import { ShopSettings } from './settings';

const NAV: { id: AdminSection; label: string; icon: ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutGrid size={18} /> },
  { id: 'orders', label: 'Orders', icon: <Package size={18} /> },
  { id: 'wholesale', label: 'Café requests', icon: <Store size={18} /> },
  { id: 'messages', label: 'Messages', icon: <Inbox size={18} /> },
  { id: 'products', label: 'Products', icon: <Coffee size={18} /> },
  { id: 'discounts', label: 'Discounts', icon: <TicketPercent size={18} /> },
  { id: 'newsletter', label: 'Newsletter', icon: <Mail size={18} /> },
  { id: 'settings', label: 'Shop settings', icon: <Settings size={18} /> },
];

export function AdminShell({ email, section, onSection, onSignOut }: { email: string; section: AdminSection; onSection: (s: AdminSection) => void; onSignOut: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const overview = useOverview();
  const badge: Partial<Record<AdminSection, number | undefined>> = { orders: overview.data?.toShip, wholesale: overview.data?.newWholesale, messages: overview.data?.newContacts };
  const go = (next: AdminSection) => { onSection(next); setMenuOpen(false); window.scrollTo({ top: 0 }); };
  const current = NAV.find(n => n.id === section)!;
  return <div className="admin-shell">
    <aside className="admin-side" data-open={menuOpen}>
      <div className="admin-side-top">
        <p className="admin-word">lugo admin</p>
        <button type="button" className="admin-menu-toggle" aria-expanded={menuOpen} aria-controls="admin-nav" onClick={() => setMenuOpen(o => !o)}>
          {menuOpen ? <X size={20} /> : <Menu size={20} />}<span>{menuOpen ? 'Close' : current.label}</span>
        </button>
      </div>
      <nav id="admin-nav" className="admin-nav" aria-label="Admin sections">
        {NAV.map(item => <button key={item.id} type="button" aria-current={section === item.id ? 'page' : undefined} onClick={() => go(item.id)}>
          {item.icon}<span>{item.label}</span>{(badge[item.id] ?? 0) > 0 && <span className="admin-count" aria-label={`${badge[item.id]} new`}>{badge[item.id]}</span>}
        </button>)}
        <div className="admin-side-foot">
          <span className="soft" title={email}>{email}</span>
          <button type="button" onClick={onSignOut}><LogOut size={18} /><span>Sign out</span></button>
        </div>
      </nav>
    </aside>
    <div className="admin-content">
      {section === 'overview' && <Overview onSection={go} />}
      {section === 'orders' && <Orders />}
      {section === 'wholesale' && <WholesaleInbox />}
      {section === 'messages' && <ContactInbox />}
      {section === 'products' && <Products />}
      {section === 'discounts' && <Discounts />}
      {section === 'newsletter' && <Newsletter />}
      {section === 'settings' && <ShopSettings />}
    </div>
  </div>;
}
