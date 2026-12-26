import { useReveal } from '../hooks';
import { ScrollRevealText } from './ScrollRevealText';

const AGENTS = [
  { name: 'Scout', role: 'gathers information' },
  { name: 'Ledger', role: 'structures data' },
  { name: 'Sage', role: 'reasons and plans' },
  { name: 'Scribe', role: 'writes and summarizes' },
  { name: 'Builder', role: 'edits and executes code' },
  { name: 'Critic', role: 'reviews and verifies' },
];

export function AgentSection() {
  const { ref, visible } = useReveal<HTMLDivElement>();
  return (
    <section className="ly-section ly-section-alt">
      <div ref={ref} className={`ly-reveal ${visible ? 'ly-in' : ''}`}>
        <ScrollRevealText as="h2" className="ly-section-title" text="Describe the work. Lyra builds the team." />
        <p className="ly-section-sub">
          No templates. No manual wiring. Lyra reads your intent and composes
          specialist agents on demand. Each with a role, memory, and tools.
        </p>
        <div className="ly-agent-list">
          {AGENTS.map((a, i) => (
            <div
              key={a.name}
              className="ly-agent-row"
              style={{
                opacity: visible ? 1 : 0,
                transform: visible ? 'translateY(0)' : 'translateY(16px)',
                transition: `opacity 0.6s ${i * 0.06}s ease, transform 0.6s ${i * 0.06}s cubic-bezier(0.16,1,0.3,1)`,
              }}
            >
              <img src="/logo.png" alt="" width={48} height={48} />
              <div className="ly-agent-row-body">
                <div className="ly-agent-row-name">{a.name}</div>
                <div className="ly-agent-row-role">{a.role}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
