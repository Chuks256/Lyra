import { useCallback, useState } from 'react';
import { useReveal } from '../hooks';
import { SplitText } from './SplitText';

const CMD = 'npm install -g --allow-scripts=better-sqlite3 lyra-engine';

export function InstallSection() {
  const { ref, visible } = useReveal<HTMLDivElement>();
  const [copied, setCopied] = useState(false);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(CMD);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = CMD;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch { /* noop */ }
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }, []);

  return (
    <section className="ly-install" id="docs">
      <div ref={ref} className={`ly-reveal ${visible ? 'ly-in' : ''}`}>
        <SplitText
          as="h2"
          className="ly-install-title"
          text="One command. Then it is yours."
        />
        <p className="ly-install-sub">
          Lyra runs on macOS, Linux, and Windows. Node 18+ required.
        </p>
        <div className="ly-install-cmd">
          <span className="ly-install-prompt">$</span>
          <code>{CMD}</code>
          <button
            className={`ly-install-copy ${copied ? 'ly-copied' : ''}`}
            onClick={copy}
            aria-label="Copy install command"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </section>
  );
}
