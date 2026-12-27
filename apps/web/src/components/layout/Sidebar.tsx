import React from 'react';
import {
  PlusCircle, FolderOpen, Bot, Activity, Cpu, Settings,
  MessageCircle, PanelLeftClose, PanelLeftOpen, Sun, Moon,
  FolderCode, BarChart2, Trash2, Server,
} from 'lucide-react';
import { useAppStore, type AppSection } from '../../store/app-store';
import { LyraLogo } from '../shared/Mascot';
import type { Conversation } from '../../lib/types';
import { deleteConversation } from '../../lib/api';

interface NavItemProps {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick?: () => void;
  badge?: number;
  collapsed?: boolean;
}

const NavItem: React.FC<NavItemProps> = ({ icon, label, active, onClick, badge, collapsed }) => {
  const [hov, setHov] = React.useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      title={collapsed ? label : undefined}
      style={{
        display: 'flex', alignItems: 'center', gap: 8,
        width: '100%', padding: '7px 10px',
        borderRadius: 'var(--radius-sm)',
        fontSize: 13,
        fontWeight: active ? 500 : 400,
        color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
        background: active ? 'var(--bg-active)' : hov ? 'var(--bg-hover)' : 'transparent',
        border: 'none', cursor: 'pointer',
        transition: 'background 0.12s ease, color 0.12s ease',
        textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden',
      }}
    >
      <span style={{ flexShrink: 0, opacity: active ? 1 : 0.65 }}>{icon}</span>
      <span style={{
        overflow: 'hidden', textOverflow: 'ellipsis', flex: 1,
        opacity: collapsed ? 0 : 1,
        transition: 'opacity 0.15s ease',
      }}>
        {label}
      </span>
      {!collapsed && badge !== undefined && badge > 0 && (
        <span style={{
          background: 'var(--accent)', color: 'white', borderRadius: 20,
          padding: '1px 6px', fontSize: 10, fontWeight: 600,
        }}>
          {badge}
        </span>
      )}
    </button>
  );
};

const ConversationItem: React.FC<{
  conv: Conversation; active?: boolean;
  onClick: () => void; onDelete: () => void;
}> = ({ conv, active, onClick, onDelete }) => {
  const [hov, setHov] = React.useState(false);
  return (
    <div
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{ position: 'relative', display: 'flex', alignItems: 'center' }}
    >
      <button
        onClick={onClick}
        style={{
          display: 'flex', alignItems: 'center', gap: 7, flex: 1,
          padding: '5px 10px', paddingRight: hov ? 28 : 10,
          borderRadius: 'var(--radius-sm)', fontSize: 12,
          color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
          background: active ? 'var(--bg-active)' : hov ? 'var(--bg-hover)' : 'transparent',
          border: 'none', cursor: 'pointer', textAlign: 'left',
          transition: 'background 0.12s ease', whiteSpace: 'nowrap', overflow: 'hidden',
        }}
      >
        <MessageCircle size={12} style={{ flexShrink: 0, opacity: 0.5 }} />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {conv.title ?? 'New conversation'}
        </span>
      </button>
      {hov && (
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          title="Delete conversation"
          style={{
            position: 'absolute', right: 4,
            padding: 3, borderRadius: 'var(--radius-sm)',
            color: 'var(--text-tertiary)', cursor: 'pointer',
            display: 'flex', border: 'none', background: 'transparent',
            opacity: 0.7,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.7')}
        >
          <Trash2 size={11} />
        </button>
      )}
    </div>
  );
};

function groupByDate(convs: Conversation[]): { label: string; items: Conversation[] }[] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterday = today - 86400000;
  const sevenDays = today - 6 * 86400000;
  const thirtyDays = today - 29 * 86400000;

  const groups: Record<string, Conversation[]> = {
    Today: [], Yesterday: [], 'Last 7 days': [], 'Last 30 days': [], Older: [],
  };

  for (const c of convs) {
    const t = new Date(c.updatedAt ?? c.createdAt).getTime();
    if (t >= today) groups['Today'].push(c);
    else if (t >= yesterday) groups['Yesterday'].push(c);
    else if (t >= sevenDays) groups['Last 7 days'].push(c);
    else if (t >= thirtyDays) groups['Last 30 days'].push(c);
    else groups['Older'].push(c);
  }

  return Object.entries(groups)
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }));
}

export const Sidebar: React.FC = () => {
  const {
    sidebarCollapsed, toggleSidebar, conversations,
    currentConversationId, setCurrentConversation,
    activeSection, setActiveSection, theme, toggleTheme,
    setConversations,
  } = useAppStore();

  const c = sidebarCollapsed;
  const startNew = () => { setCurrentConversation(null); setActiveSection('chat'); };

  const handleDelete = async (id: string) => {
    try {
      await deleteConversation(id);
    } catch { /* ignore if not on backend */ }
    if (currentConversationId === id) setCurrentConversation(null);
    setConversations(conversations.filter(cv => cv.id !== id));
  };

  const navItems: { icon: React.ReactNode; label: string; section: AppSection }[] = [
    { icon: <FolderOpen size={15} />,  label: 'Projects',      section: 'projects'  },
    { icon: <Bot size={15} />,         label: 'Agents',        section: 'agents'    },
    { icon: <Server size={15} />,      label: 'MCP',           section: 'mcp'       },
    { icon: <Activity size={15} />,    label: 'Running Tasks', section: 'tasks'     },
    { icon: <Cpu size={15} />,         label: 'Models',        section: 'models'    },
    { icon: <FolderCode size={15} />,  label: 'Workspace',     section: 'workspace' },
    { icon: <BarChart2 size={15} />,   label: 'Usage',         section: 'usage'     },
  ];

  return (
    <div style={{
      width: c ? 44 : 'var(--sidebar-expanded-width, 220px)',
      borderRight: '1px solid var(--border-light)',
      display: 'flex', flexDirection: 'column',
      background: 'var(--sidebar-bg)', flexShrink: 0,
      overflow: 'hidden',
      transition: 'width 0.28s cubic-bezier(0.4, 0, 0.2, 1)',
    }}>

      {/* Logo row */}
      <div style={{
        display: 'flex', alignItems: 'center',
        justifyContent: c ? 'center' : 'space-between',
        padding: c ? '14px 0 10px' : '14px 12px 10px',
        borderBottom: '1px solid var(--border-light)',
        flexShrink: 0,
        transition: 'padding 0.28s ease',
      }}>
        {c ? (
          <button onClick={toggleSidebar} title="Expand sidebar" style={{
            padding: 6, borderRadius: 'var(--radius-sm)',
            color: 'var(--text-secondary)', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: 'none', background: 'transparent',
          }}>
            <PanelLeftOpen size={16} />
          </button>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <LyraLogo size={28} animate />
              <span style={{
                fontSize: 15, fontWeight: 600, color: 'var(--text-primary)',
                letterSpacing: '-0.01em', whiteSpace: 'nowrap',
                opacity: c ? 0 : 1, transition: 'opacity 0.2s ease',
              }}>
                Lyra
              </span>
            </div>
            <div style={{ display: 'flex', gap: 2 }}>
              <button onClick={toggleTheme} title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
                style={{ padding: 5, borderRadius: 'var(--radius-sm)', color: 'var(--text-tertiary)', cursor: 'pointer', display: 'flex', border: 'none', background: 'transparent' }}>
                {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              </button>
              <button onClick={toggleSidebar} title="Collapse sidebar"
                style={{ padding: 5, borderRadius: 'var(--radius-sm)', color: 'var(--text-tertiary)', cursor: 'pointer', display: 'flex', border: 'none', background: 'transparent' }}>
                <PanelLeftClose size={15} />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Nav */}
      <div style={{ padding: '10px 6px 0', flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
        <NavItem icon={<PlusCircle size={15} />} label="New Chat" collapsed={c}
          onClick={startNew}
          active={activeSection === 'chat' && !currentConversationId}
        />

        {!c && conversations.length > 0 && (
          <div style={{ marginTop: 12 }}>
            {groupByDate(conversations).map(({ label, items }) => (
              <div key={label} style={{ marginBottom: 8 }}>
                <div style={{
                  fontSize: 10, fontWeight: 600, color: 'var(--text-tertiary)',
                  textTransform: 'uppercase', letterSpacing: '0.07em',
                  padding: '0 10px', marginBottom: 2,
                }}>
                  {label}
                </div>
                {items.map((cv) => (
                  <ConversationItem
                    key={cv.id} conv={cv}
                    active={cv.id === currentConversationId && activeSection === 'chat'}
                    onClick={() => { setCurrentConversation(cv.id); setActiveSection('chat'); }}
                    onDelete={() => handleDelete(cv.id)}
                  />
                ))}
              </div>
            ))}
          </div>
        )}

        <div style={{ marginTop: 16, borderTop: '1px solid var(--border-light)', paddingTop: 10 }}>
          {navItems.map(({ icon, label, section }) => (
            <NavItem key={section} icon={icon} label={label} collapsed={c}
              active={activeSection === section}
              onClick={() => setActiveSection(section)}
            />
          ))}
        </div>
      </div>

      {/* Bottom */}
      <div style={{ borderTop: '1px solid var(--border-light)', padding: '8px 6px' }}>
        <NavItem icon={<Settings size={15} />} label="Settings" collapsed={c}
          active={activeSection === 'settings'}
          onClick={() => setActiveSection('settings')}
        />
      </div>
    </div>
  );
};
