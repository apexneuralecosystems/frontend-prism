import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';
import { authenticatedFetch } from '../utils/auth';

type Result = { file: string; status: 'pending' | 'added' | 'skipped' | 'failed'; reason: string; name: string; email: string; phone: string };

const SOURCES: [string, string][] = [
    ['linkedin', 'LinkedIn'],
    ['naukri', 'Naukri'],
    ['indeed', 'Indeed'],
    ['referral', 'Referral'],
    ['email', 'Email'],
    ['walk_in', 'Walk-in'],
    ['other', 'Other'],
];

/**
 * HR adds resumes collected outside PRISM. Each resume is read (name, email, phone),
 * scored by AI and added to the job's flow (Decision Pending). No manual typing.
 */
export function BulkAddCandidatesModal({
    jobId,
    jobTitle,
    onClose,
    onFinished,
}: {
    jobId: string;
    jobTitle?: string;
    onClose: () => void;
    onFinished: () => void;
}) {
    const navigate = useNavigate();
    const [files, setFiles] = useState<File[]>([]);
    const [source, setSource] = useState('linkedin');
    const [dragOver, setDragOver] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [batchId, setBatchId] = useState<string | null>(null);
    const [progress, setProgress] = useState<{ status: string; total: number; done: number; counts: Record<string, number>; results: Result[] } | null>(null);
    const [uploading, setUploading] = useState(false);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const finishedRef = useRef(false);

    const addFiles = (list: FileList | null) => {
        if (!list) return;
        const picked = Array.from(list).filter((f) => /\.(pdf|docx)$/i.test(f.name));
        const rejected = list.length - picked.length;
        setError(rejected ? `${rejected} file(s) skipped: only PDF or DOCX resumes are supported.` : null);
        setFiles((prev) => {
            const names = new Set(prev.map((f) => f.name + f.size));
            return [...prev, ...picked.filter((f) => !names.has(f.name + f.size))].slice(0, 50);
        });
    };

    const start = async () => {
        if (!files.length) return setError('Please add at least one resume.');
        setError(null);
        setUploading(true);
        const fd = new FormData();
        files.forEach((f) => fd.append('files', f));
        fd.append('source', source);
        try {
            const res = await authenticatedFetch(`${API_BASE_URL}/api/organization-jobpost/${encodeURIComponent(jobId)}/bulk-add`, { method: 'POST', body: fd }, navigate);
            if (!res) return;
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Upload failed');
            setBatchId(data.batch_id);
        } catch (e: any) {
            setError(e.message || 'Upload failed');
        } finally {
            setUploading(false);
        }
    };

    // Poll progress while the resumes are processed in the background
    useEffect(() => {
        if (!batchId) return;
        let stop = false;
        const tick = async () => {
            try {
                const res = await authenticatedFetch(`${API_BASE_URL}/api/organization-jobpost/${encodeURIComponent(jobId)}/bulk-add/${batchId}`, { method: 'GET' }, navigate);
                if (res && res.ok) {
                    const d = await res.json();
                    if (stop) return;
                    setProgress(d);
                    if (d.status === 'completed') {
                        if (!finishedRef.current) {
                            finishedRef.current = true;
                            onFinished();
                        }
                        return;
                    }
                }
            } catch (_e) { /* retry */ }
            if (!stop) setTimeout(tick, 1500);
        };
        tick();
        return () => { stop = true; };
    }, [batchId]);

    const busy = uploading || (batchId !== null && progress?.status !== 'completed');
    const pct = progress ? Math.round((progress.done / Math.max(1, progress.total)) * 100) : 0;
    const badge = (st: Result['status']) =>
        ({
            added: { bg: '#dcfce7', fg: '#166534', label: 'Added' },
            skipped: { bg: '#fef9c3', fg: '#854d0e', label: 'Already in flow' },
            failed: { bg: '#fee2e2', fg: '#991b1b', label: 'Not added' },
            pending: { bg: '#e2e8f0', fg: '#334155', label: 'Reading…' },
        })[st];

    return createPortal(
        <div role="dialog" aria-modal="true" aria-label="Add candidates" onClick={() => !busy && onClose()}
            style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
            <div onClick={(e) => e.stopPropagation()}
                style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 640, maxHeight: '92vh', overflowY: 'auto', padding: 24, boxSizing: 'border-box', boxShadow: '0 20px 60px rgba(0,0,0,0.3)', color: '#0f172a' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                    <div>
                        <h2 style={{ margin: 0, fontSize: 20 }}>Add candidates</h2>
                        <div style={{ fontSize: 13, color: '#64748b', marginTop: 2 }}>{jobTitle}</div>
                    </div>
                    <button type="button" aria-label="Close" onClick={onClose} disabled={busy}
                        style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, width: 34, height: 34, cursor: busy ? 'not-allowed' : 'pointer', fontSize: 18, flexShrink: 0 }}>×</button>
                </div>

                {!batchId && (
                    <>
                        <p style={{ fontSize: 14, color: '#475569', margin: '12px 0' }}>
                            Drop resumes you received outside PRISM. We read the name, email and phone from each resume, score it with AI and add it to <b>Decision Pending</b>.
                        </p>
                        <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 12 }}>
                            Where did these resumes come from?
                            <select value={source} onChange={(e) => setSource(e.target.value)}
                                style={{ padding: 10, borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, maxWidth: 260 }}>
                                {SOURCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                            </select>
                        </label>
                        <div
                            role="button"
                            tabIndex={0}
                            aria-label="Drop resumes here or click to choose files"
                            onClick={() => inputRef.current?.click()}
                            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
                            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                            onDragLeave={() => setDragOver(false)}
                            onDrop={(e) => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); }}
                            style={{ border: `2px dashed ${dragOver ? '#2563eb' : '#cbd5e1'}`, background: dragOver ? '#eff6ff' : '#f8fafc', borderRadius: 14, padding: '28px 16px', textAlign: 'center', cursor: 'pointer' }}
                        >
                            <div style={{ fontSize: 30 }}>📄</div>
                            <div style={{ fontWeight: 700, marginTop: 6 }}>Drop resumes here</div>
                            <div style={{ fontSize: 13, color: '#64748b' }}>or click to choose · PDF or DOCX · up to 50 at a time</div>
                            <input ref={inputRef} type="file" multiple accept=".pdf,.docx" style={{ display: 'none' }}
                                data-testid="bulk-file-input" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
                        </div>
                        {files.length > 0 && (
                            <div style={{ marginTop: 12, maxHeight: 180, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 10 }}>
                                {files.map((f, i) => (
                                    <div key={f.name + i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '8px 12px', borderTop: i ? '1px solid #f1f5f9' : 'none', fontSize: 13 }}>
                                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                                        <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`}
                                            style={{ border: 'none', background: 'none', color: '#64748b', cursor: 'pointer' }}>Remove</button>
                                    </div>
                                ))}
                            </div>
                        )}
                        {error && <div role="alert" style={{ marginTop: 12, color: '#b91c1c', fontSize: 13 }}>{error}</div>}
                        <button type="button" onClick={start} disabled={uploading || !files.length}
                            style={{ marginTop: 16, width: '100%', padding: 13, borderRadius: 10, border: 'none', fontWeight: 700, fontSize: 15, color: '#fff', background: uploading || !files.length ? '#93c5fd' : '#2563eb', cursor: uploading || !files.length ? 'not-allowed' : 'pointer' }}>
                            {uploading ? 'Uploading…' : `Add ${files.length || ''} candidate${files.length === 1 ? '' : 's'}`}
                        </button>
                    </>
                )}

                {batchId && (
                    <div style={{ marginTop: 16 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 600 }}>
                            <span>{progress?.status === 'completed' ? 'Done' : 'Reading and scoring resumes…'}</span>
                            <span>{progress ? `${progress.done} of ${progress.total}` : ''}</span>
                        </div>
                        <div style={{ height: 8, background: '#e2e8f0', borderRadius: 999, marginTop: 8, overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: '#2563eb', transition: 'width .3s' }} />
                        </div>
                        {progress && (
                            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 13, marginTop: 10 }}>
                                <span style={{ color: '#166534' }}>✔ {progress.counts.added || 0} added</span>
                                <span style={{ color: '#854d0e' }}>↺ {progress.counts.skipped || 0} already in flow</span>
                                <span style={{ color: '#991b1b' }}>✖ {progress.counts.failed || 0} not added</span>
                            </div>
                        )}
                        <div style={{ marginTop: 12, border: '1px solid #e2e8f0', borderRadius: 10 }}>
                            {(progress?.results || []).map((r, i) => {
                                const b = badge(r.status);
                                return (
                                    <div key={i} data-testid="bulk-result" style={{ padding: '10px 12px', borderTop: i ? '1px solid #f1f5f9' : 'none', fontSize: 13 }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                                            <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name || r.file}</span>
                                            <span style={{ background: b.bg, color: b.fg, borderRadius: 999, padding: '2px 8px', fontWeight: 600, fontSize: 12, flexShrink: 0 }}>{b.label}</span>
                                        </div>
                                        {(r.email || r.phone) && <div style={{ color: '#475569', overflowWrap: 'anywhere' }}>{[r.email, r.phone].filter(Boolean).join(' · ')}</div>}
                                        {r.reason && <div style={{ color: r.status === 'added' ? '#854d0e' : '#991b1b' }}>{r.reason}</div>}
                                        {r.name && <div style={{ color: '#94a3b8', fontSize: 12 }}>{r.file}</div>}
                                    </div>
                                );
                            })}
                        </div>
                        {progress?.status === 'completed' && (
                            <button type="button" onClick={onClose}
                                style={{ marginTop: 16, width: '100%', padding: 12, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
                                Done
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>,
        document.body
    );
}
