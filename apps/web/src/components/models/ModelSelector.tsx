import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Cpu, Check, RefreshCw } from 'lucide-react';
import { useModels } from '../../hooks/useModels';
import type { ModelInfo } from '../../lib/types';

function runtimeLabel(r: string) {
  const map: Record<string, string> = {
    ollama: 'Ollama', llamacpp: 'llama.cpp',
    'openai-compat': 'LM Studio', mock: 'Mock',
  };
  return map[r] ?? r;
}

function formatSize(bytes?: number): string {
  if (!bytes) return '';
  const gb = bytes / 1e9;
  return gb >= 1 ? `${gb.toFixed(1)}B` : `${(bytes / 1e6).toFixed(0)}M`;
}

export const ModelSelector: React.FC = () => {
  const { models, selectedModel, setSelectedModel, refetch } = useModels();
  const [refreshing, setRefreshing] = useState(false);
  const [open, setOpen] = useState(false);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0, width: 240 });
  const btnRef = useRef<HTMLButtonElement>(null);

  const current = models.find((m) => m.id === selectedModel);

  const groups = models.reduce<Record<string, ModelInfo[]>>((acc, m) => {
    if (!acc[m.runtime]) acc[m.runtime] = [];
    acc[m.runtime].push(m);
    return acc;
  }, {});

  // Calculate dropdown position from button's bounding rect
  const openDropdown = () => {
    if (btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setDropdownPos({
        top: rect.top - 8,
        left: rect.left,
        width: Math.max(rect.width, 260),
      });
    }
    setOpen(true);
    // Trigger a fresh scan every time the dropdown is opened
    setRefreshing(true);
    fetch('/v1/models/refresh').then(() => refetch()).finally(() => setRefreshing(false));
  };

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if ('key' in e) {
        if (e.key === 'Escape') setOpen(false);
      } else {
        if (btnRef.current && !btnRef.current.contains(e.target as Node)) {
          setOpen(false);
        }
      }
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const dropdown = open && (
    <div
      data-dropdown
      onMouseDown={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        bottom: `calc(100vh - ${dropdownPos.top}px)`,
        left: dropdownPos.left,
        minWidth: dropdownPos.width,
        maxHeight: 320,
        overflowY: 'auto',
        background: 'var(--bg-primary)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--shadow-lg)',
        zIndex: 9999,
        animation: 'lyra-modal-in 0.18s cubic-bezier(0.25, 0.46, 0.45, 0.94) both',
      }}
    >
      {/* Toolbar row */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '8px 12px 4px', borderBottom: '1px solid var(--border-light)',
      }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
          Models
        </span>
        <button
          onClick={async () => {
            setRefreshing(true);
            try {
              await fetch('/v1/models/refresh');
              await refetch();
            } finally {
              setRefreshing(false);
            }
          }}
          title="Refresh models"
          style={{
            display: 'flex', alignItems: 'center', gap: 4,
            padding: '3px 7px', borderRadius: 'var(--radius-sm)',
            fontSize: 11, color: 'var(--text-secondary)',
            background: 'var(--bg-hover)', border: '1px solid var(--border-light)',
            cursor: 'pointer',
          }}
        >
          <RefreshCw size={11} style={{ animation: refreshing ? 'lyra-spin 0.72s linear infinite' : 'none' }} />
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {models.length === 0 ? (
        <div style={{ padding: '16px', color: 'var(--text-tertiary)', fontSize: 13 }}>
          {refreshing ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', padding: '8px 0' }}>
              <RefreshCw size={13} style={{ animation: 'lyra-spin 0.72s linear infinite' }} />
              <span>Scanning for models…</span>
            </div>
          ) : (
            <>
              <div style={{ fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 8 }}>No models found</div>
              <div style={{ fontSize: 12, lineHeight: 1.6, marginBottom: 12 }}>
                Make sure Ollama is running and you have pulled a model:
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {[
                  'ollama serve',
                  'ollama pull llama3.2',
                ].map(cmd => (
                  <code key={cmd} style={{
                    display: 'block', background: 'var(--bg-hover)',
                    border: '1px solid var(--border-light)',
                    borderRadius: 6, padding: '5px 9px',
                    fontSize: 11, fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace",
                    color: 'var(--text-secondary)',
                  }}>{cmd}</code>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        Object.entries(groups).map(([runtime, groupModels]) => (
          <div key={runtime}>
            <div style={{
              padding: '10px 12px 4px',
              fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)',
              textTransform: 'uppercase', letterSpacing: '0.06em',
            }}>
              {runtimeLabel(runtime)}
            </div>
            {groupModels.map((m) => {
              const isSelected = m.id === selectedModel;
              return (
                <button
                  key={m.id}
                  onClick={() => { setSelectedModel(m.id); setOpen(false); }}
                  disabled={!m.available}
                  style={{
                    display: 'flex', alignItems: 'center', width: '100%',
                    padding: '8px 12px', fontSize: 13, gap: 10,
                    color: m.available ? 'var(--text-primary)' : 'var(--text-tertiary)',
                    background: isSelected ? 'var(--bg-active)' : 'transparent',
                    cursor: m.available ? 'pointer' : 'default',
                    transition: 'background 0.1s',
                    textAlign: 'left',
                  }}
                  onMouseEnter={(e) => {
                    if (m.available && !isSelected)
                      (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-hover)';
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected)
                      (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
                  }}
                >
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {m.name}
                  </span>

                  <span style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                    {m.size && (
                      <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                        {formatSize(m.size)}
                      </span>
                    )}
                    <span style={{
                      fontSize: 10, fontWeight: 600, letterSpacing: '0.04em',
                      color: 'var(--text-tertiary)',
                      background: 'var(--bg-hover)',
                      border: '1px solid var(--border-light)',
                      borderRadius: 4, padding: '1px 5px',
                    }}>
                      {runtimeLabel(m.runtime)}
                    </span>
                  </span>

                  {isSelected && <Check size={13} color="var(--accent)" strokeWidth={2.5} />}
                </button>
              );
            })}
          </div>
        ))
      )}
    </div>
  );

  return (
    <>
      <button
        ref={btnRef}
        onClick={open ? () => setOpen(false) : openDropdown}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 5,
          padding: '4px 8px', borderRadius: 'var(--radius-sm)',
          fontSize: 12, fontWeight: 500,
          color: 'var(--text-secondary)',
          background: open ? 'var(--bg-active)' : 'transparent',
          border: '1px solid transparent',
          cursor: 'pointer',
          transition: 'background 0.12s, border-color 0.12s',
          maxWidth: 180,
        }}
        onMouseEnter={(e) => {
          if (!open) (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-hover)';
          (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-light)';
        }}
        onMouseLeave={(e) => {
          if (!open) (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
          (e.currentTarget as HTMLButtonElement).style.borderColor = 'transparent';
        }}
      >
        <Cpu size={12} style={{ flexShrink: 0 }} />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {current?.name ?? 'Select model'}
        </span>
        <ChevronDown
          size={11}
          style={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}
        />
      </button>

      {typeof document !== 'undefined' && createPortal(dropdown, document.body)}
    </>
  );
};
