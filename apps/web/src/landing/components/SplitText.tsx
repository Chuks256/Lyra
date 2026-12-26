import { createElement, useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../hooks';

type Tag = 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div';

interface Props {
  text: string;
  className?: string;
  delay?: number;
  as?: Tag;
}

/**
 * Splits `text` into words. Each word fades + translates in with a stagger delay.
 * Trigger: IntersectionObserver when the element enters the viewport.
 * Respects prefers-reduced-motion.
 */
export function SplitText({ text, className, delay = 60, as = 'h2' }: Props) {
  const ref = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced) {
      setVisible(true);
      return;
    }
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            setVisible(true);
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.2, rootMargin: '0px 0px -8% 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduced]);

  const words = text.split(' ');

  const children = words.map((w, i) =>
    createElement(
      'span',
      {
        key: i,
        className: 'ly-split-word',
        style: {
          display: 'inline-block',
          opacity: visible ? 1 : 0,
          transform: visible ? 'translateY(0)' : 'translateY(20px)',
          transition: reduced
            ? 'none'
            : `opacity 0.5s ease ${i * delay}ms, transform 0.5s cubic-bezier(0.16,1,0.3,1) ${i * delay}ms`,
          marginRight: '0.25em',
          whiteSpace: 'pre',
        } as React.CSSProperties,
      },
      w
    )
  );

  return createElement(as, { ref, className }, children);
}
