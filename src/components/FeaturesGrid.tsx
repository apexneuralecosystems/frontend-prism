import {
  Brain,
  BarChart3,
  Lightbulb,
  Calendar,
  MessageSquare,
  Zap
} from "lucide-react";

const features = [
  {
    icon: Brain,
    title: "AI resume understanding",
    subtitle: "Reads resumes and builds instant summaries."
  },
  {
    icon: BarChart3,
    title: "Comparison intelligence",
    subtitle: "Benchmarks candidates against top employees."
  },
  {
    icon: Lightbulb,
    title: "Smart recommendations",
    subtitle: "Suggests best-fit roles and scores."
  },
  {
    icon: Calendar,
    title: "Automated scheduling",
    subtitle: "Manages interview slots and calendar updates."
  },
  {
    icon: MessageSquare,
    title: "AI-driven feedback insights",
    subtitle: "Summarizes panel feedback into quick notes."
  },
  {
    icon: Zap,
    title: "End-to-end automation",
    subtitle: "From resume to offer with no manual follow-up."
  }
];

const featuresCss = `
[data-landing] .lp-features { display: grid; grid-template-columns: repeat(3, 1fr); border: 1px solid var(--border); border-radius: 12px; overflow: hidden; background: var(--border); gap: 1px; }
[data-landing] .lp-feature { background: var(--surface); padding: 32px 28px; }
[data-landing] .lp-feature h3 { font-size: 16px; font-weight: 600; margin: 20px 0 6px; letter-spacing: -0.01em; }
[data-landing] .lp-feature p { font-size: 15px; line-height: 1.6; color: var(--text-muted); margin: 0; }
@media (max-width: 1024px) { [data-landing] .lp-features { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 640px) {
  [data-landing] .lp-features { grid-template-columns: 1fr; }
  [data-landing] .lp-feature { padding: 24px 20px; display: grid; grid-template-columns: 36px 1fr; column-gap: 16px; }
  [data-landing] .lp-feature h3 { margin: 6px 0 4px; }
  [data-landing] .lp-feature p { grid-column: 2; }
  [data-landing] .lp-feature .lp-icon { grid-row: span 2; }
}
`;

export function FeaturesGrid() {
  return (
    <section className="lp-section">
      <style>{featuresCss}</style>
      <div className="lp-wrap">
        <div className="lp-head">
          <div className="lp-label">Features</div>
          <h2 className="lp-h2">Everything you need to automate hiring</h2>
          <p className="lp-lead">
            AI-powered features that transform your recruitment workflow from end to end
          </p>
        </div>

        <div className="lp-features">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <div key={index} className="lp-feature">
                <div className="lp-icon"><Icon /></div>
                <h3>{feature.title}</h3>
                <p>{feature.subtitle}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
