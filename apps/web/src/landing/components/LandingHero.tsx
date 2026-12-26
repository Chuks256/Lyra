import { useEffect, useState } from 'react';
import { SplitText } from './SplitText';
import * as sound from '../soundEngine';

interface Props {
  onLaunch: () => void;
  onNavigateToApp: () => void;
}

export function LandingHero({ onLaunch, onNavigateToApp: _onNavigateToApp }: Props) {
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const handler = () => setScrollY(window.scrollY);
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  const mascotScale = Math.max(0.6, 1 - scrollY / 1000);
  const mascotOpacity = Math.max(0, 1 - scrollY / 500);

  return (
    <section className="ly-hero" id="product">
      <div className="ly-hero-mascot" style={{
        transform: `scale(${mascotScale})`,
        opacity: mascotOpacity,
        transition: 'transform 0.05s linear, opacity 0.05s linear',
      }}>
        <img src="/logo.png" alt="Lyra" width={200} height={200} />
      </div>

      <SplitText
        as="h1"
        className="ly-hero-title"
        text="Your AI. Your machine. Your agents."
        delay={80}
      />

      <p className="ly-hero-sub">
        A local inference engine that turns any prompt into a team of agents.
        Runs entirely on your machine, with your models, for your work.
      </p>

      <div className="ly-hero-ctas">
        <button className="ly-btn ly-btn-primary" onClick={() => { sound.uiClick(); onLaunch(); }}>
          Launch Lyra
        </button>
        <a className="ly-btn ly-btn-ghost" href="#story">
          See how it works
        </a>
      </div>
    </section>
  );
}
