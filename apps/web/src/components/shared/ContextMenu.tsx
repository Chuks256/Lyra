import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  RefreshCw, PlusCircle, Sun, Moon, Settings,
  FolderOpen, Activity, Bot, Cpu, BarChart2, FolderCode,
} from 'lucide-react';
import { useAppStore } from '../../store/app-store';

export interface ContextMenuState {
  x: number;
  y: number;
}

interface Props {
  menu: ContextMenuState | null;
  onClose: () => void;
}

export const ContextMenu: React.FC<Props> = ({ menu, onClose }) => {
  const { theme, toggleTheme, setActiveSection, setCurrentConversation } = useAppStore();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const handler = (e: MouseEvent | KeyboardEvent) => {
      if ('key' in e) { if (e.key === 'Escape') onClose(); return; }
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', handler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', handler);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  // Keep menu inside viewport
  const W = window.innerWidth, H = window.innerHeight;
  const menuW = 200, menuH = 320;
  const x = menu.x + menuW > W ? W - menuW - 8 : menu.x;
  const y = menu.y + menuH > H ? H - menuH - 8 : menu.y;

  const item = (
    icon: React.ReactNode,
    label: string,
    action: () => void,
    danger = false,
  ) => (
    <button
      key={label}
      onClick={() => { action(); onClose(); }}
      style={{
        display: 'flex', alignItems: 'center', gap: 9, width: '100%',
        padding: '7px 12px', fontSize: 13, textAlign: 'left',
        color: danger ? 'var(--error)' : 'var(--text-primary)',
        background: 'none', border: 'none', cursor: 'pointer',
        borderRadius: 'var(--radius-sm)',
        transition: 'background 0.1s',
      }}
      onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-hover)')}
      onMouseLeave={e => (e.currentTarget.style.background = 'none')}
    >
      <span style={{ opacity: 0.6, display: 'flex' }}>{icon}</span>
      {label}
    </button>
  );

  const divider = (key: string) => (
    <div key={key} style={{ height: 1, background: 'var(--border-light)', margin: '4px 8px' }} />
  );

  return createPortal(
    <div
      ref={ref}
      style={{
        position: 'fixed', top: y, left: x,
        width: menuW,
        background: 'var(--bg-primary)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--shadow-lg)',
        zIndex: 99999,
        padding: '4px',
        animation: 'lyra-modal-in 0.14s cubic-bezier(0.25, 0.46, 0.45, 0.94) both',
      }}
    >
      {item(<PlusCircle size={14} />, 'New Chat', () => {
        setCurrentConversation(null);
        setActiveSection('chat');
      })}

      {divider('d1')}

      {item(<RefreshCw size={14} />, 'Refresh', () => {
        const overlay = document.getElementById('lyra-reload-overlay');
        if (overlay) {
          overlay.classList.add('active');
          setTimeout(() => window.location.reload(), 320);
        } else {
          window.location.reload();
        }
      })}

      {divider('d2')}

      {item(<FolderOpen size={14} />, 'Projects', () => setActiveSection('projects'))}
      {item(<Bot size={14} />, 'Agents', () => setActiveSection('agents'))}
      {item(<Activity size={14} />, 'Running Tasks', () => setActiveSection('tasks'))}
      {item(<Cpu size={14} />, 'Models', () => setActiveSection('models'))}
      {item(<FolderCode size={14} />, 'Workspace', () => setActiveSection('workspace'))}
      {item(<BarChart2 size={14} />, 'Usage', () => setActiveSection('usage'))}

      {divider('d3')}

      {item(<Settings size={14} />, 'Settings', () => setActiveSection('settings'))}
      {item(
        theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />,
        theme === 'dark' ? 'Light Mode' : 'Dark Mode',
        toggleTheme,
      )}
    </div>,
    document.body,
  );
};
