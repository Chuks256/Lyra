import React, { useState, useEffect } from 'react';
import { EmptyState } from '../shared/EmptyState';
import { MessageList } from './MessageList';
import { Composer } from './Composer';
import { CodePanel, extractCodeBlocks } from './CodePanel';
import { useConversation } from '../../hooks/useConversation';
import { useAppStore } from '../../store/app-store';
import { AlertCircle, Code2 } from 'lucide-react';

export const ConversationView: React.FC = () => {
  const { currentConversationId } = useAppStore();
  const { messages, isStreaming, error, sendMessage, stopStreaming, webSearchEnabled, setWebSearchEnabled } = useConversation();

  const [composerValue, setComposerValue] = useState('');
  const [codePanelOpen, setCodePanelOpen] = useState(false);
  const [codeIndex, setCodeIndex] = useState(0);

  const hasMessages = messages.length > 0;
  const codeBlocks = extractCodeBlocks(messages);
  const hasCode = codeBlocks.length > 0;

  // Auto-open panel when new code blocks appear
  useEffect(() => {
    if (hasCode) {
      setCodePanelOpen(true);
      setCodeIndex(codeBlocks.length - 1);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codeBlocks.length]);

  const handleSuggestion = (text: string) => setComposerValue(text);
  const handleSend = (text: string) => { setComposerValue(''); sendMessage(text); };

  return (
    <div style={{ display: 'flex', height: '100%', overflow: 'hidden', background: 'var(--bg-primary)' }}>
      {/* Left: chat */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
        {/* Header */}
        {hasMessages && (
          <div style={{
            padding: '12px 20px', borderBottom: '1px solid var(--border-light)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0,
          }}>
            <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-primary)' }}>
              {currentConversationId ? 'Conversation' : 'New Chat'}
            </span>
            {hasCode && !codePanelOpen && (
              <button
                onClick={() => setCodePanelOpen(true)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 5, fontSize: 12,
                  padding: '5px 10px', borderRadius: 'var(--radius-sm)',
                  background: 'rgba(10,132,255,0.1)', color: 'var(--accent)',
                  border: '1px solid rgba(10,132,255,0.2)', cursor: 'pointer',
                }}
              >
                <Code2 size={13} />
                {codeBlocks.length} code block{codeBlocks.length !== 1 ? 's' : ''}
              </button>
            )}
          </div>
        )}

        {hasMessages ? <MessageList messages={messages} /> : <EmptyState onSuggestion={handleSuggestion} />}

        {error && (
          <div style={{
            margin: '0 20px 8px', padding: '10px 14px',
            background: '#ff3b3012', border: '1px solid #ff3b3030',
            borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', gap: 8,
            fontSize: 13, color: 'var(--error)',
          }}>
            <AlertCircle size={15} /> {error}
          </div>
        )}

        <Composer
          onSend={handleSend}
          isStreaming={isStreaming}
          onStop={stopStreaming}
          initialValue={composerValue}
          onValueChange={setComposerValue}
          webSearchEnabled={webSearchEnabled}
          onWebSearchToggle={() => setWebSearchEnabled(v => !v)}
        />
      </div>

      {/* Right: code panel */}
      {codePanelOpen && hasCode && (
        <CodePanel
          blocks={codeBlocks}
          activeIndex={Math.min(codeIndex, codeBlocks.length - 1)}
          onChangeIndex={setCodeIndex}
          onClose={() => setCodePanelOpen(false)}
        />
      )}
    </div>
  );
};
