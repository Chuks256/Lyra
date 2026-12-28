import { useCallback, useRef, useState } from 'react';
import { selfUpdate } from '../../lib/api';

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

type InstallState = 'idle' | 'installing' | 'done' | 'error';

export function OnboardingGate({ onClose, onNavigateToApp }: Props) {
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<RuntimeId | null>(null);
  const [direction, setDirection] = useState<'next' | 'back'>('next');
  const [installState, setInstallState] = useState<InstallState>('idle');
  const [installLog, setInstallLog] = useState('');
  const logRef = useRef<HTMLPreElement>(null);

  const runInstall = useCallback(async () => {
    setInstallState('installing');
    setInstallLog('');
    try {
      await selfUpdate((text) => {
        setInstallLog((prev) => prev + text);
        setTimeout(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; }, 10);
      });
      setInstallState('done');
    } catch {
      setInstallState('error');
    }
  }, []);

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
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {installState === 'idle' && (
                <button
                  onClick={runInstall}
                  style={{
                    ...primaryBtn,
                    padding: '18px 32px',
                    fontSize: 16,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 10,
                    width: '100%',
                    borderRadius: 14,
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  Install Lyra
                </button>
              )}

              {(installState === 'installing' || installState === 'done' || installState === 'error') && (
                <div style={{
                  background: '#0d0b09',
                  borderRadius: 14,
                  padding: '16px 18px',
                  position: 'relative',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                    {installState === 'installing' && (
                      <svg width="14" height="14" viewBox="0 0 24 24" style={{ animation: 'spin 1s linear infinite', flexShrink: 0 }}>
                        <circle cx="12" cy="12" r="10" stroke="#666" strokeWidth="2.5" fill="none" />
                        <path d="M12 2a10 10 0 0 1 10 10" stroke="var(--ly-accent)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                      </svg>
                    )}
                    {installState === 'done' && <svg width="14" height="14" viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="#28cd41" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                    {installState === 'error' && <svg width="14" height="14" viewBox="0 0 12 12" fill="none"><path d="M2 2l8 8M10 2l-8 8" stroke="#ff5555" strokeWidth="1.8" strokeLinecap="round" /></svg>}
                    <span style={{ fontSize: 12, fontWeight: 500, color: installState === 'done' ? '#28cd41' : installState === 'error' ? '#ff5555' : '#888', fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace" }}>
                      {installState === 'installing' ? 'Installing…' : installState === 'done' ? 'Installed successfully' : 'Installation failed'}
                    </span>
                  </div>
                  {installLog && (
                    <pre ref={logRef} style={{
                      margin: 0, fontSize: 11, color: '#888', fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace",
                      maxHeight: 160, overflowY: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-all',
                    }}>{installLog}</pre>
                  )}
                </div>
              )}

              {installState === 'error' && (
                <div style={{ display: 'flex', gap: 10 }}>
                  <button onClick={runInstall} style={ghostBtn}>Retry</button>
                  <CopyPill text="npm install -g lyra-engine" />
                </div>
              )}

              {installState !== 'installing' && installState !== 'idle' && (
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ly-subtle)', marginBottom: 8, letterSpacing: '0.03em' }}>Start</div>
                  <CopyPill text="lyra --start" large />
                </div>
              )}
            </div>
            <div style={{ marginTop: 40, display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <button onClick={() => go(1)} style={ghostBtn} disabled={installState === 'installing'}>Back</button>
              <button onClick={onNavigateToApp} style={{ ...primaryBtn, opacity: installState === 'done' ? 1 : 0.5 }} disabled={installState !== 'done'}>Open Lyra</button>
            </div>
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
