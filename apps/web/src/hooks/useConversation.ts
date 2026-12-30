import { useState, useCallback, useRef, useEffect } from 'react';
import { createConversation, sendMessage, getConversation, patchConversation } from '../lib/api';
import { useAppStore } from '../store/app-store';
import { normalizeConversation } from '../lib/normalize';
import type { Message, Conversation } from '../lib/types';

function generateId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function useConversation() {
  const {
    currentConversationId,
    conversations,
    setCurrentConversation,
    addConversation,
    updateConversation,
    selectedModel,
  } = useAppStore();

  const [localMessages, setLocalMessages] = useState<Message[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [webSearchEnabled, setWebSearchEnabled] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const currentConversation = conversations.find(c => c.id === currentConversationId);
  const messages = currentConversation?.messages ?? localMessages;

  // When the user picks a different model while in an existing conversation, update it on the backend
  useEffect(() => {
    if (!currentConversationId || !selectedModel) return;
    const conv = conversations.find(c => c.id === currentConversationId);
    if (!conv || conv.model === selectedModel) return;
    patchConversation(currentConversationId, { model: selectedModel })
      .then(updated => updateConversation({ ...conv, model: updated.model }))
      .catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedModel, currentConversationId]);

  // Load full conversation (with messages) from backend when switching to an existing one
  useEffect(() => {
    if (!currentConversationId) {
      setLocalMessages([]);
      return;
    }
    const existing = conversations.find(c => c.id === currentConversationId);
    // If messages are already loaded, skip
    if (existing && existing.messages.length > 0) return;

    setIsLoadingHistory(true);
    getConversation(currentConversationId)
      .then(raw => {
        const normalized = normalizeConversation(raw);
        updateConversation(normalized);
      })
      .catch(() => {/* conversation may not exist on backend yet */})
      .finally(() => setIsLoadingHistory(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentConversationId]);

  const sendMsg = useCallback(
    async (content: string) => {
      setError(null);

      const userMsg: Message = {
        id: generateId(),
        role: 'user',
        content,
        createdAt: new Date().toISOString(),
      };

      const assistantMsgId = generateId();
      const assistantMsg: Message = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        createdAt: new Date().toISOString(),
        streaming: true,
      };

      let conversationId = currentConversationId;
      let conversation: Conversation;

      try {
        if (!conversationId) {
          conversation = await createConversation(selectedModel ?? 'mock/fast', content.slice(0, 60));
          conversationId = conversation.id;
          const withUser: Conversation = {
            ...normalizeConversation(conversation),
            title: content.slice(0, 60),
            messages: [userMsg, assistantMsg],
          };
          addConversation(withUser);
          setCurrentConversation(conversationId);
        } else {
          const existing = conversations.find(c => c.id === conversationId)!;
          updateConversation({
            ...existing,
            messages: [...existing.messages, userMsg, assistantMsg],
          });
        }

        setIsStreaming(true);
        abortControllerRef.current = new AbortController();

        const response = await sendMessage(conversationId, content, true, abortControllerRef.current.signal, webSearchEnabled);
        const reader = response.body!.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6).trim();
              if (data === '[DONE]') {
                const finalConv = useAppStore.getState().conversations.find(c => c.id === conversationId);
                if (finalConv) {
                  updateConversation({
                    ...finalConv,
                    messages: finalConv.messages.map(m =>
                      m.id === assistantMsgId ? { ...m, content: accumulated, streaming: false } : m
                    ),
                  });
                }
                break;
              }
              try {
                const parsed = JSON.parse(data);
                const delta = parsed.choices?.[0]?.delta?.content ?? parsed.delta;
                const streamError = parsed.error;
                if (streamError) {
                  const errText = `⚠️ Model error: ${streamError}`;
                  const conv = useAppStore.getState().conversations.find(c => c.id === conversationId);
                  if (conv) {
                    updateConversation({
                      ...conv,
                      messages: conv.messages.map(m =>
                        m.id === assistantMsgId ? { ...m, content: errText, streaming: false, isError: true } : m
                      ),
                    });
                  }
                  return;
                }
                if (delta) {
                  accumulated += delta;
                  const conv = useAppStore.getState().conversations.find(c => c.id === conversationId);
                  if (conv) {
                    updateConversation({
                      ...conv,
                      messages: conv.messages.map(m =>
                        m.id === assistantMsgId ? { ...m, content: accumulated } : m
                      ),
                    });
                  }
                }
              } catch { /* ignore parse errors */ }
            }
          }
        }

        // Ensure streaming flag is cleared
        const finalConv = useAppStore.getState().conversations.find(c => c.id === conversationId);
        if (finalConv) {
          updateConversation({
            ...finalConv,
            messages: finalConv.messages.map(m =>
              m.id === assistantMsgId ? { ...m, streaming: false } : m
            ),
          });
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        const errText = `⚠️ Model error: ${err instanceof Error ? err.message : String(err)}`;
        if (conversationId) {
          const conv = useAppStore.getState().conversations.find(c => c.id === conversationId);
          if (conv) {
            updateConversation({
              ...conv,
              messages: conv.messages.map(m =>
                m.id === assistantMsgId
                  ? { ...m, content: errText, streaming: false, isError: true }
                  : m
              ),
            });
          }
        }
      } finally {
        setIsStreaming(false);
        abortControllerRef.current = null;
      }
    },
    [currentConversationId, conversations, setCurrentConversation, addConversation, updateConversation, selectedModel]
  );

  const stopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const startNewConversation = useCallback(() => {
    setCurrentConversation(null);
    setLocalMessages([]);
    setError(null);
  }, [setCurrentConversation]);

  return {
    messages,
    isStreaming,
    isLoadingHistory,
    error,
    webSearchEnabled,
    setWebSearchEnabled,
    sendMessage: sendMsg,
    stopStreaming,
    startNewConversation,
  };
}
