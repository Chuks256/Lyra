import type { Conversation, Message } from './types';

function ts(val: unknown): string {
  if (typeof val === 'number') return new Date(val).toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizeMessage(raw: any): Message {
  return {
    id: raw.id ?? String(Math.random()),
    role: raw.role,
    content: raw.content ?? '',
    createdAt: raw.createdAt ?? ts(raw.timestamp),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizeConversation(raw: any): Conversation {
  return {
    id: raw.id,
    title: raw.title ?? undefined,
    model: raw.model ?? undefined,
    createdAt: ts(raw.createdAt),
    updatedAt: ts(raw.updatedAt),
    messages: Array.isArray(raw.messages) ? raw.messages.map(normalizeMessage) : [],
  };
}
