import { useState } from "react";
import { Mail } from "lucide-react";
import { DemoRequestForm } from "./DemoRequestForm";
import { BrandMark } from "./BrandMark";

const ctaCss = `
[data-landing] .lp-cta-wrap { padding: 0 0 77px; }
[data-landing] > div[id] + div[id] > footer .lp-cta-wrap { padding-top: 77px; border-top: 1px solid var(--border); }
[data-landing] .lp-cta { position: relative; overflow: hidden; border-radius: 16px; background: #1c1f24; color: #ffffff; padding: 58px 38px; text-align: center; border: 1px solid #2a2f37;
  background-image: radial-gradient(ellipse 60% 75% at 50% 50%, rgba(18,20,24,.88), rgba(18,20,24,.6)), url("/landing/team.png");
  background-size: cover; background-position: center; }
[data-landing] .lp-cta::before { content: ""; position: absolute; inset: 0; pointer-events: none;
  background-image: linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px);
  background-size: 40px 40px; -webkit-mask-image: radial-gradient(ellipse 60% 80% at 50% 0%, #000, transparent 75%); mask-image: radial-gradient(ellipse 60% 80% at 50% 0%, #000, transparent 75%); }
[data-landing] .lp-cta > * { position: relative; }
[data-landing] .lp-cta h2 { color: #ffffff; font-size: 32px; line-height: 1.12; font-weight: 600; margin: 0 0 13px; }
[data-landing] .lp-cta p { color: #c9ccd1; font-size: 15px; line-height: 1.6; max-width: 620px; margin: 0 auto; }
[data-landing] .lp-cta .lp-cta-sub { color: #9aa1ab; font-size: 14px; margin-top: 10px; }
[data-landing] .lp-cta-btns { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin-top: 29px; }
[data-landing] .lp-btn-teal { background: #0e8c7f; color: #ffffff; }
[data-landing] .lp-btn-teal:hover { background: #0b7469; }
[data-landing] .lp-btn-onDark { background: transparent; color: #ffffff; border-color: rgba(255,255,255,.24); }
[data-landing] .lp-btn-onDark:hover { background: rgba(255,255,255,.08); }
[data-landing] .lp-foot { border-top: 1px solid var(--border); padding: 22px 0; }
[data-landing] .lp-foot-row { display: flex; align-items: center; justify-content: space-between; gap: 13px; flex-wrap: wrap; }
[data-landing] .lp-foot-links { display: flex; gap: 16px; font-size: 14px; }
[data-landing] .lp-foot-links a { color: var(--text-muted); text-decoration: none; }
[data-landing] .lp-foot-links a:hover { color: var(--text); }
@media (max-width: 640px) {
  [data-landing] .lp-cta-wrap { padding-bottom: 51px; }
  [data-landing] > div[id] + div[id] > footer .lp-cta-wrap { padding-top: 51px; }
  [data-landing] .lp-cta { padding: 38px 16px; border-radius: 12px; }
  [data-landing] .lp-cta h2 { font-size: 24px; }
  [data-landing] .lp-cta p { font-size: 16px; }
  [data-landing] .lp-cta-btns .lp-btn { flex: 1 1 100%; }
  [data-landing] .lp-foot-row { flex-direction: column; align-items: flex-start; }
}
`;

export function CTAFooter() {
  const [isDemoFormOpen, setIsDemoFormOpen] = useState(false);

  return (
    <footer>
      <style>{ctaCss}</style>
      <div className="lp-cta-wrap">
        <div className="lp-wrap">
          <div className="lp-cta">
            <h2>Ready to see PRISM in action?</h2>
            <p>
              Experience how PRISM automates your entire recruitment workflow with intelligent AI summaries and smart scheduling.
            </p>
            <p className="lp-cta-sub">Precision Recruitment Intelligence & Selection Mechanism</p>

            <div className="lp-cta-btns">
              <button type="button" className="lp-btn lp-btn-lg lp-btn-teal" onClick={() => setIsDemoFormOpen(true)}>
                Book a demo
              </button>
              <a
                className="lp-btn lp-btn-lg lp-btn-onDark"
                href="https://calendly.com/anshul-jain-apexneural/ai-strategy-intro-call-with-anshul-jain?utm_source=schedule_from_linkedin"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Mail />
                Contact sales
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="lp-foot">
        <div className="lp-wrap lp-foot-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BrandMark size={28} radius={7} />
            <div>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--text)', lineHeight: 1.2 }}>ApexNeural</p>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.3 }}>AI-Powered Recruitment Solutions</p>
            </div>
          </div>

          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
            © 2025 ApexNeural. All rights reserved.
          </p>

          <div className="lp-foot-links">
            <a href="#">Privacy Policy</a>
            <a href="#">Terms of Service</a>
          </div>
        </div>
      </div>

      <DemoRequestForm open={isDemoFormOpen} onOpenChange={setIsDemoFormOpen} />
    </footer>
  );
}
