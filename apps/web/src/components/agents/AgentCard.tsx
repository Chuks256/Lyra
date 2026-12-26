import React from 'react';
import type { AgentStatus } from '../../lib/types';

interface AgentCardProps {
  agent: AgentStatus;
  index?: number;
}

const statusColor: Record<string, string> = {
  running: 'var(--accent)',
  waiting: 'var(--warning)',
  pending: 'var(--text-tertiary)',
  completed: 'var(--success)',
  failed: 'var(--error)',
};

const statusLabel: Record<string, string> = {
  running: 'running',
  waiting: 'waiting',
  pending: 'pending',
  completed: 'done',
  failed: 'failed',
};

export const AgentCard: React.FC<AgentCardProps> = ({ agent, index = 0 }) => {
  const color = statusColor[agent.status] ?? 'var(--text-tertiary)';
  const isRunning = agent.status === 'running';

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10, padding: '6px 2px',
      animation: `lyra-pop-in 0.32s cubic-bezier(0.34, 1.56, 0.64, 1) ${index * 0.07}s both`,
    }}>
      {/* Status dot — pulses when running */}
      <span style={{
        width: 7, height: 7, borderRadius: '50%', background: color, flexShrink: 0,
        animation: isRunning ? 'lyra-ring-pulse 1.5s ease-out infinite' : undefined,
      }} />

      <span style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 500, minWidth: 120 }}>
        {agent.name}
      </span>

      <span style={{
        fontSize: 11, color, background: `${color}18`,
        padding: '2px 8px', borderRadius: 20, fontWeight: 500, letterSpacing: '0.01em',
      }}>
        {statusLabel[agent.status] ?? agent.status}
      </span>

      {agent.description && (
        <span style={{
          fontSize: 12, color: 'var(--text-tertiary)', flex: 1,
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {agent.description}
        </span>
      )}
    </div>
  );
};
