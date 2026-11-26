import { Check, CheckCircle2 } from "lucide-react";

const highlights = [
  "Analyze 100+ resumes in minutes",
  "AI-powered candidate matching",
  "Automated interview scheduling",
  "Real-time collaboration tools"
];

const stages: [string, number][] = [['Screening', 24], ['Interviews', 9], ['HR decision', 3], ['Offer', 1]];
const rows: [string, string, string][] = [['Ananya Rao', 'AI score 92', 'Strong match'], ['Rahul Mehta', 'AI score 87', 'Interview'], ['Sneha Iyer', 'AI score 81', 'Review']];

const showcaseCss = `
[data-landing] .lp-pipe-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 18px 20px; border-bottom: 1px solid var(--border); }
[data-landing] .lp-pipe-stages { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; padding: 18px 20px 6px; }
[data-landing] .lp-pipe-stage { border-top: 2px solid var(--border); padding-top: 10px; min-width: 0; }
[data-landing] .lp-pipe-stage.on { border-top-color: var(--accent); }
[data-landing] .lp-pipe-stage span { display: block; font-size: 13px; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
[data-landing] .lp-pipe-stage b { font-size: 20px; font-weight: 600; color: var(--text); }
[data-landing] .lp-pipe-rows { padding: 8px 20px 4px; }
[data-landing] .lp-pipe-row { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-top: 1px solid var(--border); }
[data-landing] .lp-pipe-row:first-child { border-top: none; }
[data-landing] .lp-pipe-foot { display: flex; align-items: center; gap: 12px; padding: 14px 20px; border-top: 1px solid var(--border); background: var(--surface-2); }
[data-landing] .lp-pipe-foot svg { width: 18px; height: 18px; color: var(--accent-text); }
[data-landing] .lp-checks { list-style: none; margin: 32px 0 0; padding: 0; display: grid; gap: 14px; }
[data-landing] .lp-checks li { display: flex; align-items: center; gap: 12px; font-size: 16px; color: var(--text); }
[data-landing] .lp-check { width: 22px; height: 22px; border-radius: 999px; background: var(--accent-soft); border: 1px solid var(--accent-border); color: var(--accent-text); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
[data-landing] .lp-check svg { width: 13px; height: 13px; }
@media (max-width: 640px) {
  [data-landing] .lp-pipe-head, [data-landing] .lp-pipe-stages, [data-landing] .lp-pipe-rows, [data-landing] .lp-pipe-foot { padding-left: 16px; padding-right: 16px; }
  [data-landing] .lp-pipe-score { display: none; }
}
`;

export function ShowcaseSection() {
  return (
    <section className="lp-section">
      <style>{showcaseCss}</style>
      <div className="lp-wrap lp-grid-2">
        {/* Left: pipeline preview */}
        <div className="lp-mock" aria-label="PRISM hiring pipeline preview">
          <div className="lp-pipe-head">
            <div style={{ minWidth: 0 }}>
              <p className="lp-mock-title">Senior React Developer</p>
              <p className="lp-mock-sub">Hiring pipeline</p>
            </div>
            <span className="lp-pill lp-pill-accent">Live</span>
          </div>
          <div className="lp-pipe-stages lp-tnum">
            {stages.map(([n, c], idx) => (
              <div key={n} className={`lp-pipe-stage${idx < 2 ? ' on' : ''}`}>
                <span>{n}</span>
                <b>{c}</b>
              </div>
            ))}
          </div>
          <div className="lp-pipe-rows">
            {rows.map(([n, sc, st]) => (
              <div key={n} className="lp-pipe-row">
                <div className="lp-avatar" style={{ width: 32, height: 32, fontSize: 12 }}>{n.split(' ').map((p) => p[0]).join('')}</div>
                <div style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>{n}</div>
                <div className="lp-pipe-score lp-tnum" style={{ fontSize: 13, color: 'var(--text-muted)' }}>{sc}</div>
                <span className="lp-pill lp-pill-neutral">{st}</span>
              </div>
            ))}
          </div>
          <div className="lp-pipe-foot">
            <CheckCircle2 />
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
              <b className="lp-tnum" style={{ color: 'var(--text)', fontWeight: 600 }}>99.2%</b> Accuracy Rate
            </p>
          </div>
        </div>

        {/* Right: message */}
        <div>
          <div className="lp-label">Trusted by leading companies</div>
          <h2 className="lp-h2">Transform your recruitment process with PRISM</h2>
          <p className="lp-lead">
            Join hundreds of companies using ApexNeural's PRISM platform, Precision Recruitment Intelligence & Selection Mechanism, to make data-driven hiring decisions faster and more accurately.
          </p>
          <ul className="lp-checks">
            {highlights.map((highlight, index) => (
              <li key={index}>
                <span className="lp-check"><Check /></span>
                {highlight}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
