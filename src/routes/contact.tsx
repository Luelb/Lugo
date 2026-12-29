import { Link, createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { RoastPage, RoastSection } from '@/components/roast';
import { SiteHeader } from '@/components/site-header';
import { contactSchema } from '@/lib/contact';
import { submitContact } from '@/lib/contact.functions';

export const Route = createFileRoute('/contact')({
  head: () => ({ meta: [
    { title: 'Contact — Lugo Coffee' },
    { name: 'description', content: 'Send a message to Lugo Coffee. Questions about our coffee or simply saying hello — get in touch.' },
    { property: 'og:title', content: 'Contact — Lugo Coffee' },
    { property: 'og:description', content: 'Questions about our coffee or simply saying hello — get in touch with Lugo Coffee.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Contact,
});

function Contact() {
  const [ready, setReady] = useState(false);
  const [validation, setValidation] = useState('');
  const send = useServerFn(submitContact);
  const mutation = useMutation({ mutationFn: send });
  useEffect(() => { setReady(true); }, []);
  const saved = mutation.data?.ok === true;
  return <RoastPage>
    <a className="skip-link" href="#main">Skip to content</a>
    <SiteHeader />
    {ready && <span data-testid="page-ready" className="sr-only">Page ready</span>}
    <main id="main"><RoastSection roast="raw" className="contact-page">
      <div className="contact-intro"><h1>Let’s<br />talk coffee.</h1><p>Questions about Lugo, a new idea, or simply saying hello. We’d love to hear from you.</p></div>
      <div className="contact-panel">
        {saved ? <div className="contact-success" role="status">
          <h2>Message received.</h2>
          <p>{mutation.data?.ok && mutation.data.confirmation === 'sent' ? 'Thank you for getting in touch. A confirmation email has been sent to the address you provided.' : 'Thank you for getting in touch. Your message has been saved, but we couldn’t send a confirmation email. You don’t need to submit it again.'}</p>
          <Link to="/" className="link">Back to Lugo</Link>
        </div> : <form className="contact-form" onSubmit={event => {
          event.preventDefault();
          if (mutation.isPending) return;
          const fields = new FormData(event.currentTarget);
          const result = contactSchema.safeParse(Object.fromEntries(fields));
          if (!result.success) { setValidation(result.error.issues[0]?.message ?? 'Please check your details.'); return; }
          setValidation('');
          mutation.mutate({ data: result.data });
        }}>
          <label htmlFor="contact-name">Your name</label><input id="contact-name" name="name" autoComplete="name" required maxLength={100} />
          <label htmlFor="contact-email">Email address</label><input id="contact-email" name="email" type="email" autoComplete="email" required maxLength={254} />
          <label htmlFor="contact-message">Your message</label><textarea id="contact-message" name="message" required maxLength={3000} rows={5} />
          <div className="contact-trap" aria-hidden="true"><label htmlFor="contact-trap">Leave this field empty</label><input id="contact-trap" name="trap" tabIndex={-1} autoComplete="off" maxLength={200} /></div>
          <p className="soft contact-note">Your details are used to receive and respond to your message. This won’t subscribe you to our newsletter.</p>
          {(validation || mutation.isError || mutation.data?.ok === false) && <p role="alert">{validation || 'We couldn’t save your message. Please try again.'}</p>}
          <button className="btn" type="submit" disabled={!ready || mutation.isPending}>{mutation.isPending ? 'Sending…' : 'Send message'}</button>
        </form>}
      </div>
    </RoastSection></main>
    <footer data-roast="espresso" className="roast-section site-footer"><Link to="/" className="link">Back to Lugo</Link><div className="footer-word" aria-hidden="true">lugo</div><div className="footer-bottom soft"><span>© {new Date().getFullYear()} Lugo Coffee. All rights reserved.</span></div></footer>
  </RoastPage>;
}