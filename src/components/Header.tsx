import { BrandMark } from "./BrandMark";
import { ThemeToggle } from "./ThemeToggle";

const headerCss = `
[data-landing] .lp-header { position: sticky; top: 0; z-index: 50; background: var(--surface-glass); backdrop-filter: saturate(1.4) blur(10px); -webkit-backdrop-filter: saturate(1.4) blur(10px); border-bottom: 1px solid var(--border); }
[data-landing] .lp-header-row { height: 64px; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
[data-landing] .lp-brand { display: flex; align-items: center; gap: 10px; text-decoration: none; min-width: 0; }
[data-landing] .lp-brand-name { font-size: 15px; font-weight: 600; color: var(--text); line-height: 1.15; }
[data-landing] .lp-brand-sub { font-size: 13px; color: var(--text-muted); line-height: 1.15; }
[data-landing] .lp-nav { display: flex; align-items: center; gap: 4px; }
[data-landing] .lp-nav a { font-size: 14px; font-weight: 500; color: var(--text-muted); text-decoration: none; padding: 8px 12px; border-radius: 8px; }
[data-landing] .lp-nav a:hover { color: var(--text); background: var(--surface-3); }
[data-landing] .lp-actions { display: flex; align-items: center; gap: 8px; }
@media (max-width: 900px) { [data-landing] .lp-nav { display: none; } }
@media (max-width: 640px) {
  [data-landing] .lp-brand-sub { display: none; }
  [data-landing] .lp-actions { gap: 6px; }
  [data-landing] .lp-actions .lp-btn { padding: 0 12px; height: 36px; font-size: 13px; }
  [data-landing] .lp-actions .lp-theme { display: none; }
}
`;

export function Header() {
  return (
    <header className="lp-header">
      <style>{headerCss}</style>
      <div className="lp-wrap lp-header-row">
        <a href="/" className="lp-brand" aria-label="ApexNeural PRISM home">
          <BrandMark size={32} radius={8} />
          <div>
            <p className="lp-brand-name">ApexNeural</p>
            <p className="lp-brand-sub">PRISM Platform</p>
          </div>
        </a>

        <nav className="lp-nav" aria-label="Main">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
          <a href="#benefits">Benefits</a>
          <a href="#contact">Contact</a>
        </nav>

        <div className="lp-actions">
          <span className="lp-theme"><ThemeToggle size={36} /></span>
          <button type="button" className="lp-btn lp-btn-ghost" onClick={() => window.location.href = '/auth'}>
            Sign in
          </button>
          <button type="button" className="lp-btn lp-btn-primary" onClick={() => window.location.href = '/auth?mode=signup'}>
            Get started
          </button>
        </div>
      </div>
    </header>
  );
}
