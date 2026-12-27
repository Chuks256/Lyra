import React, { useState } from 'react';
import { Server, Plus, Trash2, RefreshCw, ChevronDown, ChevronRight } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getMcpServers, addMcpServer, deleteMcpServer, testMcpServer, updateMcpServer,
  type McpServerConfig,
} from '../../lib/api';

const inputStyle: React.CSSProperties = {
  padding: '7px 10px', fontSize: 13, borderRadius: 'var(--radius-sm)',
  background: 'var(--bg-primary)', border: '1px solid var(--border)',
  color: 'var(--text-primary)', outline: 'none',
};

export const McpServersView: React.FC = () => {
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', command: '', args: '', env: '' });
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; toolCount?: number; tools?: string[]; error?: string }>>({});
  const [testing, setTesting] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['mcp-servers'], queryFn: getMcpServers, refetchInterval: 5000,
  });
  const servers = data?.servers ?? [];

  const addMut = useMutation({
    mutationFn: (p: Parameters<typeof addMcpServer>[0]) => addMcpServer(p),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['mcp-servers'] });
      setAdding(false);
      setForm({ name: '', command: '', args: '', env: '' });
    },
  });

  const deleteMut = useMutation({
    mutationFn: deleteMcpServer,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['mcp-servers'] }),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => updateMcpServer(id, { enabled }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['mcp-servers'] }),
  });

  const handleTest = async (s: McpServerConfig) => {
    setTesting(s.id);
    setExpandedId(s.id);
    try {
      const result = await testMcpServer(s.id);
      setTestResults((prev) => ({ ...prev, [s.id]: result }));
    } finally {
      setTesting(null);
    }
  };

  const handleAdd = () => {
    if (!form.name.trim() || !form.command.trim()) return;
    const args = form.args.trim() ? form.args.trim().split(/\s+/) : [];
    let env: Record<string, string> | undefined;
    if (form.env.trim()) {
      env = {};
      for (const line of form.env.trim().split('\n')) {
        const eq = line.indexOf('=');
        if (eq > 0) env[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
      }
    }
    addMut.mutate({ name: form.name.trim(), command: form.command.trim(), args, env });
  };

  return (
    <div className="lyra-view">
      <div className="lyra-view-inner">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              MCP Servers
            </h2>
            {isLoading && <span className="lyra-spinner lyra-spinner-sm" />}
          </div>
          <button
            onClick={() => setAdding((a) => !a)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '7px 14px',
              borderRadius: 'var(--radius-sm)', fontSize: 13, fontWeight: 500,
              background: adding ? 'var(--bg-tertiary)' : 'var(--accent)',
              color: adding ? 'var(--text-secondary)' : 'white',
              border: adding ? '1px solid var(--border)' : 'none', cursor: 'pointer',
            }}
          >
            <Plus size={14} />
            Add Server
          </button>
        </div>
        <p style={{ margin: '0 0 20px', fontSize: 13, color: 'var(--text-secondary)' }}>
          Connect MCP (Model Context Protocol) servers to extend agents with external tools.
        </p>

        {adding && (
          <div style={{
            padding: '16px', marginBottom: 16, borderRadius: 'var(--radius-md)',
            border: '1px solid var(--accent)', background: 'var(--bg-secondary)',
          }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 12 }}>
              New MCP Server
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8, marginBottom: 8 }}>
              <input
                placeholder="Name (e.g. Filesystem)"
                value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                style={inputStyle}
              />
              <input
                placeholder="Command (e.g. npx)"
                value={form.command} onChange={(e) => setForm((f) => ({ ...f, command: e.target.value }))}
                style={inputStyle}
              />
            </div>
            <input
              placeholder="Arguments (e.g. -y @modelcontextprotocol/server-filesystem /path)"
              value={form.args} onChange={(e) => setForm((f) => ({ ...f, args: e.target.value }))}
              style={{ ...inputStyle, width: '100%', boxSizing: 'border-box', marginBottom: 8 }}
            />
            <textarea
              placeholder={'Env vars (optional, one per line):\nAPI_KEY=abc123'}
              value={form.env} onChange={(e) => setForm((f) => ({ ...f, env: e.target.value }))}
              rows={2}
              style={{ ...inputStyle, width: '100%', boxSizing: 'border-box', resize: 'vertical', marginBottom: 12 }}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={handleAdd}
                disabled={!form.name.trim() || !form.command.trim() || addMut.isPending}
                style={{
                  padding: '7px 16px', borderRadius: 'var(--radius-sm)', fontSize: 13, fontWeight: 500,
                  background: 'var(--accent)', color: 'white', border: 'none', cursor: 'pointer',
                  opacity: (!form.name.trim() || !form.command.trim()) ? 0.5 : 1,
                }}
              >
                {addMut.isPending ? 'Connecting…' : 'Add & Connect'}
              </button>
              <button
                onClick={() => setAdding(false)}
                style={{ padding: '7px 14px', borderRadius: 'var(--radius-sm)', fontSize: 13, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', color: 'var(--text-secondary)', cursor: 'pointer' }}
              >
                Cancel
              </button>
            </div>
            {addMut.isError && (
              <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--error)' }}>
                {addMut.error?.message}
              </p>
            )}
          </div>
        )}

        {servers.length === 0 && !isLoading && !adding && (
          <div style={{ padding: '56px 24px', textAlign: 'center', border: '1px dashed var(--border)', borderRadius: 'var(--radius-lg)' }}>
            <Server size={36} style={{ opacity: 0.2, display: 'block', margin: '0 auto 12px' }} />
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)' }}>No MCP servers</p>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-tertiary)' }}>
              Add an MCP server to give agents access to external tools.
            </p>
          </div>
        )}

        <div className="lyra-card-grid">
          {servers.map((s, i) => {
            const tr = testResults[s.id];
            const expanded = expandedId === s.id;
            return (
              <div key={s.id} style={{
                background: 'var(--bg-secondary)',
                border: `1px solid ${s.connected ? 'var(--success)' : 'var(--border-light)'}`,
                borderRadius: 'var(--radius-md)', overflow: 'hidden',
                animation: `lyra-pop-in 0.3s cubic-bezier(0.34,1.56,0.64,1) ${i * 0.05}s both`,
              }}>
                <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{
                    width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                    background: s.connected ? 'var(--success)' : s.enabled ? 'var(--warning)' : 'var(--border)',
                  }} />
                  <span style={{ flex: 1, fontSize: 14, fontWeight: 500, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {s.name}
                  </span>
                  <span style={{
                    fontSize: 11, padding: '2px 8px', borderRadius: 20, fontWeight: 500, flexShrink: 0,
                    background: s.connected ? '#28cd411a' : 'var(--bg-tertiary)',
                    color: s.connected ? 'var(--success)' : 'var(--text-tertiary)',
                  }}>
                    {s.connected ? 'connected' : s.enabled ? 'disconnected' : 'disabled'}
                  </span>
                  <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                    <button
                      onClick={() => handleTest(s)}
                      disabled={testing === s.id}
                      title="Test connection"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex', padding: 5, borderRadius: 'var(--radius-sm)' }}
                    >
                      <RefreshCw size={13} style={{ animation: testing === s.id ? 'spin 1s linear infinite' : undefined }} />
                    </button>
                    <button
                      onClick={() => setExpandedId(expanded ? null : s.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex', padding: 5, borderRadius: 'var(--radius-sm)' }}
                    >
                      {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    </button>
                    <button
                      onClick={() => deleteMut.mutate(s.id)}
                      title="Remove server"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex', padding: 5, borderRadius: 'var(--radius-sm)' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div style={{ padding: '0 14px 10px', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <code style={{ fontSize: 11, color: 'var(--text-tertiary)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {s.command} {s.args.join(' ')}
                  </code>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer', userSelect: 'none', flexShrink: 0 }}>
                    <input
                      type="checkbox"
                      checked={s.enabled}
                      onChange={(e) => toggleMut.mutate({ id: s.id, enabled: e.target.checked })}
                      style={{ cursor: 'pointer' }}
                    />
                    <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>Enabled</span>
                  </label>
                </div>

                {expanded && (
                  <div style={{ borderTop: '1px solid var(--border-light)', padding: '12px 14px', background: 'var(--bg-primary)' }}>
                    {tr ? (
                      tr.ok ? (
                        <div>
                          <div style={{ fontSize: 12, color: 'var(--success)', marginBottom: 8 }}>
                            {tr.toolCount} tool{tr.toolCount !== 1 ? 's' : ''} available
                          </div>
                          {tr.tools && tr.tools.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                              {tr.tools.map((t) => (
                                <span key={t} style={{ fontSize: 11, padding: '2px 7px', borderRadius: 10, background: 'var(--bg-secondary)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
                                  {t}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div style={{ fontSize: 12, color: 'var(--error)' }}>Error: {tr.error}</div>
                      )
                    ) : (
                      <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                        Click the refresh icon to test this server.
                      </div>
                    )}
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
