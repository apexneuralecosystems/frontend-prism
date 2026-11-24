import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { API_BASE_URL } from '../config/api';

/** Clickable company name for candidates. Opens the public company profile. */
export function CompanyName({ jobId, name, style }: { jobId?: string; name?: string; style?: React.CSSProperties }) {
    const [open, setOpen] = useState(false);
    const label = name || 'Company';
    if (!jobId) return <>{label}</>;
    return (
        <>
            <button
                type="button"
                onClick={(e) => {
                    e.stopPropagation();
                    setOpen(true);
                }}
                title="View company profile"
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
                    textAlign: 'left',
                    ...style,
                }}
            >
                {label}
            </button>
            {open && <CompanyProfileModal jobId={jobId} onClose={() => setOpen(false)} />}
        </>
    );
}

type Company = {
    name: string;
    logo_url: string;
    industry: string;
    company_size: string;
    founded: string;
    website: string;
    email: string;
    phone: string;
    location: string;
    about: string;
    linkedin_url: string;
    twitter_url: string;
};

function withProtocol(url: string) {
    if (!url) return '';
    return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

export function CompanyProfileModal({ jobId, onClose }: { jobId: string; onClose: () => void }) {
    const [company, setCompany] = useState<Company | null>(null);
    const [roles, setRoles] = useState<any[]>([]);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        fetch(`${API_BASE_URL}/api/jobs/${encodeURIComponent(jobId)}/company`)
            .then(async (res) => {
                if (!res.ok) throw new Error('Could not load company profile');
                const data = await res.json();
                if (!cancelled) {
                    setCompany(data.company);
                    setRoles(data.open_roles || []);
                }
            })
            .catch((e) => !cancelled && setError(e.message));
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => {
            cancelled = true;
            window.removeEventListener('keydown', onKey);
        };
    }, [jobId]);

    const facts: [string, string][] = company
        ? ([
              ['Industry', company.industry],
              ['Company size', company.company_size ? `${company.company_size} employees` : ''],
              ['Founded', company.founded],
              ['Location', company.location],
              ['Email', company.email],
              ['Phone', company.phone],
          ].filter(([, v]) => !!v) as [string, string][])
        : [];

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Company profile"
            onClick={onClose}
            style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 640, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.3)', padding: '20px 20px 24px', color: '#1e293b' }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                    <div style={{ display: 'flex', gap: 14, alignItems: 'center', minWidth: 0 }}>
                        <div style={{ width: 56, height: 56, borderRadius: 12, background: '#eef2ff', color: '#3730a3', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 22, flexShrink: 0, overflow: 'hidden' }}>
                            {company?.logo_url ? (
                                <img src={company.logo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                            ) : (
                                (company?.name || '?').charAt(0).toUpperCase()
                            )}
                        </div>
                        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, overflowWrap: 'anywhere' }}>{company?.name || 'Company'}</h2>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Close" style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, width: 34, height: 34, cursor: 'pointer', fontSize: 18, flexShrink: 0 }}>
                        ×
                    </button>
                </div>

                {error && <p style={{ color: '#dc2626', marginTop: 16 }}>{error}</p>}
                {!company && !error && <p style={{ color: '#64748b', marginTop: 16 }}>Loading…</p>}

                {company && (
                    <>
                        {facts.length > 0 && (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, marginTop: 16 }}>
                                {facts.map(([k, v]) => (
                                    <div key={k} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '8px 12px' }}>
                                        <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>{k}</div>
                                        <div style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{v}</div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {company.about && (
                            <>
                                <h3 style={{ fontSize: 13, fontWeight: 700, color: '#475569', textTransform: 'uppercase', margin: '20px 0 8px' }}>About</h3>
                                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{company.about}</p>
                            </>
                        )}

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
                            {company.website && (
                                <a href={withProtocol(company.website)} target="_blank" rel="noopener noreferrer" style={{ background: '#2563eb', color: '#fff', borderRadius: 8, padding: '8px 14px', fontWeight: 600, fontSize: 13, textDecoration: 'none' }}>
                                    Website
                                </a>
                            )}
                            {company.linkedin_url && (
                                <a href={withProtocol(company.linkedin_url)} target="_blank" rel="noopener noreferrer" style={{ background: '#eff6ff', color: '#1d4ed8', borderRadius: 8, padding: '8px 14px', fontWeight: 600, fontSize: 13, textDecoration: 'none' }}>
                                    LinkedIn
                                </a>
                            )}
                            {company.twitter_url && (
                                <a href={withProtocol(company.twitter_url)} target="_blank" rel="noopener noreferrer" style={{ background: '#f1f5f9', color: '#0f172a', borderRadius: 8, padding: '8px 14px', fontWeight: 600, fontSize: 13, textDecoration: 'none' }}>
                                    Social
                                </a>
                            )}
                        </div>

                        {roles.length > 0 && (
                            <>
                                <h3 style={{ fontSize: 13, fontWeight: 700, color: '#475569', textTransform: 'uppercase', margin: '20px 0 8px' }}>Open roles</h3>
                                {roles.map((r) => (
                                    <a key={r.job_id} href={`/jobs/${r.job_id}`} style={{ display: 'block', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 12px', marginBottom: 8, textDecoration: 'none', color: '#1e293b' }}>
                                        <div style={{ fontWeight: 700, fontSize: 14 }}>{r.role}</div>
                                        <div style={{ fontSize: 12, color: '#64748b' }}>{[r.location, (r.job_type || '').replace('_', ' ')].filter(Boolean).join(' · ')}</div>
                                    </a>
                                ))}
                            </>
                        )}
                    </>
                )}
            </div>
        </div>,
        document.body
    );
}
