import { create } from 'zustand';
import type { Conversation } from '../lib/types';

export type AppSection = 'chat' | 'projects' | 'agents' | 'tasks' | 'models' | 'settings' | 'workspace' | 'usage' | 'mcp';

interface AppStore {
  currentConversationId: string | null;
  conversations: Conversation[];
  selectedModel: string | null;
  sidebarCollapsed: boolean;
  theme: 'light' | 'dark';
  activeSection: AppSection;

  setCurrentConversation: (id: string | null) => void;
  setSelectedModel: (model: string) => void;
  toggleSidebar: () => void;
  addConversation: (conv: Conversation) => void;
  updateConversation: (conv: Conversation) => void;
  setConversations: (convs: Conversation[]) => void;
  toggleTheme: () => void;
  setActiveSection: (s: AppSection) => void;
}

const prefersDark =
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-color-scheme: dark)').matches;

export const useAppStore = create<AppStore>((set) => ({
  currentConversationId: null,
  conversations: [],
  selectedModel: null,
  sidebarCollapsed: false,
  theme: prefersDark ? 'dark' : 'light',
  activeSection: 'chat',

  setCurrentConversation: (id) =>
    set({ currentConversationId: id, activeSection: 'chat' }),
  setSelectedModel: (model) => set({ selectedModel: model }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  addConversation: (conv) =>
    set((s) => ({ conversations: [conv, ...s.conversations] })),
  updateConversation: (conv) =>
    set((s) => ({
      conversations: s.conversations.map((c) => (c.id === conv.id ? conv : c)),
    })),
  setConversations: (convs) => set({ conversations: convs }),
  toggleTheme: () =>
    set((s) => ({ theme: s.theme === 'light' ? 'dark' : 'light' })),
  setActiveSection: (activeSection) => set({ activeSection }),
}));
