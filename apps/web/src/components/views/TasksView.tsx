import React, { useState } from 'react';
import { Activity, ChevronDown, ChevronRight, XCircle } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { cancelTask } from '../../lib/api';

interface TaskRow {
  id: string;
  prompt: string;
  status: string;
  agents: string[];
  createdAt: number;
}

async function fetchTasks(): Promise<{ tasks: TaskRow[] }> {
  const res = await fetch('/v1/tasks');
  if (!res.ok) return { tasks: [] };
  return res.json();
}

const statusColor: Record<string, string> = {
  running:   'var(--accent)',
  planning:  'var(--warning)',
  completed: 'var(--success)',
  failed:    'var(--error)',
  pending:   'var(--text-tertiary)',
  cancelled: 'var(--text-tertiary)',
};

export const TasksView: React.FC = () => {
  const qc = useQueryClient();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['tasks'],
    queryFn: fetchTasks,
    refetchInterval: 2000,
  });

  const cancelMut = useMutation({
    mutationFn: cancelTask,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
  });

  const tasks = data?.tasks ?? [];
  const active = tasks.filter(t => t.status === 'running' || t.status === 'planning');
  const isActive = (t: TaskRow) => t.status === 'running' || t.status === 'planning';

  return (
    <div className="lyra-view">
      <div className="lyra-view-inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            Running Tasks
          </h2>
          {active.length > 0 && (
            <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 20, background: 'var(--accent)', color: 'white' }}>
              {active.length} active
            </span>
          )}
          {isLoading && <span className="lyra-spinner lyra-spinner-sm" />}
        </div>
        <p style={{ margin: '0 0 24px', fontSize: 13, color: 'var(--text-secondary)' }}>
          Agent tasks spawned in this session
        </p>

        {tasks.length === 0 && !isLoading && (
          <div style={{ padding: '56px 24px', textAlign: 'center', border: '1px dashed var(--border)', borderRadius: 'var(--radius-lg)' }}>
            <Activity size={36} style={{ opacity: 0.2, display: 'block', margin: '0 auto 12px' }} />
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)' }}>No tasks yet</p>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-tertiary)' }}>
              Lyra spawns tasks automatically when handling complex requests.
            </p>
          </div>
        )}

        <div className="lyra-card-grid">
          {tasks.map((t, i) => {
            const expanded = expandedId === t.id;
            const color = statusColor[t.status] ?? 'var(--text-tertiary)';
            return (
              <div key={t.id} style={{
                background: 'var(--bg-secondary)', border: '1px solid var(--border-light)',
                borderRadius: 'var(--radius-md)', overflow: 'hidden',
                animation: `lyra-fade-up 0.25s ease ${i * 0.04}s both`,
              }}>
                <div
                  onClick={() => setExpandedId(expanded ? null : t.id)}
                  style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
                >
                  <span style={{
                    width: 8, height: 8, borderRadius: '50%', flexShrink: 0, background: color,
                    animation: isActive(t) ? 'lyra-ring-pulse 1.5s ease-out infinite' : undefined,
                  }} />
                  <span style={{ color: 'var(--text-tertiary)', display: 'flex', flexShrink: 0 }}>
                    {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {t.prompt}
                    </div>
                    <div style={{ marginTop: 3, fontSize: 11, color: 'var(--text-tertiary)', display: 'flex', gap: 10 }}>
                      <span>{t.agents.length} agent{t.agents.length !== 1 ? 's' : ''}</span>
                      <span>{new Date(t.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                  <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 20, fontWeight: 500, flexShrink: 0, background: color + '1a', color }}>
                    {t.status}
                  </span>
                  {isActive(t) && (
                    <button
                      onClick={e => { e.stopPropagation(); cancelMut.mutate(t.id); }}
                      title="Cancel task"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--error)', display: 'flex', padding: 4, borderRadius: 'var(--radius-sm)', flexShrink: 0 }}
                    >
                      <XCircle size={15} />
                    </button>
                  )}
                </div>

                {expanded && (
                  <div style={{ borderTop: '1px solid var(--border-light)', padding: '12px 14px', background: 'var(--bg-primary)' }}>
                    <div style={{ marginBottom: 10 }}>
                      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                        Full Prompt
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.6, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                        {t.prompt}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 24, fontSize: 12, color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                      <div><span style={{ color: 'var(--text-tertiary)', marginRight: 4 }}>ID</span><code style={{ fontSize: 11 }}>{t.id}</code></div>
                      <div><span style={{ color: 'var(--text-tertiary)', marginRight: 4 }}>Started</span>{new Date(t.createdAt).toLocaleString()}</div>
                      {t.agents.length > 0 && <div><span style={{ color: 'var(--text-tertiary)', marginRight: 4 }}>Agents</span>{t.agents.length}</div>}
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
