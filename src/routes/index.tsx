import { ClientOnly, Link, createFileRoute } from '@tanstack/react-router';
import { Suspense, lazy, useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { RoastPage, RoastSection } from '@/components/roast';
import { SiteHeader } from '@/components/site-header';
import { PolicyLinks } from '@/components/policies';
import hero from '@/assets/lugo-hero.asset.json';
import origin from '@/assets/lugo-origin.asset.json';
import cognac from '@/assets/lugo-cognac.asset.json';

const HeroScene = lazy(() => import('@/components/hero-scene'));

export const Route = createFileRoute('/')({
  head: () => ({ meta: [
    { title: 'Lugo Coffee — A Taste of Ethiopia' },
    { name: 'description', content: 'Discover Lugo Coffee. Exceptional coffee. Rooted in origin. Crafted for every day.' },
    { property: 'og:title', content: 'Lugo Coffee — A Taste of Ethiopia' },
    { property: 'og:description', content: 'Exceptional coffee. Rooted in origin. Crafted for every day.' },
    { property: 'og:type', content: 'website' },
    { property: 'og:image', content: hero.url },
    { name: 'twitter:image', content: hero.url },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Home,
});

const products = [
  { name: 'Medium roast', image: hero.url, edition: '01', description: 'Whole roasted beans or ground.' },
  { name: 'Dark roast', image: cognac.url, edition: '02', description: 'Whole roasted beans or ground.' },
];
const guide = [
  { no: '01', step: 'Discover', title: 'Find your kind of coffee.', text: 'Start with Medium roast or Dark roast. Two roast options, one everyday ritual.', tag: 'Medium / Dark' },
  { no: '02', step: 'Brew', title: 'Make every cup your own.', text: 'Choose whole roasted beans to grind yourself, or ground coffee. Detailed brewing recommendations will follow once the collection is ready.', tag: 'Whole roasted beans / Ground' },
  { no: '03', step: 'Enjoy', title: 'Take a moment. Take a sip.', text: 'Your morning pause, an afternoon conversation, a quiet moment. There’s always room for a ritual.', tag: 'Your daily moment' },
];

function Home() {
  const [dialog, setDialog] = useState<string | null>(null);
  const [newsletterPreview, setNewsletterPreview] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('revealed'); observer.unobserve(entry.target); } });
    }, { threshold: 0.08 });
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  return <RoastPage>
    <a className="skip-link" href="#main">Skip to content</a>
    <SiteHeader onBag={() => setDialog('bag')} />
    {ready && <span data-testid="page-ready" className="sr-only">Page ready</span>}
    <main id="main">
      <RoastSection roast="raw" className="hero">
        <p className="hero-kicker">Ethiopian coffee,<br />made for your everyday.</p>
        <h1>A taste of<br />Ethiopia.</h1>
        <div className="hero-scene"><ClientOnly fallback={null}><Suspense fallback={null}><HeroScene fallbackSrc={hero.url} /></Suspense></ClientOnly></div>
        <div className="hero-foot">
          <p>Exceptional coffee. Rooted in origin. Crafted for every day.</p>
          <div className="hero-actions"><Link className="btn" to="/" hash="coffee">Explore our coffee</Link><Link className="link" to="/how-coffee-began">How coffee began</Link></div>
        </div>
        <span className="hero-note soft">The bag shown is a stand-in. Final packaging design to come.</span>
      </RoastSection>

      <RoastSection roast="blonde" id="coffee" className="collection">
        <div className="section-head reveal"><h2>Find your<br />daily ritual.</h2><p className="soft">Medium or Dark roast. Whole roasted beans or Ground. Packaging is a concept; sizes and pricing will be confirmed before the shop opens.</p></div>
        <ol className="edition-list">{products.map(product => <li className="reveal" key={product.name}>
          <button className="edition" onClick={() => setDialog(product.name)} aria-label={`Preview ${product.name}`}>
            <span className="edition-no">{product.edition}</span>
            <span className="edition-name">{product.name}</span>
            <span className="edition-desc">{product.description}<small className="soft">Size &amp; price to be confirmed</small></span>
            <img src={product.image} alt={`${product.name} concept coffee packaging`} loading="lazy" width={1152} height={1440} />
            <span className="edition-price">$—</span>
          </button>
        </li>)}</ol>
      </RoastSection>

      <RoastSection roast="light" id="story" className="story">
        <h2 className="reveal">Where coffee<br />begins.</h2>
        <figure className="story-image reveal"><img src={origin.url} alt="Illustrative coffee landscape with lush highland hills and ripe coffee cherries" loading="lazy" width={1472} height={1104} /><figcaption className="soft">An artistic impression of coffee’s origins</figcaption></figure>
        <div className="story-copy reveal">
          <p>Before the first sip, there is a story.</p>
          <p>Ethiopia is at the heart of coffee’s heritage. Lugo is inspired by that connection — to the land, to the craft, and to the simple beauty of sharing a cup.</p>
          <Link className="btn" to="/how-coffee-began">Read the legend of Kaldi</Link>
          <button className="link" onClick={() => setDialog('story')}>Get to know Lugo</button>
        </div>
      </RoastSection>

      <RoastSection roast="raw" id="guide" className="guide">
        <div className="section-head reveal"><h2>A little coffee.<br />A whole experience.</h2><p className="soft">From discovering your coffee to making it your own. A guide to a more considered everyday ritual.</p></div>
        <ol className="guide-list">{guide.map(item => <li className="reveal" key={item.no}>
          <span className="guide-no">{item.no} / {item.step}</span>
          <h3>{item.title}</h3>
          <p className="soft">{item.text}</p>
          <span className="tag">{item.tag}</span>
        </li>)}</ol>
      </RoastSection>

      <RoastSection roast="medium" className="statement"><h2 className="reveal">More than coffee. A connection to where it begins.</h2></RoastSection>

      <RoastSection roast="dark" id="newsletter" className="newsletter">
        <div className="reveal"><h2>Stay in<br />the loop.</h2><p className="soft">New coffees, stories from our roots, and moments worth sharing.</p></div>
        <form className="newsletter-form reveal" onSubmit={event => { event.preventDefault(); setNewsletterPreview(true); }}>
          <label htmlFor="newsletter-email" className="sr-only">Your email address</label>
          <div className="email-row"><input id="newsletter-email" name="email" type="email" placeholder="Your email address" required autoComplete="email" /><button type="submit" aria-label="Subscribe to newsletter">Sign up</button></div>
          <p role="status" className="soft">{newsletterPreview ? 'This is a design preview. Your email has not been saved or subscribed.' : 'Newsletter preview — subscriptions will open soon.'}</p>
        </form>
      </RoastSection>
    </main>
    <footer id="contact" data-roast="espresso" className="roast-section site-footer">
      <div className="footer-cols">
        <p>Rooted in origin.<br />Crafted for every day.</p>
        <div><span className="soft">Explore</span><Link to="/" hash="coffee">Coffee</Link><Link to="/how-coffee-began">How coffee began</Link><Link to="/" hash="guide">Guide</Link></div>
        <div><span className="soft">Let’s connect</span><span>Contact details coming soon</span><span>Instagram · coming soon</span><span>Facebook · coming soon</span></div>
      </div>
      <div className="footer-word" aria-hidden="true">lugo</div>
      <div className="footer-bottom soft"><span>© {new Date().getFullYear()} Lugo Coffee. All rights reserved.</span><PolicyLinks /><a href="#main">Back to top</a></div>
    </footer>
    <Dialog open={dialog !== null} onOpenChange={open => { if (!open) setDialog(null); }}><DialogContent className="brand-dialog"><DialogTitle className="font-display text-4xl font-medium tracking-tighter">{dialog === 'bag' ? 'Good things are brewing.' : dialog === 'story' ? 'The story of Lugo.' : dialog}</DialogTitle><DialogDescription>{dialog === 'bag' ? 'Our shop is still taking shape. Shopping bags and checkout will be available in a future phase. For now, explore Medium and Dark roast.' : dialog === 'story' ? 'Lugo takes its name from a place in Ethiopia, a country deeply connected to the history and culture of coffee. Not far from the historic city of Harar, known around the world for its distinctive coffee heritage, Lugo represents our connection to the land, its people, and the traditions behind every cup.' : 'Available forms will be Whole roasted beans or Ground. This is a packaging preview, not yet available to purchase. Package sizes and pricing will be confirmed before the shop opens.'}</DialogDescription>{dialog === 'story' && <section className="lugo-did-you-know" aria-labelledby="lugo-fact-title"><h3 id="lugo-fact-title">DID YOU KNOW?</h3><p className="lugo-fact-lead">Coffee is more than a drink in Ethiopia.</p><p>The traditional Ethiopian coffee ceremony is an important social tradition, bringing people together over freshly prepared coffee.</p></section>}<button className="btn mt-3 self-start" onClick={() => setDialog(null)}>Continue exploring</button></DialogContent></Dialog>
  </RoastPage>;
}
