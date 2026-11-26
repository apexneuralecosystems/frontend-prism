import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';
import { authenticatedFetch } from '../utils/auth';
import { Upload as IcUpload, X as IcX, FileText as IcFile } from 'lucide-react';

const BULK_CSS = `
.bk-dialog .bk-icon:hover:not(:disabled), .bk-dialog .bk-ghost:hover { background: var(--surface-3) !important; color: var(--text) !important; }
.bk-dialog .bk-drop:hover { border-color: var(--accent) !important; }
.bk-dialog .bk-drop:focus-visible, .bk-dialog button:focus-visible, .bk-dialog .bk-field:focus { outline: none; border-color: var(--accent) !important; box-shadow: var(--focus-ring) !important; }
.bk-dialog .bk-primary:not(:disabled):hover { filter: brightness(1.06); }
.bk-dialog .bk-stat { display: inline-block; padding: 2px 10px; border-radius: 999px; border: 1px solid; font-weight: 500; font-variant-numeric: tabular-nums; }
@media (max-width: 480px) { .bk-dialog .bk-primary { width: 100%; } }
`;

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
            added: { bg: 'var(--success-soft)', fg: 'var(--success-text)', bd: 'var(--success-border)', label: 'Added' },
            skipped: { bg: 'var(--warning-soft)', fg: 'var(--warning-text)', bd: 'var(--warning-border)', label: 'Already in flow' },
            failed: { bg: 'var(--danger-soft)', fg: 'var(--danger-text)', bd: 'var(--danger-border)', label: 'Not added' },
            pending: { bg: 'var(--surface-3)', fg: 'var(--text-2)', bd: 'var(--border)', label: 'Reading…' },
        })[st];
    const disabledAdd = uploading || !files.length;

    return createPortal(
        <div role="dialog" aria-modal="true" aria-label="Add candidates" onClick={() => !busy && onClose()}
            style={{ position: 'fixed', inset: 0, background: 'rgba(10,12,15,0.55)', backdropFilter: 'blur(2px)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
            <style>{BULK_CSS}</style>
            <div className="bk-dialog" onClick={(e) => e.stopPropagation()}
                style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, width: '100%', maxWidth: 600, maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', boxSizing: 'border-box', boxShadow: '0 24px 64px rgba(0,0,0,0.28)', color: 'var(--text)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', padding: '18px 20px', borderBottom: '1px solid var(--border)' }}>
                    <div style={{ minWidth: 0 }}>
                        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: 'var(--text)' }}>Add candidates</h2>
                        {jobTitle && <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>{jobTitle.split(' · ').join(', ')}</div>}
                    </div>
                    <button type="button" aria-label="Close" onClick={onClose} disabled={busy} className="bk-icon"
                        style={{ background: 'transparent', border: '1px solid transparent', borderRadius: 8, width: 32, height: 32, cursor: busy ? 'not-allowed' : 'pointer', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}><IcX style={{ width: 18, height: 18 }} /></button>
                </div>

                <div style={{ padding: 20 }}>
                {!batchId && (
                    <>
                        <p style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--text-2)', margin: '0 0 16px' }}>
                            Drop resumes you received outside PRISM. We read the name, email and phone from each resume, score it with AI and add it to <b style={{ fontWeight: 600, color: 'var(--text)' }}>Decision Pending</b>.
                        </p>
                        <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 500, color: 'var(--text-2)', marginBottom: 16 }}>
                            Where did these resumes come from?
                            <select value={source} onChange={(e) => setSource(e.target.value)} className="bk-field"
                                style={{ height: 40, padding: '0 12px', borderRadius: 10, border: '1px solid var(--border-strong)', background: 'var(--surface)', color: 'var(--text)', fontSize: 14, maxWidth: 280, fontFamily: 'inherit' }}>
                                {SOURCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                            </select>
                        </label>
                        <div
                            role="button"
                            tabIndex={0}
                            aria-label="Drop resumes here or click to choose files"
                            className="bk-drop"
                            onClick={() => inputRef.current?.click()}
                            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
                            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                            onDragLeave={() => setDragOver(false)}
                            onDrop={(e) => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); }}
                            style={{ border: `1px dashed ${dragOver ? 'var(--accent)' : 'var(--border-strong)'}`, background: dragOver ? 'var(--accent-soft)' : 'var(--surface-2)', borderRadius: 10, padding: '28px 16px', textAlign: 'center', cursor: 'pointer' }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'center' }}>
                                <span style={{ width: 40, height: 40, borderRadius: 999, background: 'var(--surface)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <IcUpload style={{ width: 18, height: 18, color: 'var(--text-2)' }} />
                                </span>
                            </div>
                            <div style={{ fontWeight: 600, fontSize: 14, marginTop: 10, color: 'var(--text)' }}>Drop resumes here</div>
                            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>or click to choose. PDF or DOCX, up to 50 at a time</div>
                            <input ref={inputRef} type="file" multiple accept=".pdf,.docx" style={{ display: 'none' }}
                                data-testid="bulk-file-input" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
                        </div>
                        {files.length > 0 && (
                            <div style={{ marginTop: 12, maxHeight: 200, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 10 }}>
                                {files.map((f, i) => (
                                    <div key={f.name + i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '6px 6px 6px 12px', borderTop: i ? '1px solid var(--border)' : 'none', fontSize: 13 }}>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                                            <IcFile style={{ width: 14, height: 14, color: 'var(--text-muted)', flexShrink: 0 }} />
                                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text)' }}>{f.name}</span>
                                        </span>
                                        <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`} className="bk-ghost"
                                            style={{ border: 'none', background: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 13, height: 28, padding: '0 8px', borderRadius: 6, flexShrink: 0, fontFamily: 'inherit' }}>Remove</button>
                                    </div>
                                ))}
                            </div>
                        )}
                        {error && <div role="alert" style={{ marginTop: 12, color: 'var(--danger-text)', background: 'var(--danger-soft)', border: '1px solid var(--danger-border)', borderRadius: 10, padding: '8px 12px', fontSize: 13 }}>{error}</div>}
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
                            <button type="button" onClick={start} disabled={disabledAdd} className="bk-primary"
                                style={{ height: 40, padding: '0 18px', borderRadius: 10, border: '1px solid', fontWeight: 600, fontSize: 14, fontFamily: 'inherit', color: disabledAdd ? 'var(--text-subtle)' : '#ffffff', background: disabledAdd ? 'var(--surface-3)' : 'var(--cta)', borderColor: disabledAdd ? 'var(--border)' : 'var(--cta)', cursor: disabledAdd ? 'not-allowed' : 'pointer', minWidth: 160 }}>
                                {uploading ? 'Uploading…' : `Add ${files.length || ''} candidate${files.length === 1 ? '' : 's'}`}
                            </button>
                        </div>
                    </>
                )}

                {batchId && (
                    <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, fontSize: 14, fontWeight: 600 }}>
                            <span>{progress?.status === 'completed' ? 'Done' : 'Reading and scoring resumes…'}</span>
                            <span style={{ fontWeight: 500, color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>{progress ? `${progress.done} of ${progress.total}` : ''}</span>
                        </div>
                        <div style={{ height: 6, background: 'var(--surface-4)', borderRadius: 999, marginTop: 10, overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: 'var(--accent)', borderRadius: 999, transition: 'width .3s' }} />
                        </div>
                        {progress && (
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 13, marginTop: 12 }}>
                                <span className="bk-stat" style={{ color: 'var(--success-text)', background: 'var(--success-soft)', borderColor: 'var(--success-border)' }}>{progress.counts.added || 0} added</span>
                                <span className="bk-stat" style={{ color: 'var(--warning-text)', background: 'var(--warning-soft)', borderColor: 'var(--warning-border)' }}>{progress.counts.skipped || 0} already in flow</span>
                                <span className="bk-stat" style={{ color: 'var(--danger-text)', background: 'var(--danger-soft)', borderColor: 'var(--danger-border)' }}>{progress.counts.failed || 0} not added</span>
                            </div>
                        )}
                        <div style={{ marginTop: 12, border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
                            {(progress?.results || []).map((r, i) => {
                                const b = badge(r.status);
                                return (
                                    <div key={i} data-testid="bulk-result" style={{ padding: '10px 12px', borderTop: i ? '1px solid var(--border)' : 'none', fontSize: 13, display: 'grid', gap: 2 }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                                            <span style={{ fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name || r.file}</span>
                                            <span style={{ background: b.bg, color: b.fg, border: `1px solid ${b.bd}`, borderRadius: 999, padding: '1px 8px', fontWeight: 500, fontSize: 13, flexShrink: 0 }}>{b.label}</span>
                                        </div>
                                        {(r.email || r.phone) && (
                                            <div style={{ color: 'var(--text-2)', overflowWrap: 'anywhere', display: 'flex', flexWrap: 'wrap', gap: '0 12px' }}>
                                                {r.email && <span>{r.email}</span>}
                                                {r.phone && <span>{r.phone}</span>}
                                            </div>
                                        )}
                                        {r.reason && <div style={{ color: r.status === 'added' ? 'var(--warning-text)' : 'var(--danger-text)' }}>{r.reason}</div>}
                                        {r.name && <div style={{ color: 'var(--text-subtle)', fontSize: 13 }}>{r.file}</div>}
                                    </div>
                                );
                            })}
                        </div>
                        {progress?.status === 'completed' && (
                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
                                <button type="button" onClick={onClose} className="bk-primary"
                                    style={{ height: 40, padding: '0 18px', minWidth: 120, borderRadius: 10, border: '1px solid var(--primary)', background: 'var(--primary)', color: 'var(--primary-contrast)', fontWeight: 600, fontSize: 14, fontFamily: 'inherit', cursor: 'pointer' }}>
                                    Done
                                </button>
                            </div>
                        )}
                    </div>
                )}
                </div>
            </div>
        </div>,
        document.body
    );
}
