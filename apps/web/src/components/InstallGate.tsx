import React, { useState, useEffect, useRef } from 'react';
import { LyraLogo } from './shared/Mascot';
import { FiMonitor, FiLock, FiZap, FiBox, FiShare, FiPlusSquare, FiArrowRight, FiDownload } from 'react-icons/fi';

/* ── PWA detection helpers ─────────────────────────── */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isPWAInstalled(): boolean {
  try {
    return localStorage.getItem('lyra_pwa_installed') === '1';
  } catch { return false; }
}

function markInstalled() {
  try { localStorage.setItem('lyra_pwa_installed', '1'); } catch { /* ignore */ }
}

function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) && !(window as Window & { MSStream?: unknown }).MSStream;
}

function isSupportedBrowser() {
  return 'BeforeInstallPromptEvent' in window || 'onbeforeinstallprompt' in window;
}

/* ── Feature list ──────────────────────────────────── */
const features = [
  { icon: <FiMonitor size={16} />, label: 'Runs entirely on your machine' },
  { icon: <FiLock size={16} />, label: 'Zero cloud. Full privacy' },
  { icon: <FiZap size={16} />, label: 'Auto spawns AI agents for complex tasks' },
  { icon: <FiBox size={16} />, label: 'Works with Ollama, llama.cpp and LM Studio' },
];

/* ── iOS instructions ──────────────────────────────── */
const IOSInstructions: React.FC<{ onDismiss: () => void }> = ({ onDismiss }) => (
  <div style={{
    position: 'fixed', inset: 0, zIndex: 100,
    background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(12px)',
    display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
    animation: 'lyra-fade-up 0.25s ease both',
  }}>
    <div style={{
      width: '100%', maxWidth: 440,
      background: '#1c1c1e', borderRadius: '20px 20px 0 0',
      padding: '28px 24px 40px',
      border: '1px solid #2c2c2e',
      animation: 'lyra-fade-up 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94) both',
    }}>
      <div style={{ width: 36, height: 4, borderRadius: 2, background: '#3a3a3c', margin: '0 auto 24px' }} />
      <h3 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 600, color: '#f5f0eb', textAlign: 'center' }}>
        Add to Home Screen
      </h3>
      <p style={{ margin: '0 0 24px', fontSize: 14, color: '#a89f97', textAlign: 'center' }}>
        Follow these steps in Safari to install Lyra
      </p>
      {[
        { step: 1, icon: <FiShare size={16} />, text: 'Tap the Share button in the toolbar' },
        { step: 2, icon: <FiPlusSquare size={16} />, text: 'Scroll down and tap "Add to Home Screen"' },
        { step: 3, icon: <FiArrowRight size={16} />, text: 'Tap "Add" in the top right corner' },
      ].map(({ step, icon, text }) => (
        <div key={step} style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
          <div style={{
            width: 36, height: 36, borderRadius: '50%',
            background: '#0a84ff22', border: '1px solid #0a84ff44',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#0a84ff', flexShrink: 0,
          }}>
            {icon}
          </div>
          <span style={{ fontSize: 14, color: '#f5f0eb' }}>{text}</span>
        </div>
      ))}
      <button
        onClick={onDismiss}
        style={{
          width: '100%', marginTop: 8, padding: '14px',
          borderRadius: 14, background: '#2c2c2e',
          fontSize: 15, fontWeight: 500, color: '#a89f97',
          border: 'none', cursor: 'pointer',
        }}
      >
        Got it
      </button>
    </div>
  </div>
);

/* ── Main install gate ─────────────────────────────── */
export const InstallGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // If already installed (localStorage flag) or running standalone, skip the gate
  const [installed, setInstalled] = useState(() => isStandalone() || isPWAInstalled());
  const [alreadyInstalled, setAlreadyInstalled] = useState(isPWAInstalled);
  const [promptReady, setPromptReady] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [showIOS, setShowIOS] = useState(false);
  const deferredPrompt = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (installed) return;

    // Check via getInstalledRelatedApps if available
    if ('getInstalledRelatedApps' in navigator) {
      (navigator as Navigator & { getInstalledRelatedApps(): Promise<unknown[]> })
        .getInstalledRelatedApps()
        .then(apps => { if (apps.length > 0) { markInstalled(); setAlreadyInstalled(true); } })
        .catch(() => {});
    }

    const onPrompt = (e: Event) => {
      e.preventDefault();
      deferredPrompt.current = e as BeforeInstallPromptEvent;
      setPromptReady(true);
    };

    const onInstalled = () => { markInstalled(); setInstalled(true); };

    const mq = window.matchMedia('(display-mode: standalone)');
    const onMQ = (e: MediaQueryListEvent) => { if (e.matches) setInstalled(true); };

    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    mq.addEventListener('change', onMQ);

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      mq.removeEventListener('change', onMQ);
    };
  }, [installed]);

  if (installed) return <>{children}</>;

  const ios = isIOS();

  const handleInstall = async () => {
    setInstalling(true);

    if (ios) {
      await new Promise(r => setTimeout(r, 600));
      setInstalling(false);
      setShowIOS(true);
      return;
    }

    if (deferredPrompt.current) {
      try {
        await deferredPrompt.current.prompt();
        const { outcome } = await deferredPrompt.current.userChoice;
        if (outcome === 'accepted') setInstalled(true);
      } finally {
        setInstalling(false);
      }
      return;
    }

    await new Promise(r => setTimeout(r, 600));
    setInstalling(false);
    setShowIOS(true);
  };

  return (
    <>
      <div style={{
        position: 'fixed', inset: 0, zIndex: 50,
        background: '#0c0a09',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        padding: '40px 24px',
        fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif',
      }}>

        {/* Logo */}
        <div style={{
          marginBottom: 28,
          animation: 'lyra-fade-up 0.5s cubic-bezier(0.25, 0.46, 0.45, 0.94) both',
        }}>
          <LyraLogo size={96} animate />
        </div>

        {/* Title */}
        <div style={{
          textAlign: 'center', marginBottom: 12,
          animation: 'lyra-fade-up 0.5s cubic-bezier(0.25, 0.46, 0.45, 0.94) 0.07s both',
        }}>
          <h1 style={{
            margin: '0 0 8px',
            fontSize: 42, fontWeight: 700,
            color: '#f5f0eb', letterSpacing: '-0.03em', lineHeight: 1,
          }}>
            Lyra
          </h1>
          <p style={{ margin: 0, fontSize: 16, color: '#a89f97', letterSpacing: '-0.01em' }}>
            Local first AI inference engine
          </p>
        </div>

        {/* Feature list */}
        <div style={{
          display: 'flex', flexDirection: 'column', gap: 8,
          marginBottom: 32, width: '100%', maxWidth: 320,
          animation: 'lyra-fade-up 0.5s cubic-bezier(0.25, 0.46, 0.45, 0.94) 0.14s both',
        }}>
          {features.map(({ icon, label }, i) => (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', gap: 12,
              padding: '16px 14px',
              background: '#0e0c0b',
              borderRadius: 12,
              border: '1px solid rgba(255,248,240,0.1)',
              cursor: 'pointer',
              animation: `lyra-pop-in 0.35s cubic-bezier(0.34,1.56,0.64,1) ${0.18 + i * 0.06}s both`,
            }}>
              <span style={{ color: '#a89f97', flexShrink: 0, display: 'flex', alignItems: 'center' }}>{icon}</span>
              <span style={{ fontSize: 13, color: '#c8c0b8' }}>{label}</span>
            </div>
          ))}
        </div>

        {/* Install / already-installed button */}
        <div style={{
          width: '100%', maxWidth: 320,
          animation: 'lyra-fade-up 0.5s cubic-bezier(0.25, 0.46, 0.45, 0.94) 0.42s both',
        }}>
          {alreadyInstalled ? (
            <>
              <button
                onClick={() => setInstalled(true)}
                style={{
                  width: '100%', padding: '15px 24px',
                  borderRadius: 14,
                  background: '#0a84ff',
                  border: 'none', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                  fontSize: 16, fontWeight: 600, color: '#fff',
                  letterSpacing: '-0.01em',
                  boxShadow: '0 4px 20px rgba(10,132,255,0.35)',
                }}
              >
                Open Lyra
              </button>
              <p style={{ marginTop: 12, textAlign: 'center', fontSize: 12, color: '#5c5450', lineHeight: 1.5 }}>
                Or launch from your home screen / app launcher
              </p>
            </>
          ) : (
            <>
              <button
                onClick={handleInstall}
                disabled={installing}
                style={{
                  width: '100%', padding: '15px 24px',
                  borderRadius: 14,
                  background: promptReady || ios ? '#0a84ff' : 'rgba(10,132,255,0.3)',
                  color: promptReady || ios ? '#fff' : 'rgba(255,255,255,0.5)',
                  fontSize: 16, fontWeight: 600,
                  border: 'none', cursor: promptReady || ios ? 'pointer' : 'default',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                  letterSpacing: '-0.01em',
                  transition: 'transform 0.15s, box-shadow 0.15s',
                  boxShadow: promptReady || ios ? '0 4px 20px rgba(10,132,255,0.35)' : 'none',
                }}
                onMouseEnter={(e) => {
                  if (promptReady || ios) {
                    (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-1px)';
                    (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 6px 24px rgba(10,132,255,0.45)';
                  }
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)';
                  (e.currentTarget as HTMLButtonElement).style.boxShadow = promptReady || ios ? '0 4px 20px rgba(10,132,255,0.35)' : 'none';
                }}
              >
                {installing ? (
                  <span className="lyra-spinner" style={{ borderColor: 'rgba(255,255,255,0.3)', borderTopColor: '#fff' }} />
                ) : (
                  <FiDownload size={18} />
                )}
                {installing ? 'Installing…' : ios ? 'Add to Home Screen' : 'Install Lyra'}
              </button>

              {!promptReady && !ios && (
                <p style={{ marginTop: 12, textAlign: 'center', fontSize: 12, color: '#5c5450', lineHeight: 1.5 }}>
                  {isSupportedBrowser()
                    ? 'Waiting for browser install prompt…'
                    : 'Open in Chrome or Edge to install Lyra as an app.'}
                </p>
              )}

              {promptReady && (
                <p style={{ marginTop: 12, textAlign: 'center', fontSize: 12, color: '#5c5450' }}>
                  Installs as a standalone app. No store required
                </p>
              )}
            </>
          )}
        </div>

        <p style={{
          position: 'absolute', bottom: 24,
          fontSize: 11, color: '#3a3330', letterSpacing: '0.03em',
        }}>
          Lyra v0.1.0
        </p>
      </div>

      {showIOS && <IOSInstructions onDismiss={() => setShowIOS(false)} />}
    </>
  );
};
