import { useState } from 'react';
import { createPortal } from 'react-dom';
import { API_BASE_URL } from '../config/api';
import { CircleCheck as IcCircleCheck, X as IcX, Zap as IcZap, LogIn as IcLogIn, ChevronRight as IcChevronRight } from 'lucide-react';

/**
 * Shown when a visitor (not logged in) clicks Apply on a job page.
 * Option 1: Login & Apply (existing flow, comes back to this job after login)
 * Option 2: Quick Apply - name, email, phone, resume. No account needed.
 */
export function ApplyOptionsModal({
    jobId,
    jobTitle,
    onClose,
    onLogin,
}: {
    jobId: string;
    jobTitle?: string;
    onClose: () => void;
    onLogin: () => void;
}) {
    const [mode, setMode] = useState<'choose' | 'quick' | 'done'>('choose');
    const [form, setForm] = useState({ name: '', email: '', phone: '', noticePeriod: '', expectedCtc: '' });
    const [file, setFile] = useState<File | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [trackUrl, setTrackUrl] = useState('');

    const input: React.CSSProperties = {
        width: '100%',
        boxSizing: 'border-box',
        height: 40,
        padding: '0 12px',
        borderRadius: 10,
        border: '1px solid var(--border-strong)',
        background: 'var(--surface)',
        color: 'var(--text)',
        fontSize: 15,
        fontWeight: 400,
        outline: 'none',
    };
    const label: React.CSSProperties = { display: 'grid', gap: 6, fontSize: 13, fontWeight: 500, color: 'var(--text-2)' };

    const submit = async () => {
        setError(null);
        if (form.name.trim().length < 2) return setError('Please enter your full name');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) return setError('Please enter a valid email address');
        if (form.phone.replace(/\D/g, '').length < 10) return setError('Please enter a valid phone number');
        if (!file) return setError('Please attach your resume (PDF or DOCX)');
        if (!/\.(pdf|docx)$/i.test(file.name)) return setError('Resume must be a PDF or DOCX file');
        if (file.size > 10 * 1024 * 1024) return setError('Resume is too large (max 10 MB)');

        const extra = [
            form.noticePeriod ? `Notice Period: ${form.noticePeriod}` : '',
            form.expectedCtc ? `Expected CTC: ${form.expectedCtc}` : '',
        ].filter(Boolean).join('\n');
        const fd = new FormData();
        fd.append('name', form.name.trim());
        fd.append('email', form.email.trim());
        fd.append('phone', form.phone.trim());
        fd.append('additional_details', extra);
        fd.append('resume', file);
        setSubmitting(true);
        try {
            const res = await fetch(`${API_BASE_URL}/api/public/jobs/${encodeURIComponent(jobId)}/quick-apply`, { method: 'POST', body: fd });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Could not submit your application');
            setTrackUrl(data.track_url || '');
            setMode('done');
        } catch (e: any) {
            setError(e.message || 'Could not submit your application');
        } finally {
            setSubmitting(false);
        }
    };

    const choice: React.CSSProperties = {
        display: 'flex',
        alignItems: 'flex-start',
        gap: 14,
        width: '100%',
        textAlign: 'left',
        padding: 16,
        borderRadius: 12,
        border: '1px solid var(--border-strong)',
        background: 'var(--surface)',
        color: 'var(--text)',
        cursor: 'pointer',
        font: 'inherit',
    };
    const choiceIcon: React.CSSProperties = { width: 36, height: 36, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 };
    const primaryBtn: React.CSSProperties = { height: 44, borderRadius: 10, border: 'none', background: 'var(--cta)', color: '#fff', fontWeight: 600, fontSize: 15, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', width: '100%' };
    const secondaryBtn: React.CSSProperties = { height: 40, borderRadius: 10, border: '1px solid var(--border-strong)', background: 'var(--surface)', color: 'var(--text)', fontWeight: 600, fontSize: 14, cursor: 'pointer', padding: '0 16px' };

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Apply for this job"
            onClick={() => !submitting && onClose()}
            style={{ position: 'fixed', inset: 0, background: 'rgba(12,14,17,0.55)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, width: '100%', maxWidth: 480, maxHeight: '92vh', overflowY: 'auto', color: 'var(--text)', boxSizing: 'border-box' }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, padding: '20px 20px 16px', borderBottom: '1px solid var(--border)' }}>
                    <div style={{ minWidth: 0 }}>
                        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 650, letterSpacing: '-0.01em' }}>
                            {mode === 'done' ? 'Application submitted' : 'Apply for this job'}
                        </h2>
                        {jobTitle && mode !== 'done' && <div style={{ fontSize: 14, color: 'var(--text-muted)', marginTop: 2, overflowWrap: 'anywhere' }}>{jobTitle}</div>}
                    </div>
                    <button type="button" aria-label="Close" disabled={submitting} onClick={onClose} style={{ background: 'transparent', border: '1px solid var(--border)', borderRadius: 8, width: 32, height: 32, cursor: 'pointer', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                        <IcX style={{ width: 16, height: 16 }} />
                    </button>
                </div>

                <div style={{ padding: 20 }}>
                    {mode === 'choose' && (
                        <div style={{ display: 'grid', gap: 10 }}>
                            <div style={{ fontSize: 14, color: 'var(--text-2)', marginBottom: 4 }}>How would you like to apply?</div>
                            <button type="button" onClick={() => setMode('quick')} style={{ ...choice, borderColor: 'var(--accent-border)', background: 'var(--accent-soft)' }}>
                                <span style={{ ...choiceIcon, background: 'var(--accent)', color: '#fff' }}><IcZap style={{ width: 18, height: 18 }} /></span>
                                <span style={{ minWidth: 0, flex: 1 }}>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                        <span style={{ fontSize: 15, fontWeight: 650 }}>Quick Apply</span>
                                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-text)', border: '1px solid var(--accent-border)', borderRadius: 999, padding: '0 8px', background: 'var(--surface)' }}>Recommended</span>
                                    </span>
                                    <span style={{ display: 'block', fontSize: 14, lineHeight: 1.5, color: 'var(--text-2)', marginTop: 4 }}>No account needed. Just your name, email, phone and resume.</span>
                                </span>
                                <IcChevronRight style={{ width: 18, height: 18, color: 'var(--text-muted)', flexShrink: 0, alignSelf: 'center' }} />
                            </button>
                            <button type="button" onClick={onLogin} style={choice}>
                                <span style={{ ...choiceIcon, background: 'var(--surface-3)', color: 'var(--text)', border: '1px solid var(--border)' }}><IcLogIn style={{ width: 18, height: 18 }} /></span>
                                <span style={{ minWidth: 0, flex: 1 }}>
                                    <span style={{ display: 'block', fontSize: 15, fontWeight: 650 }}>Login &amp; Apply</span>
                                    <span style={{ display: 'block', fontSize: 14, lineHeight: 1.5, color: 'var(--text-muted)', marginTop: 4 }}>Use your PRISM account and track all your applications in one place.</span>
                                </span>
                                <IcChevronRight style={{ width: 18, height: 18, color: 'var(--text-muted)', flexShrink: 0, alignSelf: 'center' }} />
                            </button>
                        </div>
                    )}

                    {mode === 'quick' && (
                        <div style={{ display: 'grid', gap: 14 }}>
                            <label style={label}>Full name *
                                <input style={input} value={form.name} autoComplete="name" onChange={(e) => { setError(null); setForm({ ...form, name: e.target.value }); }} placeholder="Your full name" />
                            </label>
                            <label style={label}>Email *
                                <input style={input} type="email" value={form.email} autoComplete="email" onChange={(e) => { setError(null); setForm({ ...form, email: e.target.value }); }} placeholder="you@example.com" />
                            </label>
                            <label style={label}>Phone *
                                <input style={input} type="tel" value={form.phone} autoComplete="tel" onChange={(e) => { setError(null); setForm({ ...form, phone: e.target.value }); }} placeholder="+91 98765 43210" />
                            </label>
                            <label style={label}>Resume (PDF or DOCX) *
                                <input style={{ ...input, height: 'auto', padding: '9px 10px', fontSize: 14, background: 'var(--surface-2)', borderStyle: 'dashed' }} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(e) => { setError(null); setFile(e.target.files?.[0] || null); }} />
                            </label>
                            <details style={{ fontSize: 14, color: 'var(--text-2)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 12px' }}>
                                <summary style={{ cursor: 'pointer', fontWeight: 600 }}>More details (optional)</summary>
                                <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
                                    <label style={label}>Notice period
                                        <input style={input} value={form.noticePeriod} onChange={(e) => { setError(null); setForm({ ...form, noticePeriod: e.target.value }); }} placeholder="e.g. 30 days" />
                                    </label>
                                    <label style={label}>Expected CTC
                                        <input style={input} value={form.expectedCtc} onChange={(e) => { setError(null); setForm({ ...form, expectedCtc: e.target.value }); }} placeholder="e.g. 12 LPA" />
                                    </label>
                                </div>
                            </details>
                            {error && <div role="alert" style={{ color: 'var(--danger-text)', background: 'var(--danger-soft)', border: '1px solid var(--danger-border)', borderRadius: 10, padding: '10px 12px', fontSize: 14 }}>{error}</div>}
                            <button
                                type="button"
                                onClick={submit}
                                disabled={submitting}
                                style={{ ...primaryBtn, background: submitting ? 'var(--surface-4)' : 'var(--cta)', color: submitting ? 'var(--text-muted)' : '#fff', cursor: submitting ? 'wait' : 'pointer' }}
                            >
                                {submitting ? 'Submitting… (reading your resume)' : 'Submit application'}
                            </button>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                                <button type="button" onClick={() => setMode('choose')} disabled={submitting} style={{ ...secondaryBtn, height: 36 }}>Back</button>
                                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: 'var(--text-muted)', flex: '1 1 220px' }}>
                                    We'll email you every update about this application. Your details are shared only with this company's hiring team.
                                </p>
                            </div>
                        </div>
                    )}

                    {mode === 'done' && (
                        <div style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
                            <div style={{ width: 48, height: 48, borderRadius: 999, background: 'var(--success-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '4px auto 0' }}><IcCircleCheck style={{ width: 24, height: 24, color: 'var(--success-text)' }} /></div>
                            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: 'var(--text-2)' }}>
                                Thanks, <b>{form.name.split(' ')[0]}</b>! We've received your application. A confirmation was sent to <b>{form.email}</b>, and you'll get every update there.
                            </p>
                            {trackUrl && (
                                <a href={trackUrl} style={primaryBtn}>
                                    Track your application
                                </a>
                            )}
                            <button type="button" onClick={onClose} style={secondaryBtn}>Close</button>
                        </div>
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
}
