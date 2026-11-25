import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL, fetchPresignedStorageUrl } from '../config/api';
import { authenticatedFetch } from '../utils/auth';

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
            style={{ marginLeft: 8, fontSize: 11, fontWeight: 600, color: '#3730a3', background: '#e0e7ff', borderRadius: 999, padding: '2px 8px', verticalAlign: 'middle', whiteSpace: 'nowrap' }}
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
    fontWeight: 700,
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    margin: '20px 0 8px',
};

const card: React.CSSProperties = {
    border: '1px solid #e2e8f0',
    borderRadius: 10,
    padding: '10px 12px',
    marginBottom: 8,
    background: '#f8fafc',
};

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

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label={`Profile of ${name}`}
            onClick={onClose}
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(15, 23, 42, 0.55)',
                zIndex: 10000,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 16,
            }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    background: '#fff',
                    borderRadius: 16,
                    width: '100%',
                    maxWidth: 720,
                    maxHeight: '90vh',
                    overflowY: 'auto',
                    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
                    padding: '20px 20px 24px',
                    color: '#1e293b',
                }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                    <div style={{ display: 'flex', gap: 14, alignItems: 'center', minWidth: 0 }}>
                        <div
                            style={{
                                width: 56,
                                height: 56,
                                borderRadius: '50%',
                                background: '#e0e7ff',
                                color: '#3730a3',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 700,
                                fontSize: 22,
                                flexShrink: 0,
                                overflow: 'hidden',
                            }}
                        >
                            {photo ? <img src={photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : String(name).charAt(0).toUpperCase()}
                        </div>
                        <div style={{ minWidth: 0 }}>
                            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, overflowWrap: 'anywhere' }}>{name}</h2>
                            <div style={{ fontSize: 13, color: '#64748b', overflowWrap: 'anywhere' }}>
                                {[p.user_email || email, p.phone, p.location].filter(Boolean).join(' · ')}
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, width: 34, height: 34, cursor: 'pointer', fontSize: 18, flexShrink: 0 }}
                    >
                        ×
                    </button>
                </div>

                {loading && <p style={{ color: '#64748b', marginTop: 20 }}>Loading profile…</p>}
                {error && <p style={{ color: '#dc2626', marginTop: 20 }}>{error}</p>}

                {!loading && !error && (
                    <>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                            {hasResume && (
                                <button type="button" onClick={openResume} style={{ background: '#2563eb', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 14px', fontWeight: 600, cursor: 'pointer', fontSize: 13 }}>
                                    View resume
                                </button>
                            )}
                            {p.linkedinUrl && (
                                <a href={p.linkedinUrl} target="_blank" rel="noopener noreferrer" style={{ background: '#eff6ff', color: '#1d4ed8', borderRadius: 8, padding: '8px 14px', fontWeight: 600, fontSize: 13, textDecoration: 'none' }}>
                                    LinkedIn
                                </a>
                            )}
                            {p.githubUrl && (
                                <a href={p.githubUrl} target="_blank" rel="noopener noreferrer" style={{ background: '#f1f5f9', color: '#0f172a', borderRadius: 8, padding: '8px 14px', fontWeight: 600, fontSize: 13, textDecoration: 'none' }}>
                                    GitHub
                                </a>
                            )}
                        </div>

                        {p.summary && (
                            <>
                                <div style={sectionTitle}>About</div>
                                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{p.summary}</p>
                            </>
                        )}

                        {skills.length > 0 && (
                            <>
                                <div style={sectionTitle}>Skills</div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                    {skills.map((s, i) => (
                                        <span key={i} style={{ background: '#eef2ff', color: '#3730a3', borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 600 }}>{s}</span>
                                    ))}
                                </div>
                            </>
                        )}

                        {experience.length > 0 && (
                            <>
                                <div style={sectionTitle}>Experience</div>
                                {experience.map((x, i) => (
                                    <div key={x.id || i} style={card}>
                                        <div style={{ fontWeight: 700, fontSize: 14 }}>{x.role}{x.company ? ` · ${x.company}` : ''}</div>
                                        <div style={{ fontSize: 12, color: '#64748b' }}>
                                            {[fmtDate(x.startDate), x.isCurrent ? 'Present' : fmtDate(x.endDate)].filter(Boolean).join(' – ')}
                                            {x.location ? ` · ${x.location}` : ''}
                                        </div>
                                        {x.description && <p style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{x.description}</p>}
                                    </div>
                                ))}
                            </>
                        )}

                        {education.length > 0 && (
                            <>
                                <div style={sectionTitle}>Education</div>
                                {education.map((x, i) => (
                                    <div key={x.id || i} style={card}>
                                        <div style={{ fontWeight: 700, fontSize: 14 }}>{[x.degree, x.specialization].filter(Boolean).join(', ')}</div>
                                        <div style={{ fontSize: 13 }}>{x.institute}</div>
                                        <div style={{ fontSize: 12, color: '#64748b' }}>
                                            {[fmtDate(x.startDate), fmtDate(x.endDate)].filter(Boolean).join(' – ')}
                                            {x.gradeValue ? ` · ${x.gradeType ? x.gradeType + ': ' : ''}${x.gradeValue}` : ''}
                                        </div>
                                    </div>
                                ))}
                            </>
                        )}

                        {certifications.length > 0 && (
                            <>
                                <div style={sectionTitle}>Certifications</div>
                                {certifications.map((x, i) => (
                                    <div key={x.id || i} style={card}>
                                        <div style={{ fontWeight: 700, fontSize: 14 }}>{x.name}</div>
                                        <div style={{ fontSize: 12, color: '#64748b' }}>
                                            {x.organization}
                                            {x.doesNotExpire ? ' · No expiry' : x.expiryDate ? ` · Expires ${fmtDate(x.expiryDate)}` : ''}
                                        </div>
                                        {x.url && (
                                            <a href={x.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12 }}>View credential</a>
                                        )}
                                    </div>
                                ))}
                            </>
                        )}

                        {p.from_resume && (
                            <p style={{ color: '#64748b', fontSize: 12, marginTop: 16 }}>
                                This candidate applied without a PRISM account. Details above are read from their resume.
                            </p>
                        )}
                        {!p.summary && skills.length === 0 && experience.length === 0 && education.length === 0 && (
                            <p style={{ color: '#64748b', fontSize: 14, marginTop: 20 }}>
                                This candidate has not filled in their PRISM profile yet. Use the resume instead.
                            </p>
                        )}
                    </>
                )}
            </div>
        </div>,
        document.body
    );
}
