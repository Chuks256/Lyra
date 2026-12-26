import { createElement, useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../hooks';

type Tag = 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div';

interface Props {
  text: string;
  className?: string;
  as?: Tag;
  colorFrom?: string;
  colorTo?: string;
}

/**
 * Splits text into words. As the element scrolls through the viewport,
 * each word transitions from grey → dark, one by one, scrubbed to scroll position.
 * Like the headless-chicken.pxxl.pro text reveal effect.
 */
export function ScrollRevealText({
  text,
  className,
  as = 'h2',
  colorFrom = '#c8bfb8',
  colorTo = 'var(--ly-text)',
}: Props) {
  const ref = useRef<HTMLElement | null>(null);
  const [progress, setProgress] = useState(0);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (reduced) { setProgress(1); return; }
    const el = ref.current;
    if (!el) return;

    const handler = () => {
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // Start revealing when element top hits 85% down the screen
      // Finish when element top hits 15% from top
      const start = vh * 0.85;
      const end = vh * 0.15;
      const p = (start - rect.top) / (start - end);
      setProgress(Math.max(0, Math.min(1, p)));
    };

    window.addEventListener('scroll', handler, { passive: true });
    handler();
    return () => window.removeEventListener('scroll', handler);
  }, [reduced]);

  const words = text.split(' ');
  const totalWords = words.length;

  const children = words.map((word, i) => {
    // Each word activates when progress passes its threshold
    const threshold = i / totalWords;
    const wordProgress = Math.max(0, Math.min(1, (progress - threshold) * totalWords));

    return createElement(
      'span',
      {
        key: i,
        style: {
          display: 'inline-block',
          marginRight: '0.28em',
          whiteSpace: 'pre',
          color: reduced ? colorTo : undefined,
          // Interpolate between grey and target color using opacity on a pseudo-layer
          // We achieve this by mixing: use opacity on a wrapper
          transition: reduced ? 'none' : 'color 0.3s ease',
          // Use CSS custom property trick: blend grey→dark via opacity
        } as React.CSSProperties,
      },
      createElement(
        'span',
        {
          style: {
            position: 'relative',
            display: 'inline-block',
          },
        },
        // Grey base layer
        createElement('span', {
          'aria-hidden': true,
          style: {
            color: colorFrom,
            position: 'absolute',
            inset: 0,
            opacity: reduced ? 0 : 1 - wordProgress,
            transition: 'opacity 0.15s ease',
            userSelect: 'none',
            pointerEvents: 'none',
          } as React.CSSProperties,
        }, word),
        // Dark reveal layer
        createElement('span', {
          style: {
            color: colorTo,
            opacity: reduced ? 1 : wordProgress,
            transition: 'opacity 0.15s ease',
            display: 'inline-block',
          } as React.CSSProperties,
        }, word)
      )
    );
  });

  return createElement(as, { ref, className, 'aria-label': text }, children);
}
