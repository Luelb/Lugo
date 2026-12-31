import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useMutation } from '@tanstack/react-query';
import { newsletterSchema } from '@/lib/newsletter';
import { subscribeNewsletter } from '@/lib/newsletter.functions';

export function NewsletterForm() {
  const [validation, setValidation] = useState('');
  const send = useServerFn(subscribeNewsletter);
  const mutation = useMutation({ mutationFn: send });
  const done = mutation.data?.ok === true;
  const failed = mutation.isError || mutation.data?.ok === false;
  return <form className="newsletter-form reveal" onSubmit={event => {
    event.preventDefault();
    if (mutation.isPending || done) return;
    const result = newsletterSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!result.success) { setValidation(result.error.issues[0]?.message ?? 'Please check your email address.'); return; }
    setValidation('');
    mutation.mutate({ data: result.data });
  }}>
    <label htmlFor="newsletter-email" className="sr-only">Your email address</label>
    <div className="email-row">
      <input id="newsletter-email" name="email" type="email" placeholder="Your email address" required autoComplete="email" maxLength={254} disabled={done} />
      <button type="submit" disabled={mutation.isPending || done}>{mutation.isPending ? 'Signing up…' : done ? 'Signed up' : 'Sign up'}</button>
    </div>
    <div className="contact-trap" aria-hidden="true"><label htmlFor="newsletter-trap">Leave this field empty</label><input id="newsletter-trap" name="trap" tabIndex={-1} autoComplete="off" maxLength={200} /></div>
    <p role={validation || failed ? 'alert' : 'status'} className="soft">
      {validation || (failed ? 'We couldn’t sign you up. Please try again.' : done ? 'You’re on the list. You can unsubscribe at any time.' : 'New coffees and stories, now and then. Unsubscribe at any time.')}
    </p>
  </form>;
}
