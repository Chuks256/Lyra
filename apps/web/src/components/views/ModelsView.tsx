import React, { useState } from 'react';
import { Cpu, CheckCircle, XCircle, Plus, Trash2, Cloud, Key, Globe, ChevronDown, ChevronUp, RefreshCw, AlertTriangle, Wifi } from 'lucide-react';
import { useModels } from '../../hooks/useModels';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

function formatSize(bytes?: number): string {
  if (!bytes) return '—';
  const gb = bytes / 1e9;
  return gb >= 1 ? `${gb.toFixed(1)} GB` : `${(bytes / 1e6).toFixed(0)} MB`;
}

function runtimeColor(r: string) {
  const map: Record<string, string> = {
    ollama: '#0ea5e9',
    llamacpp: '#8b5cf6',
    'openai-compat': '#10b981',
    cloud: '#f59e0b',
    mock: '#6b7280',
  };
  return map[r] ?? 'var(--text-tertiary)';
}

interface CloudProvider {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  enabled: boolean;
}

const PRESETS = [
  { name: 'OpenAI', baseUrl: 'https://api.openai.com/v1' },
  { name: 'Groq', baseUrl: 'https://api.groq.com/openai/v1' },
  { name: 'Together AI', baseUrl: 'https://api.together.xyz/v1' },
  { name: 'Mistral', baseUrl: 'https://api.mistral.ai/v1' },
  { name: 'Custom', baseUrl: '' },
];

async function fetchProviders(): Promise<{ providers: CloudProvider[] }> {
  const res = await fetch('/v1/config/providers');
  if (!res.ok) return { providers: [] };
  return res.json();
}

async function saveProvider(data: Partial<CloudProvider> & { name: string; baseUrl: string }) {
  const res = await fetch('/v1/config/providers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to save provider');
  return res.json();
}

async function deleteProvider(id: string) {
  const res = await fetch(`/v1/config/providers/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete provider');
  return res.json();
}

const AddProviderForm: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const qc = useQueryClient();
  const [preset, setPreset] = useState(PRESETS[0]);
  const [name, setName] = useState(PRESETS[0].name);
  const [baseUrl, setBaseUrl] = useState(PRESETS[0].baseUrl);
  const [apiKey, setApiKey] = useState('');

  const mut = useMutation({
    mutationFn: saveProvider,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['providers'] });
      qc.invalidateQueries({ queryKey: ['models'] });
      onDone();
    },
  });

  const selectPreset = (p: typeof PRESETS[0]) => {
    setPreset(p);
    setName(p.name);
    setBaseUrl(p.baseUrl);
  };

  return (
    <div style={{
      padding: '20px', background: 'var(--bg-secondary)',
      borderRadius: 'var(--radius-md)', border: '1px solid var(--border)',
      marginBottom: 16,
    }}>
      <h3 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
        Add Cloud Provider
      </h3>

      {/* Presets */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
        {PRESETS.map(p => (
          <button
            key={p.name}
            onClick={() => selectPreset(p)}
            style={{
              padding: '5px 12px', borderRadius: 20,
              fontSize: 12, fontWeight: 500,
              background: preset.name === p.name ? '#f59e0b22' : 'var(--bg-tertiary)',
              color: preset.name === p.name ? '#f59e0b' : 'var(--text-secondary)',
              border: preset.name === p.name ? '1px solid #f59e0b44' : '1px solid var(--border-light)',
              cursor: 'pointer',
            }}
          >
            {p.name}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-tertiary)', display: 'block', marginBottom: 4 }}>
            Provider Name
          </label>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="e.g. OpenAI"
            style={{
              width: '100%', padding: '9px 12px',
              background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)', fontSize: 13,
              color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box',
            }}
          />
        </div>
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
            <Globe size={11} /> Base URL
          </label>
          <input
            value={baseUrl}
            onChange={e => setBaseUrl(e.target.value)}
            placeholder="https://api.openai.com/v1"
            style={{
              width: '100%', padding: '9px 12px',
              background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)', fontSize: 13,
              color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box',
            }}
          />
        </div>
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
            <Key size={11} /> API Key
          </label>
          <input
            value={apiKey}
            onChange={e => setApiKey(e.target.value)}
            type="password"
            placeholder="sk-…"
            style={{
              width: '100%', padding: '9px 12px',
              background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)', fontSize: 13,
              color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box',
            }}
          />
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
        <button
          onClick={() => mut.mutate({ name, baseUrl, apiKey })}
          disabled={!name || !baseUrl || mut.isPending}
          style={{
            padding: '9px 20px', borderRadius: 'var(--radius-sm)',
            background: '#f59e0b', color: '#000',
            fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer',
            opacity: !name || !baseUrl ? 0.5 : 1,
          }}
        >
          {mut.isPending ? 'Saving…' : 'Save Provider'}
        </button>
        <button
          onClick={onDone}
          style={{
            padding: '9px 16px', borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-tertiary)', color: 'var(--text-secondary)',
            fontSize: 13, border: '1px solid var(--border)', cursor: 'pointer',
          }}
        >
          Cancel
        </button>
      </div>
      {mut.isError && (
        <p style={{ marginTop: 8, fontSize: 12, color: 'var(--error)' }}>
          {(mut.error as Error).message}
        </p>
      )}
    </div>
  );
};

export const ModelsView: React.FC = () => {
  const { models, isLoading, refetch } = useModels();
  const qc = useQueryClient();
  const [showAddProvider, setShowAddProvider] = useState(false);
  const [showCloud, setShowCloud] = useState(true);

  const { data: sysStatus } = useQuery({
    queryKey: ['system-status'],
    queryFn: async () => {
      const res = await fetch('/v1/system/status');
      if (!res.ok) return null;
      return res.json() as Promise<{ ollama: { available: boolean; version?: string; models: number; error?: string } }>;
    },
    refetchInterval: 15_000,
    staleTime: 10_000,
  });

  const { data: providersData } = useQuery({
    queryKey: ['providers'],
    queryFn: fetchProviders,
    staleTime: 10_000,
  });
  const providers = providersData?.providers ?? [];

  const deleteMut = useMutation({
    mutationFn: deleteProvider,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['providers'] });
      qc.invalidateQueries({ queryKey: ['models'] });
    },
  });

  const localModels = models.filter(m => m.runtime !== 'cloud');
  const cloudModels = models.filter(m => m.runtime === 'cloud');

  return (
    <div className="lyra-view">
      <div className="lyra-view-inner">

        {/* ── Ollama status banner ── */}
        {sysStatus && !sysStatus.ollama.available && (
          <div style={{
            display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 14px', marginBottom: 20,
            background: 'rgba(255,159,10,0.08)', border: '1px solid rgba(255,159,10,0.25)',
            borderRadius: 'var(--radius-md)', animation: 'lyra-fade-up 0.2s ease both',
          }}>
            <AlertTriangle size={15} style={{ color: 'var(--warning)', flexShrink: 0, marginTop: 1 }} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--warning)', marginBottom: 2 }}>
                Ollama not detected
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {sysStatus.ollama.error ?? 'Install Ollama to use local models.'}
              </div>
              <a
                href="https://ollama.com"
                target="_blank" rel="noopener noreferrer"
                style={{ fontSize: 12, color: 'var(--accent)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 6 }}
              >
                <Wifi size={12} /> Download Ollama →
              </a>
            </div>
          </div>
        )}
        {sysStatus?.ollama.available && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', marginBottom: 20,
            background: 'rgba(50,215,75,0.07)', border: '1px solid rgba(50,215,75,0.2)',
            borderRadius: 'var(--radius-md)', fontSize: 12, color: 'var(--success)',
          }}>
            <CheckCircle size={13} />
            Ollama {sysStatus.ollama.version ?? ''} running — {sysStatus.ollama.models} model{sysStatus.ollama.models !== 1 ? 's' : ''} available
          </div>
        )}

        {/* ── Local Models ── */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              Local Models
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
              Discovered from Ollama, llama.cpp, and LM Studio
            </p>
          </div>
          <button
            onClick={() => refetch()}
            style={{
              padding: '7px 12px', borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-secondary)', border: '1px solid var(--border)',
              color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12,
            }}
          >
            <RefreshCw size={13} />
            Refresh
          </button>
        </div>

        {isLoading && <span className="lyra-spinner" style={{ display: 'block', marginBottom: 16 }} />}

        {localModels.length === 0 && !isLoading ? (
          <div style={{
            padding: '40px 24px', textAlign: 'center',
            border: '1px dashed var(--border)', borderRadius: 'var(--radius-lg)',
            color: 'var(--text-tertiary)', marginBottom: 32,
          }}>
            <Cpu size={32} style={{ opacity: 0.3, marginBottom: 12 }} />
            <p style={{ margin: 0, fontSize: 14 }}>No local models found</p>
            <p style={{ margin: '6px 0 0', fontSize: 13 }}>
              Start Ollama (<code>ollama serve</code>) or llama.cpp to discover models.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 32 }}>
            {localModels.map((m) => (
              <div key={m.id} style={{
                display: 'flex', alignItems: 'center', gap: 14,
                padding: '14px 16px',
                background: 'var(--bg-secondary)',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-light)',
              }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 'var(--radius-sm)',
                  background: runtimeColor(m.runtime) + '18',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                  <Cpu size={16} color={runtimeColor(m.runtime)} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-primary)' }}>{m.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>{m.id}</div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
                  <span style={{
                    fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 20,
                    background: runtimeColor(m.runtime) + '18', color: runtimeColor(m.runtime),
                  }}>
                    {m.runtime}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--text-tertiary)', minWidth: 50, textAlign: 'right' }}>
                    {formatSize(m.size)}
                  </span>
                  {m.available ? <CheckCircle size={15} color="var(--success)" /> : <XCircle size={15} color="var(--error)" />}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Cloud Models ── */}
        <div style={{
          borderTop: '1px solid var(--border-light)', paddingTop: 28, marginBottom: 16,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <button
              onClick={() => setShowCloud(v => !v)}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                background: 'none', border: 'none', cursor: 'pointer', padding: 0,
              }}
            >
              <Cloud size={18} color="#f59e0b" />
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
                  Cloud Models
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 1 }}>
                  OpenAI-compatible APIs — API key required
                </div>
              </div>
              {showCloud ? <ChevronUp size={16} color="var(--text-tertiary)" /> : <ChevronDown size={16} color="var(--text-tertiary)" />}
            </button>
            <button
              onClick={() => setShowAddProvider(v => !v)}
              style={{
                padding: '7px 14px', borderRadius: 'var(--radius-sm)',
                background: '#f59e0b18', border: '1px solid #f59e0b44',
                color: '#f59e0b', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
                fontSize: 12, fontWeight: 500,
              }}
            >
              <Plus size={13} />
              Add Provider
            </button>
          </div>

          {showCloud && (
            <>
              {showAddProvider && (
                <AddProviderForm onDone={() => setShowAddProvider(false)} />
              )}

              {/* Configured providers */}
              {providers.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                  {providers.map(p => (
                    <div key={p.id} style={{
                      display: 'flex', alignItems: 'center', gap: 12,
                      padding: '12px 14px',
                      background: 'var(--bg-secondary)',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-light)',
                    }}>
                      <div style={{
                        width: 32, height: 32, borderRadius: 'var(--radius-sm)',
                        background: '#f59e0b18', display: 'flex', alignItems: 'center',
                        justifyContent: 'center', flexShrink: 0,
                      }}>
                        <Cloud size={15} color="#f59e0b" />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>{p.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {p.baseUrl}
                        </div>
                      </div>
                      <span style={{
                        fontSize: 11, padding: '2px 8px', borderRadius: 20, fontWeight: 500,
                        background: p.enabled ? '#10b98118' : 'var(--bg-tertiary)',
                        color: p.enabled ? 'var(--success)' : 'var(--text-tertiary)',
                      }}>
                        {p.enabled ? 'enabled' : 'disabled'}
                      </span>
                      <button
                        onClick={() => deleteMut.mutate(p.id)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 4, display: 'flex' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Cloud models list */}
              {cloudModels.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {cloudModels.map(m => (
                    <div key={m.id} style={{
                      display: 'flex', alignItems: 'center', gap: 14,
                      padding: '12px 16px',
                      background: 'var(--bg-secondary)',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-light)',
                    }}>
                      <div style={{
                        width: 36, height: 36, borderRadius: 'var(--radius-sm)',
                        background: '#f59e0b18', display: 'flex', alignItems: 'center',
                        justifyContent: 'center', flexShrink: 0,
                      }}>
                        <Cloud size={16} color="#f59e0b" />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-primary)' }}>{m.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
                          {m.metadata?.provider ? String(m.metadata.provider) : 'cloud'} · {m.id}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
                        <span style={{
                          fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 20,
                          background: '#f59e0b18', color: '#f59e0b',
                        }}>cloud</span>
                        {m.available ? <CheckCircle size={15} color="var(--success)" /> : <XCircle size={15} color="var(--error)" />}
                      </div>
                    </div>
                  ))}
                </div>
              ) : providers.length > 0 ? (
                <p style={{ fontSize: 13, color: 'var(--text-tertiary)', textAlign: 'center', padding: '16px 0' }}>
                  No models found from configured providers. Check your API key and connectivity.
                </p>
              ) : (
                <div style={{
                  padding: '32px 24px', textAlign: 'center',
                  border: '1px dashed var(--border)', borderRadius: 'var(--radius-lg)',
                  color: 'var(--text-tertiary)',
                }}>
                  <Cloud size={28} style={{ opacity: 0.3, marginBottom: 10 }} />
                  <p style={{ margin: 0, fontSize: 14 }}>No cloud providers configured</p>
                  <p style={{ margin: '6px 0 0', fontSize: 13 }}>
                    Add a provider above to use OpenAI, Groq, Together AI, or any OpenAI-compatible API.
                  </p>
                </div>
              )}
            </>
          )}
        </div>

      </div>
    </div>
  );
};
