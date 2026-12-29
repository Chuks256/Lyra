import { useCallback, useEffect, useRef, useState } from 'react';

interface Props {
  onClose: () => void;
  onNavigateToApp: () => void;
}

type RuntimeId = 'ollama' | 'llamacpp' | 'lmstudio';

interface Runtime {
  id: RuntimeId;
  name: string;
  tagline: string;
  install: string;
  installIsLink?: boolean;
  startCommands: Array<{ label?: string; cmd: string; isLink?: boolean }>;
}

const RUNTIMES: Runtime[] = [
  {
    id: 'ollama',
    name: 'Ollama',
    tagline: 'The easiest way to run local models',
    install: 'brew install ollama',
    startCommands: [
      { label: 'Start the server', cmd: 'ollama serve' },
      { label: 'Pull a model', cmd: 'ollama pull llama3.2' },
    ],
  },
  {
    id: 'llamacpp',
    name: 'llama.cpp',
    tagline: 'High performance inference',
    install: 'brew install llama.cpp',
    startCommands: [
      { label: 'Start the server', cmd: 'llama-server -m your-model.gguf' },
    ],
  },
  {
    id: 'lmstudio',
    name: 'LM Studio',
    tagline: 'GUI app for running models',
    install: 'Download at lmstudio.ai',
    installIsLink: true,
    startCommands: [
      { cmd: 'Open LM Studio and start the local server', isLink: true },
    ],
  },
];

function CopyPill({ text, large = false }: { text: string; large?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(async () => {
    try { await navigator.clipboard.writeText(text); } catch { /* noop */ }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }, [text]);

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      background: '#0d0b09',
      color: '#f5f0eb',
      borderRadius: 14,
      padding: large ? '20px 22px' : '14px 18px',
      fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace",
      fontSize: large ? 17 : 14,
      width: '100%',
    }}>
      <code style={{ flex: 1, overflowX: 'auto', whiteSpace: 'nowrap' }}>{text}</code>
      <button
        onClick={copy}
        style={{
          background: copied ? '#28cd41' : 'rgba(255,255,255,0.1)',
          color: '#fff',
          border: 'none',
          padding: '7px 14px',
          borderRadius: 8,
          fontSize: 12,
          fontWeight: 500,
          cursor: 'pointer',
          fontFamily: 'inherit',
          flexShrink: 0,
          transition: 'background 0.2s',
        }}
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

type InstallStatus = 'idle' | 'running' | 'done' | 'error';

function InstallModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [status, setStatus] = useState<InstallStatus>('idle');
  const [log, setLog] = useState<string[]>([]);
  const logRef = useRef<HTMLDivElement>(null);
  const BASE = (() => {
    const env = (import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL;
    if (env) return env;
    if (typeof window !== 'undefined') {
      const { hostname } = window.location;
      if (hostname !== 'localhost' && hostname !== '127.0.0.1') return 'http://localhost:4000';
    }
    return '';
  })();

  const runInstall = useCallback(async () => {
    setStatus('running');
    setLog([]);
    try {
      const res = await fetch(`${BASE}/v1/self-update`, { method: 'POST' });
      const reader = res.body?.getReader();
      if (!reader) throw new Error('No stream');
      const dec = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        for (const line of dec.decode(value).split('\n')) {
          if (!line.startsWith('data: ')) continue;
          try {
            const msg = JSON.parse(line.slice(6));
            if (msg.type === 'log') setLog(p => [...p, msg.text]);
            if (msg.type === 'done') { setStatus(msg.ok ? 'done' : 'error'); }
            if (msg.type === 'error') setStatus('error');
          } catch { /* skip */ }
        }
      }
    } catch { setStatus('error'); }
  }, [BASE]);

  useEffect(() => { runInstall(); }, [runInstall]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log]);

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 24,
      animation: 'ly-screen-in 0.2s ease',
    }}>
      <div style={{
        background: 'var(--ly-bg-alt)',
        border: '1px solid var(--ly-border)',
        borderRadius: 20,
        width: '100%', maxWidth: 520,
        overflow: 'hidden',
        boxShadow: '0 32px 80px rgba(0,0,0,0.5)',
      }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 22px', borderBottom: '1px solid var(--ly-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {status === 'running' && (
              <svg width="16" height="16" viewBox="0 0 24 24" style={{ animation: 'ly-spin 1s linear infinite', flexShrink: 0 }}>
                <circle cx="12" cy="12" r="9" stroke="var(--ly-border)" strokeWidth="2.5" fill="none" />
                <path d="M12 3a9 9 0 0 1 9 9" stroke="var(--ly-accent)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
              </svg>
            )}
            {status === 'done' && (
              <div style={{ width: 16, height: 16, borderRadius: '50%', background: '#28cd41', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="9" height="9" viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </div>
            )}
            {status === 'error' && (
              <div style={{ width: 16, height: 16, borderRadius: '50%', background: '#ff5555', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="9" height="9" viewBox="0 0 12 12" fill="none"><path d="M3 3l6 6M9 3l-6 6" stroke="#fff" strokeWidth="2" strokeLinecap="round" /></svg>
              </div>
            )}
            <span style={{ fontWeight: 600, fontSize: 15 }}>
              {status === 'running' ? 'Installing Lyra…' : status === 'done' ? 'Installation complete' : 'Installation failed'}
            </span>
          </div>
          {status !== 'running' && (
            <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--ly-subtle)', cursor: 'pointer', padding: 4 }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button>
          )}
        </div>

        {/* Log output */}
        <div ref={logRef} style={{
          background: '#0d0b09', margin: '16px 22px',
          borderRadius: 12, padding: '14px 16px',
          height: 220, overflowY: 'auto',
          fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace",
          fontSize: 12, lineHeight: 1.6, color: '#aaa',
        }}>
          {log.length === 0
            ? <span style={{ color: '#555' }}>$ npm install -g lyra-engine</span>
            : log.map((line, i) => <div key={i}>{line}</div>)
          }
          {status === 'running' && <span style={{ color: 'var(--ly-accent)', animation: 'ly-blink 1s step-end infinite' }}>▌</span>}
        </div>

        {/* Footer */}
        <div style={{ padding: '0 22px 20px', display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          {status === 'error' && (
            <button onClick={runInstall} style={ghostBtn}>Retry</button>
          )}
          {status === 'done' && (
            <button onClick={onDone} style={primaryBtn}>Continue →</button>
          )}
        </div>
      </div>
    </div>
  );
}

export function OnboardingGate({ onClose, onNavigateToApp }: Props) {
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<RuntimeId | null>(null);
  const [direction, setDirection] = useState<'next' | 'back'>('next');
  const [showInstallModal, setShowInstallModal] = useState(false);

  const go = useCallback((next: number) => {
    setDirection(next > step ? 'next' : 'back');
    setStep(next);
  }, [step]);

  const runtime = RUNTIMES.find((r) => r.id === selected) ?? null;

  const STEP_LABELS = ['Choose runtime', 'Start runtime', 'Launch Lyra'];

  const slideStyle = (idx: number): React.CSSProperties => {
    const isActive = idx === step;
    const offset = isActive ? 0 : (idx < step ? -1 : 1) * (direction === 'next' ? 1 : -1) * 48;
    return {
      position: isActive ? 'relative' : 'absolute',
      inset: isActive ? 'auto' : 0,
      opacity: isActive ? 1 : 0,
      transform: `translateX(${offset}px)`,
      transition: 'opacity 0.35s ease, transform 0.35s cubic-bezier(0.4,0,0.2,1)',
      pointerEvents: isActive ? 'auto' : 'none',
    };
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--ly-bg)',
      color: 'var(--ly-text)',
      display: 'flex',
      flexDirection: 'column',
      animation: 'ly-screen-in 0.4s cubic-bezier(0.16,1,0.3,1)',
    }}>
      {/* Top bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '20px 32px',
        borderBottom: '1px solid var(--ly-border)',
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img src="/logo.png" alt="" width={28} height={28} style={{ borderRadius: 7 }} />
          <span style={{ fontWeight: 500, fontSize: 16, letterSpacing: '-0.01em' }}>Lyra</span>
        </div>

        {/* Step progress */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {STEP_LABELS.map((label, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {i > 0 && (
                <div style={{
                  width: 20,
                  height: 1,
                  background: i <= step ? 'var(--ly-text)' : 'var(--ly-border)',
                  transition: 'background 0.3s',
                }} />
              )}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                opacity: i <= step ? 1 : 0.4,
                transition: 'opacity 0.3s',
              }}>
                <div style={{
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  background: i < step ? 'var(--ly-text)' : i === step ? 'var(--ly-accent)' : 'transparent',
                  border: i === step ? 'none' : '1.5px solid var(--ly-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 11,
                  fontWeight: 600,
                  color: i < step ? 'var(--ly-bg)' : i === step ? '#fff' : 'var(--ly-subtle)',
                  transition: 'background 0.3s, border-color 0.3s',
                }}>
                  {i < step ? (
                    <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                      <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : i + 1}
                </div>
                <span style={{
                  fontSize: 12,
                  fontWeight: 500,
                  color: i === step ? 'var(--ly-text)' : 'var(--ly-subtle)',
                  display: 'none',
                  whiteSpace: 'nowrap',
                }} className="ly-step-label">{label}</span>
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={onClose}
          aria-label="Back to home"
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--ly-subtle)',
            cursor: 'pointer',
            fontSize: 13,
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 10px',
            borderRadius: 8,
            transition: 'color 0.2s',
            fontFamily: 'inherit',
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
          Back
        </button>
      </div>

      {/* Content */}
      <div style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'clamp(32px, 6vw, 80px) 24px',
      }}>
        <div style={{ width: '100%', maxWidth: 580, position: 'relative' }}>

          {/* Step 1: Choose runtime */}
          <div style={slideStyle(0)}>
            <h1 style={{
              fontSize: 'clamp(2rem, 5vw, 3.2rem)',
              fontWeight: 200,
              letterSpacing: '-0.03em',
              margin: '0 0 12px',
              lineHeight: 1.1,
            }}>
              Choose a model runtime.
            </h1>
            <p style={{ color: 'var(--ly-subtle)', margin: '0 0 36px', fontSize: 16, lineHeight: 1.5 }}>
              Lyra works with any of these. Install one to get started.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {RUNTIMES.map((r) => {
                const isSelected = selected === r.id;
                return (
                  <button
                    key={r.id}
                    onClick={() => setSelected(r.id)}
                    style={{
                      textAlign: 'left',
                      padding: '20px 22px',
                      borderRadius: 14,
                      background: 'var(--ly-bg-alt)',
                      border: `2px solid ${isSelected ? 'var(--ly-text)' : 'transparent'}`,
                      cursor: 'pointer',
                      opacity: selected && !isSelected ? 0.5 : 1,
                      transition: 'opacity 0.2s, border-color 0.2s',
                      color: 'var(--ly-text)',
                      fontFamily: 'inherit',
                      width: '100%',
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 16, marginBottom: 4 }}>{r.name}</div>
                    <div style={{ fontSize: 13, color: 'var(--ly-subtle)', marginBottom: 12 }}>{r.tagline}</div>
                    <code style={{
                      display: 'inline-block',
                      background: '#0d0b09',
                      color: '#f5f0eb',
                      padding: '5px 11px',
                      borderRadius: 7,
                      fontSize: 12,
                      fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace",
                    }}>
                      {r.install}
                    </code>
                  </button>
                );
              })}
            </div>
            <div style={{ marginTop: 32, display: 'flex', justifyContent: 'flex-end' }}>
              <button
                onClick={() => go(1)}
                disabled={!selected}
                style={{
                  background: selected ? 'var(--ly-accent)' : 'var(--ly-border)',
                  color: '#fff',
                  border: 'none',
                  padding: '14px 32px',
                  borderRadius: 980,
                  fontSize: 15,
                  fontWeight: 500,
                  cursor: selected ? 'pointer' : 'not-allowed',
                  opacity: selected ? 1 : 0.5,
                  fontFamily: 'inherit',
                  transition: 'background 0.2s, opacity 0.2s',
                }}
              >
                Continue
              </button>
            </div>
          </div>

          {/* Step 2: Start runtime */}
          <div style={slideStyle(1)}>
            <h1 style={{
              fontSize: 'clamp(2rem, 5vw, 3.2rem)',
              fontWeight: 200,
              letterSpacing: '-0.03em',
              margin: '0 0 12px',
              lineHeight: 1.1,
            }}>
              Start {runtime?.name ?? 'your runtime'}.
            </h1>
            <p style={{ color: 'var(--ly-subtle)', margin: '0 0 36px', fontSize: 16, lineHeight: 1.5 }}>
              Lyra will detect it automatically once it is running.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {runtime?.startCommands.map((c, i) => (
                <div key={i}>
                  {c.label && (
                    <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ly-subtle)', marginBottom: 8, letterSpacing: '0.03em' }}>
                      {c.label}
                    </div>
                  )}
                  <CopyPill text={c.cmd} />
                </div>
              ))}
            </div>
            <div style={{ marginTop: 40, display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <button onClick={() => go(0)} style={ghostBtn}>Back</button>
              <button onClick={() => go(2)} style={primaryBtn}>Continue</button>
            </div>
          </div>

          {/* Step 3: Start Lyra */}
          <div style={slideStyle(2)}>
            <h1 style={{
              fontSize: 'clamp(2rem, 5vw, 3.2rem)',
              fontWeight: 200,
              letterSpacing: '-0.03em',
              margin: '0 0 12px',
              lineHeight: 1.1,
            }}>
              Start Lyra.
            </h1>
            <p style={{ color: 'var(--ly-subtle)', margin: '0 0 36px', fontSize: 16, lineHeight: 1.5 }}>
              Run these commands in your terminal, then open the app.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ly-subtle)', marginBottom: 8, letterSpacing: '0.03em' }}>Install</div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <div style={{ flex: 1 }}><CopyPill text="npm install -g lyra-engine" /></div>
                  <button
                    onClick={() => setShowInstallModal(true)}
                    style={{
                      background: 'var(--ly-accent)',
                      color: '#fff',
                      border: 'none',
                      padding: '0 20px',
                      borderRadius: 12,
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    Install now
                  </button>
                </div>
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ly-subtle)', marginBottom: 8, letterSpacing: '0.03em' }}>Start</div>
                <CopyPill text="lyra --start" large />
              </div>
            </div>
            <div style={{ marginTop: 40, display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <button onClick={() => go(1)} style={ghostBtn}>Back</button>
              <button onClick={onNavigateToApp} style={primaryBtn}>Open Lyra</button>
            </div>
            {showInstallModal && (
              <InstallModal
                onClose={() => setShowInstallModal(false)}
                onDone={() => { setShowInstallModal(false); }}
              />
            )}
          </div>

        </div>
      </div>
    </div>
  );
}

const primaryBtn: React.CSSProperties = {
  background: 'var(--ly-accent)',
  color: '#fff',
  border: 'none',
  padding: '14px 32px',
  borderRadius: 980,
  fontSize: 15,
  fontWeight: 500,
  cursor: 'pointer',
  fontFamily: 'inherit',
};

const ghostBtn: React.CSSProperties = {
  background: 'transparent',
  color: 'var(--ly-text)',
  border: '1px solid var(--ly-border)',
  padding: '14px 24px',
  borderRadius: 980,
  fontSize: 15,
  fontWeight: 500,
  cursor: 'pointer',
  fontFamily: 'inherit',
};
