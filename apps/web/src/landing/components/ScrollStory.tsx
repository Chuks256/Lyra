import { useEffect, useRef, useState } from 'react';

const SCENES = [
  {
    id: 0,
    prompt: '"Build a landing page, research competitors, and review the code."',
    caption: null as string | null,
    agents: null as string[] | null,
  },
  {
    id: 1,
    prompt: '"Build a landing page, research competitors, and review the code."',
    caption: 'One request. Multiple tasks.',
    agents: null as string[] | null,
  },
  {
    id: 2,
    prompt: null,
    caption: 'Agents assemble.',
    agents: ['Dev Agent', 'Research Agent', 'Security Agent'],
  },
  {
    id: 3,
    prompt: null,
    caption: 'Working in parallel.',
    agents: ['Dev Agent', 'Research Agent', 'Security Agent'],
    running: true,
  },
  {
    id: 4,
    prompt: null,
    caption: 'From instruction to execution.',
    agents: null as string[] | null,
    done: true,
  },
];

export function ScrollStory() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState(0);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const handler = () => {
      const rect = wrapper.getBoundingClientRect();
      const scrolled = -rect.top;
      const total = wrapper.offsetHeight - window.innerHeight;
      if (total <= 0) return;
      const progress = Math.max(0, Math.min(1, scrolled / total));
      const idx = Math.min(4, Math.floor(progress * 5));
      setScene(idx);
    };

    window.addEventListener('scroll', handler, { passive: true });
    handler();
    return () => window.removeEventListener('scroll', handler);
  }, []);

  return (
    <div ref={wrapperRef} style={{ height: '350vh', position: 'relative' }}>
      <div style={{
        position: 'sticky',
        top: 0,
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        background: 'var(--ly-bg)',
      }}>
        {/* Scene dots */}
        <div style={{
          position: 'absolute', bottom: 32, left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex', gap: 8,
          zIndex: 5,
        }}>
          {SCENES.map((_, i) => (
            <div key={i} style={{
              width: 6, height: 6, borderRadius: '50%',
              background: i === scene ? 'var(--ly-text)' : 'var(--ly-border)',
              transition: 'background 0.3s',
            }} />
          ))}
        </div>

        {/* Scenes */}
        {SCENES.map((s, i) => (
          <div key={i} style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0 24px',
            opacity: i === scene ? 1 : 0,
            transform: i === scene ? 'scale(1)' : 'scale(0.96)',
            transition: 'opacity 0.5s ease, transform 0.5s ease',
            pointerEvents: i === scene ? 'auto' : 'none',
          }}>
            {s.prompt && (
              <p style={{
                fontSize: 'clamp(1.4rem, 3vw, 2.6rem)',
                fontWeight: 300,
                fontStyle: 'italic',
                color: 'var(--ly-text)',
                maxWidth: 700,
                textAlign: 'center',
                marginBottom: s.caption ? 20 : 0,
                lineHeight: 1.4,
                letterSpacing: '-0.01em',
              }}>{s.prompt}</p>
            )}
            {s.caption && (
              <h2 style={{
                fontSize: 'clamp(2rem, 5vw, 4.5rem)',
                fontWeight: 200,
                color: 'var(--ly-text)',
                textAlign: 'center',
                letterSpacing: '-0.03em',
                margin: 0,
              }}>{s.caption}</h2>
            )}
            {s.agents && (
              <div style={{
                display: 'flex', gap: 24, flexWrap: 'wrap',
                justifyContent: 'center', marginTop: 32,
              }}>
                {s.agents.map((agent, ai) => (
                  <div key={agent} style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: '16px 24px',
                    background: 'var(--ly-bg-alt)',
                    borderRadius: 12,
                    opacity: i === scene ? 1 : 0,
                    transform: i === scene ? 'translateY(0)' : 'translateY(16px)',
                    transition: `opacity 0.4s ease ${ai * 0.1}s, transform 0.4s ease ${ai * 0.1}s`,
                  }}>
                    <img src="/logo.png" width={32} height={32} alt="" style={{ borderRadius: 8 }} />
                    <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--ly-text)' }}>{agent}</span>
                    {(s as { running?: boolean }).running && (
                      <span style={{
                        width: 8, height: 8, borderRadius: '50%',
                        background: '#0a84ff',
                        display: 'inline-block',
                        animation: 'ly-pulse 1.2s ease-in-out infinite',
                      }} />
                    )}
                  </div>
                ))}
              </div>
            )}
            {(s as { done?: boolean }).done && (
              <div style={{ marginTop: 24 }}>
                <img src="/logo.png" width={80} height={80} alt="Lyra" style={{
                  borderRadius: 20,
                  display: 'block',
                  margin: '0 auto 24px',
                }} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
