import { useEffect, useRef, useState } from 'react';
import type { ElementType } from 'react';
import { usePrefersReducedMotion } from '../hooks';

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%&';

interface Props {
  text: string;
  trigger?: boolean;
  speed?: number;
  framesPerChar?: number;
  className?: string;
  style?: React.CSSProperties;
  as?: ElementType;
}

export function ScrambleText({
  text,
  trigger = true,
  speed = 36,
  framesPerChar = 4,
  className,
  style,
  as: Tag = 'span',
}: Props) {
  const [display, setDisplay] = useState(text);
  const reduced = usePrefersReducedMotion();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!trigger || reduced) {
      setDisplay(text);
      return;
    }

    let iteration = 0;
    const total = text.length * framesPerChar;

    if (intervalRef.current) clearInterval(intervalRef.current);

    intervalRef.current = setInterval(() => {
      setDisplay(
        text
          .split('')
          .map((char, i) => {
            if (char === ' ') return ' ';
            if (i < Math.floor(iteration / framesPerChar)) return text[i];
            return CHARS[Math.floor(Math.random() * CHARS.length)];
          })
          .join('')
      );

      iteration++;
      if (iteration > total) {
        if (intervalRef.current) clearInterval(intervalRef.current);
        setDisplay(text);
      }
    }, speed);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [trigger, text, speed, framesPerChar, reduced]);

  return <Tag className={className} style={style}>{display}</Tag>;
}
