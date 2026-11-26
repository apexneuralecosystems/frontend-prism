import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { API_BASE_URL } from '../config/api';
import { X as IcX } from 'lucide-react';

const linkBtn: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', height: 36, padding: '0 14px', borderRadius: 10, border: '1px solid var(--border-strong)', background: 'var(--surface)', color: 'var(--text)', fontWeight: 600, fontSize: 14, textDecoration: 'none' };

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
            style={{ position: 'fixed', inset: 0, background: 'rgba(12, 14, 17, 0.55)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, width: '100%', maxWidth: 620, maxHeight: '90vh', overflowY: 'auto', padding: '20px 20px 24px', color: 'var(--text)', boxSizing: 'border-box' }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                    <div style={{ display: 'flex', gap: 14, alignItems: 'center', minWidth: 0 }}>
                        <div style={{ width: 48, height: 48, borderRadius: 10, background: 'var(--surface-3)', border: '1px solid var(--border)', color: 'var(--text)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 22, flexShrink: 0, overflow: 'hidden' }}>
                            {company?.logo_url ? (
                                <img src={company.logo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                            ) : (
                                (company?.name || '?').charAt(0).toUpperCase()
                            )}
                        </div>
                        <h2 style={{ margin: 0, fontSize: 19, fontWeight: 650, letterSpacing: '-0.01em', overflowWrap: 'anywhere' }}>{company?.name || 'Company'}</h2>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Close" style={{ background: 'transparent', border: '1px solid var(--border)', borderRadius: 8, width: 32, height: 32, cursor: 'pointer', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                        <IcX style={{ width: 16, height: 16 }} />
                    </button>
                </div>

                {error && <p style={{ color: 'var(--danger-text)', marginTop: 16 }}>{error}</p>}
                {!company && !error && <p style={{ color: 'var(--text-muted)', marginTop: 16 }}>Loading…</p>}

                {company && (
                    <>
                        {facts.length > 0 && (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 1, marginTop: 18, background: 'var(--border)', border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
                                {facts.map(([k, v]) => (
                                    <div key={k} style={{ background: 'var(--surface)', padding: '10px 14px' }}>
                                        <div style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 500 }}>{k}</div>
                                        <div style={{ fontSize: 14, fontWeight: 500, marginTop: 2, overflowWrap: 'anywhere' }}>{v}</div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {company.about && (
                            <>
                                <h3 style={{ fontSize: 15, fontWeight: 650, color: 'var(--text)', margin: '22px 0 8px' }}>About</h3>
                                <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: 'var(--text-2)', whiteSpace: 'pre-wrap' }}>{company.about}</p>
                            </>
                        )}

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
                            {company.website && (
                                <a href={withProtocol(company.website)} target="_blank" rel="noopener noreferrer" style={{ ...linkBtn, background: 'var(--primary)', borderColor: 'var(--primary)', color: '#fff' }}>
                                    Website
                                </a>
                            )}
                            {company.linkedin_url && (
                                <a href={withProtocol(company.linkedin_url)} target="_blank" rel="noopener noreferrer" style={linkBtn}>
                                    LinkedIn
                                </a>
                            )}
                            {company.twitter_url && (
                                <a href={withProtocol(company.twitter_url)} target="_blank" rel="noopener noreferrer" style={linkBtn}>
                                    Social
                                </a>
                            )}
                        </div>

                        {roles.length > 0 && (
                            <>
                                <h3 style={{ fontSize: 15, fontWeight: 650, color: 'var(--text)', margin: '22px 0 8px' }}>Open roles</h3>
                                {roles.map((r) => (
                                    <a key={r.job_id} href={`/jobs/${r.job_id}`} style={{ display: 'block', border: '1px solid var(--border)', borderRadius: 10, padding: '12px 14px', marginBottom: 8, textDecoration: 'none', color: 'var(--text)', background: 'var(--surface)' }}>
                                        <div style={{ fontWeight: 600, fontSize: 15 }}>{r.role}</div>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 12px', fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>{[r.location, (r.job_type || '').replace('_', ' ')].filter(Boolean).map((m: string) => <span key={m}>{m}</span>)}</div>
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
