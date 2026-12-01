import { Mail, Brain, Calendar, CheckCircle } from "lucide-react";

const steps = [
  {
    icon: Mail,
    title: "Collects & reads",
    description: "AI captures details from emails instantly."
  },
  {
    icon: Brain,
    title: "Analyzes & summarizes",
    description: "AI writes smart HR-ready insights."
  },
  {
    icon: Calendar,
    title: "Schedules automatically",
    description: "Manages availability & confirms meetings."
  },
  {
    icon: CheckCircle,
    title: "Tracks & decides",
    description: "AI suggests next actions based on feedback."
  }
];

const timelineCss = `
[data-landing] .lp-steps { display: grid; grid-template-columns: repeat(4, 1fr); gap: 24px; list-style: none; margin: 0; padding: 0; position: relative; }
[data-landing] .lp-step { position: relative; }
[data-landing] .lp-step-top { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
[data-landing] .lp-step-num { width: 28px; height: 28px; border-radius: 999px; border: 1px solid var(--border-strong); background: var(--surface); color: var(--text); font-size: 13px; font-weight: 600; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
[data-landing] .lp-step-line { flex: 1; height: 1px; background: var(--border-strong); }
[data-landing] .lp-step:last-child .lp-step-line { background: transparent; }
[data-landing] .lp-step-card { padding: 24px; }
[data-landing] .lp-step h3 { font-size: 16px; font-weight: 600; margin: 18px 0 6px; letter-spacing: -0.01em; }
[data-landing] .lp-step p { font-size: 15px; line-height: 1.6; color: var(--text-muted); margin: 0; }
[data-landing] .lp-flow-intro { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 56px; align-items: center; margin-bottom: 56px; }
[data-landing] .lp-flow-intro .lp-head { margin-bottom: 0; }
[data-landing] .lp-flow-photo { display: block; width: 100%; height: auto; aspect-ratio: 16 / 10; object-fit: cover; object-position: 68% 45%; border-radius: 16px; box-shadow: 0 20px 50px -30px rgba(16,18,22,.35); background: var(--surface-3); }
@media (max-width: 900px) { [data-landing] .lp-flow-intro { grid-template-columns: minmax(0, 1fr); gap: 28px; margin-bottom: 40px; } }
@media (max-width: 640px) { [data-landing] .lp-flow-photo { aspect-ratio: 4 / 3; border-radius: 12px; } }
@media (max-width: 1024px) { [data-landing] .lp-steps { grid-template-columns: repeat(2, 1fr); } [data-landing] .lp-step-line { background: transparent; } }
@media (max-width: 640px) {
  [data-landing] .lp-steps { grid-template-columns: 1fr; gap: 0; }
  [data-landing] .lp-step { display: grid; grid-template-columns: 28px 1fr; column-gap: 16px; padding-bottom: 24px; }
  [data-landing] .lp-step-top { flex-direction: column; margin: 0; gap: 0; align-self: stretch; }
  [data-landing] .lp-step-line { width: 1px; height: auto; flex: 1; background: var(--border-strong) !important; margin-top: 4px; margin-bottom: -24px; }
  [data-landing] .lp-step:last-child .lp-step-line { background: transparent !important; }
  [data-landing] .lp-step-card { padding: 20px; }
}
`;

export function WorkflowTimeline() {
  return (
    <section className="lp-section lp-alt">
      <style>{timelineCss}</style>
      <div className="lp-wrap">
        <div className="lp-flow-intro">
        <div className="lp-head">
          <div className="lp-label">Workflow</div>
          <h2 className="lp-h2">How PRISM works</h2>
          <p className="lp-lead">
            Four simple steps to transform your hiring process
          </p>
        </div>

        <img className="lp-flow-photo" src="/landing/ai-interview.png" width={1942} height={809} loading="lazy"
             alt="Candidate taking a PRISM AI interview from home on a laptop" />
        </div>

        <ol className="lp-steps">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <li key={index} className="lp-step">
                <div className="lp-step-top">
                  <span className="lp-step-num">{index + 1}</span>
                  <span className="lp-step-line" aria-hidden="true" />
                </div>
                <div className="lp-card lp-step-card">
                  <div className="lp-icon"><Icon /></div>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
