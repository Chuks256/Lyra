import { useReveal } from '../hooks';
import { ScrollRevealText } from './ScrollRevealText';

export function WorkflowSection() {
  const { ref, visible } = useReveal<HTMLDivElement>();
  return (
    <section className="ly-section ly-section-alt">
      <div ref={ref} className={`ly-reveal ${visible ? 'ly-in' : ''}`}>
        <div className="ly-grid-2">
          <div className="ly-workflow-code">
            <div><span className="ly-code-comment"># Install</span></div>
            <div><span className="ly-code-keyword">$</span> npm install -g --allow-scripts=better-sqlite3 lyra-engine</div>
            <div style={{ height: 10 }} />
            <div><span className="ly-code-comment"># Describe the work</span></div>
            <div>
              <span className="ly-code-keyword">$</span> lyra{' '}
              <span className="ly-code-string">"triage inbox and draft replies"</span>
            </div>
            <div style={{ height: 10 }} />
            <div><span className="ly-code-comment"># Or wire into your code</span></div>
            <div>
              <span className="ly-code-keyword">import</span>{' '}
              {'{'} <span className="ly-code-fn">lyra</span> {'}'}{' '}
              <span className="ly-code-keyword">from</span>{' '}
              <span className="ly-code-string">'lyra-engine'</span>
            </div>
            <div>
              <span className="ly-code-keyword">const</span> team ={' '}
              <span className="ly-code-keyword">await</span>{' '}
              <span className="ly-code-fn">lyra</span>.spawn(task)
            </div>
            <div>
              <span className="ly-code-keyword">await</span> team.<span className="ly-code-fn">run</span>()
            </div>
          </div>
          <div>
            <ScrollRevealText as="h2" className="ly-section-title" text="From answers to actions." />
            <p className="ly-section-sub">
              Lyra is not a chatbot. It is an engine. Call it from your shell, embed it
              in your editor, or script it into your pipeline. Agents do not just reply.
              They execute.
            </p>
            <div className="ly-workflow-targets">
              <span>CLI</span>
              <span>Node SDK</span>
              <span>Python SDK</span>
              <span>HTTP API</span>
              <span>VS Code</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
