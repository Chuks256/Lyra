import { useReveal } from '../hooks';
import { ScrollRevealText } from './ScrollRevealText';

const LOCAL_RUNTIMES = [
  { name: 'Ollama' },
  { name: 'llama.cpp' },
  { name: 'LM Studio' },
  { name: 'MLX' },
];

const CLOUD_PROVIDERS = [
  {
    name: 'OpenAI',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.886zm16.597 3.855l-5.843-3.372L15.115 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.403-.667zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.795.795 0 0 0-.393.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z" />
      </svg>
    ),
  },
  {
    name: 'Anthropic',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <path d="M13.827 3.52h3.603L24 20h-3.603l-6.57-16.48zm-7.258 0h3.767L16.906 20h-3.674l-1.343-3.461H5.017L3.674 20H0L6.57 3.52zm4.132 9.959L8.453 7.687 6.205 13.48H10.7z" />
      </svg>
    ),
  },
  {
    name: 'Google',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" />
      </svg>
    ),
  },
  {
    name: 'Groq',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm0 4.5a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15zm0 2.5a5 5 0 1 0 0 10A5 5 0 0 0 12 7zm0 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6z" />
      </svg>
    ),
  },
  {
    name: 'Mistral',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <rect x="0" y="0" width="5.4" height="5.4" />
        <rect x="6.3" y="0" width="5.4" height="5.4" />
        <rect x="12.6" y="0" width="5.4" height="5.4" />
        <rect x="18.6" y="0" width="5.4" height="5.4" />
        <rect x="0" y="6.3" width="5.4" height="5.4" />
        <rect x="18.6" y="6.3" width="5.4" height="5.4" />
        <rect x="6.3" y="6.3" width="5.4" height="5.4" />
        <rect x="12.6" y="6.3" width="5.4" height="5.4" />
        <rect x="0" y="12.6" width="5.4" height="5.4" />
        <rect x="6.3" y="12.6" width="5.4" height="5.4" />
        <rect x="18.6" y="12.6" width="5.4" height="5.4" />
        <rect x="0" y="18.6" width="5.4" height="5.4" />
        <rect x="12.6" y="18.6" width="5.4" height="5.4" />
        <rect x="18.6" y="18.6" width="5.4" height="5.4" />
      </svg>
    ),
  },
];

export function ModelSection() {
  const { ref, visible } = useReveal<HTMLDivElement>();
  return (
    <section className="ly-section" id="models">
      <div ref={ref} className={`ly-reveal ${visible ? 'ly-in' : ''}`}>
        <ScrollRevealText as="h2" className="ly-section-title" text="Your models. One interface." />
        <p className="ly-section-sub">
          Lyra connects to the runtimes you already trust — local or cloud.
          Mix and match. Switch at any time. No lock-in, no surprises.
        </p>

        <div className="ly-flow">
          <div className="ly-flow-models">
            {LOCAL_RUNTIMES.map((m) => (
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

        {/* Cloud providers row */}
        <div style={{ marginTop: 48, textAlign: 'center' }}>
          <p style={{ fontSize: 13, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--ly-subtle)', marginBottom: 20 }}>
            Also works with cloud providers
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
            {CLOUD_PROVIDERS.map((p) => (
              <div
                key={p.name}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  padding: '10px 18px',
                  borderRadius: 980,
                  border: '1px solid var(--ly-border)',
                  background: 'var(--ly-bg-alt)',
                  fontSize: 13,
                  fontWeight: 500,
                  color: 'var(--ly-text)',
                }}
              >
                <span style={{ color: 'var(--ly-subtle)', display: 'flex', alignItems: 'center' }}>{p.icon}</span>
                {p.name}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
