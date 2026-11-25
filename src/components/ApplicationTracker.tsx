import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';
import { CompanyName } from './CompanyProfileModal';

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
    applied: { label: 'Applied', color: '#2563eb', note: 'The hiring team will review your application soon.' },
    processing: { label: 'Under review', color: '#2563eb', note: 'Your application is being reviewed.' },
    decision_pending: { label: 'Under review', color: '#2563eb', note: 'Your application is being reviewed.' },
    decision_pending_review: { label: 'Under review', color: '#2563eb', note: 'Your application is being reviewed.' },
    selected_for_interview: { label: 'In interview process', color: '#7c3aed', note: 'You are shortlisted. Watch your email for interview details.' },
    invitation_sent: { label: 'Interview invitation sent', color: '#7c3aed', note: 'Check your email for the interview invitation.' },
    selected: { label: 'Selected', color: '#059669', note: 'Congratulations! The team will share offer details soon.' },
    offer_sent: { label: 'Offer sent', color: '#059669', note: 'Your offer letter has been sent to your email.' },
    offer_accepted: { label: 'Offer accepted', color: '#059669', note: 'Welcome aboard!' },
    rejected: { label: 'Not selected', color: '#64748b', note: 'Thank you for your time. We encourage you to apply for future openings.' },
};

export function ApplicationTracker() {
    const { token } = useParams();
    const [app, setApp] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetch(`${API_BASE_URL}/api/public/applications/${encodeURIComponent(token || '')}`)
            .then(async (r) => {
                if (!r.ok) throw new Error('We could not find this application. Please use the link from your email.');
                const d = await r.json();
                setApp(d.application);
            })
            .catch((e) => setError(e.message));
    }, [token]);

    const st = app ? STATUS[app.status] || { label: String(app.status).replace(/_/g, ' '), color: '#2563eb', note: '' } : null;
    const rounds: Round[] = app?.rounds || [];

    return (
        <div style={{ minHeight: '100vh', background: '#f1f5f9', padding: '32px 16px', boxSizing: 'border-box', fontFamily: 'Inter, system-ui, sans-serif' }}>
            <div style={{ maxWidth: 640, margin: '0 auto' }}>
                <div style={{ fontSize: 13, letterSpacing: '0.12em', color: '#64748b', fontWeight: 600, marginBottom: 8 }}>PRISM · APPLICATION STATUS</div>
                {error && (
                    <div style={{ background: '#fff', borderRadius: 16, padding: 24, color: '#b91c1c' }}>{error}</div>
                )}
                {!app && !error && <div style={{ color: '#64748b' }}>Loading…</div>}
                {app && st && (
                    <div style={{ background: '#fff', borderRadius: 16, padding: 24, boxShadow: '0 10px 30px rgba(15,23,42,0.08)' }}>
                        <h1 style={{ margin: 0, fontSize: 22, color: '#0f172a' }}>{app.role || 'Your application'}</h1>
                        <div style={{ fontSize: 15, color: '#475569', marginTop: 4 }}>
                            <CompanyName jobId={app.job_id} name={app.company?.name} />
                            {app.location ? ` · ${app.location}` : ''}
                        </div>
                        <div style={{ marginTop: 16, padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                            <div style={{ fontSize: 12, color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Current status</div>
                            <div style={{ fontSize: 18, fontWeight: 700, color: st.color, marginTop: 2 }}>{st.label}</div>
                            {st.note && <div style={{ fontSize: 14, color: '#475569', marginTop: 4 }}>{st.note}</div>}
                            {app.applied_at && (
                                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 6 }}>
                                    Applied on {new Date(app.applied_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </div>
                            )}
                        </div>

                        <h2 style={{ fontSize: 13, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em', margin: '22px 0 8px' }}>Interview rounds</h2>
                        {rounds.length === 0 && <div style={{ fontSize: 14, color: '#64748b' }}>No interview rounds yet.</div>}
                        {rounds.map((r, i) => (
                            <div key={i} style={{ display: 'flex', gap: 10, padding: '10px 0', borderTop: i ? '1px dashed #e2e8f0' : 'none' }}>
                                <span style={{ width: 10, height: 10, borderRadius: '50%', marginTop: 6, flexShrink: 0, background: r.status === 'completed' ? (/not selected|did not attend/i.test(r.result) ? '#94a3b8' : '#10b981') : r.status === 'scheduled' ? '#2563eb' : '#f59e0b' }} />
                                <div style={{ minWidth: 0 }}>
                                    <div style={{ fontWeight: 600, fontSize: 15, color: '#0f172a' }}>{r.round} <span style={{ fontWeight: 400, fontSize: 12, color: '#64748b' }}>· {r.mode}</span></div>
                                    <div style={{ fontSize: 14, color: '#475569' }}>
                                        {r.result}
                                        {(r.date || r.time) && <span style={{ color: '#94a3b8' }}> · {[r.date, r.time].filter(Boolean).join(' ')}</span>}
                                    </div>
                                    {r.status === 'scheduled' && r.meeting_link && <a href={r.meeting_link} target="_blank" rel="noopener noreferrer" style={{ fontSize: 14 }}>Join meeting</a>}
                                    {r.status === 'scheduled' && !r.meeting_link && r.location && <div style={{ fontSize: 14 }}>Location: {r.location}</div>}
                                    {r.status === 'invited' && r.interview_link && <a href={r.interview_link} style={{ fontSize: 14, fontWeight: 600, color: '#7c3aed' }}>Start AI interview</a>}
                                </div>
                            </div>
                        ))}
                        <p style={{ fontSize: 12, color: '#94a3b8', margin: '20px 0 0' }}>
                            Want all your applications in one place? <a href="/auth">Create a PRISM account</a> with the same email.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
