import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useMutation } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { WEEKLY_VOLUMES, wholesaleSchema } from '@/lib/wholesale';
import { submitWholesale } from '@/lib/wholesale.functions';

/** Footer link that opens the café / wholesale request form. */
export function WholesaleLink() {
  const [open, setOpen] = useState(false);
  const [validation, setValidation] = useState('');
  const send = useServerFn(submitWholesale);
  const mutation = useMutation({ mutationFn: send });
  const saved = mutation.data?.ok === true;
  const close = (next: boolean) => {
    setOpen(next);
    if (!next && saved) mutation.reset();
  };
  return <>
    <button type="button" className="policy-link" onClick={() => setOpen(true)}>Wholesale &amp; cafés</button>
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="brand-dialog wholesale-dialog">
        {saved ? <div role="status">
          <DialogTitle className="font-display text-4xl font-medium tracking-tighter">Thank you.</DialogTitle>
          <DialogDescription className="mt-4">We’ve received your request and will reply within 2 business days.</DialogDescription>
          <button type="button" className="btn mt-6" onClick={() => close(false)}>Continue exploring</button>
        </div> : <>
          <DialogTitle className="font-display text-4xl font-medium tracking-tighter">Lugo for your café.</DialogTitle>
          <DialogDescription>We supply cafés, restaurants and offices with Ethiopian coffee in Medium and Dark roast, as whole beans or ground. Tell us a little about your business and we’ll be in touch.</DialogDescription>
          <form className="contact-form" onSubmit={event => {
            event.preventDefault();
            if (mutation.isPending) return;
            const result = wholesaleSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
            if (!result.success) { setValidation(result.error.issues[0]?.message ?? 'Please check your details.'); return; }
            setValidation('');
            mutation.mutate({ data: result.data });
          }}>
            <label htmlFor="wholesale-name">Your name</label><input id="wholesale-name" name="name" autoComplete="name" required maxLength={100} />
            <label htmlFor="wholesale-business">Business name</label><input id="wholesale-business" name="business_name" autoComplete="organization" required maxLength={150} />
            <label htmlFor="wholesale-email">Email address</label><input id="wholesale-email" name="email" type="email" autoComplete="email" required maxLength={254} />
            <label htmlFor="wholesale-location">City or state</label><input id="wholesale-location" name="location" autoComplete="address-level2" maxLength={120} />
            <label htmlFor="wholesale-volume">Roughly how much coffee do you use?</label>
            <select id="wholesale-volume" name="weekly_volume" required defaultValue="">
              <option value="" disabled>Choose one</option>
              {WEEKLY_VOLUMES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <label htmlFor="wholesale-message">Anything else? <span className="soft">(optional)</span></label><textarea id="wholesale-message" name="message" maxLength={3000} rows={3} />
            <div className="contact-trap" aria-hidden="true"><label htmlFor="wholesale-trap">Leave this field empty</label><input id="wholesale-trap" name="trap" tabIndex={-1} autoComplete="off" maxLength={200} /></div>
            <p className="soft contact-note">We use your details only to reply to your request.</p>
            {(validation || mutation.isError || mutation.data?.ok === false) && <p role="alert">{validation || 'We couldn’t send your request. Please try again.'}</p>}
            <button className="btn" type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Sending…' : 'Send request'}</button>
          </form>
        </>}
      </DialogContent>
    </Dialog>
  </>;
}
