import React, { useState, useEffect } from 'react';
import { LyraLogo } from './Mascot';

interface EmptyStateProps {
  onSuggestion?: (text: string) => void;
}

const suggestions = [
  'Analyze a codebase and explain its architecture',
  'Build a REST API from scratch',
  'Research an idea and create an implementation plan',
  'Review a project for security issues',
];

export const EmptyState: React.FC<EmptyStateProps> = ({ onSuggestion }) => {
  const [phase, setPhase] = useState<'beam' | 'content'>('beam');

  useEffect(() => {
    const t = setTimeout(() => setPhase('content'), 900);
    return () => clearTimeout(t);
  }, []);

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', flex: 1, gap: 28, padding: '40px 24px',
      position: 'relative', overflow: 'hidden',
    }}>
      {/* Gradient beam that plays first, then fades */}
      <div style={{
        position: 'absolute', inset: 0,
        pointerEvents: 'none',
        background: 'radial-gradient(ellipse 60% 45% at 50% 35%, rgba(10,132,255,0.13) 0%, transparent 70%)',
        opacity: phase === 'beam' ? 1 : 0,
        transition: 'opacity 0.7s ease',
      }} />
      <div style={{
        position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)',
        width: 2, height: phase === 'beam' ? '45%' : '0%',
        background: 'linear-gradient(to bottom, rgba(10,132,255,0.5), transparent)',
        transition: 'height 0.6s cubic-bezier(0.25,0.46,0.45,0.94)',
        pointerEvents: 'none',
      }} />

      {/* Content fades in after beam */}
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        gap: 28, width: '100%',
        opacity: phase === 'content' ? 1 : 0,
        transform: phase === 'content' ? 'translateY(0)' : 'translateY(10px)',
        transition: 'opacity 0.5s ease, transform 0.5s cubic-bezier(0.25,0.46,0.45,0.94)',
      }}>
        <LyraLogo size={96} animate />

        <div style={{ textAlign: 'center' }}>
          <h2 style={{
            fontSize: 24, fontWeight: 600, color: 'var(--text-primary)',
            margin: 0, lineHeight: 1.3, letterSpacing: '-0.02em',
          }}>
            What would you like to work on?
          </h2>
          <p style={{ color: 'var(--text-secondary)', marginTop: 8, fontSize: 15, margin: '8px 0 0' }}>
            Ask anything or choose a suggestion below
          </p>
        </div>

        <div style={{
          display: 'grid', gridTemplateColumns: '1fr 1fr',
          gap: 10, maxWidth: 540, width: '100%',
        }}>
          {suggestions.map((s, i) => (
            <button
              key={s}
              onClick={() => onSuggestion?.(s)}
              style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-light)',
                borderRadius: 'var(--radius-md)',
                padding: '12px 14px',
                fontSize: 13, color: 'var(--text-primary)',
                textAlign: 'left', cursor: 'pointer', lineHeight: 1.4,
                transition: 'background 0.15s, border-color 0.15s, transform 0.15s',
                animation: `lyra-fade-up 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94) ${0.08 * i}s both`,
              }}
              onMouseEnter={(e) => {
                const el = e.currentTarget as HTMLButtonElement;
                el.style.background = 'var(--bg-tertiary)';
                el.style.transform = 'translateY(-1px)';
                el.style.boxShadow = 'var(--shadow-md)';
              }}
              onMouseLeave={(e) => {
                const el = e.currentTarget as HTMLButtonElement;
                el.style.background = 'var(--bg-secondary)';
                el.style.transform = 'translateY(0)';
                el.style.boxShadow = 'none';
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
