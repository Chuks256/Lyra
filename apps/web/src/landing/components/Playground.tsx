import { useCallback, useEffect, useRef, useState } from 'react';
import { SplitText } from './SplitText';

interface PlaygroundAgent {
  id: string;
  name: string;
  role: string;
  status: 'working' | 'done';
}

const PRESETS = [
  'Plan a trip to Kyoto for 3 days',
  'Audit a React codebase for perf issues',
  'Draft a product launch email',
  'Summarize 5 research papers on RAG',
];

interface TeamTemplate {
  match: RegExp | null;
  agents: Array<{ name: string; role: string }>;
}

const TEAMS: TeamTemplate[] = [
  {
    match: /(trip|travel|kyoto|visit|itinerary)/i,
    agents: [
      { name: 'Scout', role: 'researches destinations' },
      { name: 'Planner', role: 'builds the itinerary' },
      { name: 'Ledger', role: 'tracks budget' },
      { name: 'Scribe', role: 'writes the day-by-day guide' },
    ],
  },
  {
    match: /(code|react|audit|perf|bug|refactor)/i,
    agents: [
      { name: 'Scanner', role: 'maps the codebase' },
      { name: 'Critic', role: 'finds bottlenecks' },
      { name: 'Builder', role: 'proposes fixes' },
      { name: 'Verifier', role: 'checks the patch' },
    ],
  },
  {
    match: /(email|launch|marketing|copy|write|draft)/i,
    agents: [
      { name: 'Researcher', role: 'studies audience' },
      { name: 'Strategist', role: 'picks angle and hook' },
      { name: 'Scribe', role: 'writes the draft' },
      { name: 'Critic', role: 'tightens the copy' },
    ],
  },
  {
    match: /(summar|research|paper|rag|read)/i,
    agents: [
      { name: 'Scout', role: 'collects sources' },
      { name: 'Reader', role: 'extracts key claims' },
      { name: 'Sage', role: 'synthesizes themes' },
      { name: 'Scribe', role: 'writes the summary' },
    ],
  },
  {
    match: null,
    agents: [
      { name: 'Planner', role: 'breaks the task down' },
      { name: 'Scout', role: 'gathers context' },
      { name: 'Builder', role: 'does the work' },
      { name: 'Critic', role: 'reviews the result' },
    ],
  },
];

function pickTeam(task: string) {
  for (const t of TEAMS) {
    if (t.match && t.match.test(task)) return t.agents;
  }
  return TEAMS[TEAMS.length - 1].agents;
}

export function Playground() {
  const [task, setTask] = useState('');
  const [agents, setAgents] = useState<PlaygroundAgent[]>([]);
  const timers = useRef<number[]>([]);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
  }, []);

  const run = useCallback((text: string) => {
    const trimmed = text.trim() || PRESETS[0];
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    const picked = pickTeam(trimmed);
    const initial: PlaygroundAgent[] = picked.map((a, i) => ({
      id: `${Date.now()}-${i}`,
      name: a.name,
      role: a.role,
      status: 'working',
    }));
    setAgents(initial);

    initial.forEach((a, i) => {
      const t = window.setTimeout(() => {
        setAgents((prev) =>
          prev.map((p) => (p.id === a.id ? { ...p, status: 'done' } : p))
        );
      }, 900 + i * 700);
      timers.current.push(t);
    });
  }, []);

  const scheduleRun = useCallback((text: string) => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    if (!text.trim()) return;
    debounceRef.current = window.setTimeout(() => {
      run(text);
    }, 600);
  }, [run]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setTask(value);
    scheduleRun(value);
  }, [scheduleRun]);

  const handlePreset = useCallback((preset: string) => {
    setTask(preset);
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    run(preset);
  }, [run]);

  return (
    <section className="ly-playground-section">
      <div className="ly-playground">
        <SplitText
          as="h2"
          className="ly-play-title"
          text="Try it. Lyra builds the team live."
        />
        <p className="ly-play-sub">
          Describe any task below. See exactly which agents Lyra would assemble
          and what each one would do.
        </p>

        <div className="ly-play-input-row">
          <input
            className="ly-play-input"
            placeholder="Describe a task, e.g. 'plan a trip to Kyoto'"
            value={task}
            onChange={handleChange}
          />
        </div>

        <div className="ly-play-presets">
          {PRESETS.map((p) => (
            <button
              key={p}
              className={`ly-play-preset ${task === p ? 'ly-selected' : ''}`}
              onClick={() => handlePreset(p)}
            >
              {p}
            </button>
          ))}
        </div>

        {agents.length > 0 && (
          <div className="ly-play-agents" key={agents[0]?.id}>
            {agents.map((a, i) => (
              <div
                key={a.id}
                className="ly-play-agent"
                style={{ animationDelay: `${i * 0.12}s` }}
              >
                <img src="/logo.png" alt="" width={40} height={40} />
                <div className="ly-play-agent-body">
                  <div className="ly-play-agent-name">{a.name}</div>
                  <div className="ly-play-agent-role">{a.role}</div>
                </div>
                <div
                  className={`ly-play-agent-status-dot ${
                    a.status === 'done' ? 'ly-done' : ''
                  }`}
                  aria-label={a.status}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
