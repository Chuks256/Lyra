import { useReveal } from '../hooks';
import { ScrollRevealText } from './ScrollRevealText';

export function PrivacySection() {
  const { ref, visible } = useReveal<HTMLDivElement>();
  return (
    <section className="ly-section ly-section-alt">
      <div ref={ref} className={`ly-reveal ${visible ? 'ly-in' : ''}`}>
        <div className="ly-grid-2">
          <div>
            <ScrollRevealText
              as="h2"
              className="ly-section-title"
              text="Intelligence that stays close to you."
            />
            <p className="ly-section-sub">
              Every token runs on your hardware. No data leaves your machine unless
              you explicitly send it. Your conversations, your code, your context.
              Yours alone.
            </p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {[
              { label: 'Your machine', desc: 'Models run locally via Ollama, llama.cpp, or LM Studio' },
              { label: 'Your data', desc: 'Prompts and responses never leave your device by default' },
              { label: 'Your control', desc: 'You decide which tools agents can use and what they access' },
            ].map(({ label, desc }) => (
              <div key={label} style={{ padding: '20px 0', borderBottom: '1px solid var(--ly-border)' }}>
                <div style={{ fontWeight: 500, fontSize: 15, color: 'var(--ly-text)', marginBottom: 4 }}>{label}</div>
                <div style={{ fontSize: 14, color: 'var(--ly-subtle)' }}>{desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
