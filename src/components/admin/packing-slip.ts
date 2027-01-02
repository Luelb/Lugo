import { lineText } from '@/lib/orders';

type SlipOrder = {
  order_number: number; created_at: string; customer_name: string | null;
  ship_line1: string | null; ship_line2: string | null; ship_city: string | null; ship_state: string | null; ship_postal_code: string | null;
  order_items: { product_name: string; size_grams: number; form: string; quantity: number; line_total_cents: number }[];
};

const esc = (v: string) => v.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** The slip that goes in the box: no prices, so it works for gifts too. */
export function packingSlipHtml(o: SlipOrder) {
  const date = new Date(o.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const address = [o.customer_name, o.ship_line1, o.ship_line2, `${o.ship_city ?? ''}, ${o.ship_state ?? ''} ${o.ship_postal_code ?? ''}`]
    .filter(Boolean).map(l => esc(l as string)).join('<br>');
  const items = o.order_items.map(i => `<li><span class="box"></span>${esc(lineText(i))}</li>`).join('');
  const first = esc((o.customer_name ?? '').split(' ')[0] ?? '');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Packing slip #${o.order_number}</title>
<style>
  @page { size: letter; margin: 0.6in; }
  body { font-family: 'Rethink Sans', Arial, sans-serif; color: #382820; margin: 0; }
  .logo { font-size: 40px; font-weight: 700; letter-spacing: -3px; margin: 0 0 28px; }
  .top { display: flex; justify-content: space-between; gap: 24px; margin-bottom: 28px; }
  h1 { font-size: 22px; margin: 0 0 4px; } .soft { color: #7a6a5e; font-size: 14px; }
  ul { list-style: none; padding: 0; margin: 0 0 32px; border-top: 1px solid #e3d8c8; }
  li { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid #e3d8c8; font-size: 16px; }
  .box { width: 14px; height: 14px; border: 1.5px solid #382820; border-radius: 3px; flex: none; }
  .note { background: #F4EBDD; padding: 20px 24px; font-size: 15px; line-height: 1.6; }
</style></head><body>
  <p class="logo">lugo</p>
  <div class="top">
    <div><h1>Order #${o.order_number}</h1><p class="soft">${esc(date)}</p></div>
    <div><p class="soft">Ship to</p><p>${address}</p></div>
  </div>
  <ul>${items}</ul>
  <div class="note">Thank you${first ? `, ${first}` : ''}. We roasted and packed this coffee ourselves. Questions? Write to support@lugocoffee.com.<br><br>lugocoffee.com</div>
</body></html>`;
}

export function printPackingSlip(o: SlipOrder) {
  const tab = window.open('', '_blank');
  if (!tab) return;
  tab.opener = null;
  tab.document.open();
  tab.document.write(packingSlipHtml(o));
  tab.document.close();
  tab.focus();
  setTimeout(() => tab.print(), 250);
}
