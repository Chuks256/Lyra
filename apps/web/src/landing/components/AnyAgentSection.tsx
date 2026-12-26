import { useReveal } from '../hooks';
import { ScrollRevealText } from './ScrollRevealText';

const DOMAINS = [
  'Marketing', 'Cybersecurity', 'Legal', 'Finance', 'Research',
  'DevOps', 'Sales', 'Data Analysis', 'Healthcare', 'Education',
  'Content', 'Customer Support', 'Engineering', 'Product', 'HR',
  'Compliance', 'Design', 'Trading', 'Logistics', 'Journalism',
];

const LOCAL_MODELS = [
  { name: 'Ollama', note: 'Llama, Mistral, Qwen, Phi...' },
  { name: 'llama.cpp', note: 'Any GGUF model' },
  { name: 'LM Studio', note: 'GUI model manager' },
  { name: 'MLX', note: 'Apple Silicon optimised' },
];

const FRONTIER_MODELS = [
  { name: 'OpenAI', note: 'GPT-4o, o3, o1' },
  { name: 'Anthropic', note: 'Claude 3.5, Claude 4' },
  { name: 'Google', note: 'Gemini 2.0, Flash' },
  { name: 'Groq', note: 'Ultra-fast inference' },
  { name: 'Mistral', note: 'Le Chat, Codestral' },
  { name: 'Any OpenAI API', note: 'Compatible endpoint' },
];

// Duplicate for seamless infinite scroll
const MARQUEE_ITEMS = [...DOMAINS, ...DOMAINS];

export function AnyAgentSection() {
  const { ref, visible } = useReveal<HTMLDivElement>();

  return (
    <section className="ly-section ly-section-alt" style={{ overflow: 'hidden' }}>
      <div ref={ref} className={`ly-reveal ${visible ? 'ly-in' : ''}`}>
        <ScrollRevealText
          as="h2"
          className="ly-section-title"
          text="Any domain. Any model."
        />
        <p className="ly-section-sub">
          Spin up agents for any field. Marketing campaigns, security audits,
          legal research, financial analysis. The domain is yours to define.
          Run fully local for privacy or connect frontier models for power.
        </p>
      </div>

      {/* Marquee */}
      <div style={{
        overflow: 'hidden',
        marginBottom: 'clamp(48px, 8vw, 80px)',
        maskImage: 'linear-gradient(to right, transparent, black 10%, black 90%, transparent)',
        WebkitMaskImage: 'linear-gradient(to right, transparent, black 10%, black 90%, transparent)',
      }}>
        <div style={{
          display: 'flex',
          width: 'max-content',
          animation: 'ly-marquee 28s linear infinite',
          gap: 0,
        }}>
          {MARQUEE_ITEMS.map((domain, i) => (
            <span key={i} style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 24,
              fontSize: 'clamp(1.1rem, 2.2vw, 1.6rem)',
              fontWeight: 300,
              color: 'var(--ly-text)',
              letterSpacing: '-0.01em',
              whiteSpace: 'nowrap',
              padding: '0 20px',
            }}>
              {domain}
              <span style={{ color: 'var(--ly-border)', fontSize: '0.6em' }}>◆</span>
            </span>
          ))}
        </div>
      </div>

      {/* Model split */}
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px' }}>
        <div className="ly-model-split">
          {/* Local */}
          <div className="ly-model-col">
            <div className="ly-model-col-header">
              <span className="ly-model-col-dot ly-dot-local" />
              <span className="ly-model-col-label">Local models</span>
            </div>
            <p className="ly-model-col-desc">
              Runs entirely on your hardware. Zero data leaves your machine.
            </p>
            <div className="ly-model-list">
              {LOCAL_MODELS.map((m) => (
                <div key={m.name} className="ly-model-item">
                  <span className="ly-model-item-name">{m.name}</span>
                  <span className="ly-model-item-note">{m.note}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="ly-model-divider" />

          {/* Frontier */}
          <div className="ly-model-col">
            <div className="ly-model-col-header">
              <span className="ly-model-col-dot ly-dot-frontier" />
              <span className="ly-model-col-label">Frontier models</span>
            </div>
            <p className="ly-model-col-desc">
              Connect to the world's most capable models when you need them.
            </p>
            <div className="ly-model-list">
              {FRONTIER_MODELS.map((m) => (
                <div key={m.name} className="ly-model-item">
                  <span className="ly-model-item-name">{m.name}</span>
                  <span className="ly-model-item-note">{m.note}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
