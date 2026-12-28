import { useState, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';

const SUPPORT = 'support@lugocoffee.com';
const Mail = () => <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a>;

type Policy = { id: string; label: string; title: string; intro: ReactNode; items: [string, ReactNode][] };

export const POLICIES_UPDATED = 'December 28, 2026';

export const POLICIES: Policy[] = [
  {
    id: 'terms',
    label: 'Terms',
    title: 'Terms of sale',
    intro: <>These terms apply when you buy from lugocoffee.com, run by Helm Solutions (“Lugo”, “we”). By placing an order, you agree to them.</>,
    items: [
      ['Products', 'Our coffee is a natural product. Its taste and colour vary a little from harvest to harvest, and photos are a guide only.'],
      ['Prices', 'Prices are in US dollars (USD) and include sales tax. Shipping is shown at checkout. We can change prices at any time, but never on an order you have already placed.'],
      ['Orders', 'Your order is confirmed when you get our confirmation email. We may cancel an order if an item is out of stock or a price was clearly wrong, and we will refund you in full if we do.'],
      ['Payment', 'Payments are handled securely by Stripe. We never see or store your full card details.'],
      ['Subscriptions', 'Subscriptions renew automatically at the interval you choose until you cancel. You can skip, pause or cancel in your account or by emailing us, at least 2 days before the next charge.'],
      ['Liability', 'As far as the law allows, our liability for any order is limited to what you paid for it.'],
      ['Law', 'These terms are governed by the laws of the Commonwealth of Virginia, United States of America.'],
      ['Contact', <Mail key="m" />],
    ],
  },
  {
    id: 'shipping',
    label: 'Shipping',
    title: 'Shipping',
    intro: 'We ship to the United States and Canada.',
    items: [
      ['Delivery time', 'Delivery time depends on how far you are from us. You will see an estimate at checkout, and we email you a tracking link once your order ships.'],
      ['Cost', 'Shipping cost is shown at checkout.'],
      ['Canadian orders', 'Import duties or taxes charged by Canada are paid by the customer on delivery, and customs can add a few days.'],
      ['Wrong address', 'Please check your address carefully. If a parcel comes back because of a wrong address, we can resend it at your cost.'],
      ['Lost parcels', <>If your tracking has not moved for 7 days, email <Mail /> and we will sort it out.</>],
    ],
  },
  {
    id: 'returns',
    label: 'Returns',
    title: 'Returns and refunds',
    intro: 'Coffee is food, so we cannot take back opened bags. We still want you to love your cup.',
    items: [
      ['Damaged or wrong order', <>Email <Mail /> within 14 days with your order number and a photo. We will send a replacement or a full refund, and you do not need to send anything back.</>],
      ['Unopened bags', 'You can return them within 14 days of delivery for a refund of the product price. Return shipping is paid by you.'],
      ['Did not like the taste?', 'Tell us. We will help you pick a roast that suits you better.'],
      ['Refunds', 'Refunds go back to your original payment method within 5 to 10 business days.'],
    ],
  },
  {
    id: 'privacy',
    label: 'Privacy',
    title: 'Privacy',
    intro: 'How we handle your personal information.',
    items: [
      ['What we collect', 'Your name, email, shipping address and order history, plus basic data on how the site is used.'],
      ['Why', 'To deliver your orders, send order emails, provide customer support and, only if you opt in, send our newsletter.'],
      ['Who we share it with', 'Only the services that help us run the shop: our payment provider (Stripe), shipping carriers, our email provider and our hosting provider. We never sell your data.'],
      ['How long we keep it', 'Order records for as long as the law requires for tax and accounting; other data until you ask us to delete it.'],
      ['Your rights', <>You can ask to see, correct or delete your data at any time by emailing <Mail />. You can unsubscribe from emails with one click.</>],
      ['Children', 'Our shop is not for children under 16.'],
    ],
  },
  {
    id: 'cookies',
    label: 'Cookies',
    title: 'Cookies',
    intro: 'We use essential cookies to keep your bag and checkout working.',
    items: [
      ['Analytics', 'With your permission, we also use an analytics tool to understand how people use the site.'],
      ['Your choice', 'You can block or delete cookies in your browser settings at any time. Essential cookies are needed for checkout to work.'],
    ],
  },
];

export function PolicyLinks() {
  const [open, setOpen] = useState<string | null>(null);
  const policy = POLICIES.find(p => p.id === open);
  return <>
    <nav className="policy-links" aria-label="Store policies">
      {POLICIES.map(p => <button key={p.id} type="button" className="policy-link" onClick={() => setOpen(p.id)}>{p.label}</button>)}
    </nav>
    <Dialog open={policy !== undefined} onOpenChange={o => { if (!o) setOpen(null); }}>
      <DialogContent className="brand-dialog policy-dialog">
        {policy && <>
          <DialogTitle className="font-display text-4xl font-medium tracking-tighter">{policy.title}</DialogTitle>
          <DialogDescription className="soft">Last updated {POLICIES_UPDATED}</DialogDescription>
          <p>{policy.intro}</p>
          <dl className="policy-list">
            {policy.items.map(([term, text]) => <div key={term}><dt>{term}</dt><dd>{text}</dd></div>)}
          </dl>
        </>}
      </DialogContent>
    </Dialog>
  </>;
}
