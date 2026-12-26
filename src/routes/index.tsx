import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { ArrowUpRight, ArrowRight, ArrowDown, ShoppingBag, Menu, X, Coffee, Sun, Leaf } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import hero from '@/assets/lugo-hero.asset.json';
import origin from '@/assets/lugo-origin.asset.json';
import cognac from '@/assets/lugo-cognac.asset.json';
import espresso from '@/assets/lugo-espresso.asset.json';

export const Route = createFileRoute('/')({
  head: () => ({ meta: [
    { title: 'Lugo Coffee — A Taste of Ethiopia' },
    { name: 'description', content: 'Discover Lugo Coffee. Exceptional coffee. Rooted in origin. Crafted for every day.' },
    { property: 'og:title', content: 'Lugo Coffee — A Taste of Ethiopia' },
    { property: 'og:description', content: 'Exceptional coffee. Rooted in origin. Crafted for every day.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Home,
});

const nav = [{ label: 'Shop', href: '#coffee' }, { label: 'Our Story', href: '#story' }, { label: 'Coffee Guide', href: '#guide' }, { label: 'Contact', href: '#contact' }];
const products = [
  { name: 'The Cream Edition', image: hero.url, edition: '01', description: 'An everyday ritual, reimagined.' },
  { name: 'The Cognac Edition', image: cognac.url, edition: '02', description: 'A moment worth slowing down for.' },
  { name: 'The Espresso Edition', image: espresso.url, edition: '03', description: 'Make room for your next favorite.' },
];
function Wordmark({ large = false }: { large?: boolean }) {
  return <span className={`wordmark ${large ? 'wordmark-large' : ''}`}>lugo<span>COFFEE</span></span>;
}
function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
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
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <div className="announcement">ROOTED IN ETHIOPIA. MADE FOR YOUR EVERYDAY.</div>
    <header className="site-header">
      <a href="#" aria-label="Lugo Coffee home"><Wordmark /></a>
      <nav className="desktop-nav" aria-label="Main navigation">{nav.map(item => <a key={item.label} href={item.href}>{item.label}</a>)}</nav>
      <div className="header-actions"><button aria-label="Shopping bag" onClick={() => setDialog('bag')}><ShoppingBag size={20} strokeWidth={1.4} /><span className="bag-count">0</span></button><button className="mobile-toggle" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={22} /> : <Menu size={22} />}</button></div>
    </header>
    {menuOpen && <nav className="mobile-nav" aria-label="Mobile navigation">{nav.map(item => <a key={item.label} href={item.href} onClick={() => setMenuOpen(false)}>{item.label}<ArrowUpRight size={20} /></a>)}</nav>}
    {ready && <span data-testid="page-ready" className="sr-only">Page ready</span>}
    <main id="main">
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="tiny-line" /> FROM ORIGIN TO EVERYDAY</div>
          <h1>A Taste of<br /><em>Ethiopia.</em></h1>
          <p>Exceptional coffee. Rooted in origin.<br />Crafted for every day.</p>
          <div className="hero-links"><a className="button-primary" href="#coffee">Explore Our Coffee <ArrowUpRight size={18} /></a><a className="text-link" href="#story">Discover Our Story <ArrowUpRight size={16} /></a></div>
          <div className="hero-bottom"><span>GOOD COFFEE. A DEEPER CONNECTION.</span><a href="#coffee" aria-label="Scroll to coffee collection"><ArrowDown size={18} /></a></div>
        </div>
        <div className="hero-visual"><img src={hero.url} alt="Lugo Coffee cream and cognac concept packaging in warm natural light" fetchPriority="high" width={1152} height={1440} /><div className="origin-seal"><span>ROOTED IN ORIGIN</span><Leaf size={28} strokeWidth={1} /><span>ETHIOPIAN COFFEE</span></div><span className="image-caption">THE LUGO COFFEE PACKAGING CONCEPT</span></div>
      </section>
      <div className="brand-ribbon" aria-label="Brand values"><span>ETHIOPIAN ROOTS</span><span className="ribbon-star">✳</span><span>AN EVERYDAY RITUAL</span><span className="ribbon-star">✳</span><span>EXCEPTIONAL BY NATURE</span><span className="ribbon-star">✳</span><span>A TASTE OF LUGO</span></div>
      <section id="coffee" className="collection section-wrap">
        <div className="section-heading reveal"><div><div className="eyebrow">THE COFFEE COLLECTION</div><h2>Find your daily <em>ritual.</em></h2></div><a href="#collection-grid" className="text-link">Explore the collection <ArrowUpRight size={17} /></a></div>
        <div className="collection-grid" id="collection-grid">{products.map(product => <article className="product-card reveal" key={product.name}>
          <button className="product-image" onClick={() => setDialog(product.name)} aria-label={`Preview ${product.name}`}><span className="product-edition">EDITION {product.edition}</span><img src={product.image} alt={`${product.name} concept coffee packaging`} loading="lazy" width={1152} height={1440} /><span className="product-arrow"><ArrowUpRight size={21} /></span></button>
          <div className="product-title"><h3>{product.name}</h3><span>$—</span></div><p>{product.description}</p><span className="product-note">CONCEPT PRODUCT · SIZE & PRICE TO BE CONFIRMED</span>
        </article>)}</div>
        <p className="collection-disclaimer">A first look at our collection. Packaging and product names are concepts; coffee details and pricing are coming soon.</p>
      </section>
      <section id="story" className="story section-wrap">
        <div className="story-image reveal"><img src={origin.url} alt="Illustrative coffee landscape with lush highland hills and ripe coffee cherries" loading="lazy" width={1472} height={1104} /><span>AN ARTISTIC IMPRESSION OF COFFEE'S ORIGINS</span></div>
        <div className="story-copy reveal"><div className="eyebrow">OUR ROOTS. OUR INSPIRATION.</div><h2>Where Coffee<br /><em>Begins.</em></h2><p>Before the first sip, there is a story.</p><p>Ethiopia is at the heart of coffee’s heritage. Lugo is inspired by that connection — to the land, to the craft, and to the simple beauty of sharing a cup.</p><p className="story-footnote">Our story is taking shape. More about the people and coffee behind Lugo will be shared here soon.</p><button className="text-link" onClick={() => setDialog('story')}>Get to know Lugo <ArrowUpRight size={17} /></button></div>
      </section>
      <section id="guide" className="experience section-wrap">
        <div className="experience-intro reveal"><div className="eyebrow">MAKE IT YOUR MOMENT</div><h2>A little coffee.<br />A whole <em>experience.</em></h2><p>From discovering your coffee to making it your own.<br />A guide to a more considered everyday ritual.</p></div>
        <Tabs defaultValue="discover" className="experience-tabs reveal"><TabsList className="guide-tabs"><TabsTrigger value="discover">01 / Discover</TabsTrigger><TabsTrigger value="brew">02 / Brew</TabsTrigger><TabsTrigger value="enjoy">03 / Enjoy</TabsTrigger></TabsList>
          <TabsContent value="discover" className="guide-panel"><Leaf strokeWidth={1} size={40} /><h3>Find your kind of coffee.</h3><p>A space to explore our future flavor profiles and find the coffee that feels like you.</p><span className="eyebrow">FLAVOR PROFILES COMING SOON</span></TabsContent>
          <TabsContent value="brew" className="guide-panel"><Coffee strokeWidth={1} size={40} /><h3>Make every cup your own.</h3><p>Thoughtful brewing recommendations will live here once our coffee collection is confirmed.</p><span className="eyebrow">BREWING GUIDE COMING SOON</span></TabsContent>
          <TabsContent value="enjoy" className="guide-panel"><Sun strokeWidth={1} size={40} /><h3>Take a moment. Take a sip.</h3><p>Your morning pause, an afternoon conversation, a quiet moment. There’s always room for a ritual.</p><span className="eyebrow">YOUR DAILY MOMENT</span></TabsContent>
        </Tabs>
      </section>
      <section className="statement"><div className="statement-lines" aria-hidden="true">{[0,1,2,3,4,5].map(i => <span key={i} />)}</div><div className="reveal"><span className="eyebrow">THE HEART OF LUGO</span><h2>More than coffee.<br />A connection to<br /><em>where it begins.</em></h2><span className="statement-star">✳</span></div></section>
      <section className="newsletter section-wrap" id="newsletter"><div className="reveal"><div className="eyebrow">A LITTLE LUGO IN YOUR INBOX</div><h2>Stay in the <em>loop.</em></h2><p>New coffees, stories from our roots, and moments worth sharing.</p></div><form className="newsletter-form reveal" onSubmit={event => { event.preventDefault(); setNewsletterPreview(true); }}><label htmlFor="newsletter-email" className="sr-only">Your email address</label><div className="email-row"><input id="newsletter-email" name="email" type="email" placeholder="Your email address" required autoComplete="email" /><button type="submit" aria-label="Subscribe to newsletter"><ArrowRight size={23} strokeWidth={1.3} /></button></div><p role="status">{newsletterPreview ? 'This is a design preview. Your email has not been saved or subscribed.' : 'Newsletter preview — subscriptions will open soon.'}</p></form></section>
    </main>
    <footer id="contact" className="site-footer section-wrap"><div className="footer-top"><div><a href="#" aria-label="Lugo Coffee home"><Wordmark large /></a><p>Rooted in origin.<br />Crafted for every day.</p></div><div className="footer-links"><span className="eyebrow">EXPLORE</span>{nav.map(item => <a key={item.label} href={item.href}>{item.label}</a>)}</div><div className="footer-connect"><span className="eyebrow">LET’S CONNECT</span><p>Contact details coming soon.</p><span>Instagram · coming soon</span><span>Facebook · coming soon</span></div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Lugo Coffee. All rights reserved.</span><span>ETHIOPIAN ROOTS. EVERYDAY CONNECTIONS.</span><a href="#">Back to top <ArrowUpRight size={14} /></a></div></footer>
    <Dialog open={dialog !== null} onOpenChange={open => { if (!open) setDialog(null); }}><DialogContent className="brand-dialog"><DialogTitle className="font-display text-3xl font-normal">{dialog === 'bag' ? 'Good things are brewing.' : dialog === 'story' ? 'The story of Lugo.' : dialog}</DialogTitle><DialogDescription>{dialog === 'bag' ? 'Our shop is still taking shape. Shopping bags and checkout will be available in a future phase. For now, explore the collection concepts.' : dialog === 'story' ? 'Inspired by Ethiopian coffee heritage, Lugo brings a considered perspective to the everyday coffee ritual. Our full brand story, people, and sourcing details will be added once confirmed.' : 'This is a packaging and product concept, not yet available to purchase. Product names, package sizes, pricing, origins, and flavor profiles will be confirmed before the shop opens.'}</DialogDescription><button className="button-primary mt-3" onClick={() => setDialog(null)}>Continue exploring <ArrowRight size={17} /></button></DialogContent></Dialog>
  </>;
}
