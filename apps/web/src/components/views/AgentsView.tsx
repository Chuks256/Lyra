import React, { useState } from 'react';
import { Bot, Clock, Pencil, Check, X, Play, ChevronDown, ChevronRight } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { renameAgent, runAgent } from '../../lib/api';

interface AgentRow {
  id: string;
  config: { name: string; model: string; systemPrompt: string };
  status: string;
  createdAt: number;
  result?: string;
}

async function fetchAgents(): Promise<{ agents: AgentRow[] }> {
  const res = await fetch('/v1/agents');
  if (!res.ok) return { agents: [] };
  return res.json();
}

const statusColor: Record<string, string> = {
  running:   'var(--accent)',
  completed: 'var(--success)',
  failed:    'var(--error)',
  pending:   'var(--text-tertiary)',
  cancelled: 'var(--warning)',
};

export const AgentsView: React.FC = () => {
  const qc = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName]   = useState('');
  const [runningId, setRunningId] = useState<string | null>(null);
  const [runPrompt, setRunPrompt] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['agents'], queryFn: fetchAgents, refetchInterval: 3000,
  });
  const agents = data?.agents ?? [];

  const renameMut = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => renameAgent(id, name),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['agents'] }); setEditingId(null); },
  });

  const runMut = useMutation({
    mutationFn: ({ id, prompt }: { id: string; prompt: string }) => runAgent(id, prompt),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['agents'] }); setRunningId(null); setRunPrompt(''); },
  });

  const startEdit = (a: AgentRow) => { setEditingId(a.id); setEditName(a.config.name); };
  const submitEdit = (id: string) => { if (editName.trim()) renameMut.mutate({ id, name: editName.trim() }); };

  return (
    <div className="lyra-view">
      <div className="lyra-view-inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            Agents
          </h2>
          {isLoading && <span className="lyra-spinner lyra-spinner-sm" />}
        </div>
        <p style={{ margin: '0 0 24px', fontSize: 13, color: 'var(--text-secondary)' }}>
          Agents are auto-spawned for complex tasks. You can rename them and run them again.
        </p>

        {agents.length === 0 && !isLoading && (
          <div style={{ padding: '56px 24px', textAlign: 'center', border: '1px dashed var(--border)', borderRadius: 'var(--radius-lg)' }}>
            <Bot size={36} style={{ opacity: 0.2, display: 'block', margin: '0 auto 12px' }} />
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)' }}>No agents yet</p>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-tertiary)' }}>
              Agents appear automatically when you send a complex prompt.
            </p>
          </div>
        )}

        <div className="lyra-card-grid">
          {agents.map((a, i) => {
            const expanded = expandedId === a.id;
            const color = statusColor[a.status] ?? 'var(--text-tertiary)';
            const isRunningAgent = runningId === a.id;

            return (
              <div key={a.id} style={{
                background: 'var(--bg-secondary)', border: '1px solid var(--border-light)',
                borderRadius: 'var(--radius-md)', overflow: 'hidden',
                animation: `lyra-pop-in 0.3s cubic-bezier(0.34,1.56,0.64,1) ${i * 0.05}s both`,
              }}>
                {/* Main row */}
                <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
                  {/* Status dot */}
                  <span style={{
                    width: 8, height: 8, borderRadius: '50%', flexShrink: 0, background: color,
                    animation: a.status === 'running' ? 'lyra-ring-pulse 1.5s ease-out infinite' : undefined,
                  }} />

                  {/* Name — editable */}
                  {editingId === a.id ? (
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input
                        autoFocus value={editName} onChange={e => setEditName(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') submitEdit(a.id); if (e.key === 'Escape') setEditingId(null); }}
                        style={{
                          flex: 1, padding: '4px 8px', fontSize: 13, borderRadius: 'var(--radius-sm)',
                          background: 'var(--bg-primary)', border: '1px solid var(--accent)',
                          color: 'var(--text-primary)', outline: 'none',
                        }}
                      />
                      <button onClick={() => submitEdit(a.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--success)', display: 'flex' }}>
                        <Check size={14} />
                      </button>
                      <button onClick={() => setEditingId(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex' }}>
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-primary)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {a.config.name}
                    </span>
                  )}

                  {/* Status badge */}
                  <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 20, fontWeight: 500, flexShrink: 0, background: color + '1a', color }}>
                    {a.status}
                  </span>

                  {/* Actions */}
                  {editingId !== a.id && (
                    <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                      <button
                        onClick={() => startEdit(a)}
                        title="Rename agent"
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex', padding: 5, borderRadius: 'var(--radius-sm)' }}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={() => { setRunningId(isRunningAgent ? null : a.id); setRunPrompt(''); }}
                        title="Run this agent"
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: isRunningAgent ? 'var(--accent)' : 'var(--text-tertiary)', display: 'flex', padding: 5, borderRadius: 'var(--radius-sm)' }}
                      >
                        <Play size={13} />
                      </button>
                      <button
                        onClick={() => setExpandedId(expanded ? null : a.id)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex', padding: 5, borderRadius: 'var(--radius-sm)' }}
                      >
                        {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      </button>
                    </div>
                  )}
                </div>

                {/* Meta row */}
                <div style={{ padding: '0 14px 10px', fontSize: 12, color: 'var(--text-tertiary)', display: 'flex', gap: 14 }}>
                  <span>Model: {a.config.model}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Clock size={11} />
                    {new Date(a.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>

                {/* Run form */}
                {isRunningAgent && (
                  <div style={{ borderTop: '1px solid var(--border-light)', padding: '12px 14px', background: 'var(--bg-primary)' }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                      Call Agent — {a.config.name}
                    </div>
                    <textarea
                      autoFocus value={runPrompt} onChange={e => setRunPrompt(e.target.value)}
                      placeholder="Enter a prompt for this agent…"
                      rows={3}
                      style={{
                        width: '100%', padding: '8px 10px', fontSize: 13, borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-secondary)', border: '1px solid var(--border)',
                        color: 'var(--text-primary)', outline: 'none', resize: 'none', boxSizing: 'border-box',
                      }}
                    />
                    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                      <button
                        onClick={() => runMut.mutate({ id: a.id, prompt: runPrompt })}
                        disabled={!runPrompt.trim() || runMut.isPending}
                        style={{
                          padding: '7px 16px', borderRadius: 'var(--radius-sm)', fontSize: 13, fontWeight: 500,
                          background: 'var(--accent)', color: 'white', border: 'none',
                          cursor: runPrompt.trim() ? 'pointer' : 'default', opacity: !runPrompt.trim() ? 0.5 : 1,
                        }}
                      >
                        {runMut.isPending ? 'Running…' : 'Run'}
                      </button>
                      <button onClick={() => setRunningId(null)} style={{ padding: '7px 14px', borderRadius: 'var(--radius-sm)', fontSize: 13, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Expanded detail */}
                {expanded && !isRunningAgent && (
                  <div style={{ borderTop: '1px solid var(--border-light)', padding: '12px 14px', background: 'var(--bg-primary)' }}>
                    {a.config.systemPrompt && (
                      <div style={{ marginBottom: 10 }}>
                        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>System Prompt</div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, whiteSpace: 'pre-wrap', maxHeight: 100, overflowY: 'auto' }}>
                          {a.config.systemPrompt}
                        </div>
                      </div>
                    )}
                    {a.result && (
                      <div>
                        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>Last Result</div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, whiteSpace: 'pre-wrap', maxHeight: 120, overflowY: 'auto' }}>
                          {a.result}
                        </div>
                      </div>
                    )}
                    <div style={{ marginTop: 8, fontSize: 11, color: 'var(--text-tertiary)' }}>
                      <code>{a.id}</code>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
