import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FolderCode, FolderOpen, Unlink, RefreshCw, FileText, Folder } from 'lucide-react';

interface WorkspaceData {
  connected: boolean;
  path: string | null;
  files: string[];
}

async function fetchWorkspace(): Promise<WorkspaceData> {
  const res = await fetch('/v1/workspace');
  if (!res.ok) return { connected: false, path: null, files: [] };
  return res.json();
}

async function connectWorkspace(path: string): Promise<WorkspaceData> {
  const res = await fetch('/v1/workspace', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path }),
  });
  if (!res.ok) {
    const err = await res.json() as { error?: { message?: string } };
    throw new Error(err.error?.message ?? 'Failed to connect workspace');
  }
  return res.json();
}

async function disconnectWorkspace(): Promise<void> {
  await fetch('/v1/workspace', { method: 'DELETE' });
}

export const WorkspaceView: React.FC = () => {
  const qc = useQueryClient();
  const [inputPath, setInputPath] = useState('');
  const [filter, setFilter] = useState('');

  const { data, isLoading } = useQuery<WorkspaceData>({
    queryKey: ['workspace'],
    queryFn: fetchWorkspace,
    refetchInterval: 5000,
  });

  const connectMut = useMutation({
    mutationFn: connectWorkspace,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workspace'] });
      setInputPath('');
    },
  });

  const disconnectMut = useMutation({
    mutationFn: disconnectWorkspace,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workspace'] }),
  });

  const connected = data?.connected ?? false;
  const files = (data?.files ?? []).filter(f =>
    !filter || f.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="lyra-view">
      <div className="lyra-view-inner">

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <FolderCode size={20} color="var(--accent)" />
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            Workspace
          </h2>
          {isLoading && <span className="lyra-spinner lyra-spinner-sm" />}
        </div>
        <p style={{ margin: '0 0 28px', fontSize: 13, color: 'var(--text-secondary)' }}>
          Connect a local folder so the AI agent can read and write files directly into your project.
        </p>

        {/* Connection card */}
        {connected ? (
          <div style={{
            padding: '20px', marginBottom: 24,
            background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{
                  width: 8, height: 8, borderRadius: '50%',
                  background: 'var(--success)',
                  boxShadow: '0 0 6px var(--success)',
                }} />
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Connected</span>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  onClick={() => qc.invalidateQueries({ queryKey: ['workspace'] })}
                  style={{
                    padding: '5px 10px', borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
                    color: 'var(--text-secondary)', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 5, fontSize: 12,
                  }}
                >
                  <RefreshCw size={12} /> Refresh
                </button>
                <button
                  onClick={() => disconnectMut.mutate()}
                  style={{
                    padding: '5px 10px', borderRadius: 'var(--radius-sm)',
                    background: 'rgba(255,59,48,0.1)', border: '1px solid rgba(255,59,48,0.2)',
                    color: 'var(--error)', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 5, fontSize: 12,
                  }}
                >
                  <Unlink size={12} /> Disconnect
                </button>
              </div>
            </div>
            <div style={{
              padding: '8px 12px', background: 'var(--bg-tertiary)',
              borderRadius: 'var(--radius-sm)', fontSize: 12,
              color: 'var(--text-secondary)', fontFamily: 'monospace',
              wordBreak: 'break-all',
            }}>
              {data?.path}
            </div>
            <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--text-tertiary)' }}>
              The agent can now read and write files in this folder. Ask it to build something and it will write directly to your project.
            </p>
          </div>
        ) : (
          <div style={{
            padding: '20px', marginBottom: 24,
            background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)',
            border: '1px dashed var(--border)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <FolderOpen size={16} color="var(--text-tertiary)" />
              <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-primary)' }}>Connect a workspace</span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                value={inputPath}
                onChange={e => setInputPath(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && inputPath && connectMut.mutate(inputPath)}
                placeholder="/Users/you/my-project"
                style={{
                  flex: 1, padding: '9px 12px',
                  background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)', fontSize: 13,
                  color: 'var(--text-primary)', outline: 'none',
                }}
              />
              <button
                onClick={() => inputPath && connectMut.mutate(inputPath)}
                disabled={!inputPath || connectMut.isPending}
                style={{
                  padding: '9px 18px', borderRadius: 'var(--radius-sm)',
                  background: inputPath ? 'var(--accent)' : 'var(--bg-tertiary)',
                  color: inputPath ? '#fff' : 'var(--text-tertiary)',
                  fontSize: 13, fontWeight: 500, border: 'none', cursor: inputPath ? 'pointer' : 'default',
                  display: 'flex', alignItems: 'center', gap: 6,
                }}
              >
                {connectMut.isPending
                  ? <span className="lyra-spinner lyra-spinner-sm" style={{ borderTopColor: '#fff' }} />
                  : <FolderOpen size={14} />}
                Connect
              </button>
            </div>
            {connectMut.isError && (
              <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--error)' }}>
                {(connectMut.error as Error).message}
              </p>
            )}
          </div>
        )}

        {/* File tree */}
        {connected && files.length > 0 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>
                Files <span style={{ color: 'var(--text-tertiary)', fontWeight: 400 }}>({files.length})</span>
              </span>
              <input
                value={filter}
                onChange={e => setFilter(e.target.value)}
                placeholder="Filter files..."
                style={{
                  padding: '5px 10px', fontSize: 12,
                  background: 'var(--bg-secondary)', border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)', outline: 'none',
                  width: 160,
                }}
              />
            </div>
            <div style={{
              background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-light)',
              maxHeight: 420, overflowY: 'auto',
            }}>
              {files.map((f, i) => {
                const isDir = f.endsWith('/');
                const depth = f.split('/').length - (isDir ? 2 : 1);
                return (
                  <div
                    key={i}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 7,
                      padding: `5px 12px 5px ${12 + depth * 14}px`,
                      fontSize: 12, color: isDir ? 'var(--text-secondary)' : 'var(--text-primary)',
                      borderBottom: i < files.length - 1 ? '1px solid var(--border-light)' : 'none',
                      fontFamily: isDir ? undefined : 'monospace',
                    }}
                  >
                    {isDir
                      ? <Folder size={12} color="var(--accent)" style={{ flexShrink: 0 }} />
                      : <FileText size={12} style={{ flexShrink: 0, opacity: 0.5 }} />}
                    {f.endsWith('/') ? f.slice(0, -1).split('/').pop() + '/' : f.split('/').pop()}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {connected && files.length === 0 && !isLoading && (
          <p style={{ fontSize: 13, color: 'var(--text-tertiary)', textAlign: 'center', padding: '32px 0' }}>
            No files found in workspace (or all filtered out).
          </p>
        )}
      </div>
    </div>
  );
};
