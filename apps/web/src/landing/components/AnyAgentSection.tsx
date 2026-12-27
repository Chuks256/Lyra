import { useReveal } from '../hooks';
import { ScrollRevealText } from './ScrollRevealText';

function ProviderIcon({ name }: { name: string }) {
  const s = 18;
  if (name === 'OpenAI') return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor" style={{ opacity: 0.8, flexShrink: 0 }}>
      <path d="M22.282 9.821a5.985 5.985 0 00-.516-4.91 6.046 6.046 0 00-6.51-2.9A6.065 6.065 0 004.981 4.18a5.985 5.985 0 00-3.998 2.9 6.046 6.046 0 00.743 7.097 5.98 5.98 0 00.51 4.911 6.051 6.051 0 006.515 2.9A5.985 5.985 0 0013.26 24a6.056 6.056 0 005.772-4.206 5.99 5.99 0 003.997-2.9 6.056 6.056 0 00-.747-7.073zm-9.022 12.608a4.476 4.476 0 01-2.876-1.04l.141-.081 4.779-2.758a.776.776 0 00.392-.681v-6.737l2.02 1.168a.071.071 0 01.038.052v5.583a4.504 4.504 0 01-4.494 4.494zm-9.6-4.125a4.47 4.47 0 01-.535-3.014l.142.085 4.783 2.759a.778.778 0 00.78 0l5.843-3.369v2.332a.07.07 0 01-.033.062L9.74 19.95a4.5 4.5 0 01-6.14-1.646zM2.34 7.896a4.485 4.485 0 012.366-1.973V11.6a.767.767 0 00.388.676l5.815 3.355-2.02 1.168a.075.075 0 01-.071 0l-4.83-2.786A4.504 4.504 0 012.34 7.872zm16.597 3.855l-5.843-3.369 2.02-1.168a.075.075 0 01.071 0l4.83 2.786a4.494 4.494 0 01-.676 8.104v-5.677a.79.79 0 00-.402-.676zm2.01-3.023l-.141-.085-4.774-2.758a.776.776 0 00-.785 0L9.409 9.218V6.886a.07.07 0 01.028-.061l4.83-2.787a4.5 4.5 0 016.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 01-.038-.057V6.075a4.5 4.5 0 017.375-3.453l-.142.08-4.778 2.758a.776.776 0 00-.392.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z" />
    </svg>
  );
  if (name === 'Anthropic') return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="#D97757" style={{ flexShrink: 0 }}>
      <path d="M17.0975 3.5205H13.2706L7.0719 20H10.7073L12.14 15.9966h6.0852L19.6678 20h3.6354L17.0975 3.5205zm-3.8269 9.4077 1.9134-5.7055 1.9135 5.7055h-3.8269z" />
    </svg>
  );
  if (name === 'Google') return (
    <svg width={s} height={s} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
  if (name === 'Groq') return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="#F55036" style={{ flexShrink: 0 }}>
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67V7z" />
    </svg>
  );
  if (name === 'Mistral') return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="#FF7000" style={{ flexShrink: 0 }}>
      <path d="M2 2h4v4H2V2zm4 4h4v4H6V6zm4-4h4v4h-4V2zm4 4h4v4h-4V6zm0 4h4v4h-4v-4zM6 10h4v4H6v-4zm0 4h4v4H6v-4zm4 0h4v4h-4v-4zm4 0h4v4h-4v-4z" />
    </svg>
  );
  return null;
}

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
                  <span className="ly-model-item-name">
                    <ProviderIcon name={m.name} />
                    {m.name}
                  </span>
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
