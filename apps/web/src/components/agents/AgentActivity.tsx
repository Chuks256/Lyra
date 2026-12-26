import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Zap } from 'lucide-react';
import type { AgentStatus } from '../../lib/types';
import { AgentCard } from './AgentCard';

interface AgentActivityProps {
  agents: AgentStatus[];
  statusText?: string;
}

export const AgentActivity: React.FC<AgentActivityProps> = ({
  agents,
  statusText = 'Lyra is analyzing your request...',
}) => {
  const [expanded, setExpanded] = useState(true);

  if (agents.length === 0) return null;

  const runningCount = agents.filter(a => a.status === 'running').length;
  const doneCount = agents.filter(a => a.status === 'completed').length;

  return (
    <div style={{
      margin: '10px 0 16px',
      borderLeft: '2px solid var(--accent)',
      paddingLeft: 14, paddingTop: 10, paddingBottom: 10, paddingRight: 12,
      background: 'rgba(0, 113, 227, 0.04)',
      borderRadius: '0 var(--radius-md) var(--radius-md) 0',
      maxWidth: 540,
      animation: 'lyra-slide-in 0.22s cubic-bezier(0.25, 0.46, 0.45, 0.94) both',
    }}>
      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6 }}>
        <span style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          width: 20, height: 20, borderRadius: '50%',
          background: 'var(--accent)', flexShrink: 0,
        }}>
          <Zap size={11} color="white" strokeWidth={2.5} />
        </span>
        <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>
          {statusText}
        </span>
      </div>

      {/* Counts row */}
      <div style={{
        fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8,
        display: 'flex', gap: 10,
      }}>
        <span>
          {agents.length} agent{agents.length !== 1 ? 's' : ''} created
        </span>
        {runningCount > 0 && (
          <span style={{ color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: 4 }}>
            <span className="lyra-spinner lyra-spinner-sm" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
            {runningCount} running
          </span>
        )}
        {doneCount > 0 && (
          <span style={{ color: 'var(--success)' }}>
            {doneCount} done
          </span>
        )}
      </div>

      {/* Agent list */}
      {expanded && (
        <div style={{ marginBottom: 6 }}>
          {agents.map((a, i) => (
            <AgentCard key={a.id} agent={a} index={i} />
          ))}
        </div>
      )}

      <button
        onClick={() => setExpanded(v => !v)}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 4,
          fontSize: 12, color: 'var(--accent)', background: 'transparent',
          border: 'none', cursor: 'pointer', padding: '2px 0', fontWeight: 500,
          transition: 'opacity 0.15s',
        }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.opacity = '0.7'; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.opacity = '1'; }}
      >
        {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        {expanded ? 'Hide Details' : 'View Details'}
      </button>
    </div>
  );
};
