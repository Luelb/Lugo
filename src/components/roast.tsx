import { useEffect, useRef, type ReactNode, type Ref } from 'react';

/** Roast levels, lightest to darkest. Each maps to --roast-<name> and --roast-<name>-ink in styles.css. */
export type Roast = 'raw' | 'blonde' | 'light' | 'medium' | 'dark' | 'espresso';

export function RoastSection({ roast, id, className = '', ref, children }: { roast: Roast; id?: string; className?: string; ref?: Ref<HTMLElement>; children: ReactNode }) {
  return <section ref={ref} id={id} data-roast={roast} className={`roast-section ${className}`}>{children}</section>;
}

/** Blends the page background and text colour from one section's roast to the next as the reader scrolls. */
export function RoastPage({ className = '', children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const page = ref.current;
    if (!page) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const sections = Array.from(page.querySelectorAll<HTMLElement>('[data-roast]'));
      const first = sections[0];
      if (!first) return;
      const mid = window.innerHeight / 2;
      const zone = window.innerHeight * 0.7;
      let from = first;
      let to = first;
      let nearest = Infinity;
      let mix = 0;
      for (let i = 1; i < sections.length; i++) {
        const prev = sections[i - 1];
        const next = sections[i];
        if (!prev || !next) continue;
        const distance = mid - next.getBoundingClientRect().top;
        if (Math.abs(distance) < nearest) {
          nearest = Math.abs(distance);
          from = prev;
          to = next;
          mix = Math.min(1, Math.max(0, 0.5 + distance / zone));
        }
      }
      const a = from.dataset['roast'] ?? 'raw';
      const b = to.dataset['roast'] ?? 'raw';
      page.style.setProperty('--roast-from-bg', `var(--roast-${a})`);
      page.style.setProperty('--roast-to-bg', `var(--roast-${b})`);
      page.style.setProperty('--roast-from-ink', `var(--roast-${a}-ink)`);
      page.style.setProperty('--roast-to-ink', `var(--roast-${b}-ink)`);
      page.style.setProperty('--roast-p', `${(mix * 100).toFixed(1)}%`);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => { window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); if (frame) cancelAnimationFrame(frame); };
  }, []);
  return <div ref={ref} className={`roast-page ${className}`}>{children}</div>;
}
