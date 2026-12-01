import { useState } from "react";
import { Play, Check, Sparkles } from "lucide-react";
import { DemoRequestForm } from "./DemoRequestForm";

const heroCss = `
[data-landing] .lp-hero { position: relative; padding: 96px 0 104px; overflow: hidden;
  background: radial-gradient(ellipse 60% 70% at 85% 40%, var(--accent-soft), transparent 70%), linear-gradient(180deg, var(--accent-soft) 0%, transparent 85%); }
[data-landing] .lp-hero-bg { position: absolute; inset: 0; pointer-events: none;
  background-image: linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px);
  background-size: 48px 48px; opacity: 0.55;
  -webkit-mask-image: radial-gradient(ellipse 70% 60% at 70% 30%, #000 0%, transparent 75%);
  mask-image: radial-gradient(ellipse 70% 60% at 70% 30%, #000 0%, transparent 75%); }
[data-landing] .lp-hero-grid { position: relative; display: grid; grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.15fr); gap: 56px; align-items: center; }
[data-landing] .lp-kicker { display: inline-flex; align-items: center; gap: 10px; padding: 4px 12px 4px 4px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface); font-size: 13px; color: var(--text-muted); margin-bottom: 28px; max-width: 100%; }
[data-landing] .lp-kicker b { font-weight: 600; color: var(--primary-contrast); background: var(--primary); border-radius: 999px; padding: 2px 10px; font-size: 12px; flex-shrink: 0; }
[data-landing] .lp-kicker span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
[data-landing] .lp-hero h1 { font-size: 56px; line-height: 1.04; font-weight: 600; letter-spacing: -0.035em; margin: 0 0 24px; }
[data-landing] .lp-hero h1 em { font-style: normal; color: var(--accent-text); display: block; }
[data-landing] .lp-hero-copy { font-size: 18px; line-height: 1.65; color: var(--text-muted); max-width: 540px; margin: 0 0 36px; }
[data-landing] .lp-hero-ctas { display: flex; gap: 12px; flex-wrap: wrap; }
[data-landing] .lp-hero-note { margin-top: 28px; display: flex; gap: 20px; flex-wrap: wrap; font-size: 14px; color: var(--text-muted); }
[data-landing] .lp-hero-note span { display: inline-flex; align-items: center; gap: 6px; }
[data-landing] .lp-hero-note svg { width: 15px; height: 15px; color: var(--accent-text); }

[data-landing] .lp-mock { position: relative; background: var(--surface); border: 1px solid var(--border); border-radius: 14px; box-shadow: 0 1px 2px rgba(16,18,22,.05), 0 24px 48px -24px rgba(16,18,22,.18); overflow: hidden; }
[data-landing] .lp-mock-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 20px; border-bottom: 1px solid var(--border); background: var(--surface-2); }
[data-landing] .lp-mock-person { display: flex; align-items: center; gap: 12px; min-width: 0; }
[data-landing] .lp-avatar { width: 36px; height: 36px; border-radius: 999px; background: var(--surface-3); border: 1px solid var(--border); color: var(--text-2); font-size: 13px; font-weight: 600; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
[data-landing] .lp-mock-body { padding: 20px; display: grid; gap: 12px; }
[data-landing] .lp-mock-title { font-size: 15px; font-weight: 600; color: var(--text); margin: 0; }
[data-landing] .lp-mock-sub { font-size: 13px; color: var(--text-muted); margin: 0; }
[data-landing] .lp-score { display: flex; align-items: baseline; gap: 2px; }
[data-landing] .lp-score b { font-size: 22px; font-weight: 600; color: var(--text); }
[data-landing] .lp-score span { font-size: 13px; color: var(--text-muted); }
[data-landing] .lp-insight { display: flex; gap: 12px; padding: 14px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); }
[data-landing] .lp-insight-icon { width: 28px; height: 28px; border-radius: 8px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
[data-landing] .lp-insight-icon svg { width: 15px; height: 15px; }
[data-landing] .lp-insight p { margin: 0; }
[data-landing] .lp-insight .t { font-size: 14px; font-weight: 600; color: var(--text); margin-bottom: 2px; }
[data-landing] .lp-insight .d { font-size: 13px; line-height: 1.5; color: var(--text-muted); }
[data-landing] .lp-stats { display: grid; grid-template-columns: repeat(3, 1fr); border: 1px solid var(--border); border-radius: 10px; overflow: hidden; }
[data-landing] .lp-stats > div { padding: 12px 14px; }
[data-landing] .lp-stats > div + div { border-left: 1px solid var(--border); }
[data-landing] .lp-stats b { display: block; font-size: 20px; font-weight: 600; color: var(--text); }
[data-landing] .lp-stats span { font-size: 13px; color: var(--text-muted); }
[data-landing] .lp-meter { height: 6px; border-radius: 999px; background: var(--surface-3); overflow: hidden; }
[data-landing] .lp-meter i { display: block; height: 100%; width: 94%; background: var(--accent); border-radius: 999px; }
[data-landing] .lp-hero-visual { position: relative; padding: 56px 0; }
[data-landing] .lp-hero-photo { position: absolute; top: 0; right: 0; bottom: 0; width: 66%; height: 100%; object-fit: cover; object-position: 78% 40%; border-radius: 20px; box-shadow: 0 30px 70px -32px rgba(16,18,22,.4); background: var(--surface-3); }
[data-landing] .lp-hero-visual .lp-mock { position: relative; z-index: 1; width: 68%; }
@media (max-width: 1024px) {
  [data-landing] .lp-hero-grid { grid-template-columns: minmax(0, 1fr); gap: 56px; }
}
@media (max-width: 640px) {
  [data-landing] .lp-hero-visual { padding: 0; }
  [data-landing] .lp-hero-photo { position: relative; width: 100%; height: auto; aspect-ratio: 4 / 3; border-radius: 14px; }
  [data-landing] .lp-hero-visual .lp-mock { position: relative; width: auto; margin: -48px 12px 0; }
}
@media (max-width: 640px) {
  [data-landing] .lp-hero { padding: 48px 0 64px; }
  [data-landing] .lp-hero h1 { font-size: 40px; }
  [data-landing] .lp-kicker { border-radius: 12px; align-items: flex-start; padding: 6px 12px 6px 6px; }
  [data-landing] .lp-kicker span { white-space: normal; line-height: 1.4; padding-top: 1px; }
  [data-landing] .lp-hero-note { gap: 10px 16px; }
  [data-landing] .lp-hero-copy { font-size: 16px; }
  [data-landing] .lp-hero-ctas .lp-btn { flex: 1 1 100%; }
  [data-landing] .lp-mock-body { padding: 16px; }
  [data-landing] .lp-stats > div { padding: 10px; }
}
`;

export function HeroSection() {
  const [isDemoFormOpen, setIsDemoFormOpen] = useState(false);

  return (
    <section className="lp-hero">
      <style>{heroCss}</style>
      <div className="lp-hero-bg" aria-hidden="true" />

      <div className="lp-wrap lp-hero-grid">
        {/* Left column: message */}
        <div>
          <div className="lp-kicker">
            <b>PRISM</b>
            <span>Precision Recruitment Intelligence & Selection Mechanism</span>
          </div>

          <h1>
            Hire smarter. Decide faster. <em>Powered by AI.</em>
          </h1>

          <p className="lp-hero-copy">
            PRISM analyzes resumes, compares them with your best employees, and delivers smart AI-written summaries that help HRs make confident decisions, reducing manual work by 80–85%.
          </p>

          <div className="lp-hero-ctas">
            <button type="button" className="lp-btn lp-btn-lg lp-btn-primary" onClick={() => setIsDemoFormOpen(true)}>
              Request demo
            </button>
            <a
              className="lp-btn lp-btn-lg lp-btn-secondary"
              href="https://www.youtube.com/watch?v=JUDzMxTt4ic"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Play />
              Watch PRISM in action
            </a>
          </div>

          <div className="lp-hero-note">
            <span><Check />Resume screening</span>
            <span><Check />AI interviews</span>
            <span><Check />Scheduling</span>
          </div>
        </div>

        {/* Right column: photo + product preview floating over it */}
        <div className="lp-hero-visual">
        <img className="lp-hero-photo" src="/landing/hero.png" width={1448} height={1086}
             alt="HR manager reviewing AI candidate summaries on a laptop" fetchPriority="high" />
        <div className="lp-mock" aria-label="AI analysis summary preview">
          <div className="lp-mock-bar">
            <div className="lp-mock-person">
              <div className="lp-avatar">PS</div>
              <div style={{ minWidth: 0 }}>
                <p className="lp-mock-title">AI Analysis Summary</p>
                <p className="lp-mock-sub">Senior Backend Engineer</p>
              </div>
            </div>
            <span className="lp-pill lp-pill-accent">AI Powered</span>
          </div>

          <div className="lp-mock-body">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
              <div style={{ flex: 1 }}>
                <p className="lp-mock-sub" style={{ marginBottom: 8 }}>Overall match</p>
                <div className="lp-meter"><i /></div>
              </div>
              <div className="lp-score lp-tnum"><b>Score: 94</b><span>/100</span></div>
            </div>

            <div className="lp-insight">
              <div className="lp-insight-icon" style={{ background: 'var(--success-soft)', color: 'var(--success-text)' }}><Check /></div>
              <div>
                <p className="t">Strong Technical Match</p>
                <p className="d">Candidate shows excellent alignment with senior engineers in your team</p>
              </div>
            </div>

            <div className="lp-insight">
              <div className="lp-insight-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}><Sparkles /></div>
              <div>
                <p className="t">Decision Hint</p>
                <p className="d">Recommended for immediate interview. Top 5% match this quarter.</p>
              </div>
            </div>

            <div className="lp-stats lp-tnum">
              <div><b>8</b><span>Years Exp.</span></div>
              <div><b>12</b><span>Skills Match</span></div>
              <div><b>A+</b><span>Culture Fit</span></div>
            </div>
          </div>
        </div>
        </div>
      </div>

      <DemoRequestForm open={isDemoFormOpen} onOpenChange={setIsDemoFormOpen} />
    </section>
  );
}
