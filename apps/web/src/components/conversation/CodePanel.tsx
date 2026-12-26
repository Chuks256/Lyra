import React, { useState } from 'react';
import { X, Copy, Check, ChevronLeft, ChevronRight, Code2 } from 'lucide-react';
import type { CodeBlock } from '../../lib/types';

interface CodePanelProps {
  blocks: CodeBlock[];
  activeIndex: number;
  onChangeIndex: (i: number) => void;
  onClose: () => void;
}

export const CodePanel: React.FC<CodePanelProps> = ({ blocks, activeIndex, onChangeIndex, onClose }) => {
  const [copied, setCopied] = useState(false);
  const block = blocks[activeIndex];
  if (!block) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(block.code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div style={{
      width: '44%', flexShrink: 0, display: 'flex', flexDirection: 'column',
      borderLeft: '1px solid var(--border-light)',
      background: 'var(--bg-secondary)',
      animation: 'lyra-slide-in-right 0.22s cubic-bezier(0.25,0.46,0.45,0.94) both',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8,
        padding: '10px 14px', borderBottom: '1px solid var(--border-light)',
        flexShrink: 0,
      }}>
        <Code2 size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
        <span style={{
          fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)',
          fontFamily: "'SF Mono','Fira Code',monospace",
          flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {block.lang || 'code'}
        </span>

        {/* Block navigation */}
        {blocks.length > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginRight: 4 }}>
            <button
              onClick={() => onChangeIndex(Math.max(0, activeIndex - 1))}
              disabled={activeIndex === 0}
              style={{ background: 'none', border: 'none', cursor: activeIndex === 0 ? 'default' : 'pointer', color: 'var(--text-tertiary)', display: 'flex', padding: 2, opacity: activeIndex === 0 ? 0.3 : 1 }}
            >
              <ChevronLeft size={13} />
            </button>
            <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{activeIndex + 1}/{blocks.length}</span>
            <button
              onClick={() => onChangeIndex(Math.min(blocks.length - 1, activeIndex + 1))}
              disabled={activeIndex === blocks.length - 1}
              style={{ background: 'none', border: 'none', cursor: activeIndex === blocks.length - 1 ? 'default' : 'pointer', color: 'var(--text-tertiary)', display: 'flex', padding: 2, opacity: activeIndex === blocks.length - 1 ? 0.3 : 1 }}
            >
              <ChevronRight size={13} />
            </button>
          </div>
        )}

        <button
          onClick={handleCopy}
          title="Copy code"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: copied ? 'var(--success)' : 'var(--text-tertiary)', display: 'flex', padding: 4, borderRadius: 'var(--radius-sm)', transition: 'color 0.15s' }}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
        </button>
        <button
          onClick={onClose}
          title="Close panel"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex', padding: 4, borderRadius: 'var(--radius-sm)' }}
        >
          <X size={14} />
        </button>
      </div>

      {/* Code content */}
      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'auto', padding: '14px 16px' }}>
        <pre style={{
          margin: 0, padding: 0,
          fontFamily: "'SF Mono','Fira Code','Fira Mono',monospace",
          fontSize: 12.5, lineHeight: 1.65,
          color: 'var(--text-primary)',
          background: 'transparent',
          border: 'none',
          whiteSpace: 'pre',
          wordBreak: 'normal',
        }}>
          <code style={{ background: 'transparent', padding: 0, fontSize: 'inherit', fontFamily: 'inherit' }}>
            {block.code}
          </code>
        </pre>
      </div>

      {/* Footer - line count */}
      <div style={{
        padding: '6px 14px', borderTop: '1px solid var(--border-light)',
        fontSize: 11, color: 'var(--text-tertiary)', display: 'flex', gap: 12,
        flexShrink: 0,
      }}>
        <span>{block.code.split('\n').length} lines</span>
        <span>{block.code.length} chars</span>
      </div>
    </div>
  );
};

export function extractCodeBlocks(messages: Array<{ id: string; role: string; content: string }>): CodeBlock[] {
  const blocks: CodeBlock[] = [];
  const regex = /```(\w*)\n?([\s\S]*?)```/g;
  for (const msg of messages) {
    if (msg.role !== 'assistant') continue;
    let match: RegExpExecArray | null;
    let idx = 0;
    const re = new RegExp(regex.source, 'g');
    while ((match = re.exec(msg.content)) !== null) {
      const code = match[2].trim();
      if (code.length > 0) {
        blocks.push({ lang: match[1] || 'text', code, messageId: msg.id, index: idx++ });
      }
    }
  }
  return blocks;
}
