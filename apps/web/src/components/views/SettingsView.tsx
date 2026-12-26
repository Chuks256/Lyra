import React from 'react';
import { Moon, Sun, Monitor, Cpu, Shield, Zap } from 'lucide-react';
import { useAppStore } from '../../store/app-store';

const Section: React.FC<{ title: string; icon: React.ReactNode; children: React.ReactNode }> = ({
  title, icon, children,
}) => (
  <div style={{ marginBottom: 28 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
      <span style={{ color: 'var(--text-tertiary)' }}>{icon}</span>
      <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
        {title}
      </span>
    </div>
    <div style={{
      background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)',
      border: '1px solid var(--border-light)', overflow: 'hidden',
    }}>
      {children}
    </div>
  </div>
);

const Row: React.FC<{ label: string; desc?: string; control: React.ReactNode; last?: boolean }> = ({
  label, desc, control, last,
}) => (
  <div style={{
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '14px 16px', gap: 16,
    borderBottom: last ? 'none' : '1px solid var(--border-light)',
  }}>
    <div>
      <div style={{ fontSize: 14, color: 'var(--text-primary)' }}>{label}</div>
      {desc && <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>{desc}</div>}
    </div>
    {control}
  </div>
);

const Toggle: React.FC<{ checked: boolean; onChange: () => void }> = ({ checked, onChange }) => (
  <button
    onClick={onChange}
    role="switch"
    aria-checked={checked}
    style={{
      width: 44, height: 26, borderRadius: 13,
      background: checked ? 'var(--accent)' : 'var(--border)',
      border: 'none', cursor: 'pointer', position: 'relative',
      transition: 'background 0.2s',
      flexShrink: 0,
    }}
  >
    <span style={{
      position: 'absolute', top: 3,
      left: checked ? 21 : 3,
      width: 20, height: 20, borderRadius: '50%',
      background: 'white',
      boxShadow: '0 1px 3px rgba(0,0,0,0.25)',
      transition: 'left 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
    }} />
  </button>
);

export const SettingsView: React.FC = () => {
  const { theme, toggleTheme } = useAppStore();

  return (
    <div className="lyra-view">
      <div className="lyra-view-inner">
        <h2 style={{
          margin: '0 0 24px', fontSize: 20, fontWeight: 600,
          color: 'var(--text-primary)', letterSpacing: '-0.02em',
        }}>
          Settings
        </h2>

        <Section title="Appearance" icon={<Monitor size={14} />}>
          <Row
            label="Dark Mode"
            desc="Switch between light and dark interface"
            control={
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sun size={14} color="var(--text-tertiary)" />
                <Toggle checked={theme === 'dark'} onChange={toggleTheme} />
                <Moon size={14} color="var(--text-tertiary)" />
              </div>
            }
            last
          />
        </Section>

        <Section title="Inference" icon={<Cpu size={14} />}>
          <Row
            label="API Endpoint"
            desc="Backend API server address"
            control={
              <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                localhost:4000
              </span>
            }
          />
          <Row
            label="Max Concurrent Requests"
            desc="Limit parallel inference requests"
            control={
              <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>4</span>
            }
            last
          />
        </Section>

        <Section title="Agents" icon={<Zap size={14} />}>
          <Row
            label="Auto-spawn Agents"
            desc="Automatically create agents for complex tasks"
            control={<Toggle checked onChange={() => {}} />}
          />
          <Row
            label="Max Agent Depth"
            desc="Maximum nesting level for sub-agents"
            control={
              <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>3</span>
            }
            last
          />
        </Section>

        <Section title="Privacy" icon={<Shield size={14} />}>
          <Row
            label="Local-only Mode"
            desc="All inference stays on your machine"
            control={<Toggle checked onChange={() => {}} />}
          />
          <Row
            label="Analytics"
            desc="Send anonymous usage data"
            control={<Toggle checked={false} onChange={() => {}} />}
            last
          />
        </Section>

        <div style={{ marginTop: 20, padding: '12px 16px', borderRadius: 'var(--radius-md)', background: 'var(--bg-secondary)', border: '1px solid var(--border-light)' }}>
          <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
            Lyra v0.1.0 · Local-first AI inference engine
          </span>
        </div>
      </div>
    </div>
  );
};
