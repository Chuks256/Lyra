import { useReveal } from '../hooks';
import { ScrollRevealText } from './ScrollRevealText';

const MODELS = [
  { name: 'Ollama' },
  { name: 'llama.cpp' },
  { name: 'LM Studio' },
  { name: 'MLX' },
];

export function ModelSection() {
  const { ref, visible } = useReveal<HTMLDivElement>();
  return (
    <section className="ly-section" id="models">
      <div ref={ref} className={`ly-reveal ${visible ? 'ly-in' : ''}`}>
        <ScrollRevealText as="h2" className="ly-section-title" text="Your models. One interface." />
        <p className="ly-section-sub">
          Lyra connects to the runtimes you already trust. Mix and match. Switch at any time.
          No lock-in, no API keys, no surprises.
        </p>
        <div className="ly-flow">
          <div className="ly-flow-models">
            {MODELS.map((m) => (
              <div key={m.name} className="ly-flow-model">
                <div className="ly-flow-model-name">{m.name}</div>
                <div className="ly-flow-model-sub">Local runtime</div>
              </div>
            ))}
          </div>
          <div className="ly-flow-connector-wrap">
            <div className="ly-flow-connector" />
          </div>
          <div className="ly-flow-core">
            <img src="/logo.png" alt="Lyra" width={64} height={64} />
            <div className="ly-flow-core-title">Lyra Engine</div>
            <div className="ly-flow-core-sub">Unified inference and orchestration</div>
          </div>
        </div>
      </div>
    </section>
  );
}
