import { useEffect, useState } from 'react';
import { useAppStore } from '../../store/app-store';
import * as sound from '../soundEngine';

const LINKS = [
  { href: '#product', label: 'Product' },
  { href: '#story', label: 'How it works' },
  { href: '#models', label: 'Models' },
  { href: '#docs', label: 'Docs' },
];

interface Props {
  onGetStarted: () => void;
}

export function LandingNav({ onGetStarted }: Props) {
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const isDark = theme === 'dark';
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 60);
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  useEffect(() => sound.onSoundChange(setSoundOn), []);

  const handleToggleSound = () => {
    sound.toggle();
    sound.uiClick();
  };

  const closeMenu = () => setMenuOpen(false);

  return (
    <nav className={`ly-nav${scrolled ? ' ly-nav-scrolled' : ''}`}>
      <div className="ly-nav-inner">
        <a href="/" className="ly-nav-logo" aria-label="Lyra home">
          <img src="/logo.png" alt="" width={30} height={30} />
          <span>Lyra</span>
        </a>

        <div className="ly-nav-links">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href}>{l.label}</a>
          ))}
        </div>

        <div className="ly-nav-right">
          <button
            type="button"
            className="ly-nav-theme"
            onClick={handleToggleSound}
            aria-label={soundOn ? 'Mute sound' : 'Enable sound'}
            title={soundOn ? 'Mute' : 'Sound on'}
          >
            {soundOn ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            )}
          </button>

          <button
            type="button"
            className="ly-nav-theme"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
          </button>

          <button className="ly-nav-cta" onClick={onGetStarted}>
            Get Started
          </button>

          <button
            className="ly-nav-hamburger"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M3 12h18M3 6h18M3 18h18" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile dropdown */}
      <div className={`ly-mobile-menu${menuOpen ? ' ly-mobile-menu-open' : ''}`}>
        {LINKS.map((l) => (
          <a key={l.href} href={l.href} className="ly-mobile-menu-link" onClick={closeMenu}>
            {l.label}
          </a>
        ))}
        <button className="ly-nav-cta ly-mobile-menu-cta" onClick={() => { onGetStarted(); closeMenu(); }}>
          Get Started
        </button>
      </div>
    </nav>
  );
}
