import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart2, Zap, MessageSquare, TrendingUp } from 'lucide-react';

interface UsageSummary {
  totalRequests: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  todayRequests: number;
  todayPromptTokens: number;
  todayCompletionTokens: number;
  byModel: Record<string, { requests: number; promptTokens: number; completionTokens: number }>;
  recent: Array<{
    id: string;
    timestamp: number;
    model: string;
    promptTokens: number;
    completionTokens: number;
    conversationId?: string;
  }>;
}

async function fetchUsage(): Promise<UsageSummary> {
  const res = await fetch('/v1/usage');
  if (!res.ok) throw new Error('Failed to fetch usage');
  return res.json();
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const StatCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  color?: string;
}> = ({ icon, label, value, sub, color = 'var(--accent)' }) => (
  <div style={{
    padding: '18px 20px',
    background: 'var(--bg-secondary)',
    borderRadius: 'var(--radius-md)',
    border: '1px solid var(--border-light)',
    display: 'flex', flexDirection: 'column', gap: 10,
  }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ color, opacity: 0.85 }}>{icon}</span>
      <span style={{ fontSize: 12, color: 'var(--text-tertiary)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
        {label}
      </span>
    </div>
    <div>
      <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.03em', lineHeight: 1 }}>
        {value}
      </div>
      {sub && <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4 }}>{sub}</div>}
    </div>
  </div>
);

export const UsageView: React.FC = () => {
  const { data, isLoading, error } = useQuery<UsageSummary>({
    queryKey: ['usage'],
    queryFn: fetchUsage,
    refetchInterval: 10_000,
  });

  if (isLoading) {
    return (
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span className="lyra-spinner" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'var(--text-tertiary)', fontSize: 14 }}>Could not load usage data.</p>
      </div>
    );
  }

  const totalTokens = data.totalPromptTokens + data.totalCompletionTokens;
  const todayTokens = data.todayPromptTokens + data.todayCompletionTokens;
  const models = Object.entries(data.byModel).sort((a, b) => b[1].requests - a[1].requests);
  const maxRequests = Math.max(1, ...models.map(([, v]) => v.requests));

  return (
    <div className="lyra-view">
      <div className="lyra-view-inner">

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <BarChart2 size={20} color="var(--accent)" />
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            Usage
          </h2>
        </div>
        <p style={{ margin: '0 0 28px', fontSize: 13, color: 'var(--text-secondary)' }}>
          Token usage and request stats across all conversations.
        </p>

        {/* Today stats */}
        <div style={{ marginBottom: 8 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 10 }}>
            Today
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 24 }}>
            <StatCard icon={<MessageSquare size={15} />} label="Requests" value={String(data.todayRequests)} color="#0a84ff" />
            <StatCard icon={<Zap size={15} />} label="Tokens" value={formatTokens(todayTokens)}
              sub={`${formatTokens(data.todayPromptTokens)} in · ${formatTokens(data.todayCompletionTokens)} out`} color="#f59e0b" />
            <StatCard icon={<TrendingUp size={15} />} label="Avg tokens/req"
              value={data.todayRequests > 0 ? formatTokens(Math.round(todayTokens / data.todayRequests)) : '—'}
              color="#10b981" />
          </div>
        </div>

        {/* All time */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 10 }}>
            All Time
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <StatCard icon={<MessageSquare size={15} />} label="Total Requests" value={String(data.totalRequests)} color="#0a84ff" />
            <StatCard icon={<Zap size={15} />} label="Total Tokens" value={formatTokens(totalTokens)}
              sub={`${formatTokens(data.totalPromptTokens)} prompt · ${formatTokens(data.totalCompletionTokens)} completion`} color="#f59e0b" />
          </div>
        </div>

        {/* Per model breakdown */}
        {models.length > 0 && (
          <div style={{ marginBottom: 28 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 12 }}>
              By Model
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {models.map(([model, stats]) => (
                <div key={model} style={{
                  padding: '12px 16px',
                  background: 'var(--bg-secondary)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-light)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', fontFamily: 'monospace' }}>
                      {model}
                    </span>
                    <div style={{ display: 'flex', gap: 16, fontSize: 12, color: 'var(--text-tertiary)' }}>
                      <span>{stats.requests} req</span>
                      <span>{formatTokens(stats.promptTokens + stats.completionTokens)} tok</span>
                    </div>
                  </div>
                  {/* Bar */}
                  <div style={{ height: 4, background: 'var(--bg-tertiary)', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{
                      height: '100%',
                      width: `${(stats.requests / maxRequests) * 100}%`,
                      background: 'var(--accent)',
                      borderRadius: 2,
                      transition: 'width 0.4s ease',
                    }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent activity */}
        {data.recent.length > 0 && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 12 }}>
              Recent Requests
            </div>
            <div style={{
              background: 'var(--bg-secondary)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-light)',
              overflow: 'hidden',
            }}>
              {data.recent.map((r, i) => (
                <div key={r.id} style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '10px 14px',
                  borderBottom: i < data.recent.length - 1 ? '1px solid var(--border-light)' : 'none',
                }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, color: 'var(--text-primary)', fontFamily: 'monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.model}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                      {timeAgo(r.timestamp)}
                    </div>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', textAlign: 'right', flexShrink: 0 }}>
                    <div>{formatTokens(r.promptTokens)} in</div>
                    <div>{formatTokens(r.completionTokens)} out</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {data.totalRequests === 0 && (
          <div style={{
            padding: '48px 24px', textAlign: 'center',
            border: '1px dashed var(--border)', borderRadius: 'var(--radius-lg)',
          }}>
            <BarChart2 size={32} style={{ opacity: 0.2, marginBottom: 12, display: 'block', margin: '0 auto 12px' }} />
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)' }}>No usage recorded yet</p>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-tertiary)' }}>
              Start a conversation to see token usage appear here.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
