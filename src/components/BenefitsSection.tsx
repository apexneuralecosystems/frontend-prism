import { TrendingUp, Clock, CheckCircle2, Mail } from "lucide-react";

const benefits = [
  {
    icon: TrendingUp,
    stat: "80-85%",
    label: "Cuts manual HR tasks by 80–85%"
  },
  {
    icon: Clock,
    stat: "Seconds",
    label: "Delivers AI summaries in seconds"
  },
  {
    icon: CheckCircle2,
    stat: "Zero",
    label: "Zero missed follow-ups or slots"
  },
  {
    icon: Mail,
    stat: "All-in-One",
    label: "Works right from your email and calendar"
  }
];

const candidates: { name: string; role: string; exp: string; score: string; tags: string[]; tone: string }[] = [
  { name: 'Sarah Chen', role: 'Senior Product Designer', exp: '7 years exp.', score: '98/100', tags: ['AI Match', 'Ready'], tone: 'success' },
  { name: 'Marcus Johnson', role: 'Full-Stack Engineer', exp: '5 years exp.', score: '92/100', tags: ['Scheduled', 'Tomorrow 2PM'], tone: 'accent' },
  { name: 'Emily Rodriguez', role: 'Data Scientist', exp: '4 years exp.', score: '88/100', tags: ['In Review'], tone: 'warning' },
];

const benefitsCss = `
[data-landing] .lp-stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; background: var(--border); border: 1px solid var(--border); border-radius: 12px; overflow: hidden; margin-top: 40px; }
[data-landing] .lp-stat { background: var(--surface); padding: 24px; }
[data-landing] .lp-stat-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
[data-landing] .lp-stat-top svg { width: 18px; height: 18px; color: var(--text-subtle); flex-shrink: 0; }
[data-landing] .lp-stat b { font-size: 30px; font-weight: 600; letter-spacing: -0.03em; color: var(--text); line-height: 1.1; }
[data-landing] .lp-stat p { font-size: 15px; line-height: 1.5; color: var(--text-muted); margin: 0; }
[data-landing] .lp-cand { padding: 16px 20px; border-top: 1px solid var(--border); }
[data-landing] .lp-cand-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
[data-landing] .lp-cand-meta { display: flex; gap: 12px; flex-wrap: wrap; font-size: 13px; color: var(--text-muted); margin: 4px 0 10px 44px; }
[data-landing] .lp-cand-tags { display: flex; gap: 6px; flex-wrap: wrap; margin-left: 44px; }
@media (max-width: 640px) {
  [data-landing] .lp-stat-grid { grid-template-columns: 1fr; }
  [data-landing] .lp-stat { padding: 20px; }
  [data-landing] .lp-cand { padding: 14px 16px; }
  [data-landing] .lp-cand-meta, [data-landing] .lp-cand-tags { margin-left: 0; }
}
`;

const toneStyle = (tone: string) => ({
  background: `var(--${tone}-soft)`,
  color: `var(--${tone}-text)`,
  border: `1px solid var(--${tone}-border)`,
});

export function BenefitsSection() {
  return (
    <section className="lp-section lp-alt">
      <style>{benefitsCss}</style>
      <div className="lp-wrap lp-grid-2">
        {/* Left: impact stats */}
        <div>
          <div className="lp-label">Benefits</div>
          <h2 className="lp-h2">Real impact on your hiring process</h2>

          <div className="lp-stat-grid">
            {benefits.map((benefit, index) => {
              const Icon = benefit.icon;
              return (
                <div key={index} className="lp-stat">
                  <div className="lp-stat-top">
                    <b className="lp-tnum">{benefit.stat}</b>
                    <Icon />
                  </div>
                  <p>{benefit.label}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: pipeline preview */}
        <div className="lp-mock" aria-label="Candidate pipeline preview">
          <div className="lp-pipe-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '18px 20px' }}>
            <p className="lp-mock-title">Candidate Pipeline</p>
            <span className="lp-pill lp-pill-neutral">Live Dashboard</span>
          </div>

          {candidates.map((c) => (
            <div key={c.name} className="lp-cand">
              <div className="lp-cand-top">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                  <div className="lp-avatar" style={{ width: 32, height: 32, fontSize: 12 }}>{c.name.split(' ').map((p) => p[0]).join('')}</div>
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>{c.name}</p>
                </div>
                <span className="lp-pill lp-tnum" style={toneStyle(c.tone)}>{c.score}</span>
              </div>
              <div className="lp-cand-meta">
                <span>{c.role}</span>
                <span>{c.exp}</span>
              </div>
              <div className="lp-cand-tags">
                {c.tags.map((t) => <span key={t} className="lp-pill lp-pill-neutral">{t}</span>)}
              </div>
            </div>
          ))}

          <div className="lp-pipe-foot" style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '14px 20px', borderTop: '1px solid var(--border)', background: 'var(--surface-2)' }}>
            <b className="lp-tnum" style={{ fontSize: 20, fontWeight: 600, color: 'var(--text)' }}>156</b>
            <span style={{ fontSize: 14, color: 'var(--text-muted)' }}>Hours Saved This Month</span>
          </div>
        </div>
      </div>
    </section>
  );
}
