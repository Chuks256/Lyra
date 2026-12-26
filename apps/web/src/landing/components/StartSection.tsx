import { useReveal } from '../hooks';
import { ScrollRevealText } from './ScrollRevealText';

const STEPS = [
  { title: 'Install', code: 'npm install -g --allow-scripts=better-sqlite3 lyra-engine' },
  { title: 'Start', code: 'lyra --start' },
  { title: 'Open', code: 'http://localhost:4000' },
];

export function StartSection() {
  const { ref, visible } = useReveal<HTMLDivElement>();
  return (
    <section
      className="ly-section ly-section-alt"
      style={{ paddingTop: 'clamp(60px, 8vw, 100px)' }}
    >
      <div ref={ref} className={`ly-reveal ${visible ? 'ly-in' : ''}`}>
        <ScrollRevealText as="h2" className="ly-section-title" text="Up in seconds." />
        <div className="ly-steps">
          {STEPS.map((s, i) => (
            <div key={s.title} className="ly-step">
              <div className="ly-step-num">{String(i + 1)}</div>
              <div className="ly-step-body">
                <div className="ly-step-title">{s.title}</div>
                <code className="ly-step-code">{s.code}</code>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
