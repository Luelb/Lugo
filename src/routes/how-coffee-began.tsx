import { Link, createFileRoute } from '@tanstack/react-router';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { RoastPage, RoastSection, type Roast } from '@/components/roast';
import { SiteHeader } from '@/components/site-header';
import { PolicyLinks } from '@/components/policies';
import { SITE_URL, pageHead } from '@/lib/seo';
import origin from '@/assets/lugo-origin.asset.json';

export const Route = createFileRoute('/how-coffee-began')({
  head: () => pageHead({
    title: 'How Coffee Began — The Legend of Kaldi | Lugo Coffee',
    description: 'The Ethiopian legend of Kaldi and his dancing goats, told as a scroll picture book in five scenes.',
    path: '/how-coffee-began',
    type: 'article',
    image: { url: origin.url, width: 1472, height: 1104, alt: 'Ripe red coffee cherries on a hillside of coffee trees at sunrise' },
    jsonLd: [{
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: 'How Coffee Began — The Legend of Kaldi',
      description: 'The Ethiopian legend of Kaldi and his dancing goats, told as a scroll picture book in five scenes.',
      image: new URL(origin.url, SITE_URL).href,
      mainEntityOfPage: `${SITE_URL}/how-coffee-began`,
      inLanguage: 'en',
      author: { '@id': `${SITE_URL}/#organization` },
      publisher: { '@id': `${SITE_URL}/#organization` },
    }],
  }),
  component: HowCoffeeBegan,
});

const step = (i: number, extra: Record<string, string> = {}) => ({ '--i': i, ...extra }) as CSSProperties;

/** One full-screen page of the picture book. Its illustration starts moving once it scrolls into view. */
function Scene({ roast, no, title, flip = false, art, children }: { roast: Roast; no: string; title: ReactNode; flip?: boolean; art: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { setSeen(true); observer.disconnect(); } }, { threshold: 0.35 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return <RoastSection ref={ref} roast={roast} className={`scene ${flip ? 'scene-flip' : ''} ${seen ? 'in-view' : ''}`}>
    <div className="scene-text"><span className="scene-no">{no} / 05</span><h2>{title}</h2>{children}</div>
    <div className="scene-art">{art}</div>
  </RoastSection>;
}

function Goat({ x, y, flip = false, size = 1, move = '', delay = 0 }: { x: number; y: number; flip?: boolean; size?: number; move?: string; delay?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${flip ? -size : size} ${size})`}>
    <g className={`goat ${move}`} style={{ '--d': `${delay}s` } as CSSProperties}>
      <path d="M4 30 q-12 -6 -8 -18" className="s-ink" />
      {[12, 28, 66, 82].map(leg => <rect key={leg} x={leg} y="58" width="9" height="36" rx="4.5" className="f-ink" />)}
      <rect x="0" y="20" width="100" height="50" rx="25" className="f-goat" />
      <g className="goat-head">
        <path d="M100 10 q-2 -20 -18 -22" className="s-ink" />
        <ellipse cx="108" cy="24" rx="20" ry="14" className="f-goat" />
        <ellipse cx="92" cy="22" rx="9" ry="4.5" transform="rotate(-25 92 22)" className="f-ink" />
        <circle cx="114" cy="21" r="2.6" className="f-ink" />
        <path d="M118 36 l1 13 l-9 -11z" className="f-ink" />
      </g>
    </g>
  </g>;
}

const berries = [[352, 318], [392, 352], [430, 300], [468, 338], [334, 372], [410, 404], [498, 380], [452, 386], [380, 280]] as const;
function BerriesArt() {
  return <svg viewBox="0 0 800 600" className="ill" role="img" aria-label="Two goats eating red berries from a wild bush on a hillside">
    <circle cx="650" cy="120" r="54" className="f-sun" />
    <path d="M0 430 Q200 330 420 410 T800 380 V600 H0Z" className="f-hill-far" />
    <path d="M0 500 Q260 440 520 490 T800 470 V600 H0Z" className="f-hill" />
    <rect x="403" y="400" width="14" height="92" rx="6" className="f-trunk" />
    <circle cx="360" cy="352" r="62" className="f-leaf" /><circle cx="430" cy="314" r="74" className="f-leaf" /><circle cx="492" cy="368" r="58" className="f-leaf" /><circle cx="412" cy="386" r="58" className="f-leaf-deep" />
    {berries.map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r="11" className="berry" style={step(i)} />)}
    <Goat x={150} y={392} move="goat-nod" />
    <Goat x={700} y={398} flip size={0.9} move="goat-nod" delay={0.5} />
  </svg>;
}

const stars = [[90, 90], [200, 160], [300, 70], [420, 130], [520, 60], [730, 220], [150, 250], [470, 240]] as const;
function NightArt() {
  return <svg viewBox="0 0 800 600" className="ill" role="img" aria-label="Three goats leaping and dancing under a crescent moon">
    <circle cx="640" cy="150" r="50" className="f-sun sun-set" />
    <path d="M630 88 A44 44 0 1 0 662 152 A34 34 0 1 1 630 88Z" className="f-moon moon" />
    {stars.map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r={i % 3 === 0 ? 5 : 3.5} className="f-moon star" style={step(i)} />)}
    <path d="M0 470 Q220 380 440 450 T800 430 V600 H0Z" className="f-night-far" />
    <path d="M0 530 Q260 470 520 520 T800 500 V600 H0Z" className="f-night" />
    <Goat x={90} y={410} move="goat-bounce" />
    <Goat x={470} y={420} flip size={1.1} move="goat-bounce" delay={0.22} />
    <Goat x={560} y={400} size={0.85} move="goat-bounce" delay={0.41} />
  </svg>;
}

const bursts = Array.from({ length: 9 }, (_, i) => {
  const angle = ((-170 + i * 20) * Math.PI) / 180;
  const at = (radius: number) => [Math.round(400 + Math.cos(angle) * radius), Math.round(290 + Math.sin(angle) * radius)] as const;
  return { from: at(158), to: at(i % 2 ? 196 : 216) };
});
function AwakeArt() {
  return <svg viewBox="0 0 800 600" className="ill" role="img" aria-label="Kaldi with his eyes wide open after tasting the berries">
    {bursts.map((b, i) => <line key={i} x1={b.from[0]} y1={b.from[1]} x2={b.to[0]} y2={b.to[1]} className="s-ink burst" style={step(i)} />)}
    <path d="M190 600 Q215 440 400 428 Q585 440 610 600Z" className="f-robe" />
    <rect x="368" y="380" width="64" height="70" className="f-skin-deep" />
    <circle cx="284" cy="302" r="19" className="f-skin" /><circle cx="516" cy="302" r="19" className="f-skin" />
    <circle cx="400" cy="290" r="120" className="f-skin" />
    <path d="M280 272 Q286 150 400 150 Q514 150 520 272 Q462 214 400 214 Q338 214 280 272Z" className="f-hair" />
    <path d="M326 256 q29 -16 58 0 M416 256 q29 -16 58 0" className="s-hair" />
    <g className="eye"><circle cx="355" cy="298" r="25" className="f-eye" /><circle cx="355" cy="298" r="10" className="f-hair" /></g>
    <g className="eye"><circle cx="445" cy="298" r="25" className="f-eye" /><circle cx="445" cy="298" r="10" className="f-hair" /></g>
    <path d="M362 352 q38 30 76 0" className="s-hair" />
    <path d="M640 600 Q650 520 700 470" className="s-ink" />
    <circle cx="690" cy="500" r="13" className="f-berry" /><circle cx="714" cy="474" r="13" className="f-berry" /><circle cx="664" cy="532" r="13" className="f-berry" />
  </svg>;
}

function FireArt() {
  return <svg viewBox="0 0 800 600" className="ill" role="img" aria-label="A monk throwing berries into a fire, with smoke curling upward">
    <path d="M70 560 V250 Q70 70 250 70 Q430 70 430 250 V560Z" className="f-wall" />
    <path d="M118 560 V258 Q118 118 250 118 Q382 118 382 258 V560Z" className="f-wall-glow" />
    <path d="M190 560 L222 338 Q250 306 278 338 L310 560Z" className="f-monk" />
    <circle cx="250" cy="292" r="33" className="f-skin" />
    <path d="M210 300 Q206 238 250 238 Q294 238 290 300 Q272 262 250 262 Q228 262 210 300Z" className="f-monk" />
    <path d="M272 366 Q340 356 392 398" className="s-monk" />
    {[0, 1, 2].map(i => <circle key={i} cx={398 + i * 9} cy={396 - i * 7} r="9" className="f-berry toss" style={step(i)} />)}
    {[[532, 0], [578, 1], [624, 2]].map(([x, i]) => <path key={x} d={`M${x} 330 C${Number(x) - 34} 290 ${Number(x) + 38} 262 ${x} 220 C${Number(x) - 32} 186 ${Number(x) + 36} 156 ${Number(x) + 6} 108`} className="smoke" style={step(Number(i))} />)}
    <path d="M578 536 C492 536 492 430 548 372 C552 420 578 420 580 340 C662 410 672 536 578 536Z" className="f-ember flame" />
    <path d="M580 536 C530 536 528 472 560 432 C564 460 580 460 584 414 C626 460 630 536 580 536Z" className="f-flame flame" style={step(1, { '--t': '.38s' })} />
    <path d="M581 536 C558 536 556 502 572 480 C576 496 584 494 586 474 C604 496 604 536 581 536Z" className="f-eye flame" style={step(2, { '--t': '.3s' })} />
    <rect x="500" y="530" width="160" height="16" rx="8" transform="rotate(-7 580 538)" className="f-log" /><rect x="500" y="530" width="160" height="16" rx="8" transform="rotate(7 580 538)" className="f-log" />
    <path d="M30 560 H770" className="s-ink" />
  </svg>;
}

function CupArt() {
  return <svg viewBox="0 0 800 600" className="ill" role="img" aria-label="A steaming cup of the first coffee with a spoon and roasted beans">
    {[330, 400, 470].map((x, i) => <path key={x} d={`M${x} 280 C${x - 30} 240 ${x + 30} 212 ${x} 172 C${x - 26} 138 ${x + 24} 112 ${x + 4} 78`} className="steam" style={step(i)} />)}
    <ellipse cx="400" cy="500" rx="210" ry="20" className="f-saucer" />
    <path d="M545 352 Q648 350 624 414 Q606 458 524 452" className="s-cup" />
    <g className="spoon"><path d="M430 330 L498 176" className="s-spoon" /></g>
    <path d="M250 322 H550 L522 474 Q517 498 490 498 H310 Q283 498 278 474Z" className="f-cup" />
    <ellipse cx="400" cy="324" rx="150" ry="20" className="f-coffee" />
    {[[120, 498, -20], [166, 506, 25], [650, 504, -35], [694, 496, 15]].map(([cx, cy, turn]) => <g key={cx} transform={`rotate(${turn} ${cx} ${cy})`}><ellipse cx={cx} cy={cy} rx="20" ry="13" className="f-coffee" /><path d={`M${Number(cx) - 16} ${cy} q16 -7 32 0`} className="s-bean" /></g>)}
    <path d="M60 520 H740" className="s-ink" />
  </svg>;
}

function BagArt() {
  return <svg viewBox="0 0 300 430" className="end-bag" role="img" aria-label="A bag of Lugo Coffee">
    <path d="M40 44 H260 L276 404 Q150 422 24 404Z" className="f-bag" />
    <path d="M28 300 H272 L276 404 Q150 422 24 404Z" className="f-bag-band" />
    <rect x="36" y="22" width="228" height="26" className="f-bag-band" />
    <text x="150" y="206" textAnchor="middle" className="bag-word">lugo</text>
    <text x="150" y="238" textAnchor="middle" className="bag-sub">COFFEE</text>
  </svg>;
}

function HowCoffeeBegan() {
  const endRef = useRef<HTMLElement>(null);
  const [endSeen, setEndSeen] = useState(false);
  useEffect(() => {
    const el = endRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { setEndSeen(true); observer.disconnect(); } }, { threshold: 0.3 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return <RoastPage>
    <a className="skip-link" href="#main">Skip to content</a>
    <SiteHeader />
    <main id="main">
      <RoastSection roast="raw" className="legend-intro">
        <span className="tag">A legend from Ethiopia</span>
        <h1>How coffee<br />began.</h1>
        <p>Nobody wrote it down when it happened, and nobody can prove it did. This is the legend of Kaldi, the way it has been told for centuries. Scroll to turn the page.</p>
      </RoastSection>

      <Scene roast="blonde" no="01" title={<>The goats found it first.</>} art={<BerriesArt />}>
        <p>High in the Ethiopian hills, the story goes, a goatherd named Kaldi watched his goats nibble bright red berries from a wild bush.</p>
      </Scene>
      <Scene roast="espresso" no="02" flip title={<>Nobody slept that night.</>} art={<NightArt />}>
        <p>When the sun went down, the goats would not settle. They leapt, they danced, they bounced around the hillside until morning.</p>
      </Scene>
      <Scene roast="light" no="03" title={<>So Kaldi tried one.</>} art={<AwakeArt />}>
        <p>Curious, he tasted the berries himself. Before long he felt wide awake, as if the whole day had started over.</p>
      </Scene>
      <Scene roast="dark" no="04" flip title={<>Into the fire.</>} art={<FireArt />}>
        <p>He carried the berries to a nearby monastery. A monk didn’t trust them and threw them into the fire. Then a wonderful smell filled the room.</p>
      </Scene>
      <Scene roast="medium" no="05" title={<>The first cup.</>} art={<CupArt />}>
        <p>The roasted beans were raked from the embers, ground, and stirred into hot water. And that, they say, was the first coffee.</p>
      </Scene>

      <RoastSection ref={endRef} roast="raw" className={`legend-end ${endSeen ? 'in-view' : ''}`}>
        <BagArt />
        <div>
          <h2>It’s a legend.<br />The coffee is real.</h2>
          <p>The tale of Kaldi is folklore, not recorded history, and it changes a little with every telling. What we do know is that coffee’s story starts in Ethiopia, and that’s where Lugo looks for inspiration.</p>
          <Link className="btn" to="/" hash="coffee">Shop coffee</Link>
        </div>
      </RoastSection>
    </main>
    <footer data-roast="espresso" className="roast-section site-footer">
      <div className="footer-word" aria-hidden="true">lugo</div>
      <div className="footer-bottom soft"><span>© {new Date().getFullYear()} Lugo Coffee. All rights reserved.</span><PolicyLinks /><Link to="/">Back to home</Link></div>
    </footer>
  </RoastPage>;
}
