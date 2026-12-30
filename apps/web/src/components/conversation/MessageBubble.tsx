import React, { useState } from 'react';
import { Copy, Share2, Check } from 'lucide-react';
import type { Message } from '../../lib/types';
import { StreamingMessage } from './StreamingMessage';
import { LoadingDots } from '../shared/LoadingDots';

interface MessageBubbleProps {
  message: Message;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function renderContent(content: string): React.ReactNode {
  if (!content) return null;

  // Simple markdown-like rendering: code blocks and inline code
  const parts = content.split(/(```[\s\S]*?```|`[^`]+`|\*\*[^*]+\*\*)/g);

  return parts.map((part, i) => {
    if (part.startsWith('```') && part.endsWith('```')) {
      const inner = part.slice(3, -3);
      const firstNewline = inner.indexOf('\n');
      const lang = firstNewline > 0 ? inner.slice(0, firstNewline).trim() : '';
      const code = firstNewline > 0 ? inner.slice(firstNewline + 1) : inner;
      return (
        <pre key={i}>
          {lang && (
            <span
              style={{
                fontSize: 11,
                color: 'var(--text-tertiary)',
                display: 'block',
                marginBottom: 4,
              }}
            >
              {lang}
            </span>
          )}
          <code>{code}</code>
        </pre>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={i}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return (
      <span key={i} style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
        {part}
      </span>
    );
  });
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
  const [showTime, setShowTime] = useState(false);
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';
  const isError = message.isError === true;
  const isEmpty = !message.content && message.streaming;
  const showActions = !isUser && !message.streaming && !isEmpty && message.content;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({ text: message.content }).catch(() => {});
    } else {
      await handleCopy();
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: isUser ? 'flex-end' : 'flex-start',
        marginBottom: 16,
        animation: 'lyra-fade-up 0.25s cubic-bezier(0.25, 0.46, 0.45, 0.94) both',
      }}
      onMouseEnter={() => setShowTime(true)}
      onMouseLeave={() => setShowTime(false)}
    >
      <div
        style={{
          maxWidth: '75%',
          padding: isUser ? '10px 14px' : isError ? '10px 14px' : '2px 0',
          background: isUser ? 'var(--bg-tertiary)' : isError ? 'rgba(255,59,48,0.08)' : 'transparent',
          borderRadius: isUser || isError ? 'var(--radius-xl)' : 0,
          border: isError ? '1px solid rgba(255,59,48,0.25)' : 'none',
          fontSize: 14,
          lineHeight: 1.6,
          color: isError ? 'var(--error)' : 'var(--text-primary)',
        }}
      >
        {isEmpty ? (
          <LoadingDots />
        ) : message.streaming ? (
          <StreamingMessage content={message.content} isStreaming={true} />
        ) : (
          renderContent(message.content)
        )}
      </div>

      {showActions && showTime && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
          <button
            onClick={handleCopy}
            title={copied ? 'Copied!' : 'Copy response'}
            style={{
              display: 'flex', alignItems: 'center', gap: 4,
              padding: '3px 8px', borderRadius: 6, fontSize: 11,
              color: copied ? 'var(--success)' : 'var(--text-tertiary)',
              background: 'var(--bg-secondary)', border: '1px solid var(--border-light)',
              cursor: 'pointer', transition: 'color 0.15s',
            }}
          >
            {copied ? <Check size={11} /> : <Copy size={11} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            onClick={handleShare}
            title="Share response"
            style={{
              display: 'flex', alignItems: 'center', gap: 4,
              padding: '3px 8px', borderRadius: 6, fontSize: 11,
              color: 'var(--text-tertiary)',
              background: 'var(--bg-secondary)', border: '1px solid var(--border-light)',
              cursor: 'pointer',
            }}
          >
            <Share2 size={11} />
            Share
          </button>
          <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
            {formatTime(message.createdAt)}
          </span>
        </div>
      )}
      {!showActions && showTime && (
        <span style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>
          {formatTime(message.createdAt)}
        </span>
      )}
    </div>
  );
};
