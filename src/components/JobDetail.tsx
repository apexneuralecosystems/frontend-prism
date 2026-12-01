import React, { useState, useEffect } from 'react';
import { ApplyOptionsModal } from './ApplyOptionsModal';
import { CompanyName } from './CompanyProfileModal';
import {
    Briefcase, MapPin, Users, Calendar, IndianRupee, FileText,
    ArrowLeft, UserCheck, X, Menu, UserCircle, LogOut, CheckCircle, AlertCircle
} from 'lucide-react';
import { useParams, useNavigate } from 'react-router-dom';
import { authenticatedFetch } from '../utils/auth';
import { API_ENDPOINTS, API_BASE_URL, getStorageUrl, parseServerDate } from '../config/api';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';

interface JobPost {
    job_id: string;
    company: { name: string; email: string };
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
    created_at: string;
    applicant_limit?: number;
    applicant_count?: number;
    intake_limit_reached?: boolean;
    applications_paused?: boolean;
    job_status?: 'open' | 'ongoing' | 'closed';
    work_mode?: 'onsite' | 'remote' | 'hybrid';
    office_days?: number;
}

function formatPackageLpa(job: JobPost): string {
    const min = job.job_package_lpa_min ?? job.job_package_lpa;
    const max = job.job_package_lpa_max ?? job.job_package_lpa;
    if (min != null && max != null && min !== max) return `${min} - ${max} LPA`;
    if (min != null) return `${min} LPA`;
    return 'Info not given';
}

export function JobDetail() {
    const { jobId } = useParams<{ jobId: string }>();
    const navigate = useNavigate();
    const [job, setJob] = useState<JobPost | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [userData, setUserData] = useState<any>(null);
    const [showApplyForm, setShowApplyForm] = useState(false);
    const [applyForm, setApplyForm] = useState({
        currentCtc: '', expectedCtc: '', noticePeriod: '', expectedDoj: ''
    });
    const [formError, setFormError] = useState<string | null>(null);
    const [processing, setProcessing] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [applied, setApplied] = useState(false);
    const [viewerType, setViewerType] = useState<'guest' | 'user' | 'organization'>('guest');
    const [showUnauthApplyModal, setShowUnauthApplyModal] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [menuHovered, setMenuHovered] = useState(false);

    useEffect(() => {
        const token = localStorage.getItem('access_token');
        const storedUser = localStorage.getItem('user');
        if (!token) {
            setViewerType('guest');
            setUserData(null);
        } else if (storedUser) {
            try {
                const parsed = JSON.parse(storedUser);
                setUserData(parsed);
                setViewerType(parsed.user_type === 'organization' ? 'organization' : parsed.user_type === 'user' ? 'user' : 'guest');
            } catch {
                setViewerType('guest');
            }
        } else {
            setViewerType('guest');
        }
        if (!jobId) {
            setError('Invalid job');
            setLoading(false);
            return;
        }
        const fetchJob = async () => {
            try {
                // Always load job from public endpoint so auth issues never show "Job not found"
                const publicUrl = API_ENDPOINTS.PUBLIC_GET_JOB(jobId);
                const res = await fetch(publicUrl);
                if (!res.ok) {
                    if (res.status === 404) setError('Job not found');
                    else setError('Failed to load job');
                    setLoading(false);
                    return;
                }
                const data = await res.json();
                const jobData = data.job || null;
                setJob(jobData);
                if (!jobData) {
                    setError('Job not found');
                    setLoading(false);
                    return;
                }
                // If authenticated candidate, get user_has_applied from protected endpoint
                if (token && storedUser) {
                    try {
                        const parsed = JSON.parse(storedUser);
                        if (parsed.user_type === 'user') {
                            const authRes = await authenticatedFetch(
                                API_ENDPOINTS.GET_JOB(jobId),
                                { method: 'GET' },
                                navigate
                            );
                            if (authRes?.ok) {
                                const authData = await authRes.json();
                                if (authData.user_has_applied === true) setApplied(true);
                            }
                        }
                    } catch {
                        // ignore; we already have the job
                    }
                }
            } catch (err) {
                console.error(err);
                setError('Failed to load job');
            } finally {
                setLoading(false);
            }
        };
        fetchJob();
    }, [jobId, navigate]);



    const handleApply = async (additionalDetails?: string) => {
        if (!jobId || !userData || processing) return;
        setProcessing(true);
        setMessage({ type: 'success', text: 'Processing your application...' });
        try {
            let resumeUrl = '';
            const profileRes = await authenticatedFetch(
                API_ENDPOINTS.USER_PROFILE,
                { method: 'GET' },
                navigate
            );
            if (profileRes?.ok) {
                const profile = await profileRes.json();
                resumeUrl = profile?.profile?.resumeUrl || profile?.profile?.resume_url || '';
            }
            if (!resumeUrl) {
                setMessage({ type: 'error', text: 'Please upload your resume in your profile before applying' });
                setProcessing(false);
                return;
            }
            const res = await authenticatedFetch(
                `${API_ENDPOINTS.ORGANIZATION_JOBPOST}/${jobId}/apply`,
                {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        name: userData.name,
                        email: userData.email,
                        resume_url: resumeUrl,
                        additional_details: additionalDetails || ''
                    })
                },
                navigate
            );
            if (!res) {
                setMessage({ type: 'error', text: 'Failed to connect to server' });
                setProcessing(false);
                return;
            }
            if (res.ok) {
                const data = await res.json();
                setApplied(true);
                setMessage({ type: 'success', text: data.message || 'Job applied' });
            } else {
                const errData = await res.json();
                const detail = (typeof errData.detail === 'string' ? errData.detail : '') || 'Failed to apply';
                const isAlreadyRegistered = detail.toLowerCase().includes('already registered');
                if (isAlreadyRegistered) {
                    setApplied(true);
                    setMessage({ type: 'success', text: 'Already registered for this job.' });
                } else {
                    setMessage({ type: 'error', text: detail });
                }
            }
        } catch (err: any) {
            setMessage({ type: 'error', text: err.message || 'Error applying' });
        } finally {
            setProcessing(false);
        }
    };

    const submitApplyForm = async () => {
        if (!jobId) return;
        if (!applyForm.currentCtc || !applyForm.expectedCtc || !applyForm.noticePeriod || !applyForm.expectedDoj) {
            setFormError('Please fill all fields');
            return;
        }
        const details = [
            `Current CTC: ${applyForm.currentCtc}`,
            `Expected CTC: ${applyForm.expectedCtc}`,
            `Notice Period: ${applyForm.noticePeriod}`,
            `Expected Date of Joining: ${applyForm.expectedDoj}`
        ].join('\n');
        setShowApplyForm(false);
        await handleApply(details);
        setApplyForm({ currentCtc: '', expectedCtc: '', noticePeriod: '', expectedDoj: '' });
    };

    const formatDate = (dateString: string) =>
        parseServerDate(dateString).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });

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
            case 'full_time': return { bg: 'var(--accent-soft)', color: 'var(--accent-text)', border: 'var(--accent-border)' };
            case 'internship': return { bg: 'var(--success-soft)', color: 'var(--success-text)', border: 'var(--success-border)' };
            case 'unpaid': return { bg: 'var(--accent-soft)', color: 'var(--accent-text)', border: 'var(--accent-border)' };
            default: return { bg: 'var(--surface-3)', color: 'var(--text-2)', border: 'var(--border-strong)' };
        }
    };

    const handleLogout = async () => {
        const refreshToken = localStorage.getItem('refresh_token');

        if (refreshToken) {
            try {
                await fetch(API_ENDPOINTS.AUTH.LOGOUT, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ refresh_token: refreshToken })
                });
            } catch (error) {
                console.error('Logout error:', error);
            }
        }

        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user');
        navigate('/');
    };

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
                            width: 32,
                            height: 32,
                            border: '3px solid var(--border-strong)',
                            borderTop: '3px solid var(--accent)',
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
                        Loading job...
                    </p>
                </div>
                <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
            </div>
        );
    }

    if (error || !job) {
        return (
            <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
                <div style={{ textAlign: 'center', background: 'var(--surface)', padding: '32px', borderRadius: 12, border: '1px solid var(--border)', maxWidth: '400px', width: '100%' }}>
                    <p style={{ color: 'var(--text)', fontSize: 16, fontWeight: 600, marginBottom: '16px' }}>{error || 'Job not found'}</p>
                    <button
                        onClick={() => navigate('/jobs')}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', height: 40, padding: '0 16px', borderRadius: 10, border: 'none', background: 'var(--primary)', color: '#fff', fontWeight: 600, cursor: 'pointer', fontSize: 14 }}
                    >
                        <ArrowLeft style={{ width: '18px', height: '18px' }} /> Back to Jobs
                    </button>
                </div>
            </div>
        );
    }

    const typeColors = getJobTypeColor(job.job_type);
    const jdUrl = job.file_path ? getStorageUrl(job.file_path) : '';
    const isPdf = (job.file_path || '').toLowerCase().endsWith('.pdf');
    const applicationsOpen = job.job_status === 'open';
    const workMode = (() => {
        const anyJob = job as any;
        const mode = anyJob.work_mode ?? anyJob.job?.work_mode;
        if (mode === 'onsite') return 'On-site';
        if (mode === 'remote') return 'Remote';
        if (mode === 'hybrid') {
            const days = anyJob.office_days ?? anyJob.job?.office_days;
            return days ? `Hybrid - ${days} ${Number(days) === 1 ? 'day' : 'days'} in office` : 'Hybrid';
        }
        return null;
    })();
    const pill: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', height: 26, padding: '0 10px', borderRadius: 999, border: '1px solid var(--border)', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' };
    const notice: React.CSSProperties = { display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 14px', borderRadius: 10, border: '1px solid', fontSize: 15, fontWeight: 500, lineHeight: 1.5, flex: '1 1 100%' };
    const primaryCta: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, height: 44, padding: '0 20px', borderRadius: 10, border: 'none', background: 'var(--cta)', color: '#ffffff', fontWeight: 600, fontSize: 15, cursor: 'pointer' };
    const sectionTitle: React.CSSProperties = { fontSize: 16, fontWeight: 650, color: 'var(--text)', margin: '0 0 10px 0' };
    const fieldLabel: React.CSSProperties = { display: 'grid', gap: 6, fontSize: 13, fontWeight: 500, color: 'var(--text-2)' };
    const fieldInput: React.CSSProperties = { height: 40, padding: '0 12px', borderRadius: 10, border: '1px solid var(--border-strong)', background: 'var(--surface)', color: 'var(--text)', fontSize: 15, width: '100%', boxSizing: 'border-box' };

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
                @media (max-width: 520px) { .jd-back-label { display: none; } }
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
            <div data-app-shell={viewerType === 'user' ? 'candidate' : undefined} style={{ minHeight: '100vh', background: 'var(--bg)', paddingBottom: '80px' }}>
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
                            gap: 12
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                            <BrandMark size={32} radius={8} className="page-brand" />
                            <h1 style={{ fontSize: 17, fontWeight: 650, color: 'var(--text)', margin: 0, lineHeight: 1.2, letterSpacing: '-0.01em', whiteSpace: 'nowrap' }}>
                                Job details
                            </h1>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <button
                                onClick={() => navigate('/jobs')}
                                aria-label="Back to Jobs"
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 6,
                                    height: 40,
                                    padding: '0 12px',
                                    borderRadius: 10,
                                    border: '1px solid var(--border)',
                                    background: 'var(--surface)',
                                    cursor: 'pointer',
                                    fontSize: 14,
                                    fontWeight: 500,
                                    color: 'var(--text-2)',
                                    whiteSpace: 'nowrap'
                                }}
                            >
                                <ArrowLeft style={{ width: 16, height: 16 }} />
                                <span className="jd-back-label">Back to Jobs</span>
                            </button>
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
                            {message.type === 'success'
                                ? <CheckCircle style={{ width: 16, height: 16, flexShrink: 0 }} />
                                : <AlertCircle style={{ width: 16, height: 16, flexShrink: 0 }} />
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
                    <div
                        style={{
                            background: 'var(--surface)',
                            borderRadius: 12,
                            boxShadow: 'var(--shadow-xs)',
                            border: '1px solid var(--border)',
                            overflow: 'hidden',
                            animation: 'slideDown 0.25s ease-out'
                        }}
                    >
                        <div style={{ padding: 'clamp(18px, 4vw, 28px)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-2)', fontSize: 15, fontWeight: 500 }}>
                                <span style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--surface-3)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 650, color: 'var(--text)', flexShrink: 0 }}>
                                    {(job.company?.name || '?').charAt(0).toUpperCase()}
                                </span>
                                <CompanyName jobId={job.job_id} name={job.company.name} />
                            </div>
                            <h2 style={{ fontSize: 'clamp(22px, 4vw, 28px)', lineHeight: 1.2, fontWeight: 650, letterSpacing: '-0.02em', color: 'var(--text)', margin: '14px 0 0', overflowWrap: 'anywhere' }}>{job.role}</h2>

                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
                                <span style={{ ...pill, background: typeColors.bg, color: typeColors.color, borderColor: typeColors.border }}>{getJobTypeLabel(job.job_type)}</span>
                                {workMode && <span style={{ ...pill, background: 'var(--accent-soft)', color: 'var(--accent-text)', borderColor: 'var(--accent-border)' }}>{workMode}</span>}
                            </div>

                            <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 1, margin: '20px 0 0', background: 'var(--border)', border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
                                {[
                                    { icon: MapPin, label: 'Location', value: job.location },
                                    { icon: IndianRupee, label: 'Package', value: formatPackageLpa(job), strong: true },
                                    { icon: Users, label: 'Openings', value: `${job.number_of_openings} opening(s)` },
                                    { icon: Calendar, label: 'Deadline', value: `Apply by: ${formatDate(job.application_close_date)}` },
                                ].map((f) => (
                                    <div key={f.label} style={{ background: 'var(--surface)', padding: '12px 14px', minWidth: 0 }}>
                                        <dt style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-muted)', fontWeight: 500 }}>
                                            <f.icon style={{ width: 14, height: 14 }} /> {f.label}
                                        </dt>
                                        <dd style={{ margin: '4px 0 0', fontSize: 15, color: 'var(--text)', fontWeight: f.strong ? 650 : 500, overflowWrap: 'anywhere' }}>{f.value}</dd>
                                    </div>
                                ))}
                            </dl>

                            {/* Apply: hide for org; guest = options modal; candidate = details form */}
                            <div style={{ marginTop: 20, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                                {viewerType === 'organization' ? (
                                    null
                                ) : applied ? (
                                    <div style={{ ...notice, background: 'var(--success-soft)', borderColor: 'var(--success-border)', color: 'var(--success-text)' }}>
                                        <CheckCircle style={{ width: 18, height: 18, flexShrink: 0 }} />
                                        Job applied.
                                    </div>
                                ) : job?.applications_paused === true ? (
                                    <div data-testid="paused-notice" style={{ ...notice, background: 'var(--warning-soft)', borderColor: 'var(--warning-border)', color: 'var(--warning-text)' }}>
                                        <AlertCircle style={{ width: 18, height: 18, flexShrink: 0 }} />
                                        Applications for this role are paused at the moment. The hiring team is reviewing the candidates who have already applied. Please check back later.
                                    </div>
                                ) : job?.intake_limit_reached === true ? (
                                    <div style={{ ...notice, background: 'var(--warning-soft)', borderColor: 'var(--warning-border)', color: 'var(--warning-text)' }}>
                                        <AlertCircle style={{ width: 18, height: 18, flexShrink: 0 }} />
                                        Applicant intake limit reached for this job. Please wait until the company increases the intake limit or contact the HR team.
                                    </div>
                                ) : !applicationsOpen ? (
                                    <div style={{ ...notice, background: 'var(--warning-soft)', borderColor: 'var(--warning-border)', color: 'var(--warning-text)' }}>
                                        <AlertCircle style={{ width: 18, height: 18, flexShrink: 0 }} />
                                        Applications are closed for this position.
                                    </div>
                                ) : viewerType === 'guest' ? (
                                    <button
                                        onClick={() => { setShowUnauthApplyModal(true); }}
                                        style={primaryCta}
                                    >
                                        <UserCheck style={{ width: 18, height: 18 }} /> Apply for this job
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => { setFormError(null); setShowApplyForm(true); }}
                                        disabled={processing}
                                        style={{ ...primaryCta, background: processing ? 'var(--surface-4)' : 'var(--cta)', color: processing ? 'var(--text-muted)' : '#ffffff', cursor: processing ? 'not-allowed' : 'pointer' }}
                                    >
                                        {processing ? 'Processing...' : (
                                            <>
                                                <UserCheck style={{ width: 18, height: 18 }} /> Apply for this job
                                            </>
                                        )}
                                    </button>
                                )}
                                <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Posted {formatDate(job.created_at)}</span>
                            </div>
                        </div>

                        {job.notes && (
                            <div style={{ padding: 'clamp(18px, 4vw, 28px)', borderTop: '1px solid var(--border)' }}>
                                <h3 style={sectionTitle}>About the role</h3>
                                <p style={{ fontSize: 15, color: 'var(--text-2)', margin: 0, lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>{job.notes}</p>
                            </div>
                        )}

                        {/* JD Section */}
                        {job.file_path && (
                            <div style={{ padding: 'clamp(18px, 4vw, 28px)', borderTop: '1px solid var(--border)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
                                    <h3 style={{ ...sectionTitle, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <FileText style={{ width: 18, height: 18, color: 'var(--text-muted)' }} /> Job Description
                                    </h3>
                                    {isPdf && jdUrl && (
                                        <a href={jdUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 14, color: 'var(--accent-text)', fontWeight: 600, textDecoration: 'none' }}>Open in new tab</a>
                                    )}
                                </div>
                                {isPdf && jdUrl ? (
                                    <iframe
                                        src={jdUrl}
                                        title="Job Description PDF"
                                        style={{ width: '100%', height: 'min(640px, 70vh)', border: '1px solid var(--border)', borderRadius: 10, background: 'var(--surface-2)', display: 'block' }}
                                    />
                                ) : (
                                    <a href={jdUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', height: 40, padding: '0 14px', borderRadius: 10, border: '1px solid var(--border-strong)', fontSize: 14, color: 'var(--text)', fontWeight: 600, textDecoration: 'none' }}>
                                        View Job Description (opens in new tab)
                                    </a>
                                )}
                            </div>
                        )}

                        <div style={{ padding: '12px clamp(18px, 4vw, 28px)', borderTop: '1px solid var(--border)', background: 'var(--surface-2)', fontSize: 13, color: 'var(--text-muted)', overflowWrap: 'anywhere' }}>
                            Job ID: {job.job_id}
                        </div>
                    </div>
                </div>
            </div>

            {/* Unauthenticated Apply modal: create profile + 10s redirect to signup */}
            {showUnauthApplyModal && jobId && (
                <ApplyOptionsModal
                    jobId={jobId}
                    jobTitle={job ? [job.role, job.company?.name].filter(Boolean).join(' at ') : undefined}
                    onClose={() => setShowUnauthApplyModal(false)}
                    onLogin={() => {
                        try { sessionStorage.setItem('post_login_redirect', `/jobs/${jobId}`); } catch (_e) { /* ignore */ }
                        setShowUnauthApplyModal(false);
                        navigate('/auth');
                    }}
                />
            )}

            {showApplyForm && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(12,14,17,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 16 }}>
                    <div role="dialog" aria-modal="true" aria-label="Application Details" onClick={(e) => e.stopPropagation()} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, width: '100%', maxWidth: 480, maxHeight: '92vh', overflowY: 'auto', boxSizing: 'border-box', color: 'var(--text)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, padding: '20px 20px 16px', borderBottom: '1px solid var(--border)' }}>
                            <div style={{ minWidth: 0 }}>
                                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 650, letterSpacing: '-0.01em' }}>Application Details</h3>
                                <div style={{ fontSize: 14, color: 'var(--text-muted)', marginTop: 2, overflowWrap: 'anywhere' }}>{job.role}</div>
                            </div>
                            <button aria-label="Close" onClick={() => setShowApplyForm(false)} style={{ border: '1px solid var(--border)', background: 'transparent', borderRadius: 8, width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)', flexShrink: 0 }}><X style={{ width: 16, height: 16 }} /></button>
                        </div>
                        <div style={{ padding: 20, display: 'grid', gap: 14 }}>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
                                <label style={fieldLabel}>Current CTC <input type="number" value={applyForm.currentCtc} onChange={e => setApplyForm(f => ({ ...f, currentCtc: e.target.value }))} style={fieldInput} /></label>
                                <label style={fieldLabel}>Expected CTC <input type="number" value={applyForm.expectedCtc} onChange={e => setApplyForm(f => ({ ...f, expectedCtc: e.target.value }))} style={fieldInput} /></label>
                                <label style={fieldLabel}>Notice Period <input type="text" placeholder="e.g., 30 days" value={applyForm.noticePeriod} onChange={e => setApplyForm(f => ({ ...f, noticePeriod: e.target.value }))} style={fieldInput} /></label>
                                <label style={fieldLabel}>Expected Date of Joining <input type="date" value={applyForm.expectedDoj} onChange={e => setApplyForm(f => ({ ...f, expectedDoj: e.target.value }))} style={fieldInput} /></label>
                            </div>
                            {formError && <div role="alert" style={{ color: 'var(--danger-text)', background: 'var(--danger-soft)', border: '1px solid var(--danger-border)', borderRadius: 10, padding: '10px 12px', fontSize: 14 }}>{formError}</div>}
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
                                <button onClick={() => setShowApplyForm(false)} style={{ height: 40, padding: '0 16px', borderRadius: 10, border: '1px solid var(--border-strong)', background: 'var(--surface)', color: 'var(--text)', fontWeight: 600, fontSize: 14, cursor: 'pointer' }}>Cancel</button>
                                <button onClick={submitApplyForm} style={{ height: 40, padding: '0 18px', borderRadius: 10, border: 'none', background: 'var(--cta)', color: '#fff', fontWeight: 600, fontSize: 14, cursor: 'pointer' }}>Submit</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
