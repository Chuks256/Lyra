import { useEffect, useRef, useState } from 'react';
import { useReveal } from '../hooks';
import { ScrambleText } from './ScrambleText';
import * as sound from '../soundEngine';

const PROMPTS = [
  'Build a landing page, research competitors, and review the code.',
  'Summarise my emails, draft replies, and flag urgent items.',
  'Refactor this module, write tests, and update the docs.',
  'Analyse this dataset, generate charts, and write a summary.',
  'Find security issues, suggest fixes, and open pull requests.',
];

const AGENTS: Record<number, string[]> = {
  0: ['Dev Agent', 'Research Agent', 'Review Agent'],
  1: ['Email Agent', 'Draft Agent', 'Priority Agent'],
  2: ['Refactor Agent', 'Test Agent', 'Docs Agent'],
  3: ['Analysis Agent', 'Chart Agent', 'Report Agent'],
  4: ['Audit Agent', 'Fix Agent', 'PR Agent'],
};

export function CommandSection() {
  const [promptIdx, setPromptIdx] = useState(0);
  const [displayText, setDisplayText] = useState('');
  const [typing, setTyping] = useState(true);
  const [showAgents, setShowAgents] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { ref, visible } = useReveal<HTMLDivElement>();

  useEffect(() => {
    if (!visible) return;

    const prompt = PROMPTS[promptIdx];
    setDisplayText('');
    setTyping(true);
    setShowAgents(false);

    let i = 0;
    const type = () => {
      if (i <= prompt.length) {
        setDisplayText(prompt.slice(0, i));
        if (i > 0) sound.typeKey();
        i++;
        timeoutRef.current = setTimeout(type, 28 + Math.random() * 18);
      } else {
        setTyping(false);
        timeoutRef.current = setTimeout(() => {
          setShowAgents(true);
          agents.forEach((_, idx) => sound.agentSpawn(idx));
          timeoutRef.current = setTimeout(() => {
            setShowAgents(false);
            timeoutRef.current = setTimeout(() => {
              setPromptIdx((p) => (p + 1) % PROMPTS.length);
            }, 400);
          }, 2200);
        }, 500);
      }
    };

    timeoutRef.current = setTimeout(type, 200);
    return () => clearTimeout(timeoutRef.current);
  }, [promptIdx, visible]);

  const agents = AGENTS[promptIdx] ?? [];

  return (
    <section id="story" className="ly-section" style={{ overflow: 'hidden' }}>
      <div
        ref={ref}
        style={{
          maxWidth: 820,
          margin: '0 auto',
          padding: '0 24px',
          opacity: visible ? 1 : 0,
          transform: visible ? 'translateY(0)' : 'translateY(32px)',
          transition: 'opacity 0.7s ease, transform 0.7s ease',
        }}
      >
        {/* Label */}
        <p style={{
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: 'var(--ly-subtle)',
          marginBottom: 32,
        }}>
          One prompt. Many agents.
        </p>

        {/* Prompt display */}
        <div style={{
          fontSize: 'clamp(1.5rem, 3.5vw, 2.8rem)',
          fontWeight: 300,
          fontStyle: 'italic',
          color: 'var(--ly-text)',
          lineHeight: 1.35,
          letterSpacing: '-0.02em',
          minHeight: '3.5em',
          position: 'relative',
        }}>
          <span style={{ opacity: 0.3 }}>"</span>
          {displayText}
          <span style={{
            display: 'inline-block',
            width: 2,
            height: '1em',
            background: 'var(--ly-text)',
            marginLeft: 3,
            verticalAlign: 'text-bottom',
            opacity: typing ? 1 : 0,
            transition: 'opacity 0.15s',
            animation: typing ? 'ly-blink 0.9s step-end infinite' : 'none',
          }} />
          {!typing && displayText && <span style={{ opacity: 0.3 }}>"</span>}
        </div>

        {/* Arrow + agents */}
        <div style={{
          marginTop: 40,
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          flexWrap: 'wrap',
          opacity: showAgents ? 1 : 0,
          transform: showAgents ? 'translateY(0)' : 'translateY(10px)',
          transition: 'opacity 0.4s ease, transform 0.4s ease',
        }}>
          <span style={{
            fontSize: 13,
            color: 'var(--ly-subtle)',
            letterSpacing: '0.04em',
          }}>Lyra spawns</span>

          {agents.map((name, i) => (
            <div key={name} style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 16px',
              background: 'var(--ly-bg-alt)',
              borderRadius: 10,
              border: '1px solid var(--ly-border)',
              opacity: showAgents ? 1 : 0,
              transform: showAgents ? 'translateY(0)' : 'translateY(8px)',
              transition: `opacity 0.35s ease ${i * 0.08}s, transform 0.35s ease ${i * 0.08}s`,
            }}>
              <span style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: '#0a84ff',
                display: 'inline-block',
                animation: 'ly-pulse 1.4s ease-in-out infinite',
              }} />
              <ScrambleText
                text={name}
                trigger={showAgents}
                speed={28}
                framesPerChar={3}
                style={{ fontSize: 13, fontWeight: 500, color: 'var(--ly-text)' }}
              />
            </div>
          ))}

          <span style={{
            fontSize: 13,
            color: 'var(--ly-subtle)',
            letterSpacing: '0.04em',
          }}>in parallel.</span>
        </div>

        {/* Progress dots */}
        <div style={{ marginTop: 48, display: 'flex', gap: 8 }}>
          {PROMPTS.map((_, i) => (
            <div key={i} style={{
              width: 5,
              height: 5,
              borderRadius: '50%',
              background: i === promptIdx ? 'var(--ly-text)' : 'var(--ly-border)',
              transition: 'background 0.3s',
            }} />
          ))}
        </div>
      </div>
    </section>
  );
}
