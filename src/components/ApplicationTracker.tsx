import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { API_BASE_URL, parseServerDate } from '../config/api';
import { CompanyName } from './CompanyProfileModal';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';

type Round = {
    round: string;
    mode: string;
    date?: string;
    time?: string;
    status: 'completed' | 'scheduled' | 'invited';
    result: string;
    meeting_link?: string;
    location?: string;
    interview_link?: string;
};

const STATUS: Record<string, { label: string; color: string; note: string }> = {
    applied: { label: 'Applied', color: 'var(--accent-text)', note: 'The hiring team will review your application soon.' },
    processing: { label: 'Under review', color: 'var(--accent-text)', note: 'Your application is being reviewed.' },
    decision_pending: { label: 'Under review', color: 'var(--accent-text)', note: 'Your application is being reviewed.' },
    decision_pending_review: { label: 'Under review', color: 'var(--accent-text)', note: 'Your application is being reviewed.' },
    selected_for_interview: { label: 'In interview process', color: 'var(--accent-text)', note: 'You are shortlisted. Watch your email for interview details.' },
    invitation_sent: { label: 'Interview invitation sent', color: 'var(--accent-text)', note: 'Check your email for the interview invitation.' },
    selected: { label: 'Selected', color: 'var(--success-text)', note: 'Congratulations! The team will share offer details soon.' },
    offer_sent: { label: 'Offer sent', color: 'var(--success-text)', note: 'Your offer letter has been sent to your email.' },
    offer_accepted: { label: 'Offer accepted', color: 'var(--success-text)', note: 'Welcome aboard!' },
    rejected: { label: 'Not selected', color: 'var(--text-muted)', note: 'Thank you for your time. We encourage you to apply for future openings.' },
    hr_decision_pending: { label: 'Under review', color: 'var(--accent-text)', note: 'Your final round is complete. The hiring team is making the final decision.' },
    on_hold: { label: 'On hold', color: 'var(--warning-text)', note: 'The hiring team has put your application on hold. They will contact you with an update.' },
};

export function ApplicationTracker() {
    const { token } = useParams();
    const [app, setApp] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);

    const loadApplication = (silent = false) =>
        fetch(`${API_BASE_URL}/api/public/applications/${encodeURIComponent(token || '')}`)
            .then(async (r) => {
                if (!r.ok) throw new Error('We could not find this application. Please use the link from your email.');
                const d = await r.json();
                setApp(d.application);
                setError(null);
            })
            .catch((e) => { if (!silent) setError(e.message); });

    useEffect(() => {
        loadApplication();
    }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

    // Keep this page current without a manual refresh (every 20s while visible, and on return to the tab)
    const silentReloadRef = useRef<() => void>(() => {});
    silentReloadRef.current = () => { if (token) loadApplication(true); };
    useEffect(() => {
        const reloadIfVisible = () => {
            if (document.visibilityState === 'visible') silentReloadRef.current();
        };
        const timer = window.setInterval(reloadIfVisible, 20000);
        window.addEventListener('focus', reloadIfVisible);
        document.addEventListener('visibilitychange', reloadIfVisible);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener('focus', reloadIfVisible);
            document.removeEventListener('visibilitychange', reloadIfVisible);
        };
    }, []);

    const st = app ? STATUS[app.status] || { label: String(app.status).replace(/_/g, ' '), color: 'var(--accent-text)', note: '' } : null;
    const rounds: Round[] = app?.rounds || [];

    const dotColor = (r: Round) =>
        r.status === 'completed'
            ? /not selected|did not attend|declined/i.test(r.result)
                ? 'var(--text-subtle)'
                : 'var(--success-text)'
            : r.status === 'scheduled'
              ? 'var(--accent)'
              : 'var(--warning-text)';
    const workMode = (() => {
        const mode = app?.work_mode ?? app?.job?.work_mode;
        if (mode === 'onsite') return 'On-site';
        if (mode === 'remote') return 'Remote';
        if (mode === 'hybrid') {
            const days = app?.office_days ?? app?.job?.office_days;
            return days ? `Hybrid - ${days} ${Number(days) === 1 ? 'day' : 'days'} in office` : 'Hybrid';
        }
        return null;
    })();
    const card: React.CSSProperties = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, boxShadow: 'var(--shadow-xs)' };
    const btn: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', height: 36, padding: '0 14px', marginTop: 10, borderRadius: 10, fontWeight: 600, fontSize: 14, textDecoration: 'none' };

    return (
        <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '0 16px 48px', boxSizing: 'border-box', color: 'var(--text)' }}>
            <div style={{ maxWidth: 680, margin: '0 auto' }}>
                <header style={{ display: 'flex', alignItems: 'center', gap: 10, height: 64, marginBottom: 20, borderBottom: '1px solid var(--border)' }}>
                    <BrandMark size={28} radius={7} />
                    <div style={{ fontSize: 15, color: 'var(--text)', fontWeight: 600, flex: 1 }}>Application status</div>
                    <ThemeToggle size={36} />
                </header>
                {error && (
                    <div role="alert" style={{ ...card, padding: 20, color: 'var(--danger-text)', borderColor: 'var(--danger-border)', fontSize: 15 }}>{error}</div>
                )}
                {!app && !error && <div style={{ color: 'var(--text-muted)', fontSize: 15, padding: '24px 0' }}>Loading…</div>}
                {app && st && (
                    <>
                        <div style={{ padding: '4px 0 20px' }}>
                            <h1 style={{ margin: 0, fontSize: 26, lineHeight: 1.2, fontWeight: 650, letterSpacing: '-0.015em', color: 'var(--text)' }}>{app.role || 'Your application'}</h1>
                            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 14px', fontSize: 15, color: 'var(--text-muted)', marginTop: 6 }}>
                                <span style={{ color: 'var(--text-2)', fontWeight: 500 }}>
                                    <CompanyName jobId={app.job_id} name={app.company?.name} />
                                </span>
                                {app.location && <span>{app.location}</span>}
                                {workMode && <span style={{ display: 'inline-flex', alignItems: 'center', height: 24, padding: '0 10px', borderRadius: 999, border: '1px solid var(--accent-border)', background: 'var(--accent-soft)', color: 'var(--accent-text)', fontSize: 13, fontWeight: 600 }}>{workMode}</span>}
                            </div>
                        </div>

                        <section style={{ ...card, padding: 20 }}>
                            <div style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 500 }}>Current status</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
                                <span aria-hidden style={{ width: 10, height: 10, borderRadius: 999, background: st.color, boxShadow: '0 0 0 4px var(--surface-3)', flexShrink: 0 }} />
                                <div style={{ fontSize: 20, fontWeight: 650, color: 'var(--text)', letterSpacing: '-0.01em' }}>{st.label}</div>
                            </div>
                            {st.note && <div style={{ fontSize: 15, lineHeight: 1.55, color: 'var(--text-2)', marginTop: 8 }}>{st.note}</div>}
                            {app.applied_at && (
                                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                                    Applied on {parseServerDate(app.applied_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </div>
                            )}
                        </section>

                        <section style={{ ...card, padding: 20, marginTop: 16 }}>
                            <h2 style={{ fontSize: 16, fontWeight: 650, color: 'var(--text)', margin: '0 0 16px' }}>Interview rounds</h2>
                            {rounds.length === 0 && <div style={{ fontSize: 15, color: 'var(--text-muted)' }}>No interview rounds yet.</div>}
                            <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                                {rounds.map((r, i) => (
                                    <li key={i} style={{ display: 'flex', gap: 14 }}>
                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 14, flexShrink: 0 }}>
                                            <span style={{ width: 12, height: 12, borderRadius: 999, marginTop: 5, background: r.status === 'completed' ? dotColor(r) : 'var(--surface)', border: `2px solid ${dotColor(r)}`, boxSizing: 'border-box' }} />
                                            {i < rounds.length - 1 && <span style={{ flex: 1, width: 2, background: 'var(--border)', margin: '4px 0' }} />}
                                        </div>
                                        <div style={{ minWidth: 0, flex: 1, paddingBottom: i < rounds.length - 1 ? 20 : 0 }}>
                                            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                                                <span style={{ fontWeight: 600, fontSize: 15, color: 'var(--text)' }}>{r.round}</span>
                                                {r.mode && <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)', border: '1px solid var(--border)', borderRadius: 999, padding: '1px 8px' }}>{r.mode}</span>}
                                            </div>
                                            <div style={{ fontSize: 14, color: 'var(--text-2)', marginTop: 3 }}>{r.result}</div>
                                            {(r.date || r.time) && <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>{[r.date, r.time].filter(Boolean).join(' ')}</div>}
                                            {r.status === 'scheduled' && r.meeting_link && (
                                                <a href={r.meeting_link} target="_blank" rel="noopener noreferrer" style={{ ...btn, border: '1px solid var(--border-strong)', color: 'var(--text)', background: 'var(--surface)' }}>Join meeting</a>
                                            )}
                                            {r.status === 'scheduled' && !r.meeting_link && r.location && <div style={{ fontSize: 14, color: 'var(--text-2)', marginTop: 4 }}>Location: {r.location}</div>}
                                            {r.status === 'invited' && r.interview_link && (
                                                <a href={r.interview_link} style={{ ...btn, background: 'var(--cta)', color: '#fff' }}>Start AI interview</a>
                                            )}
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        </section>
                        <p style={{ fontSize: 14, color: 'var(--text-muted)', margin: '20px 0 0', lineHeight: 1.55 }}>
                            Want all your applications in one place? <a href="/auth" style={{ color: 'var(--accent-text)', fontWeight: 600 }}>Create a PRISM account</a> with the same email.
                        </p>
                    </>
                )}
            </div>
        </div>
    );
}
