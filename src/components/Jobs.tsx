import React, { useState, useEffect, useRef } from 'react';
import { CompanyName } from './CompanyProfileModal';
import {
    Briefcase, MapPin, Users, Calendar, IndianRupee, FileText,
    CheckCircle, AlertCircle, UserCheck, LogOut, Building2, X, Menu, UserCircle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { authenticatedFetch, clearAuthAndRedirect } from '../utils/auth';
import { API_ENDPOINTS, getStorageUrl, parseServerDate } from '../config/api';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';

// --- Types ---

interface JobPost {
    job_id: string;
    company: {
        name: string;
        email: string;
    };
    role: string;
    file_path: string;
    location: string;
    number_of_openings: number;
    application_close_date: string;
    job_package_lpa?: number;
    job_package_lpa_min?: number;
    job_package_lpa_max?: number;
    job_type: string;
    notes: string;
    applied_candidates: any[];
    created_at: string;
    rounds?: CandidateRound[];
    work_mode?: 'onsite' | 'remote' | 'hybrid';
    office_days?: number;
}

interface CandidateRound {
    round: string;
    mode: string;
    date?: string;
    time?: string;
    status: 'completed' | 'scheduled' | 'invited';
    result: string;
    meeting_link?: string;
    location?: string;
    interview_link?: string;
}

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
    applied: { label: 'Applied', color: 'var(--accent-text)' },
    processing: { label: 'Under review', color: 'var(--accent-text)' },
    decision_pending: { label: 'Under review', color: 'var(--accent-text)' },
    decision_pending_review: { label: 'Under review', color: 'var(--accent-text)' },
    selected_for_interview: { label: 'In interview process', color: 'var(--accent-text)' },
    invitation_sent: { label: 'Interview invitation sent', color: 'var(--accent-text)' },
    selected: { label: 'Selected', color: 'var(--success-text)' },
    offer_sent: { label: 'Offer sent', color: 'var(--success-text)' },
    offer_accepted: { label: 'Offer accepted', color: 'var(--success-text)' },
    rejected: { label: 'Not selected', color: 'var(--text-muted)' },
    hr_decision_pending: { label: 'Under review (final decision)', color: 'var(--accent-text)' },
    on_hold: { label: 'Under review (final decision)', color: 'var(--accent-text)' },
};

function statusLabel(status?: string) {
    if (!status) return { label: '', color: 'var(--accent-text)' };
    return STATUS_LABELS[status] || { label: status.replace(/_/g, ' '), color: 'var(--accent-text)' };
}

function workModeLabel(job: any): string | null {
    const mode = job?.work_mode ?? job?.job?.work_mode;
    if (!mode) return null;
    if (mode === 'onsite') return 'On-site';
    if (mode === 'remote') return 'Remote';
    if (mode === 'hybrid') {
        const days = job?.office_days ?? job?.job?.office_days;
        return days ? `Hybrid - ${days} ${Number(days) === 1 ? 'day' : 'days'} in office` : 'Hybrid';
    }
    return null;
}

const workModePill: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    height: 24,
    padding: '0 10px',
    borderRadius: 999,
    border: '1px solid var(--accent-border)',
    background: 'var(--accent-soft)',
    color: 'var(--accent-text)',
    fontSize: 13,
    fontWeight: 600,
    whiteSpace: 'nowrap',
};

function RoundTimeline({ rounds }: { rounds: CandidateRound[] }) {
    if (!rounds || rounds.length === 0) return null;
    const dot = (r: CandidateRound) =>
        r.status === 'completed'
            ? (/not selected|did not attend/i.test(r.result) ? 'var(--text-subtle)' : 'var(--success-text)')
            : r.status === 'scheduled' ? 'var(--accent)' : 'var(--warning-text)';
    const linkBtn: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', height: 32, padding: '0 12px', marginTop: 8, borderRadius: 8, fontSize: 13, fontWeight: 600, textDecoration: 'none' };
    return (
        <div style={{ padding: '14px 16px', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 650, color: 'var(--text)', marginBottom: 12 }}>
                Interview rounds
            </div>
            <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {rounds.map((r, i) => (
                    <li key={i} style={{ display: 'flex', gap: 12 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 12, flexShrink: 0 }}>
                            <span style={{ width: 12, height: 12, borderRadius: 999, marginTop: 4, boxSizing: 'border-box', border: `2px solid ${dot(r)}`, background: r.status === 'completed' ? dot(r) : 'var(--surface)' }} />
                            {i < rounds.length - 1 && <span style={{ flex: 1, width: 2, background: 'var(--border)', margin: '3px 0' }} />}
                        </div>
                        <div style={{ flex: 1, minWidth: 0, paddingBottom: i < rounds.length - 1 ? 14 : 0 }}>
                            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                                <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>{r.round}</span>
                                {r.mode && <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)', border: '1px solid var(--border)', background: 'var(--surface)', borderRadius: 999, padding: '0 8px', lineHeight: '20px' }}>{r.mode}</span>}
                            </div>
                            <div style={{ fontSize: 14, color: 'var(--text-2)', marginTop: 2 }}>{r.result}</div>
                            {(r.date || r.time) && <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 1 }}>{[r.date, r.time].filter(Boolean).join(' ')}</div>}
                            {r.status === 'scheduled' && r.meeting_link && (
                                <a href={r.meeting_link} target="_blank" rel="noopener noreferrer" style={{ ...linkBtn, border: '1px solid var(--border-strong)', background: 'var(--surface)', color: 'var(--text)' }}>Join meeting</a>
                            )}
                            {r.status === 'scheduled' && !r.meeting_link && r.location && (
                                <div style={{ fontSize: 14, color: 'var(--text-2)', marginTop: 2 }}>Location: {r.location}</div>
                            )}
                            {r.status === 'invited' && r.interview_link && (
                                <a href={r.interview_link} style={{ ...linkBtn, background: 'var(--cta)', color: '#fff' }}>Start AI interview</a>
                            )}
                        </div>
                    </li>
                ))}
            </ol>
        </div>
    );
}

function formatPackageLpa(job: JobPost): string {
    const min = job.job_package_lpa_min ?? job.job_package_lpa;
    const max = job.job_package_lpa_max ?? job.job_package_lpa;
    if (min != null && max != null && min !== max) return `${min} - ${max} LPA`;
    if (min != null) return `${min} LPA`;
    return 'Info not given';
}

// --- Helper Components ---

const JobCard = ({
    job,
    onApply,
    onShowMore,
    isApplied,
    applicationStatus,
    showApplyButton = true,
    showMoreOnly = false,
    isProcessing = false
}: {
    job: JobPost;
    onApply?: (jobId: string) => void;
    onShowMore?: (jobId: string) => void;
    isApplied: boolean;
    applicationStatus?: string;
    showApplyButton?: boolean;
    showMoreOnly?: boolean;
    isProcessing?: boolean;
}) => {
    const formatDate = (dateString: string) => {
        return parseServerDate(dateString).toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const getJobTypeLabel = (type: string) => {
        switch (type) {
            case 'full_time': return 'Full Time';
            case 'internship': return 'Internship';
            case 'unpaid': return 'Unpaid';
            default: return type;
        }
    };

    const getJobTypeColor = (type: string) => {
        switch (type) {
            case 'full_time':
                return { bg: 'var(--accent-soft)', color: 'var(--accent-text)', border: 'var(--accent-border)' };
            case 'internship':
                return { bg: 'var(--success-soft)', color: 'var(--success-text)', border: 'var(--success-border)' };
            case 'unpaid':
                return { bg: 'var(--accent-soft)', color: 'var(--accent-text)', border: 'var(--accent-border)' };
            default:
                return { bg: 'var(--surface-3)', color: 'var(--text-2)', border: 'var(--border-strong)' };
        }
    };

    const typeColors = getJobTypeColor(job.job_type);
    void typeColors;
    const st = applicationStatus ? statusLabel(applicationStatus) : null;
    const wm = workModeLabel(job);
    const meta: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, color: 'var(--text-2)', minWidth: 0 };
    const metaIcon: React.CSSProperties = { width: 15, height: 15, color: 'var(--text-muted)', flexShrink: 0 };

    return (
        <article
            style={{
                background: 'var(--surface)',
                borderRadius: 12,
                border: '1px solid var(--border)',
                boxShadow: 'var(--shadow-xs)',
                overflow: 'hidden',
            }}
        >
            <div style={{ padding: '18px 20px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                        <h3 style={{ fontSize: 17, fontWeight: 650, letterSpacing: '-0.01em', color: 'var(--text)', margin: 0, overflowWrap: 'anywhere' }}>{job.role}</h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, color: 'var(--text-2)', fontSize: 14, fontWeight: 500, minWidth: 0 }}>
                            <Building2 style={metaIcon} />
                            <CompanyName jobId={job.job_id} name={job.company.name} />
                        </div>
                    </div>
                    {st && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, height: 28, padding: '0 11px', borderRadius: 999, border: '1px solid var(--border)', background: 'var(--surface-2)', fontSize: 13, fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap' }}>
                            <span aria-hidden style={{ width: 7, height: 7, borderRadius: 999, background: st.color }} />
                            Status: {st.label}
                        </span>
                    )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 18px', marginTop: 14 }}>
                    <span style={meta}><MapPin style={metaIcon} />{job.location}</span>
                    <span style={meta}><Briefcase style={metaIcon} />{getJobTypeLabel(job.job_type)}</span>
                    <span style={meta}><IndianRupee style={metaIcon} /><span style={{ fontWeight: 600 }}>{formatPackageLpa(job)}</span></span>
                    <span style={meta}><Users style={metaIcon} />{job.number_of_openings} openings</span>
                    <span style={meta}><Calendar style={metaIcon} />Apply by: {formatDate(job.application_close_date)}</span>
                    {wm && <span style={workModePill}>{wm}</span>}
                </div>

                {job.notes && (
                    <p style={{ fontSize: 14, color: 'var(--text-2)', margin: '14px 0 0', lineHeight: 1.6, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{job.notes}</p>
                )}
            </div>

            {job.rounds && job.rounds.length > 0 && (
                <div style={{ padding: '0 20px 16px' }}>
                    <RoundTimeline rounds={job.rounds} />
                </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 20px', borderTop: '1px solid var(--border)', background: 'var(--surface-2)', flexWrap: 'wrap', gap: 12 }}>
                <a
                    href={getStorageUrl(job.file_path)}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, color: 'var(--accent-text)', textDecoration: 'none', fontWeight: 600 }}
                    onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                    onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                >
                    <FileText style={{ width: 15, height: 15 }} />
                    View Job Description
                </a>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginLeft: 'auto' }}>
                    {!applicationStatus && (
                        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{`Posted ${formatDate(job.created_at)}`}</span>
                    )}

                    {(showMoreOnly && onShowMore) ? (
                        <button
                            onClick={() => onShowMore(job.job_id)}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                height: 36,
                                padding: '0 14px',
                                borderRadius: 10,
                                fontWeight: 600,
                                fontSize: 14,
                                border: '1px solid var(--border-strong)',
                                cursor: 'pointer',
                                background: 'var(--surface)',
                                color: 'var(--text)',
                            }}
                        >
                            Show More
                        </button>
                    ) : showApplyButton && (
                        <button
                            onClick={() => onApply?.(job.job_id)}
                            disabled={isApplied || isProcessing}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                height: 36,
                                padding: '0 14px',
                                borderRadius: 10,
                                fontWeight: 600,
                                fontSize: 14,
                                border: (isApplied || isProcessing) ? '1px solid var(--success-border)' : 'none',
                                cursor: (isApplied || isProcessing) ? 'not-allowed' : 'pointer',
                                background: (isApplied || isProcessing) ? 'var(--success-soft)' : 'var(--cta)',
                                color: (isApplied || isProcessing) ? 'var(--success-text)' : '#ffffff',
                            }}
                        >
                            {isProcessing ? (
                                <>
                                    <div style={{
                                        width: '16px',
                                        height: '16px',
                                        border: '2px solid currentColor',
                                        borderTop: '2px solid transparent',
                                        borderRadius: '50%',
                                        animation: 'spin 1s linear infinite'
                                    }}></div>
                                    Processing...
                                </>
                            ) : isApplied ? (
                                <>
                                    <CheckCircle style={{ width: '16px', height: '16px' }} />
                                    Applied
                                </>
                            ) : (
                                <>
                                    <UserCheck style={{ width: '16px', height: '16px' }} />
                                    Apply Now
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </article>
    );
};

// --- Main Component ---

export function Jobs() {
    const navigate = useNavigate();
    const [appliedJobs, setAppliedJobs] = useState<JobPost[]>([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [menuHovered, setMenuHovered] = useState(false);

    useEffect(() => {
        const token = localStorage.getItem('access_token');
        const storedUserData = localStorage.getItem('user');

        if (!token) {
            navigate('/auth', { state: { message: 'Sign in to see applied jobs' } });
            return;
        }

        if (storedUserData) {
            try {
                const parsedUser = JSON.parse(storedUserData);
                if (parsedUser.user_type === 'organization') {
                    navigate('/organization-jobpost');
                    return;
                }
            } catch {
                navigate('/auth', { state: { message: 'Sign in to see applied jobs' } });
                return;
            }
        }

        fetchAllJobs();
    }, [navigate]);

    const fetchAllJobs = async (opts: { silent?: boolean } = {}) => {
        try {
            const appliedJobsRes = await authenticatedFetch(API_ENDPOINTS.JOBS_APPLIED, { method: 'GET' }, navigate);

            if (appliedJobsRes && appliedJobsRes.ok) {
                const appliedResult = await appliedJobsRes.json();
                setAppliedJobs(appliedResult.jobs || []);
            } else if (appliedJobsRes && appliedJobsRes.status === 401) {
                clearAuthAndRedirect(navigate);
                return;
            }

            if (!opts.silent) setMessage(null);
        } catch (err) {
            console.error('Failed to fetch jobs:', err);
            if (!opts.silent) setMessage({ type: 'error', text: 'Error loading applications' });
        } finally {
            setLoading(false);
        }
    };

    // Keep this page current without a manual refresh (every 20s while visible, and on return to the tab)
    const silentReloadRef = useRef<() => void>(() => {});
    silentReloadRef.current = () => { if (localStorage.getItem('access_token')) fetchAllJobs({ silent: true }); };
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

    const handleLogout = async () => {
        const refreshToken = localStorage.getItem("refresh_token");

        if (refreshToken) {
            try {
                await fetch(API_ENDPOINTS.AUTH.LOGOUT, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ refresh_token: refreshToken })
                });
            } catch (error) {
                console.error("Logout error:", error);
            }
        }

        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        localStorage.removeItem("user");
        navigate("/");
    };

    // Close sidebar when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            if (isSidebarOpen && !target.closest('[data-sidebar-container]') && !target.closest('[data-menu-button]')) {
                setIsSidebarOpen(false);
            }
        };

        if (isSidebarOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isSidebarOpen]);

    if (loading) {
        return (
            <div
                style={{
                    minHeight: '100vh',
                    background: 'var(--bg)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                }}
            >
                <div style={{ textAlign: 'center' }}>
                    <div
                        style={{
                            width: 56,
                            height: 56,
                            border: '5px solid var(--accent)',
                            borderTop: '5px solid transparent',
                            borderRadius: '50%',
                            animation: 'spin 1s linear infinite',
                            margin: '0 auto 16px'
                        }}
                    />
                    <p
                        style={{
                            color: 'var(--text-muted)',
                            fontSize: 14,
                            fontWeight: 500
                        }}
                    >
                        Loading applications...
                    </p>
                </div>
            </div>
        );
    }

    return (
        <>
            <style>{`
                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
                @keyframes slideInLeft {
                    from {
                        transform: translateX(-100%);
                    }
                    to {
                        transform: translateX(0);
                    }
                }
                @keyframes fadeIn {
                    from {
                        opacity: 0;
                    }
                    to {
                        opacity: 1;
                    }
                }
            `}</style>
            <div data-app-shell="candidate" style={{ minHeight: '100vh', background: 'var(--bg)', paddingBottom: '80px' }}>
                {/* Header */}
                <div
                    style={{
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        background: 'var(--surface-glass)',
                        backdropFilter: 'blur(16px)',
                        borderBottom: '1px solid var(--border)'
                    }}
                >
                    <div
                        style={{
                            maxWidth: 808,
                            margin: '0 auto',
                            height: 64,
                            padding: '0 clamp(16px, 4vw, 24px)',
                            boxSizing: 'border-box',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 16
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                            <BrandMark size={32} radius={8} className="page-brand" />
                            <h1 style={{ fontSize: 17, fontWeight: 650, color: 'var(--text)', margin: 0, lineHeight: 1.2, letterSpacing: '-0.01em' }}>
                                My applications
                            </h1>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <ThemeToggle />
                            <button
                                data-menu-button
                                aria-label="Open menu"
                                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: 40,
                                    height: 40,
                                    borderRadius: 10,
                                    fontWeight: 500,
                                    color: 'var(--text)',
                                    background: menuHovered ? 'var(--surface-3)' : 'var(--surface)',
                                    border: '1px solid var(--border)',
                                    cursor: 'pointer',
                                }}
                                onMouseEnter={() => setMenuHovered(true)}
                                onMouseLeave={() => setMenuHovered(false)}
                            >
                                <Menu style={{ width: 18, height: 18 }} />
                            </button>
                        </div>
                    </div>
                </div>
                {/* Sidebar Overlay */}
                {isSidebarOpen && (
                    <div
                        onClick={() => setIsSidebarOpen(false)}
                        style={{
                            position: 'fixed',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            background: 'rgba(15, 23, 42, 0.40)',
                            zIndex: 30,
                            animation: 'fadeIn 0.2s ease'
                        }}
                    />
                )}

                {/* Left Sidebar */}
                <div
                    data-sidebar-container
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        height: '100vh',
                        width: 260,
                        background: 'var(--surface)',
                        boxShadow: isSidebarOpen ? 'var(--shadow-lg)' : 'none',
                        zIndex: 40,
                        transform: isSidebarOpen ? 'translateX(0)' : 'translateX(-100%)',
                        transition: 'transform 0.22s ease-out',
                        display: 'flex',
                        flexDirection: 'column',
                        overflowY: 'auto'
                    }}
                >
                    {/* Sidebar Header */}
                    <div style={{
                        padding: '20px 20px 16px',
                        borderBottom: '1px solid var(--border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: 'var(--surface)'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><BrandMark size={32} radius={8} /><div><p style={{ fontSize: 15, fontWeight: 700, color: 'inherit', margin: 0, lineHeight: 1.2 }}>PRISM</p><p style={{ fontSize: 12, margin: 0, opacity: 0.7 }}>by ApexNeural</p></div></div>
                        <button
                            onClick={() => setIsSidebarOpen(false)}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: 30,
                                height: 30,
                                borderRadius: 999,
                                border: '1px solid var(--border)',
                                background: 'var(--surface-2)',
                                cursor: 'pointer',
                                transition: 'background 0.15s ease'
                            }}
                        >
                            <X style={{ width: 16, height: 16, color: 'var(--text-muted)' }} />
                        </button>
                    </div>

                    {/* Sidebar Navigation */}
                    <div style={{
                        flex: 1,
                        padding: '12px 8px'
                    }}>
                        {[
                            {
                                label: 'Profile',
                                icon: UserCircle,
                                href: '/user-profile'
                            },
                            {
                                label: 'Jobs',
                                icon: Briefcase,
                                href: '/jobs'
                            }
                        ].map((item) => {
                            const isActive = window.location.pathname === item.href;
                            return (
                                <button
                                    key={item.href}
                                    aria-current={isActive ? 'page' : undefined}
                                    onClick={() => {
                                        navigate(item.href);
                                        setIsSidebarOpen(false);
                                    }}
                                    style={{
                                        width: '100%',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'flex-start',
                                        gap: 10,
                                        padding: '10px 14px',
                                        margin: '2px 4px',
                                        borderRadius: 10,
                                        border: 'none',
                                        background: isActive ? 'var(--accent-soft)' : 'transparent',
                                        cursor: 'pointer',
                                        fontSize: 13,
                                        fontWeight: 500,
                                        letterSpacing: 0,
                                        textTransform: 'none',
                                        color: isActive ? 'var(--text)' : 'var(--text-2)',
                                        transition: 'background 200ms ease-out, color 200ms ease-out'
                                    }}
                                >
                                    <item.icon
                                        style={{
                                            width: 18,
                                            height: 18,
                                            color: isActive ? 'var(--accent-text)' : 'var(--text-muted)'
                                        }}
                                    />
                                    {item.label}
                                </button>
                            );
                        })}
                    </div>

                    {/* Sidebar Footer with Logout */}
                    <div style={{
                        padding: '12px 12px 18px',
                        borderTop: '1px solid var(--border)',
                        marginTop: 'auto'
                    }}>
                        <button
                            onClick={() => {
                                handleLogout();
                                setIsSidebarOpen(false);
                            }}
                            style={{
                                width: '100%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'flex-start',
                                gap: 10,
                                padding: '10px 14px',
                                borderRadius: 10,
                                border: 'none',
                                background: 'transparent',
                                cursor: 'pointer',
                                fontSize: 13,
                                fontWeight: 500,
                                letterSpacing: 0,
                                textTransform: 'none',
                                color: 'var(--danger-text)',
                                transition: 'background 0.15s ease'
                            }}
                        >
                            <LogOut style={{ width: 18, height: 18, color: 'var(--danger-text)' }} />
                            Logout
                        </button>
                    </div>
                </div>

            {/* Message Toast */}
            {message && (
                <div
                    style={{
                        position: 'fixed',
                        top: 72,
                        right: 24,
                        zIndex: 60,
                        animation: 'fadeIn 0.2s ease'
                    }}
                >
                    <div style={{ 
                        maxWidth: 360,
                        padding: '10px 12px',
                        borderRadius: 12,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        background: message.type === 'success' ? 'var(--success-soft)' : 'var(--surface-2)',
                        border: `1px solid ${message.type === 'success' ? 'var(--success-border)' : 'var(--danger-border)'}`,
                        color: message.type === 'success' ? 'var(--success-text)' : 'var(--danger-text)',
                        boxShadow: 'var(--shadow-lg)',
                        fontWeight: 500
                    }}>
                        {message.type === 'success' ? 
                            <CheckCircle style={{ width: 16, height: 16, flexShrink: 0 }} /> : 
                            <AlertCircle style={{ width: 16, height: 16, flexShrink: 0 }} />
                        }
                        <span style={{ flex: 1, fontSize: 13 }}>{message.text}</span>
                        <button
                            onClick={() => setMessage(null)}
                            style={{ 
                                padding: 4,
                                background: 'transparent',
                                border: 'none',
                                cursor: 'pointer',
                                borderRadius: 999,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}
                        >
                            <X style={{ width: 12, height: 12 }} />
                        </button>
                    </div>
                </div>
            )}

            {/* Content */}
            <div style={{ maxWidth: 808, margin: '0 auto', padding: '28px clamp(16px, 4vw, 24px) 40px', boxSizing: 'border-box' }}>
                {appliedJobs.length === 0 ? (
                    <div style={{
                        textAlign: 'center',
                        padding: '56px 24px',
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        borderRadius: 12,
                    }}>
                        <div style={{
                            background: 'var(--surface-3)',
                            border: '1px solid var(--border)',
                            borderRadius: 12,
                            width: 48,
                            height: 48,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            margin: '0 auto 16px'
                        }}>
                            <UserCheck style={{ width: 22, height: 22, color: 'var(--text-2)' }} />
                        </div>
                        <h3 style={{ fontSize: 18, fontWeight: 650, color: 'var(--text)', margin: '0 0 6px 0' }}>No applications yet</h3>
                        <p style={{ color: 'var(--text-muted)', margin: '0 auto', fontSize: 15, lineHeight: 1.55, maxWidth: 420 }}>You haven't applied to any jobs yet. To apply, use the job link shared with you (e.g. /jobs/job-id).</p>
                    </div>
                ) : (
                    <>
                        <div style={{ marginBottom: 20 }}>
                            <h2 style={{ fontSize: 22, fontWeight: 650, letterSpacing: '-0.015em', color: 'var(--text)', margin: 0 }}>
                                Your applications <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>({appliedJobs.length})</span>
                            </h2>
                            <p style={{ color: 'var(--text-muted)', margin: '4px 0 0', fontSize: 15 }}>Track the status of jobs you've applied to</p>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 16 }}>
                            {appliedJobs.map((job: any) => (
                                <JobCard
                                    key={job.job_id}
                                    job={job}
                                    onShowMore={(id) => navigate(`/jobs/${id}`)}
                                    showMoreOnly
                                    onApply={undefined}
                                    isApplied={true}
                                    applicationStatus={job.application_status}
                                    showApplyButton={false}
                                />
                            ))}
                        </div>
                    </>
                )}
            </div>

            {/* Add keyframe animations */}
            <style>{`
                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
                @keyframes slideDown {
                    from {
                        opacity: 0;
                        transform: translateY(-10px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }
            `}</style>
            </div>
        </>
    );
}
