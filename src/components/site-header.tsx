import { Link } from '@tanstack/react-router';
import { useState } from 'react';

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const close = () => onNavigate?.();
  return <>
    <Link to="/" hash="coffee" onClick={close}>Coffee</Link>
    <Link to="/how-coffee-began" onClick={close}>How coffee began</Link>
    <Link to="/" hash="guide" onClick={close}>Guide</Link>
    <Link to="/" hash="contact" onClick={close}>Contact</Link>
  </>;
}

export function SiteHeader({ onBag }: { onBag?: () => void }) {
  const [open, setOpen] = useState(false);
  return <header className="site-header">
    <Link to="/" className="wordmark" aria-label="Lugo Coffee home">lugo<sup>coffee</sup></Link>
    <nav className="desktop-nav" aria-label="Main navigation"><NavLinks /></nav>
    <div className="header-actions">
      {onBag && <button onClick={onBag} aria-label="Shopping bag">Bag (0)</button>}
      <button className="mobile-toggle" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
    </div>
    {open && <nav className="mobile-nav" aria-label="Mobile navigation"><NavLinks onNavigate={() => setOpen(false)} /></nav>}
  </header>;
}
