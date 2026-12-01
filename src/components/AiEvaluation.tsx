
/** JD match score + recommendation, read from the structured assessment or (older records) from the report text. */
export function getJdScore(applicant: any): { score: number | null; recommendation: string | null } {
    const jm = applicant?.ai_assessment?.jd_match;
    if (jm && typeof jm.score === 'number') {
        return { score: jm.score, recommendation: jm.recommendation || null };
    }
    const text: string = applicant?.additional_details || applicant?.profile?.additional_details || '';
    const m = text.match(/JD Relevance Score:\s*(\d{1,3})\s*\/\s*100/i);
    const r = text.match(/Recommendation:\s*(Strong Yes|Yes|Maybe|No)\b/i);
    return {
        score: m ? Number(m[1]) : null,
        recommendation: r ? r[1].toLowerCase().replace(' ', '_') : null,
    };
}

const REC_LABEL: Record<string, string> = { strong_yes: 'Strong yes', yes: 'Yes', maybe: 'Maybe', no: 'No' };

function tone(rec: string | null, score: number | null) {
    const r = rec || (score === null ? '' : score >= 85 ? 'strong_yes' : score >= 70 ? 'yes' : score >= 50 ? 'maybe' : 'no');
    if (r === 'strong_yes' || r === 'yes') return { bg: 'var(--success-soft)', fg: 'var(--success-text)', bd: 'var(--success-border)' };
    if (r === 'maybe') return { bg: 'var(--warning-soft)', fg: 'var(--warning-text)', bd: 'var(--warning-border)' };
    if (r === 'no') return { bg: 'var(--danger-soft)', fg: 'var(--danger-text)', bd: 'var(--danger-border)' };
    return { bg: 'var(--surface-3)', fg: 'var(--text-muted)', bd: 'var(--border)' };
}

/** Small badge for candidate rows: "87 · Strong yes". Shows "No AI score" when the application had no AI screening. */
export function JdScoreBadge({ applicant }: { applicant: any }) {
    const { score, recommendation } = getJdScore(applicant);
    const t = tone(recommendation, score);
    const label = score === null ? 'No AI score' : `${score} · ${REC_LABEL[recommendation || ''] || '-'}`;
    return (
        <span
            data-testid="jd-score-badge"
            title={score === null ? 'No AI job-match score for this application' : `AI job-match score ${score}/100 - ${REC_LABEL[recommendation || ''] || ''}`}
            style={{
                display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap',
                fontSize: 12, fontWeight: 600, lineHeight: '18px', padding: '1px 9px', borderRadius: 999,
                background: t.bg, color: t.fg, border: `1px solid ${t.bd}`, verticalAlign: 'middle',
            }}
        >
            {score !== null && <span style={{ fontWeight: 500, opacity: 0.85 }}>JD</span>}
            {label}
        </span>
    );
}

const STATUS_COLOR: Record<string, string> = {
    'met': 'var(--success-text)', 'partly met': 'var(--warning-text)', 'missing': 'var(--danger-text)',
};

/** Readable AI evaluation: section titles, bold labels, coloured requirement checks. */
export function EvaluationText({ text }: { text: string }) {
    const lines = (text || '').split('\n').map((l) => l.trim()).filter(Boolean);
    return (
        <div data-testid="ai-evaluation-text" style={{ fontSize: 13, lineHeight: 1.7, color: 'var(--text-2)' }}>
            {lines.map((line, i) => {
                if (/^-{2,}\s*AI Evaluation\s*-{2,}$/i.test(line)) {
                    return <p key={i} style={{ margin: '14px 0 6px', fontWeight: 700, fontSize: 14, color: 'var(--text)' }}>AI evaluation</p>;
                }
                const req = line.match(/^-\s*(Met|Partly met|Missing):\s*(.*)$/i);
                if (req) {
                    const status = req[1].toLowerCase();
                    return (
                        <p key={i} style={{ margin: '0 0 4px', paddingLeft: 10 }}>
                            <strong style={{ color: STATUS_COLOR[status] || 'var(--text)', fontWeight: 700 }}>{req[1]}:</strong> {req[2]}
                        </p>
                    );
                }
                const colon = line.indexOf(':');
                const isHeading = colon < 0 && line.length <= 70;
                if (isHeading) {
                    return <p key={i} style={{ margin: i === 0 ? '0 0 6px' : '14px 0 6px', fontWeight: 700, fontSize: 14, color: 'var(--text)' }}>{line}</p>;
                }
                if (colon > 0 && colon <= 45 && !line.startsWith('-')) {
                    const key = line.slice(0, colon).trim();
                    const value = line.slice(colon + 1).trim();
                    const strong = /score|recommendation/i.test(key);
                    return (
                        <p key={i} style={{ margin: '0 0 4px' }}>
                            <strong style={{ fontWeight: 700, color: 'var(--text)' }}>{key}:</strong>{' '}
                            <span style={strong ? { fontWeight: 700, color: 'var(--accent-text)' } : undefined}>{value}</span>
                        </p>
                    );
                }
                return <p key={i} style={{ margin: '0 0 4px' }}>{line}</p>;
            })}
        </div>
    );
}
