import { useState } from 'react';
import { createPortal } from 'react-dom';
import { API_BASE_URL } from '../config/api';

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
        padding: '11px 12px',
        borderRadius: 10,
        border: '1px solid #cbd5e1',
        fontSize: 15,
        outline: 'none',
    };
    const label: React.CSSProperties = { display: 'grid', gap: 6, fontSize: 13, fontWeight: 600, color: '#334155' };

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

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Apply for this job"
            onClick={() => !submitting && onClose()}
            style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 460, maxHeight: '92vh', overflowY: 'auto', padding: 24, boxShadow: '0 20px 60px rgba(0,0,0,0.3)', color: '#0f172a', boxSizing: 'border-box' }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 16 }}>
                    <div>
                        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>
                            {mode === 'done' ? 'Application submitted' : 'Apply for this job'}
                        </h2>
                        {jobTitle && mode !== 'done' && <div style={{ fontSize: 14, color: '#64748b', marginTop: 2 }}>{jobTitle}</div>}
                    </div>
                    <button type="button" aria-label="Close" disabled={submitting} onClick={onClose} style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, width: 34, height: 34, cursor: 'pointer', fontSize: 18, flexShrink: 0 }}>×</button>
                </div>

                {mode === 'choose' && (
                    <div style={{ display: 'grid', gap: 12 }}>
                        <button
                            type="button"
                            onClick={() => setMode('quick')}
                            style={{ textAlign: 'left', padding: 16, borderRadius: 12, border: '2px solid #2563eb', background: '#eff6ff', cursor: 'pointer' }}
                        >
                            <div style={{ fontSize: 16, fontWeight: 700, color: '#1d4ed8' }}>⚡ Quick Apply</div>
                            <div style={{ fontSize: 13, color: '#334155', marginTop: 4 }}>No account needed. Just your name, email, phone and resume.</div>
                        </button>
                        <button
                            type="button"
                            onClick={onLogin}
                            style={{ textAlign: 'left', padding: 16, borderRadius: 12, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}
                        >
                            <div style={{ fontSize: 16, fontWeight: 700 }}>Login &amp; Apply</div>
                            <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>Use your PRISM account and track all your applications in one place.</div>
                        </button>
                    </div>
                )}

                {mode === 'quick' && (
                    <div style={{ display: 'grid', gap: 12 }}>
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
                            <input style={{ ...input, padding: 9 }} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(e) => { setError(null); setFile(e.target.files?.[0] || null); }} />
                        </label>
                        <details style={{ fontSize: 13, color: '#475569' }}>
                            <summary style={{ cursor: 'pointer', fontWeight: 600 }}>More details (optional)</summary>
                            <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
                                <label style={label}>Notice period
                                    <input style={input} value={form.noticePeriod} onChange={(e) => { setError(null); setForm({ ...form, noticePeriod: e.target.value }); }} placeholder="e.g. 30 days" />
                                </label>
                                <label style={label}>Expected CTC
                                    <input style={input} value={form.expectedCtc} onChange={(e) => { setError(null); setForm({ ...form, expectedCtc: e.target.value }); }} placeholder="e.g. 12 LPA" />
                                </label>
                            </div>
                        </details>
                        {error && <div role="alert" style={{ color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '8px 10px', fontSize: 13 }}>{error}</div>}
                        <button
                            type="button"
                            onClick={submit}
                            disabled={submitting}
                            style={{ padding: 13, borderRadius: 10, border: 'none', background: submitting ? '#93c5fd' : '#2563eb', color: '#fff', fontWeight: 700, fontSize: 15, cursor: submitting ? 'wait' : 'pointer' }}
                        >
                            {submitting ? 'Submitting… (reading your resume)' : 'Submit application'}
                        </button>
                        <button type="button" onClick={() => setMode('choose')} disabled={submitting} style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: 13 }}>← Back</button>
                        <p style={{ margin: 0, fontSize: 12, color: '#94a3b8' }}>
                            We'll email you every update about this application. Your details are shared only with this company's hiring team.
                        </p>
                    </div>
                )}

                {mode === 'done' && (
                    <div style={{ display: 'grid', gap: 12 }}>
                        <div style={{ fontSize: 44, textAlign: 'center' }}>✅</div>
                        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: '#334155' }}>
                            Thanks, <b>{form.name.split(' ')[0]}</b>! We've received your application. A confirmation was sent to <b>{form.email}</b>, and you'll get every update there.
                        </p>
                        {trackUrl && (
                            <a href={trackUrl} style={{ textAlign: 'center', padding: 12, borderRadius: 10, background: '#2563eb', color: '#fff', fontWeight: 700, textDecoration: 'none' }}>
                                Track your application
                            </a>
                        )}
                        <button type="button" onClick={onClose} style={{ padding: 10, borderRadius: 10, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}>Close</button>
                    </div>
                )}
            </div>
        </div>,
        document.body
    );
}
