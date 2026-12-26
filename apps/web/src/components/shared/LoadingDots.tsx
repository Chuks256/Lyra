import React, { useState, useEffect } from 'react';

interface LoadingDotsProps {
  size?: number;
  color?: string;
}

const FUNNY_WORDS = [
  'Cogitating',
  'Gurgitating',
  'Modulating',
  'Hallucinating thoughtfully',
  'Untangling spaghetti',
  'Consulting the oracle',
  'Compressing neurons',
  'Reticulating splines',
  'Vibing with tensors',
  'Summoning tokens',
  'Shuffling embeddings',
  'Deep breathing',
  'Doing math badly',
  'Asking the void',
  'Staring into logits',
  'Softmaxing feelings',
  'Overthinking',
  'Downloading wisdom',
  'Chewing on context',
  'Hyperventilating',
];

export const LoadingDots: React.FC<LoadingDotsProps> = ({
  size = 6,
  color = 'var(--text-tertiary)',
}) => {
  const [wordIdx, setWordIdx] = useState(() => Math.floor(Math.random() * FUNNY_WORDS.length));
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const cycle = () => {
      setVisible(false);
      setTimeout(() => {
        setWordIdx(i => (i + 1) % FUNNY_WORDS.length);
        setVisible(true);
      }, 300);
    };
    const id = setInterval(cycle, 2200);
    return () => clearInterval(id);
  }, []);

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }} aria-label="Loading">
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            style={{
              width: size,
              height: size,
              borderRadius: '50%',
              background: color,
              display: 'inline-block',
              animation: `loading-bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
            }}
          />
        ))}
      </span>
      <span
        style={{
          fontSize: 12,
          color: 'var(--text-tertiary)',
          fontStyle: 'italic',
          opacity: visible ? 1 : 0,
          transform: visible ? 'translateY(0)' : 'translateY(-4px)',
          transition: 'opacity 0.3s ease, transform 0.3s ease',
          letterSpacing: '0.01em',
          userSelect: 'none',
        }}
      >
        {FUNNY_WORDS[wordIdx]}…
      </span>
      <style>{`
        @keyframes loading-bounce {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.6; }
          40% { transform: translateY(-${size}px); opacity: 1; }
        }
      `}</style>
    </span>
  );
};
