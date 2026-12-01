import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL, fetchPresignedStorageUrl } from '../config/api';
import { authenticatedFetch } from '../utils/auth';
import { X as IcX } from 'lucide-react';

/**
 * Clickable candidate name. Opens the candidate's full profile (what they filled in on PRISM)
 * for recruiters. Use anywhere a candidate name is shown on the organization side.
 */
const SOURCE_LABELS: Record<string, string> = {
    quick_apply: 'Quick apply',
    linkedin: 'LinkedIn',
    naukri: 'Naukri',
    indeed: 'Indeed',
    referral: 'Referral',
    email: 'Email',
    walk_in: 'Walk-in',
    other: 'Added by HR',
};

export function SourceBadge({ source }: { source?: string }) {
    if (!source || !SOURCE_LABELS[source]) return null;
    return (
        <span
            title="Where this candidate came from"
            style={{ marginLeft: 8, fontSize: 12, fontWeight: 500, lineHeight: '18px', color: 'var(--accent-text)', background: 'var(--accent-soft)', border: '1px solid var(--accent-border)', borderRadius: 999, padding: '0 8px', verticalAlign: 'middle', whiteSpace: 'nowrap', display: 'inline-block' }}
        >
            {SOURCE_LABELS[source]}
        </span>
    );
}

export function CandidateName({
    jobId,
    email,
    name,
    style,
    source,
}: {
    jobId?: string;
    email?: string;
    name?: string;
    style?: React.CSSProperties;
    source?: string;
}) {
    const [open, setOpen] = useState(false);
    const label = name || 'Info not given';
    if (!jobId || !email) return <>{label}<SourceBadge source={source} /></>;
    return (
        <>
            <button
                type="button"
                onClick={(e) => {
                    e.stopPropagation();
                    setOpen(true);
                }}
                title="View candidate profile"
                style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    margin: 0,
                    font: 'inherit',
                    color: 'inherit',
                    cursor: 'pointer',
                    textDecoration: 'underline',
                    textDecorationStyle: 'dotted',
                    textUnderlineOffset: '3px',
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    textAlign: 'left',
                    ...style,
                }}
            >
                {label}
            </button>
            <SourceBadge source={source} />
            {open && <CandidateProfileModal jobId={jobId} email={email} onClose={() => setOpen(false)} />}
        </>
    );
}

type AnyRec = Record<string, any>;

const sectionTitle: React.CSSProperties = {
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--text)',
    textTransform: 'none',
    letterSpacing: 0,
    margin: '22px 0 8px',
};

const listBox: React.CSSProperties = {
    border: '1px solid var(--border)',
    borderRadius: 10,
    overflow: 'hidden',
};

const card: React.CSSProperties = {
    padding: '12px 14px',
    background: 'var(--surface)',
};

const metaRow: React.CSSProperties = {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '2px 14px',
    fontSize: 13,
    color: 'var(--text-muted)',
    marginTop: 2,
};

const PROFILE_CSS = `
.cp-dialog .cp-icon:hover { background: var(--surface-3) !important; color: var(--text) !important; }
.cp-dialog .cp-btn { display: inline-flex; align-items: center; height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--border-strong); background: var(--surface); color: var(--text); font: inherit; font-size: 13px; font-weight: 500; text-decoration: none; cursor: pointer; }
.cp-dialog .cp-btn:hover { background: var(--surface-3); }
.cp-dialog .cp-btn--primary { background: var(--primary); border-color: var(--primary); color: var(--primary-contrast); }
.cp-dialog .cp-btn--primary:hover { background: var(--primary-hover); }
.cp-dialog button:focus-visible, .cp-dialog a:focus-visible { outline: none; box-shadow: var(--focus-ring); }
`;

function fmtDate(v?: string) {
    if (!v) return '';
    const d = new Date(v);
    return isNaN(d.getTime()) ? v : d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

export function CandidateProfileModal({ jobId, email, onClose }: { jobId: string; email: string; onClose: () => void }) {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [profile, setProfile] = useState<AnyRec | null>(null);
    const [application, setApplication] = useState<AnyRec | null>(null);
    const [photo, setPhoto] = useState<string>('');

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await authenticatedFetch(
                    `${API_BASE_URL}/api/organization-jobpost/${encodeURIComponent(jobId)}/applicant/${encodeURIComponent(email)}/profile`,
                    { method: 'GET' },
                    navigate
                );
                if (!res) return;
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    throw new Error(err.detail || 'Could not load profile');
                }
                const data = await res.json();
                if (cancelled) return;
                setProfile(data.profile || {});
                setApplication(data.application || {});
                if (data.profile?.profilePhotoUrl) {
                    fetchPresignedStorageUrl(data.profile.profilePhotoUrl, () => localStorage.getItem('access_token'))
                        .then((u) => !cancelled && setPhoto(u))
                        .catch(() => {});
                }
            } catch (e: any) {
                if (!cancelled) setError(e.message || 'Could not load profile');
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => {
            cancelled = true;
            window.removeEventListener('keydown', onKey);
        };
    }, [jobId, email]);

    const openResume = async () => {
        const raw = application?.resume_url || profile?.resumeUrl || profile?.resume_url;
        if (!raw) return;
        const url = await fetchPresignedStorageUrl(raw, () => localStorage.getItem('access_token'));
        window.open(url, '_blank', 'noopener');
    };

    const p = profile || {};
    const name = p.fullName || p.name || email;
    const skills: string[] = Array.isArray(p.skills) ? p.skills : [];
    const experience: AnyRec[] = Array.isArray(p.experience) ? p.experience : [];
    const education: AnyRec[] = Array.isArray(p.education) ? p.education : [];
    const certifications: AnyRec[] = Array.isArray(p.certifications) ? p.certifications : [];
    const hasResume = !!(application?.resume_url || p.resumeUrl || p.resume_url);

    const initials = String(name).trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('') || '?';
    const meta = [p.user_email || email, p.phone, p.location].filter(Boolean) as string[];

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label={`Profile of ${name}`}
            onClick={onClose}
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(10, 12, 15, 0.55)',
                backdropFilter: 'blur(2px)',
                zIndex: 10000,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 16,
            }}
        >
            <style>{PROFILE_CSS}</style>
            <div
                className="cp-dialog"
                onClick={(e) => e.stopPropagation()}
                style={{
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    borderRadius: 12,
                    width: '100%',
                    maxWidth: 680,
                    maxHeight: 'calc(100vh - 32px)',
                    overflowY: 'auto',
                    boxShadow: '0 24px 64px rgba(0, 0, 0, 0.28)',
                    color: 'var(--text)',
                }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, padding: '20px 20px 16px', borderBottom: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', minWidth: 0 }}>
                        <div
                            style={{
                                width: 48,
                                height: 48,
                                borderRadius: '50%',
                                background: 'var(--surface-3)',
                                border: '1px solid var(--border)',
                                color: 'var(--text-2)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 600,
                                fontSize: 16,
                                flexShrink: 0,
                                overflow: 'hidden',
                            }}
                        >
                            {photo ? <img src={photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initials}
                        </div>
                        <div style={{ minWidth: 0 }}>
                            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, lineHeight: 1.3, overflowWrap: 'anywhere' }}>{name}</h2>
                            <div style={{ fontSize: 13, color: 'var(--text-muted)', overflowWrap: 'anywhere', display: 'flex', flexWrap: 'wrap', gap: '2px 14px', marginTop: 2 }}>
                                {meta.map((m, i) => <span key={i}>{m}</span>)}
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="cp-icon"
                        style={{ background: 'transparent', border: '1px solid transparent', borderRadius: 8, width: 32, height: 32, cursor: 'pointer', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}
                    >
                        <IcX style={{ width: 18, height: 18 }} />
                    </button>
                </div>

                <div style={{ padding: '16px 20px 24px' }}>
                {loading && <p style={{ color: 'var(--text-muted)', margin: '4px 0', fontSize: 14 }}>Loading profile…</p>}
                {error && <p style={{ color: 'var(--danger-text)', margin: '4px 0', fontSize: 14 }}>{error}</p>}

                {!loading && !error && (
                    <>
                        {(hasResume || p.linkedinUrl || p.githubUrl) && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                {hasResume && (
                                    <button type="button" onClick={openResume} className="cp-btn cp-btn--primary">
                                        View resume
                                    </button>
                                )}
                                {p.linkedinUrl && (
                                    <a href={p.linkedinUrl} target="_blank" rel="noopener noreferrer" className="cp-btn">
                                        LinkedIn
                                    </a>
                                )}
                                {p.githubUrl && (
                                    <a href={p.githubUrl} target="_blank" rel="noopener noreferrer" className="cp-btn">
                                        GitHub
                                    </a>
                                )}
                            </div>
                        )}

                        {p.summary && (
                            <>
                                <div style={sectionTitle}>About</div>
                                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: 'var(--text-2)', whiteSpace: 'pre-wrap' }}>{p.summary}</p>
                            </>
                        )}

                        {skills.length > 0 && (
                            <>
                                <div style={sectionTitle}>Skills</div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                    {skills.map((s, i) => (
                                        <span key={i} style={{ background: 'var(--surface-3)', color: 'var(--text-2)', border: '1px solid var(--border)', borderRadius: 999, padding: '3px 10px', fontSize: 13, fontWeight: 500 }}>{s}</span>
                                    ))}
                                </div>
                            </>
                        )}

                        {experience.length > 0 && (
                            <>
                                <div style={sectionTitle}>Experience</div>
                                <div style={listBox}>
                                    {experience.map((x, i) => (
                                        <div key={x.id || i} style={{ ...card, borderTop: i ? '1px solid var(--border)' : 'none' }}>
                                            <div style={{ fontWeight: 600, fontSize: 14 }}>{x.role}</div>
                                            <div style={metaRow}>
                                                {x.company && <span style={{ color: 'var(--text-2)' }}>{x.company}</span>}
                                                {(x.startDate || x.endDate || x.isCurrent) && <span>{[fmtDate(x.startDate), x.isCurrent ? 'Present' : fmtDate(x.endDate)].filter(Boolean).join(' – ')}</span>}
                                                {x.location && <span>{x.location}</span>}
                                            </div>
                                            {x.description && <p style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.55, color: 'var(--text-2)', whiteSpace: 'pre-wrap' }}>{x.description}</p>}
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}

                        {education.length > 0 && (
                            <>
                                <div style={sectionTitle}>Education</div>
                                <div style={listBox}>
                                    {education.map((x, i) => (
                                        <div key={x.id || i} style={{ ...card, borderTop: i ? '1px solid var(--border)' : 'none' }}>
                                            <div style={{ fontWeight: 600, fontSize: 14 }}>{[x.degree, x.specialization].filter(Boolean).join(', ')}</div>
                                            <div style={metaRow}>
                                                {x.institute && <span style={{ color: 'var(--text-2)' }}>{x.institute}</span>}
                                                {(x.startDate || x.endDate) && <span>{[fmtDate(x.startDate), fmtDate(x.endDate)].filter(Boolean).join(' – ')}</span>}
                                                {x.gradeValue && <span>{x.gradeType ? x.gradeType + ': ' : ''}{x.gradeValue}</span>}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}

                        {certifications.length > 0 && (
                            <>
                                <div style={sectionTitle}>Certifications</div>
                                <div style={listBox}>
                                    {certifications.map((x, i) => (
                                        <div key={x.id || i} style={{ ...card, borderTop: i ? '1px solid var(--border)' : 'none' }}>
                                            <div style={{ fontWeight: 600, fontSize: 14 }}>{x.name}</div>
                                            {(x.organization || x.doesNotExpire || x.expiryDate) && (
                                                <div style={metaRow}>
                                                    {x.organization && <span style={{ color: 'var(--text-2)' }}>{x.organization}</span>}
                                                    {x.doesNotExpire ? <span>No expiry</span> : x.expiryDate ? <span>Expires {fmtDate(x.expiryDate)}</span> : null}
                                                </div>
                                            )}
                                            {x.url && (
                                                <a href={x.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13, color: 'var(--accent-text)', display: 'inline-block', marginTop: 4 }}>View credential</a>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}

                        {p.from_resume && (
                            <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: '20px 0 0', paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                                This candidate applied without a PRISM account. Details above are read from their resume.
                            </p>
                        )}
                        {!p.from_resume && Array.isArray(p.filled_from_resume) && p.filled_from_resume.length > 0 && (
                            <p data-testid="filled-from-resume" style={{ color: 'var(--text-muted)', fontSize: 13, margin: '20px 0 0', paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                                The candidate has not filled in every part of their PRISM profile, so these parts are read from their resume:{' '}
                                {p.filled_from_resume.map((k: string) => k.charAt(0).toUpperCase() + k.slice(1)).join(', ')}.
                            </p>
                        )}
                        {!p.summary && skills.length === 0 && experience.length === 0 && education.length === 0 && (
                            <p style={{ color: 'var(--text-muted)', fontSize: 14, margin: '20px 0 0', padding: '24px 16px', textAlign: 'center', border: '1px dashed var(--border-strong)', borderRadius: 10 }}>
                                This candidate has not filled in their PRISM profile yet. Use the resume instead.
                            </p>
                        )}
                    </>
                )}
                </div>
            </div>
        </div>,
        document.body
    );
}
