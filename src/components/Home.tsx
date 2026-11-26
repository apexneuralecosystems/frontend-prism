import { Header } from "./Header";
import { HeroSection } from "./HeroSection";
import { FeaturesGrid } from "./FeaturesGrid";
import { WorkflowTimeline } from "./WorkflowTimeline";
import { ShowcaseSection } from "./ShowcaseSection";
import { BenefitsSection } from "./BenefitsSection";
import { CTAFooter } from "./CTAFooter";

// Landing page styles. Scoped under [data-landing]; every colour is a theme token so the
// page follows light/dark mode like the rest of PRISM.
const landingCss = `
[data-landing] { background: var(--bg); color: var(--text); min-height: 100vh; overflow-x: clip; }
[data-landing] h1, [data-landing] h2, [data-landing] h3 { letter-spacing: -0.022em; color: var(--text); text-wrap: balance; }
[data-landing] p { text-wrap: pretty; }
[data-landing] .lp-wrap { max-width: 1200px; margin: 0 auto; padding: 0 32px; }
[data-landing] .lp-section { padding: 96px 0; }
[data-landing] > div[id] + div[id] > .lp-section { border-top: 1px solid var(--border); }
[data-landing] .lp-section.lp-alt { background: var(--surface-2); }
[data-landing] .lp-label { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: var(--accent-text); margin-bottom: 14px; }
[data-landing] .lp-h2 { font-size: 40px; line-height: 1.12; font-weight: 600; margin: 0 0 16px; max-width: 680px; }
[data-landing] .lp-lead { font-size: 18px; line-height: 1.6; color: var(--text-muted); max-width: 620px; margin: 0; }
[data-landing] .lp-head { margin-bottom: 56px; }
[data-landing] .lp-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 18px; border-radius: 10px; font-size: 14px; font-weight: 600; white-space: nowrap; cursor: pointer; border: 1px solid transparent; text-decoration: none; transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease; }
[data-landing] .lp-btn-lg { height: 44px; padding: 0 20px; font-size: 15px; }
[data-landing] .lp-btn-primary { background: var(--primary); color: var(--primary-contrast); }
[data-landing] .lp-btn-primary:hover { background: var(--primary-hover); }
[data-landing] .lp-btn-secondary { background: var(--surface); color: var(--text); border-color: var(--border-strong); }
[data-landing] .lp-btn-secondary:hover { background: var(--surface-3); }
[data-landing] .lp-btn-ghost { background: transparent; color: var(--text-2); }
[data-landing] .lp-btn-ghost:hover { background: var(--surface-3); color: var(--text); }
[data-landing] .lp-btn svg { width: 16px; height: 16px; }
[data-landing] .lp-card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; }
[data-landing] .lp-pill { display: inline-flex; align-items: center; gap: 6px; height: 24px; padding: 0 10px; border-radius: 999px; font-size: 12px; font-weight: 600; white-space: nowrap; }
[data-landing] .lp-pill-accent { background: var(--accent-soft); color: var(--accent-text); border: 1px solid var(--accent-border); }
[data-landing] .lp-pill-neutral { background: var(--surface-3); color: var(--text-2); border: 1px solid var(--border); }
[data-landing] .lp-icon { width: 36px; height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center; background: var(--accent-soft); border: 1px solid var(--accent-border); color: var(--accent-text); flex-shrink: 0; }
[data-landing] .lp-icon svg { width: 18px; height: 18px; }
[data-landing] .lp-grid-2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 72px; align-items: center; }
[data-landing] .lp-tnum { font-variant-numeric: tabular-nums; }
[data-landing] a:focus-visible, [data-landing] button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@media (max-width: 1024px) {
  [data-landing] .lp-grid-2 { grid-template-columns: minmax(0, 1fr); gap: 48px; }
}
@media (max-width: 640px) {
  [data-landing] .lp-wrap { padding: 0 16px; }
  [data-landing] .lp-section { padding: 72px 0; }
  [data-landing] .lp-h2 { font-size: 30px; }
  [data-landing] .lp-lead { font-size: 16px; }
  [data-landing] .lp-head { margin-bottom: 36px; }
}
`;

export function Home() {
    return (
        <div data-landing="">
            <style>{landingCss}</style>
            <Header />

            <div id="hero_section">
                <HeroSection />
            </div>

            <div id="features">
                <FeaturesGrid />
            </div>

            <div id="how-it-works">
                <WorkflowTimeline />
            </div>

            <div id="showcase_section">
                <ShowcaseSection />
            </div>

            <div id="benefits">
                <BenefitsSection />
            </div>

            <div id="contact">
                <CTAFooter />
            </div>
        </div>
    );
}
