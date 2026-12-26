import { useReveal } from '../hooks';
import { ScrambleText } from './ScrambleText';

const FACTS = [
  {
    stat: '0',
    unit: 'cloud calls',
    desc: 'Nothing leaves your machine by default. Every inference, every token, every result stays local.',
  },
  {
    stat: '∞',
    unit: 'agents on demand',
    desc: 'Lyra assembles as many specialist agents as the task needs. No caps, no quotas, no queues.',
  },
  {
    stat: '1',
    unit: 'command to start',
    desc: 'Install once, describe anything. Lyra handles the rest from model selection to agent coordination.',
  },
];

export function NumbersSection() {
  const { ref, visible } = useReveal<HTMLDivElement>();

  return (
    <section className="ly-section">
      <div ref={ref} style={{
        maxWidth: 1100,
        margin: '0 auto',
        padding: '0 24px',
      }}>
        <div className="ly-numbers-grid">
          {FACTS.map((f, i) => (
            <div
              key={f.unit}
              className={`ly-numbers-item${i > 0 ? ' ly-numbers-item-sep' : ''}`}
              style={{
                opacity: visible ? 1 : 0,
                transform: visible ? 'translateY(0)' : 'translateY(24px)',
                transition: `opacity 0.7s ease ${i * 0.12}s, transform 0.7s cubic-bezier(0.16,1,0.3,1) ${i * 0.12}s`,
              }}
            >
              <div style={{
                fontSize: 'clamp(4rem, 8vw, 7rem)',
                fontWeight: 200,
                lineHeight: 1,
                letterSpacing: '-0.04em',
                color: 'var(--ly-text)',
                marginBottom: 4,
              }}>
                {f.stat}
              </div>
              <div style={{
                fontSize: 13,
                fontWeight: 600,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: 'var(--ly-subtle)',
                marginBottom: 20,
              }}>
                <ScrambleText text={f.unit} trigger={visible} speed={32} framesPerChar={5} />
              </div>
              <p style={{
                fontSize: 15,
                lineHeight: 1.65,
                color: 'var(--ly-subtle)',
                margin: 0,
                maxWidth: 280,
              }}>
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
