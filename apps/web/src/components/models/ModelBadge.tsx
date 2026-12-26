import React from 'react';
import type { ModelInfo } from '../../lib/types';

interface ModelBadgeProps {
  model: ModelInfo;
  size?: 'sm' | 'md';
}

const runtimeColors: Record<string, string> = {
  ollama: '#7c3aed',
  'llama.cpp': '#d97706',
  mock: '#6b7280',
};

export const ModelBadge: React.FC<ModelBadgeProps> = ({ model, size = 'sm' }) => {
  const color = runtimeColors[model.runtime.toLowerCase()] ?? '#6b7280';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: size === 'sm' ? '1px 6px' : '3px 8px',
        borderRadius: 20,
        fontSize: size === 'sm' ? 11 : 12,
        fontWeight: 500,
        background: `${color}18`,
        color,
        border: `1px solid ${color}30`,
      }}
    >
      <span
        style={{
          width: 5,
          height: 5,
          borderRadius: '50%',
          background: model.available ? 'var(--success)' : 'var(--text-tertiary)',
          flexShrink: 0,
        }}
      />
      {model.runtime}
    </span>
  );
};
