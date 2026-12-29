import React, { useState } from 'react';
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
  const isUser = message.role === 'user';
  const isError = message.isError === true;
  const isEmpty = !message.content && message.streaming;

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

      {showTime && (
        <span
          style={{
            fontSize: 11,
            color: 'var(--text-tertiary)',
            marginTop: 4,
          }}
        >
          {formatTime(message.createdAt)}
        </span>
      )}
    </div>
  );
};
