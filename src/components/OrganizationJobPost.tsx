import React, { useState, useEffect, useCallback, useRef } from 'react';
import { JdScoreBadge, EvaluationText } from './AiEvaluation';
import {
    Briefcase, Plus, X, FileText, MapPin, Users, Calendar,
    IndianRupee, CheckCircle, AlertCircle, Upload, LogOut, Building2,
    ChevronDown, ChevronRight, Eye, Menu, UserCircle, ArrowLeft, Cloud, RefreshCw
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { authenticatedFetch, clearAuthAndRedirect } from '../utils/auth';
import { CandidateName } from './CandidateProfileModal';
import { API_ENDPOINTS, API_BASE_URL, getStorageUrl, fetchPresignedStorageUrl, parseServerDate } from '../config/api';
import { FEATURES } from '../config/api';
import { Bot as IcBot, User as IcUser } from 'lucide-react';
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
    applications_paused?: boolean;
    applied_candidates: any[];
    offer_accepted_count?: number;
    created_at: string;
    closed_at?: string;
    salesforce_pushed?: boolean;
    salesforce_record_id?: string;
    applicant_limit?: number;
    work_mode?: 'onsite' | 'remote' | 'hybrid' | string;
    office_days?: number | string;
}

function formatWorkMode(job: JobPost): string | null {
    if (!job.work_mode) return null;
    if (job.work_mode === 'remote') return 'Remote';
    if (job.work_mode === 'onsite') return 'On-site';
    if (job.work_mode === 'hybrid') {
        return job.office_days ? `Hybrid - ${job.office_days} day${String(job.office_days) === '1' ? '' : 's'} in office` : 'Hybrid';
    }
    return null;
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
    status,
    onClose,
    onViewApplicants,
    onPushToSalesforce,
    onTriggerWebhook,
    onModify,
}: {
    job: JobPost;
    status: 'open' | 'ongoing' | 'closed';
    onClose?: (jobId: string) => void;
    onViewApplicants?: (job: JobPost, filterStatus?: string) => void;
    onPushToSalesforce?: (jobId: string) => Promise<{ already_pushed?: boolean; message?: string } | null>;
    onTriggerWebhook?: (jobId: string) => Promise<{ success: boolean; message?: string } | null>;
    onModify?: (job: JobPost) => void;
}) => {
    const navigate = useNavigate();
    const [sfPushing, setSfPushing] = useState(false);
    const [sfLocalPushed, setSfLocalPushed] = useState(false);
    const [sfMessage, setSfMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
    const [sfDownloading, setSfDownloading] = useState(false);
    const [webhookSending, setWebhookSending] = useState(false);
    const [webhookLocalTriggered, setWebhookLocalTriggered] = useState(false);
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
            case 'full_time': return { bg: 'var(--accent-soft)', color: 'var(--accent-text)', border: 'var(--accent-border)' };
            case 'internship': return { bg: 'var(--warning-soft)', color: 'var(--warning-text)', border: '#FCD34D' };
            case 'unpaid': return { bg: 'var(--accent-soft)', color: 'var(--accent-text)', border: 'var(--accent-border)' };
            default: return { bg: 'var(--surface-4)', color: 'var(--text-2)', border: 'var(--border-strong)' };
        }
    };

    const typeColors = getJobTypeColor(job.job_type);

    const downloadSalesforceJobData = async () => {
        if (sfDownloading) return;
        setSfDownloading(true);
        setSfMessage(null);
        try {
            const res = await authenticatedFetch(
                `${API_ENDPOINTS.SALESFORCE_PUSH_JOB(job.job_id)}?dry_run=true`,
                { method: 'POST' },
                navigate
            );
            if (!res) return;
            const data = await res.json();
            if (!res.ok) {
                setSfMessage({ type: 'error', text: data?.detail || 'Failed to download job data' });
                return;
            }
            const payload = data?.job_payload ?? data;
            const jsonStr = JSON.stringify(payload, null, 2);
            const blob = new Blob([jsonStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `job_${job.job_id}_salesforce_payload.json`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
            setSfMessage({ type: 'success', text: 'Downloaded job data JSON' });
        } catch (e) {
            setSfMessage({ type: 'error', text: 'Download failed. Check console.' });
            // eslint-disable-next-line no-console
            console.error('Salesforce payload download error:', e);
        } finally {
            setSfDownloading(false);
        }
    };

    return (
        <div
            className="jp-card"
            style={{
                background: 'var(--surface)',
                borderRadius: 10,
                border: '1px solid var(--border)',
                display: 'flex',
                flexDirection: 'column',
                minWidth: 0,
                transition: 'border-color 0.15s ease'
            }}
        >
            <div style={{ padding: '20px 20px 16px', display: 'flex', flexDirection: 'column', gap: 16, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <h3 style={{ fontSize: 16, fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.35, color: 'var(--text)', margin: 0 }}>{job.role}</h3>
                    <p style={{ color: 'var(--text-muted)', margin: '2px 0 0', fontSize: 13 }}>{job.company.name}</p>
                    {formatWorkMode(job) && (
                        <span className="jp-pill" style={{ marginTop: 8, background: 'var(--surface-3)', color: 'var(--text-2)', borderColor: 'var(--border)' }}>
                            {formatWorkMode(job)}
                        </span>
                    )}
                    {status === 'open' && job.applications_paused && (
                        <span data-testid="paused-tag" className="jp-pill" style={{ marginTop: 8, marginLeft: formatWorkMode(job) ? 6 : 0, background: 'var(--warning-soft)', color: 'var(--warning-text)', borderColor: 'var(--warning-border)' }}>
                            Applications paused
                        </span>
                    )}
                    {job.job_id && (
                        <p title={job.job_id} style={{ fontSize: 12, color: 'var(--text-subtle)', margin: '6px 0 0', fontFamily: 'JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            ID: {job.job_id}
                        </p>
                    )}
                </div>
                <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    flexShrink: 0,
                    height: 24,
                    padding: '0 10px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    background: typeColors.bg,
                    color: typeColors.color,
                    border: `1px solid ${typeColors.border}`
                }}>
                    {getJobTypeLabel(job.job_type)}
                </span>
            </div>

            <div className="jp-meta">
                <div className="jp-meta-item">
                    <MapPin style={{ width: 15, height: 15, color: 'var(--text-subtle)', flexShrink: 0 }} />
                    <span>{job.location}</span>
                </div>
                <div className="jp-meta-item">
                    <Users style={{ width: 15, height: 15, color: 'var(--text-subtle)', flexShrink: 0 }} />
                    <span>{job.number_of_openings} openings</span>
                </div>
                <div className="jp-meta-item">
                    <Calendar style={{ width: 15, height: 15, color: 'var(--text-subtle)', flexShrink: 0 }} />
                    <span>Closes: {formatDate(job.application_close_date)}</span>
                </div>
                <div className="jp-meta-item">
                    <IndianRupee style={{ width: 15, height: 15, color: 'var(--text-subtle)', flexShrink: 0 }} />
                    <span style={{ color: 'var(--text)', fontWeight: 600 }}>{formatPackageLpa(job)}</span>
                </div>
            </div>

            {job.notes && (
                <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0, lineHeight: 1.55, paddingLeft: 10, borderLeft: '2px solid var(--border-strong)' }}>{job.notes}</p>
            )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, padding: '12px 20px', borderTop: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', minWidth: 0 }}>
                    {/* For all jobs (open, ongoing, closed), show total applicants if any */}
                    {job.applied_candidates && job.applied_candidates.length > 0 && onViewApplicants && (
                        <button
                            onClick={() => onViewApplicants(job)}
                            className="jp-applicants-btn"
                        >
                            <Eye style={{ width: 14, height: 14 }} />
                            {job.applied_candidates.length}
                            {typeof job.applicant_limit === 'number'
                                ? ` / ${job.applicant_limit} applicant${job.applicant_limit !== 1 ? 's' : ''}`
                                : ` applicant${job.applied_candidates.length !== 1 ? 's' : ''}`}
                        </button>
                    )}
                    <a
                        href={getStorageUrl(job.file_path)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="jp-link"
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            fontSize: 13,
                            color: 'var(--accent-text)',
                            textDecoration: 'none',
                            fontWeight: 500
                        }}
                    >
                        <FileText style={{ width: 14, height: 14 }} />
                        View Job Description
                    </a>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    {status === 'open' && onModify && (
                        <button
                            onClick={() => onModify(job)}
                            className="jp-btn jp-btn-secondary jp-btn-sm"
                        >
                            Modify
                        </button>
                    )}
                    {status === 'ongoing' && onClose && (
                        <button
                            onClick={() => onClose(job.job_id)}
                            className="jp-btn jp-btn-danger jp-btn-sm"
                        >
                            Close Job
                        </button>
                    )}
                    {/* External integrations — visible on closed job cards */}
                    {status === 'closed' && (onPushToSalesforce || onTriggerWebhook) && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            {onPushToSalesforce && (job.salesforce_pushed || sfLocalPushed) && (
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    fontSize: '12px',
                                    color: 'var(--success-text)',
                                    background: 'var(--success-soft)',
                                    padding: '5px 10px',
                                    borderRadius: '8px',
                                    fontWeight: '500',
                                    border: '1px solid var(--success-border)'
                                }}>
                                    <CheckCircle style={{ width: '13px', height: '13px' }} />
                                    Data pushed to Salesforce
                                </div>
                            )}
                            {onPushToSalesforce && (
                                <button
                                    disabled={sfPushing}
                                    onClick={async () => {
                                        setSfPushing(true);
                                        setSfMessage(null);
                                        try {
                                            const res = await onPushToSalesforce(job.job_id);
                                            if (!res) return;
                                            setSfLocalPushed(true);
                                            if (res.already_pushed) {
                                                setSfMessage({ type: 'success', text: 'Updated in Salesforce!' });
                                            } else {
                                                setSfMessage({ type: 'success', text: 'Pushed to Salesforce!' });
                                            }
                                        } catch {
                                            setSfMessage({ type: 'error', text: 'Push failed. Check console.' });
                                        } finally {
                                            setSfPushing(false);
                                        }
                                    }}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        padding: '6px 14px',
                                        fontSize: '13px',
                                        background: sfPushing ? 'var(--surface-4)' : 'var(--primary)',
                                        color: sfPushing ? 'var(--text-subtle)' : '#ffffff',
                                        border: 'none',
                                        borderRadius: '8px',
                                        cursor: sfPushing ? 'not-allowed' : 'pointer',
                                        fontWeight: '500',
                                        boxShadow: sfPushing ? 'none' : 'var(--shadow-sm)',
                                        transition: 'all 0.15s ease',
                                    }}
                                >
                                    <Cloud style={{ width: '14px', height: '14px' }} />
                                    {sfPushing ? 'Pushing…' : (job.salesforce_pushed || sfLocalPushed ? 'Push again' : 'Push to Salesforce')}
                                </button>
                            )}
                            <button
                                disabled={sfDownloading}
                                onClick={downloadSalesforceJobData}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '6px 14px',
                                    fontSize: '13px',
                                    background: sfDownloading ? 'var(--surface-4)' : 'var(--surface-3)',
                                    color: sfDownloading ? 'var(--text-subtle)' : 'var(--text-2)',
                                    border: '1px solid var(--border)',
                                    borderRadius: '8px',
                                    cursor: sfDownloading ? 'not-allowed' : 'pointer',
                                    fontWeight: '500',
                                    transition: 'all 0.15s ease',
                                }}
                            >
                                <FileText style={{ width: '14px', height: '14px' }} />
                                {sfDownloading ? 'Downloading…' : 'Download JSON'}
                            </button>
                            {onTriggerWebhook && (
                                <button
                                    disabled={webhookSending}
                                    onClick={async () => {
                                        setWebhookSending(true);
                                        setSfMessage(null);
                                        try {
                                            const res = await onTriggerWebhook(job.job_id);
                                            if (!res) return;
                                            if (res.success) {
                                                setWebhookLocalTriggered(true);
                                                setSfMessage({
                                                    type: 'success',
                                                    text: res.message || 'Webhook triggered successfully',
                                                });
                                            } else {
                                                setSfMessage({
                                                    type: 'error',
                                                    text: res.message || 'Webhook trigger failed',
                                                });
                                            }
                                        } catch {
                                            setSfMessage({ type: 'error', text: 'Webhook trigger failed. Check console.' });
                                        } finally {
                                            setWebhookSending(false);
                                        }
                                    }}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        padding: '6px 14px',
                                        fontSize: '13px',
                                        background: webhookSending ? 'var(--surface-4)' : 'var(--accent-soft)',
                                        color: webhookSending ? 'var(--text-subtle)' : 'var(--text)',
                                        border: '1px solid var(--accent-border)',
                                        borderRadius: '8px',
                                        cursor: webhookSending ? 'not-allowed' : 'pointer',
                                        fontWeight: '500',
                                        transition: 'all 0.15s ease',
                                    }}
                                >
                                    <Cloud style={{ width: '14px', height: '14px', color: 'var(--accent-text)' }} />
                                    {webhookSending ? 'Triggering…' : (webhookLocalTriggered ? 'Trigger again' : 'Webhook trigger')}
                                </button>
                            )}
                        </div>
                    )}
                    <div style={{ fontSize: '13px', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                        {status === 'closed' && job.closed_at ?
                            `Closed ${formatDate(job.closed_at)}` :
                            `Posted ${formatDate(job.created_at)}`
                        }
                    </div>
                </div>
            </div>
            {/* SF push inline message */}
            {sfMessage && (
                <div style={{
                    margin: '0 20px 16px',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '500',
                    background: sfMessage.type === 'error' ? 'var(--surface-2)' : sfMessage.type === 'success' ? 'var(--success-soft)' : 'var(--accent-soft)',
                    color: sfMessage.type === 'error' ? 'var(--danger-text)' : sfMessage.type === 'success' ? 'var(--success-text)' : 'var(--accent-text)',
                    border: `1px solid ${sfMessage.type === 'error' ? 'var(--danger-border)' : sfMessage.type === 'success' ? 'var(--success-border)' : 'var(--accent-border)'}`,
                }}>
                    {sfMessage.text}
                </div>
            )}
        </div>
    );
};


// --- Applicants Modal Component ---

const buildFileUrl = (path: string | undefined): string => getStorageUrl(path);

const ApplicantsModal = ({
    job,
    isOpen,
    onClose,
    filterStatus,
    getApplicantsForJob
}: {
    job: JobPost | null;
    isOpen: boolean;
    onClose: () => void;
    filterStatus?: string | null;
    getApplicantsForJob?: (jobId: string) => Promise<{ applicants: any[] }>;
}) => {
    const [fullApplicants, setFullApplicants] = useState<any[]>([]);
    const [offerAcceptedApplicants, setOfferAcceptedApplicants] = useState<any[]>([]);
    const [loadingOfferAccepted, setLoadingOfferAccepted] = useState(false);
    const [selectedApplicantForDetails, setSelectedApplicantForDetails] = useState<any | null>(null);
    const [expandedRoundsDetail, setExpandedRoundsDetail] = useState<Set<string>>(new Set());
    const [transcriptModal, setTranscriptModal] = useState<{ show: boolean; data: any }>({ show: false, data: null });
    const [presignedVideoUrl, setPresignedVideoUrl] = useState<string | null>(null);
    const [loadingPresignedVideo, setLoadingPresignedVideo] = useState(false);
    const [activeTab, setActiveTab] = useState<'all' | 'in_rounds' | 'selected'>('all');

    const formatDate = (dateString: string) => {
        // Always show times in IST (Asia/Kolkata)
        try {
            return parseServerDate(dateString).toLocaleString('en-IN', {
                timeZone: 'Asia/Kolkata',
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            });
        } catch {
            return dateString;
        }
    };

    const formatStatus = (status?: string) => {
        if (!status) return 'Unknown';
        const map: Record<string, string> = {
            applied: 'Applied',
            selected_for_interview: 'Selected for interview',
            processing: 'In process',
            invitation_sent: 'Interview invited',
            decision_pending: 'Decision pending',
            decision_pending_review: 'In review',
            offer_sent: 'Offer sent',
            offer_accepted: 'Offer accepted',
            rejected: 'Rejected',
        };
        return map[status] || status.replace(/_/g, ' ');
    };

    // Reset expanded rounds when switching to a different applicant
    useEffect(() => {
        setExpandedRoundsDetail(new Set());
    }, [selectedApplicantForDetails?.email]);

    // Fetch presigned URL for S3 video when transcript modal shows video
    useEffect(() => {
        if (!transcriptModal.show || !transcriptModal.data) {
            setPresignedVideoUrl(null);
            setLoadingPresignedVideo(false);
            return;
        }
        const raw = transcriptModal.data.face_eye_metrics?.annotated_video_url || transcriptModal.data.camera_recording_path;
        if (!raw) {
            setPresignedVideoUrl(null);
            return;
        }
        setLoadingPresignedVideo(true);
        setPresignedVideoUrl(null);
        fetchPresignedStorageUrl(raw, () => localStorage.getItem('access_token'))
            .then((url) => { setPresignedVideoUrl(url); setLoadingPresignedVideo(false); })
            .catch(() => { setPresignedVideoUrl(getStorageUrl(raw)); setLoadingPresignedVideo(false); });
    }, [transcriptModal.show, transcriptModal.data]);

    // When modal opens with offer_accepted, fetch full applicants; reset detail view
    useEffect(() => {
        if (!isOpen) {
            setSelectedApplicantForDetails(null);
            setFullApplicants([]);
            setOfferAcceptedApplicants([]);
            setExpandedRoundsDetail(new Set());
            setTranscriptModal({ show: false, data: null });
            setActiveTab('all');
            return;
        }
        if (isOpen && job && getApplicantsForJob) {
            setSelectedApplicantForDetails(null);
            setLoadingOfferAccepted(true);
            getApplicantsForJob(job.job_id)
                .then(({ applicants }) => {
                    const list = applicants || [];
                    setFullApplicants(list);
                    const accepted = list.filter((a: any) => a.status === 'offer_accepted');
                    setOfferAcceptedApplicants(accepted);
                })
                .catch(() => {
                    setFullApplicants([]);
                    setOfferAcceptedApplicants([]);
                })
                .finally(() => setLoadingOfferAccepted(false));
        }
    }, [isOpen, job?.job_id, getApplicantsForJob]);

    if (!isOpen || !job) return null;

    // Prefer full applicants list (with profile + rounds) when available; fallback to job.applied_candidates
    let baseCandidates = fullApplicants.length > 0
        ? fullApplicants
        : (job.applied_candidates || []);

    // Optional legacy filterStatus (for specific single-status views like offer_accepted)
    if (filterStatus && !['in_rounds', 'selected'].includes(filterStatus)) {
        baseCandidates = baseCandidates.filter((c: any) => c.status === filterStatus);
    }

    // Apply tab-based grouping
    if (activeTab === 'in_rounds') {
        const inRoundsStatuses = [
            'selected_for_interview',
            'processing',
            'invitation_sent',
            'decision_pending',
            'decision_pending_review'
        ];
        baseCandidates = baseCandidates.filter((c: any) => inRoundsStatuses.includes(c.status));
    } else if (activeTab === 'selected') {
        const selectedStatuses = ['offer_accepted'];
        baseCandidates = baseCandidates.filter((c: any) => selectedStatuses.includes(c.status));
    }

    // For offer_accepted we still rely on enriched list but filtered above
    const filteredCandidates = baseCandidates;

    const displayTitle = activeTab === 'in_rounds'
        ? 'In Rounds'
        : activeTab === 'selected'
            ? 'Selected'
            : 'All Applicants';

    return (
        <div style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 17, 20, 0.48)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 50,
            padding: '16px'
        }}>
            <div style={{
                background: 'var(--surface)',
                borderRadius: '12px',
                border: '1px solid var(--border)',
                boxShadow: '0 16px 48px rgba(0, 0, 0, 0.18)',
                maxWidth: '760px',
                width: '100%',
                maxHeight: '85vh',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                animation: 'slideIn 0.2s ease-out'
            }}>
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    padding: '20px 24px',
                    borderBottom: '1px solid var(--border)',
                    background: 'var(--surface)'
                }}>
                    <div style={{ minWidth: 0 }}>
                        <h2 style={{ fontSize: '18px', fontWeight: 600, letterSpacing: '-0.01em', color: 'var(--text)', margin: 0 }}>{job.role}</h2>
                        <p style={{ color: 'var(--text-muted)', margin: '2px 0 0 0', fontSize: '13px' }}>{job.company.name}</p>
                    </div>
                    <button
                        onClick={onClose}
                        aria-label="Close"
                        className="jp-icon-btn"
                    >
                        <X style={{ width: '18px', height: '18px' }} />
                    </button>
                </div>

                {/* Tabs for grouping applicants by status */}
                <div style={{ padding: '12px 24px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                    <div className="jp-segmented" role="tablist">
                        {[
                            { id: 'all', label: 'All' },
                            { id: 'in_rounds', label: 'In Rounds' },
                            { id: 'selected', label: 'Selected' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                                role="tab"
                                aria-selected={activeTab === tab.id}
                                className="jp-segment"
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
                        {displayTitle}: {filteredCandidates.length} candidate{filteredCandidates.length !== 1 ? 's' : ''}
                    </p>
                </div>

                <div style={{ padding: '16px 24px 24px', overflowY: 'auto', flex: 1, minHeight: 0 }}>
                    {selectedApplicantForDetails ? (
                        /* Detail panel: resume, collected details, rounds, offer letter, when accepted */
                        <div>
                            <button
                                type="button"
                                onClick={() => setSelectedApplicantForDetails(null)}
                                className="jp-btn jp-btn-secondary jp-btn-sm"
                                style={{ marginBottom: '16px' }}
                            >
                                <ArrowLeft style={{ width: '16px', height: '16px' }} />
                                Back to list
                            </button>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                <div style={{ padding: '16px', background: 'var(--surface-2)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                                    <h4 style={{ margin: '0 0 8px 0', fontSize: '16px', color: 'var(--text)' }}>{selectedApplicantForDetails.name || selectedApplicantForDetails.profile?.name}</h4>
                                    <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-muted)' }}>{selectedApplicantForDetails.email}</p>
                                    {selectedApplicantForDetails.status && (
                                        <p style={{ margin: '8px 0 0 0', fontSize: '13px', color: 'var(--text)' }}>
                                            <span style={{ fontWeight: 600 }}>Status:</span>{' '}
                                            <span style={{ padding: '2px 8px', borderRadius: '999px', background: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
                                                {formatStatus(selectedApplicantForDetails.status)}
                                            </span>
                                        </p>
                                    )}
                                </div>
                                {/* Profile info from candidate profile (not from resume parser) */}
                                {selectedApplicantForDetails.profile && (
                                    <div style={{ padding: '16px', background: 'var(--surface)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                                        <p style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: '600', color: 'var(--text-2)' }}>Profile info</p>
                                        {(() => {
                                            const p = selectedApplicantForDetails.profile;
                                            const fields: { label: string; value: any }[] = [
                                                { label: 'Name', value: p.name },
                                                { label: 'Email', value: p.email || selectedApplicantForDetails.email },
                                                { label: 'Phone', value: p.phone },
                                                { label: 'Location', value: p.location },
                                                { label: 'Gender', value: p.gender },
                                                { label: 'Date of Birth', value: p.dob },
                                            ];
                                            return (
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px', color: 'var(--text-2)' }}>
                                                    {fields.map((f) => {
                                                        const hasValue = f.value && f.value !== 'info not available in resume';
                                                        return (
                                                            <p key={f.label} style={{ margin: 0 }}>
                                                                <span style={{ fontWeight: 600 }}>{f.label}:</span>{' '}
                                                                {hasValue ? f.value : 'Info not given'}
                                                            </p>
                                                        );
                                                    })}
                                                </div>
                                            );
                                        })()}
                                    </div>
                                )}
                                {(selectedApplicantForDetails.resume_url || selectedApplicantForDetails.profile?.resume_url) && (
                                    <div style={{ padding: '16px', background: 'var(--surface)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                                        <p style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: '600', color: 'var(--text-2)' }}>Resume</p>
                                        <a href={buildFileUrl(selectedApplicantForDetails.resume_url || selectedApplicantForDetails.profile?.resume_url)} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--accent-text)', fontSize: '14px', textDecoration: 'none', fontWeight: '500' }}>
                                            <FileText style={{ width: '16px', height: '16px' }} /> View / Download resume
                                        </a>
                                    </div>
                                )}
                                {(selectedApplicantForDetails.additional_details || selectedApplicantForDetails.profile?.additional_details) && (
                                    <div style={{ padding: '16px', background: 'var(--surface)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, margin: '0 0 8px 0', flexWrap: 'wrap' }}>
                                            <p style={{ margin: 0, fontSize: '13px', fontWeight: '600', color: 'var(--text-2)' }}>Collected details and AI evaluation</p>
                                            <JdScoreBadge applicant={selectedApplicantForDetails} />
                                        </div>
                                        <EvaluationText text={selectedApplicantForDetails.additional_details || selectedApplicantForDetails.profile?.additional_details || ''} />
                                    </div>
                                )}
                                {((selectedApplicantForDetails.previous_rounds?.length) || (selectedApplicantForDetails.ongoing_rounds?.length)) > 0 && (
                                    <div style={{ padding: '16px', background: 'var(--surface)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                                        <p style={{ margin: '0 0 12px 0', fontSize: '13px', fontWeight: '600', color: 'var(--text-2)' }}>Rounds</p>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                            {(selectedApplicantForDetails.previous_rounds || []).map((r: any, i: number) => {
                                                const key = `prev-${i}`;
                                                const expanded = expandedRoundsDetail.has(key);
                                                return (
                                                    <div key={key} style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                const next = new Set(expandedRoundsDetail);
                                                                if (expanded) next.delete(key); else next.add(key);
                                                                setExpandedRoundsDetail(next);
                                                            }}
                                                            style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left', fontSize: '13px', color: 'var(--text-2)' }}
                                                        >
                                                            <span style={{ fontWeight: '600', color: 'var(--text)' }}>{r.round || 'Round'}</span>
                                                            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                {r.interview_date && <span>{r.interview_date}</span>}
                                                                {r.type === 'ai_interview' && <span style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)', padding: '2px 6px', borderRadius: '4px', fontSize: '11px' }}>AI</span>}
                                                                {expanded ? <ChevronDown style={{ width: '18px', height: '18px' }} /> : <ChevronRight style={{ width: '18px', height: '18px' }} />}
                                                            </span>
                                                        </button>
                                                        {expanded && (
                                                            <div style={{ padding: '0 14px 14px', borderTop: '1px solid var(--border)', fontSize: '12px' }}>
                                                                {r.type === 'ai_interview' ? (
                                                                    <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                                        <button
                                                                            type="button"
                                                                            onClick={async () => {
                                                                                if (!r.feedback_id) return;
                                                                                try {
                                                                                    const token = localStorage.getItem('access_token');
                                                                                    if (!token) { alert('Please log in again'); return; }
                                                                                    const res = await fetch(`${API_BASE_URL}/api/interview-feedback/${r.feedback_id}`, { method: 'GET', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } });
                                                                                    if (res?.ok) { const data = await res.json(); setTranscriptModal({ show: true, data }); } else { alert('Failed to load transcript.'); }
                                                                                } catch { alert('Error loading transcript.'); }
                                                                            }}
                                                                            style={{ padding: '8px 12px', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '8px', fontSize: '11px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                                                                        >
                                                                            View Transcript
                                                                        </button>
                                                                        {r.recording_path && (
                                                                            <a href={getStorageUrl(r.recording_path)} target="_blank" rel="noopener noreferrer" style={{ padding: '8px 12px', background: 'var(--success-soft)', color: 'var(--success-text)', borderRadius: '8px', fontSize: '11px', fontWeight: '600', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                                                                                Download Recording
                                                                            </a>
                                                                        )}
                                                                    </div>
                                                                ) : (
                                                                    r.interviewer_name && (
                                                                        <p style={{ color: 'var(--text-2)', margin: '10px 0 4px 0' }}>
                                                                            <span style={{ fontWeight: '600' }}>Interviewer:</span> {r.interviewer_name}{r.interviewer_email ? ` (${r.interviewer_email})` : ''}
                                                                        </p>
                                                                    )
                                                                )}
                                                                {r.interview_date && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Date:</span> {r.interview_date}</p>}
                                                                {r.interview_time && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Time:</span> {r.interview_time}</p>}
                                                                {(!r.type || r.type !== 'ai_interview') && (
                                                                    <>
                                                                        {r.candidate_attended && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Attended:</span> {r.candidate_attended}</p>}
                                                                        {r.interview_outcome && <p style={{ color: 'var(--text-2)', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Outcome:</span> {r.interview_outcome}</p>}
                                                                    </>
                                                                )}
                                                                {r.scores && (
                                                                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-strong)' }}>
                                                                        <p style={{ fontWeight: '600', color: 'var(--text)', margin: '0 0 8px 0', fontSize: '12px' }}>Scores</p>
                                                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px', fontSize: '11px' }}>
                                                                            {Object.entries(r.scores).map(([k, v]: [string, any]) => (
                                                                                <p key={k} style={{ color: 'var(--text-2)', margin: 0 }}><span style={{ fontWeight: '600' }}>{String(k).replace(/_/g, ' ')}:</span> {v}/5</p>
                                                                            ))}
                                                                        </div>
                                                                        {r.comments && <p style={{ marginTop: '8px', color: 'var(--text-2)', fontSize: '11px', whiteSpace: 'pre-wrap' }}>Comments: {r.comments}</p>}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                            {(selectedApplicantForDetails.ongoing_rounds || []).map((r: any, i: number) => {
                                                const key = `ongoing-${i}`;
                                                const expanded = expandedRoundsDetail.has(key);
                                                return (
                                                    <div key={key} style={{ background: 'var(--warning-soft)', border: '1px solid #fcd34d', borderRadius: '10px', overflow: 'hidden' }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => { const next = new Set(expandedRoundsDetail); if (expanded) next.delete(key); else next.add(key); setExpandedRoundsDetail(next); }}
                                                            style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left', fontSize: '13px', color: 'var(--warning-text)' }}
                                                        >
                                                            <span style={{ fontWeight: '600' }}>{r.round || 'Round'}</span>
                                                            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                <span style={{ fontSize: '12px' }}>(ongoing)</span>
                                                                {expanded ? <ChevronDown style={{ width: '18px', height: '18px' }} /> : <ChevronRight style={{ width: '18px', height: '18px' }} />}
                                                            </span>
                                                        </button>
                                                        {expanded && (
                                                            <div style={{ padding: '0 14px 14px', borderTop: '1px solid #fcd34d', fontSize: '12px', color: 'var(--warning-text)' }}>
                                                                {r.interview_date && <p style={{ margin: '10px 0 4px 0' }}><span style={{ fontWeight: '600' }}>Date:</span> {r.interview_date}</p>}
                                                                {r.interview_time && <p style={{ margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Time:</span> {r.interview_time}</p>}
                                                                {r.interviewer_name && <p style={{ margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Interviewer:</span> {r.interviewer_name}</p>}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                                {(selectedApplicantForDetails.offer_letter_path) && (
                                    <div style={{ padding: '16px', background: 'var(--surface)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                                        <p style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: '600', color: 'var(--text-2)' }}>Offer letter we sent</p>
                                        <a href={buildFileUrl(selectedApplicantForDetails.offer_letter_path)} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--accent-text)', fontSize: '14px', textDecoration: 'none', fontWeight: '500' }}>
                                            <FileText style={{ width: '16px', height: '16px' }} /> View / Download offer letter
                                        </a>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : loadingOfferAccepted ? (
                        <div style={{ textAlign: 'center', padding: '40px 20px' }}>
                            <div style={{ width: '40px', height: '40px', border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 16px' }} />
                            <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Loading candidates...</p>
                        </div>
                    ) : filteredCandidates && filteredCandidates.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden' }}>
                            {filteredCandidates.map((candidate: any, index: number) => (
                                <div key={candidate._id || candidate.email || index} className="jp-cand-row" style={{
                                    borderTop: index === 0 ? 'none' : '1px solid var(--border)'
                                }}>
                                    <span className="jp-avatar" aria-hidden="true">
                                        {String(candidate.name || candidate.profile?.name || candidate.email || '?').trim().split(/[\s@._-]+/).filter(Boolean).map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()}
                                    </span>
                                    <div style={{ minWidth: 0, flex: 1 }}>
                                        <h4 style={{ fontWeight: 600, color: 'var(--text)', margin: 0, fontSize: '14px' }}><CandidateName jobId={job.job_id} email={candidate.email} name={candidate.name || candidate.profile?.name} /><span style={{ marginLeft: 8 }}><JdScoreBadge applicant={candidate} /></span></h4>
                                        <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '2px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{candidate.email}</p>
                                        {candidate.applied_at && (
                                            <p style={{ fontSize: '13px', color: 'var(--text-subtle)', margin: '2px 0 0' }}>
                                                Applied on {formatDate(candidate.applied_at)}
                                            </p>
                                        )}
                                    </div>
                                    <div className="jp-cand-actions">
                                        {candidate.status && (
                                            <span className="jp-pill" style={{
                                                background: candidate.status === 'rejected' ? 'var(--danger-soft)' : candidate.status === 'offer_accepted' ? 'var(--success-soft)' : 'var(--accent-soft)',
                                                color: candidate.status === 'rejected' ? 'var(--danger-text)' : candidate.status === 'offer_accepted' ? 'var(--success-text)' : 'var(--accent-text)',
                                                borderColor: candidate.status === 'rejected' ? 'var(--danger-border)' : candidate.status === 'offer_accepted' ? 'var(--success-border)' : 'var(--accent-border)'
                                            }}>
                                                {formatStatus(candidate.status)}
                                            </span>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => setSelectedApplicantForDetails(candidate)}
                                            className="jp-btn jp-btn-secondary jp-btn-sm"
                                        >
                                            More details
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div style={{ textAlign: 'center', padding: '48px 20px' }}>
                            <div style={{
                                background: 'var(--surface-3)',
                                border: '1px solid var(--border)',
                                borderRadius: '12px',
                                width: '56px',
                                height: '56px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                margin: '0 auto 20px'
                            }}>
                                <Users style={{ width: '24px', height: '24px', color: 'var(--text-muted)' }} />
                            </div>
                            <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text)', margin: '0 0 6px 0' }}>
                                {filterStatus === 'offer_accepted' ? 'No one accepted the offer yet' : 'No applicants yet'}
                            </h3>
                            <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '14px' }}>
                                {filterStatus === 'offer_accepted'
                                    ? 'Candidates who accept your offer will appear here.'
                                    : 'Applicants will appear here once candidates apply for this job.'}
                            </p>
                        </div>
                    )}
                </div>
            </div>
            {transcriptModal.show && transcriptModal.data && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 60, padding: '16px' }}>
                    <div style={{ background: 'var(--surface)', borderRadius: '12px', boxShadow: 'var(--shadow-lg)', maxWidth: '600px', width: '100%', maxHeight: '80vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                        <div style={{ padding: '20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--primary)' }}>
                            <p style={{ margin: 0, fontSize: '16px', fontWeight: '600', color: '#fff' }}>
                                {transcriptModal.data.applicant_name} • {transcriptModal.data.round}
                            </p>
                            <button type="button" onClick={() => setTranscriptModal({ show: false, data: null })} style={{ padding: '8px', background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '8px', cursor: 'pointer', color: '#fff' }}>
                                <X style={{ width: '20px', height: '20px' }} />
                            </button>
                        </div>
                        {/* LLM Evaluation (score + suggestion) */}
                        {transcriptModal.data.llm_evaluation && (
                            <div style={{ padding: '16px 20px', background: 'var(--success-soft)', borderBottom: '1px solid var(--success-border)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', flexWrap: 'wrap' }}>
                                    <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--success-text)' }}>Panel evaluation</span>
                                    <span style={{
                                        padding: '4px 10px',
                                        borderRadius: '999px',
                                        background: transcriptModal.data.llm_evaluation.score >= 70 ? '#22c55e' : transcriptModal.data.llm_evaluation.score >= 50 ? '#eab308' : '#ef4444',
                                        color: '#fff',
                                        fontSize: '14px',
                                        fontWeight: 700
                                    }}>
                                        Score: {transcriptModal.data.llm_evaluation.score}/100
                                    </span>
                                </div>
                                <p style={{ margin: 0, fontSize: '12px', color: 'var(--success-text)', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                                    {transcriptModal.data.llm_evaluation.suggestion}
                                </p>
                            </div>
                        )}
                        <div style={{ padding: '20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>
                            {transcriptModal.data.transcript && transcriptModal.data.transcript.length > 0 ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                    {transcriptModal.data.transcript.map((msg: any, idx: number) => (
                                        <div key={idx} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '12px', background: msg.role === 'assistant' ? 'var(--accent-soft)' : 'var(--success-soft)', borderRadius: '10px', borderLeft: `4px solid ${msg.role === 'assistant' ? 'var(--accent)' : '#10b981'}` }}>
                                            <span style={{ flexShrink: 0, display: 'flex', marginTop: 2 }}>{msg.role === 'assistant' ? <IcBot style={{ width: 15, height: 15, color: 'var(--text-2)' }} /> : <IcUser style={{ width: 15, height: 15, color: 'var(--text-2)' }} />}</span>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px', fontWeight: '600' }}>{msg.role === 'assistant' ? 'AI' : 'Candidate'} • {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString() : ''}</div>
                                                <div style={{ fontSize: '13px', color: 'var(--text)', lineHeight: 1.5, wordBreak: 'break-word' }}>{msg.text}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p style={{ textAlign: 'center', color: 'var(--text-subtle)', margin: 0 }}>No transcript available</p>
                            )}

                            {/* Face & Eye Annotated Video + Full Log */}
                            {transcriptModal.data.face_eye_metrics && !transcriptModal.data.face_eye_metrics.error && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                    {(transcriptModal.data.face_eye_metrics.annotated_video_url || transcriptModal.data.camera_recording_path) && (() => {
                                        const videoUrl = presignedVideoUrl || getStorageUrl(transcriptModal.data.face_eye_metrics.annotated_video_url || transcriptModal.data.camera_recording_path);
                                        return (
                                        <div style={{ background: '#1e293b', borderRadius: '12px', overflow: 'hidden', border: '1px solid #334155' }}>
                                            <div style={{ padding: '8px 12px', background: 'var(--primary)', color: '#fff', fontWeight: 600, fontSize: '11px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                                <span>Face & Eye Annotated Video</span>
                                                {videoUrl && (
                                                <a href={videoUrl} target="_blank" rel="noopener noreferrer" download style={{ padding: '6px 12px', background: 'rgba(255,255,255,0.2)', color: '#fff', borderRadius: '8px', fontSize: '11px', fontWeight: 600, textDecoration: 'none' }}>
                                                    Open / Download Video
                                                </a>
                                                )}
                                            </div>
                                            <div style={{ padding: '10px' }}>
                                                {loadingPresignedVideo ? (
                                                    <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-subtle)', fontSize: '12px' }}>Loading video...</div>
                                                ) : videoUrl ? (
                                                    <>
                                                        <video
                                                            src={videoUrl}
                                                            controls
                                                            style={{ width: '100%', maxHeight: '300px', borderRadius: '8px' }}
                                                            playsInline
                                                        />
                                                        <p style={{ margin: '8px 0 0', fontSize: '11px', color: 'var(--text-subtle)' }}>
                                                            If the video doesn&apos;t play above, use the <a href={videoUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-text)' }}>Open / Download Video</a> link.
                                                        </p>
                                                    </>
                                                ) : null}
                                            </div>
                                        </div>
                                        );
                                    })()}
                                <div style={{ background: '#0f172a', borderRadius: '12px', border: '1px solid #334155', overflow: 'hidden' }}>
                                    <div style={{ padding: '10px 14px', background: 'var(--primary)', color: '#fff', fontWeight: 700, fontSize: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span>UNIFIED EYE, FACE & PERSON TRACKING LOG</span>
                                        {transcriptModal.data.face_eye_metrics.full_log_file_url && (
                                            <a href={transcriptModal.data.face_eye_metrics.full_log_file_url} target="_blank" rel="noopener noreferrer" style={{ color: '#5eead4', fontSize: '11px', textDecoration: 'none' }}>
                                                Download .txt
                                            </a>
                                        )}
                                    </div>
                                    <div style={{ maxHeight: '350px', overflowY: 'auto', overflowX: 'auto', padding: '12px' }}>
                                        {transcriptModal.data.face_eye_metrics.full_log ? (
                                            <pre style={{ margin: 0, fontSize: '10px', fontFamily: 'ui-monospace, monospace', color: '#e2e8f0', whiteSpace: 'pre', lineHeight: 1.4 }}>
                                                {transcriptModal.data.face_eye_metrics.full_log}
                                            </pre>
                                        ) : (
                                            <div style={{ fontSize: '11px', color: 'var(--text-subtle)' }}>No tracking log available (older recordings).</div>
                                        )}
                                    </div>
                                </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// --- Main Component ---

export function OrganizationJobPost() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState<'open' | 'ongoing' | 'closed'>('open');
    const [jobs, setJobs] = useState<{open: JobPost[], ongoing: JobPost[], closed: JobPost[]}>({
        open: [],
        ongoing: [],
        closed: []
    });
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [showForm, setShowForm] = useState(false);
    const [userData, setUserData] = useState<any>(null);
    const [showApplicantsModal, setShowApplicantsModal] = useState(false);
    const [selectedJobForApplicants, setSelectedJobForApplicants] = useState<JobPost | null>(null);
    const [applicantFilterStatus, setApplicantFilterStatus] = useState<string | null>(null);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [menuHovered, setMenuHovered] = useState(false);
    const [postJobHovered, setPostJobHovered] = useState(false);
    const [updateStatusHovered, setUpdateStatusHovered] = useState(false);

    // Modify job (date / intake limit)
    const [modifyJob, setModifyJob] = useState<JobPost | null>(null);
    const [showModifyModal, setShowModifyModal] = useState(false);
    const [modifyMode, setModifyMode] = useState<'date' | 'limit' | null>(null);
    const [newCloseDate, setNewCloseDate] = useState('');
    const [newApplicantLimit, setNewApplicantLimit] = useState<number>(50);
    const [modifyLoading, setModifyLoading] = useState(false);
    const [modifyError, setModifyError] = useState<string | null>(null);

    // Form state
    const [formData, setFormData] = useState({
        role: '',
        location: '',
        number_of_openings: 1,
        application_close_date: '',
        job_package_lpa_min: 0,
        job_package_lpa_max: 0,
        job_type: 'full_time',
        notes: '',
        jd_file: null as File | null,
        applicant_limit: 50 as number,
        work_mode: 'onsite' as 'onsite' | 'remote' | 'hybrid',
        office_days: '' as string,
    });
    const [officeDaysError, setOfficeDaysError] = useState(false);
    const [postOnLinkedIn, setPostOnLinkedIn] = useState(false);
    const [linkedInStatus, setLinkedInStatus] = useState<boolean | null>(null);

    useEffect(() => {
        // Check authentication and user type
        const token = localStorage.getItem('access_token');
        const storedUserData = localStorage.getItem('user');

        if (!token) {
            navigate('/auth');
            return;
        }

        if (storedUserData) {
            const parsedUser = JSON.parse(storedUserData);
            if (parsedUser.user_type !== 'organization') {
                navigate('/user-profile');
                return;
            }
            setUserData(parsedUser);
        }

        // Fetch jobs data
        fetchAllJobs();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const fetchAllJobs = async (opts: { silent?: boolean } = {}) => {
        try {
            if (!opts.silent) setLoading(true);
            // Fetch jobs from all three collections
            const [openRes, ongoingRes, closedRes] = await Promise.all([
                authenticatedFetch(API_ENDPOINTS.ORGANIZATION_JOBPOST, { method: 'GET' }, navigate),
                authenticatedFetch(API_ENDPOINTS.ORGANIZATION_JOBPOST_ONGOING, { method: 'GET' }, navigate),
                authenticatedFetch(API_ENDPOINTS.ORGANIZATION_JOBPOST_CLOSED, { method: 'GET' }, navigate)
            ]);

            let openJobs: JobPost[] = [];
            let ongoingJobs: JobPost[] = [];
            let closedJobs: JobPost[] = [];

            // Handle open jobs
            if (openRes && openRes.ok) {
                const result = await openRes.json();
                openJobs = Array.isArray(result.jobs) ? [...result.jobs] : [];
            } else if (openRes && openRes.status === 401) {
                clearAuthAndRedirect(navigate);
                return;
            }

            // Handle ongoing jobs
            if (ongoingRes && ongoingRes.ok) {
                const result = await ongoingRes.json();
                ongoingJobs = Array.isArray(result.jobs) ? [...result.jobs] : [];
            }

            // Handle closed jobs
            if (closedRes && closedRes.ok) {
                const result = await closedRes.json();
                closedJobs = Array.isArray(result.jobs) ? [...result.jobs] : [];
            }

            // Update state with completely new object and arrays
            setJobs({
                open: openJobs,
                ongoing: ongoingJobs,
                closed: closedJobs
            });
            if (!opts.silent) setMessage(null); // Clear any error messages on successful fetch

        } catch (err) {
            console.error('Failed to fetch jobs:', err);
            if (!opts.silent) setMessage({ type: 'error', text: 'Error loading job postings' });
        } finally {
            if (!opts.silent) setLoading(false);
        }
    };

    // Keep job cards and applicant counts current: quiet reload every 20s while visible, and on return to the tab
    const silentJobsReloadRef = useRef<() => void>(() => {});
    silentJobsReloadRef.current = () => { fetchAllJobs({ silent: true }); };
    useEffect(() => {
        const reloadIfVisible = () => {
            if (document.visibilityState === 'visible' && localStorage.getItem('access_token')) silentJobsReloadRef.current();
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

    const handleTriggerWebhook = async (jobId: string) => {
        try {
            const res = await authenticatedFetch(
                API_ENDPOINTS.WEBHOOK_TRIGGER_JOB(jobId),
                { method: 'POST' },
                navigate
            );
            if (!res) return null;
            const data = await res.json();
            if (!res.ok) {
                return {
                    success: false,
                    message: data?.detail || 'Webhook not configured or failed',
                };
            }
            return {
                success: true,
                message: data?.message || 'Webhook triggered successfully',
            };
        } catch (err) {
            // eslint-disable-next-line no-console
            console.error('Webhook trigger error:', err);
            return {
                success: false,
                message: 'Error triggering webhook. Please try again.',
            };
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setFormData(prev => ({ ...prev, jd_file: file }));
        }
    };

    const handleOpenModifyJob = (job: JobPost) => {
        setModifyJob(job);
        setModifyMode(null);
        setNewCloseDate(job.application_close_date || '');
        setNewApplicantLimit(job.applicant_limit || 50);
        setModifyError(null);
        setShowModifyModal(true);
    };

    const handleSubmitModifyDate = async () => {
        if (!modifyJob || !newCloseDate) return;
        setModifyLoading(true);
        setModifyError(null);
        try {
            const res = await authenticatedFetch(
                API_ENDPOINTS.ORGANIZATION_JOBPOST_UPDATE_DATE(modifyJob.job_id),
                {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ application_close_date: newCloseDate }),
                },
                navigate
            );
            if (!res) return;
            const data = await res.json();
            if (!res.ok) {
                setModifyError(data?.detail || 'Failed to update application close date');
                return;
            }
            await fetchAllJobs();
            setShowModifyModal(false);
        } catch (err) {
            // eslint-disable-next-line no-console
            console.error('Modify date error:', err);
            setModifyError('Error updating date. Please try again.');
        } finally {
            setModifyLoading(false);
        }
    };

    const handleTogglePause = async () => {
        if (!modifyJob) return;
        const pause = !modifyJob.applications_paused;
        setModifyLoading(true);
        setModifyError(null);
        try {
            const res = await authenticatedFetch(
                `${API_BASE_URL}/api/organization-jobpost/${encodeURIComponent(modifyJob.job_id)}/pause`,
                { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paused: pause }) },
                navigate
            );
            if (!res) return;
            const data = await res.json();
            if (!res.ok) {
                setModifyError(data?.detail || 'Could not update applications. Please try again.');
                return;
            }
            setModifyJob({ ...modifyJob, applications_paused: pause });
            setMessage({ type: 'success', text: pause ? 'Applications paused. Candidates can no longer apply to this job.' : 'Applications resumed. Candidates can apply again.' });
            await fetchAllJobs();
        } catch (err) {
            // eslint-disable-next-line no-console
            console.error('Pause applications error:', err);
            setModifyError('Could not update applications. Please try again.');
        } finally {
            setModifyLoading(false);
        }
    };

    const handleSubmitModifyLimit = async () => {
        if (!modifyJob || !newApplicantLimit || newApplicantLimit <= 0) return;
        const currentLimit = modifyJob.applicant_limit || 50;
        if (newApplicantLimit === currentLimit) { setModifyError('This is already the current limit.'); return; }
        const lowering = newApplicantLimit < currentLimit;
        setModifyLoading(true);
        setModifyError(null);
        try {
            const res = await authenticatedFetch(
                lowering
                    ? `${API_BASE_URL}/api/organization-jobpost/${encodeURIComponent(modifyJob.job_id)}/decrease-limit`
                    : API_ENDPOINTS.ORGANIZATION_JOBPOST_INCREASE_LIMIT(modifyJob.job_id),
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ new_applicant_limit: newApplicantLimit }),
                },
                navigate
            );
            if (!res) return;
            const data = await res.json();
            if (!res.ok) {
                setModifyError(data?.detail || 'Could not change the intake limit');
                return;
            }
            setMessage({ type: 'success', text: data?.message || 'Intake limit updated' });
            await fetchAllJobs();
            setShowModifyModal(false);
        } catch (err) {
            // eslint-disable-next-line no-console
            console.error('Modify limit error:', err);
            setModifyError('Error changing the limit. Please try again.');
        } finally {
            setModifyLoading(false);
        }
    };

    const handleInputChange = (field: string, value: any) => {
        // If changing job type to unpaid, automatically set LPA range to 0
        if (field === 'job_type' && value === 'unpaid') {
            setFormData(prev => ({ ...prev, [field]: value, job_package_lpa_min: 0, job_package_lpa_max: 0 }));
        } else {
            setFormData(prev => ({ ...prev, [field]: value }));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Validation
        if (!formData.role.trim()) {
            setMessage({ type: 'error', text: 'Role is required' });
            return;
        }
        if (!formData.location.trim()) {
            setMessage({ type: 'error', text: 'Location is required' });
            return;
        }
        if (!formData.application_close_date) {
            setMessage({ type: 'error', text: 'Application close date is required' });
            return;
        }
        // Validate LPA range based on job type
        if (formData.job_type === 'unpaid') {
            if (formData.job_package_lpa_min !== 0 || formData.job_package_lpa_max !== 0) {
                setMessage({ type: 'error', text: 'Job package for unpaid positions must be 0' });
                return;
            }
        } else {
            if (formData.job_package_lpa_min > formData.job_package_lpa_max) {
                setMessage({ type: 'error', text: 'Min LPA cannot be greater than Max LPA' });
                return;
            }
            if (formData.job_package_lpa_min < 0 || formData.job_package_lpa_max <= 0) {
                setMessage({ type: 'error', text: 'Job package must be greater than 0 for paid positions' });
                return;
            }
        }
        if (formData.work_mode === 'hybrid' && !formData.office_days) {
            setOfficeDaysError(true);
            setMessage({ type: 'error', text: 'Select days in office per week' });
            return;
        }
        if (!formData.jd_file) {
            setMessage({ type: 'error', text: 'Job description file is required' });
            return;
        }
        if (postOnLinkedIn) {
            if (linkedInStatus !== true) {
                const isOwner = userData?.role === 'owner' || !userData?.is_org_member;
                setMessage({
                    type: 'error',
                    text: isOwner
                        ? 'Connect LinkedIn first in your profile, then proceed.'
                        : 'Ask the owner of your organization to connect LinkedIn, then proceed.'
                });
                return;
            }
        }

        setLoading(true);
        setMessage(null);

        try {
            const formDataToSend = new FormData();
            formDataToSend.append('role', formData.role);
            formDataToSend.append('location', formData.location);
            formDataToSend.append('number_of_openings', formData.number_of_openings.toString());
            formDataToSend.append('application_close_date', formData.application_close_date);
            formDataToSend.append('job_package_lpa_min', formData.job_package_lpa_min.toString());
            formDataToSend.append('job_package_lpa_max', formData.job_package_lpa_max.toString());
            formDataToSend.append('job_type', formData.job_type);
            formDataToSend.append('notes', formData.notes);
            formDataToSend.append('jd_file', formData.jd_file);
            formDataToSend.append('applicant_limit', (formData.applicant_limit || 50).toString());
            formDataToSend.append('work_mode', formData.work_mode);
            if (formData.work_mode === 'hybrid') {
                formDataToSend.append('office_days', formData.office_days);
            }

            const res = await authenticatedFetch(
                API_ENDPOINTS.ORGANIZATION_JOBPOST,
                {
                    method: 'POST',
                    body: formDataToSend
                },
                navigate
            );

            if (!res) return;

            if (res.ok) {
                const result = await res.json();
                setMessage({ type: 'success', text: 'Job posting created successfully!' });
                if (postOnLinkedIn && result.job_id) {
                    try {
                        const linkedInRes = await authenticatedFetch(
                            API_ENDPOINTS.LINKEDIN_POST_JOB(result.job_id),
                            { method: 'POST' },
                            navigate
                        );
                        if (linkedInRes?.ok) {
                            setMessage({ type: 'success', text: 'Job posting created and posted to LinkedIn!' });
                        }
                    } catch {
                        // Job was created; LinkedIn post failed silently or already shown
                    }
                }
                setShowForm(false);
                // Reset form
                setFormData({
                    role: '',
                    location: '',
                    number_of_openings: 1,
                    application_close_date: '',
                    job_package_lpa_min: 0,
                    job_package_lpa_max: 0,
                    job_type: 'full_time',
                    notes: '',
                    jd_file: null,
                    applicant_limit: 50,
                    work_mode: 'onsite',
                    office_days: ''
                });
                setOfficeDaysError(false);
                setPostOnLinkedIn(false);
                // Refresh jobs list
                fetchAllJobs();
            } else {
                const error = await res.json();
                // Check if it's a credits error
                if (error.detail && error.detail.includes('credits')) {
                    setMessage({
                        type: 'error',
                        text: error.detail + ' Please go to your profile to purchase credits.'
                    });
                } else {
                    setMessage({ type: 'error', text: error.detail || 'Failed to create job posting' });
                }
            }
        } catch (err) {
            console.error('Failed to create job post:', err);
            setMessage({ type: 'error', text: 'Error creating job posting' });
        } finally {
            setLoading(false);
        }
    };

    const handleViewApplicants = (job: JobPost, filterStatus?: string) => {
        setSelectedJobForApplicants(job);
        setApplicantFilterStatus(filterStatus || null);
        setShowApplicantsModal(true);
    };

    const handleCloseApplicantsModal = () => {
        setShowApplicantsModal(false);
        setSelectedJobForApplicants(null);
        setApplicantFilterStatus(null);
    };

    const getApplicantsForJob = useCallback(async (jobId: string) => {
        const res = await authenticatedFetch(
            API_ENDPOINTS.GET_JOB_APPLICANTS(jobId),
            { method: 'GET' },
            navigate
        );
        if (!res?.ok) return { applicants: [] };
        const data = await res.json();
        return { applicants: data.applicants || [] };
    }, [navigate]);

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

    // Fetch LinkedIn status when post form is opened (org owner's connection)
    useEffect(() => {
        if (!showForm) return;
        const fetchLinkedInStatus = async () => {
            try {
                const res = await authenticatedFetch(
                    API_ENDPOINTS.LINKEDIN_STATUS,
                    { method: 'GET' },
                    navigate
                );
                if (res?.ok) {
                    const result = await res.json();
                    setLinkedInStatus(result.connected === true);
                } else {
                    setLinkedInStatus(false);
                }
            } catch {
                setLinkedInStatus(false);
            }
        };
        fetchLinkedInStatus();
    }, [showForm, navigate]);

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

    const handleCloseJob = async (jobId: string) => {
        if (!confirm('Are you sure you want to close this job posting? This action cannot be undone.')) {
            return;
        }

        setMessage(null);

        try {
            const res = await authenticatedFetch(
                `${API_ENDPOINTS.ORGANIZATION_JOBPOST}/${jobId}/close`,
                { method: 'PUT' },
                navigate
            );

            if (!res) return;

            if (res.ok) {
                setMessage({ type: 'success', text: 'Job posting closed successfully!' });
                // Refresh jobs list after closing
                await fetchAllJobs();
            } else {
                const error = await res.json();
                setMessage({ type: 'error', text: error.detail || 'Failed to close job posting' });
            }
        } catch (err) {
            console.error('Failed to close job:', err);
            setMessage({ type: 'error', text: 'Error closing job posting' });
        }
    };

    const handlePushToSalesforce = async (
        jobId: string
    ): Promise<{ already_pushed?: boolean; message?: string } | null> => {
        try {
            const res = await authenticatedFetch(
                API_ENDPOINTS.SALESFORCE_PUSH_JOB(jobId),
                { method: 'POST' },
                navigate
            );
            if (!res) return null;

            const data = await res.json();

            if (!res.ok) {
                const detail: string = data?.detail || 'Failed to push to Salesforce';
                setMessage({ type: 'error', text: detail });
                return null;
            }

            if (data.already_pushed) {
                setMessage({ type: 'success', text: 'Data already pushed to Salesforce.' });
                return { already_pushed: true };
            }

            setMessage({ type: 'success', text: 'Job data pushed to Salesforce successfully!' });
            // Mark the job locally so the badge shows immediately
            setJobs((prev) => ({
                ...prev,
                closed: prev.closed.map((j) =>
                    j.job_id === jobId ? { ...j, salesforce_pushed: true } : j
                ),
            }));
            return { message: 'Pushed' };
        } catch (err) {
            console.error('Salesforce push error:', err);
            setMessage({ type: 'error', text: 'Error pushing to Salesforce. Check connection.' });
            return null;
        }
    };

    const handleManageJobStatus = async () => {
        setLoading(true);
        setMessage(null);

        try {
            const res = await authenticatedFetch(API_ENDPOINTS.ADMIN_MANAGE_JOB_STATUS, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            }, navigate);

            if (res && res.ok) {
                const result = await res.json();
                setMessage({ type: 'success', text: result.message });
                // Refresh jobs list
                fetchAllJobs();
            } else {
                setMessage({ type: 'error', text: 'Failed to update job statuses' });
            }
        } catch (err) {
            console.error('Failed to manage job status:', err);
            setMessage({ type: 'error', text: 'Error updating job statuses' });
        } finally {
            setLoading(false);
        }
    };


    if (loading && jobs.open.length === 0 && jobs.ongoing.length === 0 && jobs.closed.length === 0) {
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
                        Loading job postings...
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

                .jp-scope input:not([type="file"]):not([type="checkbox"]):not([type="radio"]),
                .jp-scope select {
                    min-height: 40px;
                    border-radius: 10px !important;
                    font-size: 14px !important;
                    color: var(--text);
                    background-color: var(--surface);
                }
                .jp-scope input:disabled { background-color: var(--surface-3) !important; color: var(--text-muted) !important; }
                .jp-scope textarea { border-radius: 10px !important; color: var(--text); background-color: var(--surface); }
                .jp-scope input:not([type="file"]):not([type="checkbox"]):focus,
                .jp-scope select:focus,
                .jp-scope textarea:focus {
                    outline: none;
                    border-color: var(--accent) !important;
                    box-shadow: var(--focus-ring) !important;
                }
                .jp-scope input[type="checkbox"] { accent-color: var(--accent); }
                .jp-label { display: block; font-size: 13px; font-weight: 500; color: var(--text-2); margin-bottom: 6px; }
                .jp-help { font-size: 13px; color: var(--text-muted); margin: 6px 0 0; line-height: 1.45; }
                .jp-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 10px; font-size: 14px; font-weight: 600; white-space: nowrap; cursor: pointer; transition: background 150ms ease, border-color 150ms ease, color 150ms ease; text-decoration: none; }
                .jp-btn:disabled { cursor: not-allowed; opacity: 0.6; }
                .jp-btn-primary { background: var(--primary); color: var(--primary-contrast); border: 1px solid transparent; }
                .jp-btn-primary:hover:not(:disabled) { background: var(--primary-hover); }
                .jp-btn-secondary { background: var(--surface); color: var(--text); border: 1px solid var(--border-strong); }
                .jp-btn-secondary:hover:not(:disabled) { background: var(--surface-3); }
                .jp-btn-danger { background: var(--surface); color: var(--danger-text); border: 1px solid var(--danger-border); }
                .jp-btn-danger:hover:not(:disabled) { background: var(--danger-soft); }
                .jp-btn-sm { height: 34px; padding: 0 12px; font-size: 13px; }
                .jp-icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex-shrink: 0; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text-muted); cursor: pointer; transition: background 150ms ease, color 150ms ease; }
                .jp-icon-btn:hover:not(:disabled) { background: var(--surface-3); color: var(--text); }
                .jp-pill { display: inline-flex; align-items: center; height: 24px; padding: 0 10px; border-radius: 999px; font-size: 12px; font-weight: 600; white-space: nowrap; border: 1px solid transparent; }
                .jp-segmented { display: inline-flex; align-items: center; gap: 2px; padding: 3px; border-radius: 10px; background: var(--surface-3); border: 1px solid var(--border); max-width: 100%; overflow-x: auto; }
                .jp-segment { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid transparent; background: transparent; color: var(--text-muted); font-size: 13px; font-weight: 500; cursor: pointer; white-space: nowrap; transition: background 150ms ease, color 150ms ease; }
                .jp-segment:hover { color: var(--text); }
                .jp-segment[aria-selected="true"] { background: var(--surface); color: var(--text); font-weight: 600; border-color: var(--border); box-shadow: var(--shadow-xs); }
                .jp-segment-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; background: var(--surface-4); color: var(--text-2); font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; }
                .jp-segment[aria-selected="true"] .jp-segment-count { background: var(--accent-soft); color: var(--accent-text); }
                .jp-card:hover { border-color: var(--border-strong) !important; }
                .jp-meta { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 16px; }
                .jp-meta-item { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 13px; color: var(--text-2); }
                .jp-meta-item > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                .jp-applicants-btn { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--accent-border); background: var(--accent-soft); color: var(--accent-text); font-size: 13px; font-weight: 600; cursor: pointer; font-variant-numeric: tabular-nums; transition: border-color 150ms ease; }
                .jp-applicants-btn:hover { border-color: var(--accent); }
                .jp-link:hover { text-decoration: underline !important; }
                .jp-cand-row { display: flex; align-items: center; gap: 12px; padding: 14px 16px; background: var(--surface); transition: background 150ms ease; }
                .jp-cand-row:hover { background: var(--surface-2); }
                .jp-avatar { width: 36px; height: 36px; flex-shrink: 0; border-radius: 999px; background: var(--surface-3); border: 1px solid var(--border); display: inline-flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 600; color: var(--text-2); }
                .jp-cand-actions { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
                .jp-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
                .jp-form-grid > .jp-span-2 { grid-column: 1 / -1; }
                .jp-form-section { display: flex; flex-direction: column; gap: 16px; }
                .jp-form-section + .jp-form-section { padding-top: 24px; border-top: 1px solid var(--border); }
                .jp-section-title { font-size: 15px; font-weight: 600; color: var(--text); margin: 0; }
                .jp-section-sub { font-size: 13px; color: var(--text-muted); margin: 2px 0 0; }
                .jp-dropzone { display: flex; align-items: center; gap: 14px; padding: 18px 20px; border: 1px dashed var(--border-strong); border-radius: 10px; background: var(--surface-2); cursor: pointer; transition: border-color 150ms ease, background 150ms ease; }
                .jp-dropzone:hover { border-color: var(--accent); background: var(--accent-soft); }
                .jp-jobs-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 400px), 1fr)); gap: 16px; }
                .jp-main { max-width: 1200px; margin: 0 auto; padding: 24px 32px 40px; }
                .jp-header-inner { max-width: 1200px; margin: 0 auto; padding: 16px 32px; display: flex; justify-content: space-between; align-items: center; gap: 24px; }
                @media (max-width: 768px) {
                    .jp-main { padding: 16px 16px 32px; }
                    .jp-header-inner { padding: 12px 16px; flex-wrap: wrap; gap: 12px; }
                    .jp-form-grid { grid-template-columns: 1fr; }
                    .jp-meta { grid-template-columns: 1fr; }
                    .jp-cand-row { flex-wrap: wrap; }
                    .jp-cand-actions { width: 100%; padding-left: 48px; justify-content: space-between; }
                    .jp-form-body { padding: 16px !important; }
                    .jp-header-inner > div:last-child { gap: 8px; flex-wrap: wrap; }
                    .jp-header-inner .jp-btn { height: 36px; padding: 0 12px; font-size: 13px; }
                    .jp-main .jp-segmented[aria-label="Job status"] { display: flex; width: 100%; }
                    .jp-main .jp-segmented[aria-label="Job status"] .jp-segment { flex: 1; justify-content: center; padding: 0 6px; gap: 4px; }
                }
            `}</style>
            <div data-app-shell="org" className="jp-scope" style={{ minHeight: '100vh', background: 'var(--bg)', paddingBottom: '80px' }}>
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
                    <div className="jp-header-inner">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                            <BrandMark size={40} className="page-brand" />
                            <div>
                                <h1
                                    style={{
                                        fontSize: 20,
                                        fontWeight: 600,
                                        letterSpacing: '-0.015em',
                                        color: 'var(--text)',
                                        margin: 0,
                                        lineHeight: 1.25
                                    }}
                                >
                                    Job postings
                                </h1>
                                <p className="page-subtitle" style={{ fontSize: 13, color: 'var(--text-muted)', margin: '2px 0 0', lineHeight: 1.4 }}>Create, publish and manage your open roles</p>
                            </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <button
                                onClick={() => setShowForm(!showForm)}
                                className="jp-btn jp-btn-primary"
                            >
                                <Plus style={{ width: 16, height: 16 }} />
                                Post Job
                            </button>
                            <button
                                onClick={handleManageJobStatus}
                                className="jp-btn jp-btn-secondary"
                                onMouseEnter={() => setUpdateStatusHovered(true)}
                                onMouseLeave={() => setUpdateStatusHovered(false)}
                                title="Move expired jobs to ongoing"
                            >
                                <RefreshCw style={{ width: 16, height: 16 }} />
                                Refresh Status
                            </button>
                            <ThemeToggle />
                            <button
                                data-menu-button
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
                                    boxShadow: 'var(--shadow-sm)',
                                    transition: 'background 200ms ease-out, border-color 200ms ease-out'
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
                                href: '/organization-profile'
                            },
                            {
                                label: 'Team',
                                icon: Users,
                                href: '/organization-team'
                            },
                            {
                                label: 'Post Job',
                                icon: Briefcase,
                                href: '/organization-jobpost'
                            },
                            {
                                label: 'Manage Jobs',
                                icon: FileText,
                                href: '/manage-jobs'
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

            {/* Job Posting Form */}
            {showForm && (
                <div className="jp-main" style={{ maxWidth: 880 }}>
                    <div style={{
                        background: 'var(--surface)',
                        borderRadius: '10px',
                        border: '1px solid var(--border)',
                        overflow: 'hidden'
                    }}>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 16,
                            padding: '18px 24px',
                            borderBottom: '1px solid var(--border)'
                        }}>
                            <div>
                                <h2 style={{ fontSize: 17, fontWeight: 600, letterSpacing: '-0.01em', color: 'var(--text)', margin: 0 }}>Create Job Posting</h2>
                                <p className="jp-section-sub">Fields marked * are required</p>
                            </div>
                            <button
                                onClick={() => setShowForm(false)}
                                aria-label="Close"
                                className="jp-icon-btn"
                            >
                                <X style={{ width: 18, height: 18 }} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="jp-form-body" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
                            <div className="jp-form-section">
                            <div>
                                <h3 className="jp-section-title">Role details</h3>
                                <p className="jp-section-sub">What the role is, where it is based and how many people you need</p>
                            </div>
                            <div className="jp-form-grid">
                                {/* Role */}
                                <div className="jp-span-2">
                                    <label className="jp-label">
                                        Job Role *
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.role}
                                        onChange={(e) => handleInputChange('role', e.target.value)}
                                        style={{
                                            width: '100%',
                                            padding: '0 12px',
                                            border: '1px solid var(--border-strong)',
                                            borderRadius: '10px',
                                            fontSize: '14px',
                                            outline: 'none',
                                            transition: 'all 0.15s ease',
                                            boxSizing: 'border-box'
                                        }}
                                        onFocus={(e) => {
                                            e.currentTarget.style.borderColor = 'var(--accent)';
                                            e.currentTarget.style.boxShadow = 'var(--focus-ring)';
                                        }}
                                        onBlur={(e) => {
                                            e.currentTarget.style.borderColor = 'var(--border-strong)';
                                            e.currentTarget.style.boxShadow = 'none';
                                        }}
                                        placeholder="e.g., Software Engineer"
                                        required
                                    />
                                </div>

                                {/* Location */}
                                <div>
                                    <label className="jp-label">
                                        Location *
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.location}
                                        onChange={(e) => handleInputChange('location', e.target.value)}
                                        style={{
                                            width: '100%',
                                            padding: '0 12px',
                                            border: '1px solid var(--border-strong)',
                                            borderRadius: '10px',
                                            fontSize: '14px',
                                            outline: 'none',
                                            transition: 'all 0.15s ease',
                                            boxSizing: 'border-box'
                                        }}
                                        onFocus={(e) => {
                                            e.currentTarget.style.borderColor = 'var(--accent)';
                                            e.currentTarget.style.boxShadow = 'var(--focus-ring)';
                                        }}
                                        onBlur={(e) => {
                                            e.currentTarget.style.borderColor = 'var(--border-strong)';
                                            e.currentTarget.style.boxShadow = 'none';
                                        }}
                                        placeholder="e.g., Bangalore, India"
                                        required
                                    />
                                </div>

                                {/* Work mode */}
                                <div>
                                    <span className="jp-label" id="work-mode-label">
                                        Work mode *
                                    </span>
                                    <div className="jp-segmented" role="radiogroup" aria-labelledby="work-mode-label" style={{ display: 'flex', width: '100%' }}>
                                        {[
                                            { id: 'onsite', label: 'On-site' },
                                            { id: 'remote', label: 'Remote' },
                                            { id: 'hybrid', label: 'Hybrid' }
                                        ].map((opt) => (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                role="radio"
                                                aria-checked={formData.work_mode === opt.id}
                                                aria-selected={formData.work_mode === opt.id}
                                                className="jp-segment"
                                                style={{ flex: 1, justifyContent: 'center' }}
                                                onClick={() => {
                                                    setFormData(prev => ({
                                                        ...prev,
                                                        work_mode: opt.id as 'onsite' | 'remote' | 'hybrid',
                                                        office_days: opt.id === 'hybrid' ? prev.office_days : ''
                                                    }));
                                                    setOfficeDaysError(false);
                                                }}
                                            >
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>
                                    {formData.work_mode === 'hybrid' && (
                                        <div style={{ marginTop: 12 }}>
                                            <label className="jp-label" htmlFor="office-days">
                                                Days in office per week *
                                            </label>
                                            <select
                                                id="office-days"
                                                value={formData.office_days}
                                                onChange={(e) => {
                                                    handleInputChange('office_days', e.target.value);
                                                    if (e.target.value) setOfficeDaysError(false);
                                                }}
                                                aria-invalid={officeDaysError}
                                                style={{
                                                    width: '100%',
                                                    padding: '0 12px',
                                                    border: `1px solid ${officeDaysError ? 'var(--danger-text)' : 'var(--border-strong)'}`,
                                                    borderRadius: '10px',
                                                    fontSize: '14px',
                                                    boxSizing: 'border-box',
                                                    background: 'var(--surface)'
                                                }}
                                            >
                                                <option value="">Select days</option>
                                                {[1, 2, 3, 4, 5].map((n) => (
                                                    <option key={n} value={String(n)}>{n} day{n === 1 ? '' : 's'}</option>
                                                ))}
                                            </select>
                                            {officeDaysError ? (
                                                <p className="jp-help" style={{ color: 'var(--danger-text)' }}>Select days in office per week</p>
                                            ) : (
                                                <p className="jp-help">How many days a week the hire works from the office</p>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Number of Openings */}
                                <div>
                                    <label className="jp-label">
                                        Number of Openings *
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={formData.number_of_openings}
                                        onChange={(e) => handleInputChange('number_of_openings', parseInt(e.target.value) || 1)}
                                        style={{
                                            width: '100%',
                                            padding: '0 12px',
                                            border: '1px solid var(--border-strong)',
                                            borderRadius: '10px',
                                            fontSize: '14px',
                                            outline: 'none',
                                            transition: 'all 0.15s ease',
                                            boxSizing: 'border-box'
                                        }}
                                        onFocus={(e) => {
                                            e.currentTarget.style.borderColor = 'var(--accent)';
                                            e.currentTarget.style.boxShadow = 'var(--focus-ring)';
                                        }}
                                        onBlur={(e) => {
                                            e.currentTarget.style.borderColor = 'var(--border-strong)';
                                            e.currentTarget.style.boxShadow = 'none';
                                        }}
                                        required
                                    />
                                </div>

                                {/* Application Close Date */}
                                <div>
                                    <label className="jp-label">
                                        Application Close Date *
                                    </label>
                                    <input
                                        type="date"
                                        min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)}
                                        value={formData.application_close_date}
                                        onChange={(e) => handleInputChange('application_close_date', e.target.value)}
                                        style={{
                                            width: '100%',
                                            padding: '0 12px',
                                            border: '1px solid var(--border-strong)',
                                            borderRadius: '10px',
                                            fontSize: '14px',
                                            outline: 'none',
                                            transition: 'all 0.15s ease',
                                            boxSizing: 'border-box'
                                        }}
                                        onFocus={(e) => {
                                            e.currentTarget.style.borderColor = 'var(--accent)';
                                            e.currentTarget.style.boxShadow = 'var(--focus-ring)';
                                        }}
                                        onBlur={(e) => {
                                            e.currentTarget.style.borderColor = 'var(--border-strong)';
                                            e.currentTarget.style.boxShadow = 'none';
                                        }}
                                        required
                                    />
                                </div>

                                {/* Job Package (Range) */}
                                <div className="jp-span-2">
                                    <label className="jp-label">
                                        Job Package (LPA) * {formData.job_type === 'unpaid' && <span style={{ fontSize: '12px', color: 'var(--text-subtle)', fontWeight: '400' }}>(Auto-set to 0 for unpaid)</span>}
                                    </label>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '16px' }}>
                                        <div>
                                            <label className="jp-label" style={{ color: 'var(--text-muted)' }}>Min LPA</label>
                                            <input
                                                type="number"
                                                step="0.1"
                                                min="0"
                                                value={formData.job_package_lpa_min}
                                                onChange={(e) => handleInputChange('job_package_lpa_min', parseFloat(e.target.value) || 0)}
                                                disabled={formData.job_type === 'unpaid'}
                                                style={{
                                                    width: '100%',
                                                    padding: '0 12px',
                                                    border: '1px solid var(--border-strong)',
                                                    borderRadius: '10px',
                                                    fontSize: '14px',
                                                    outline: 'none',
                                                    transition: 'all 0.15s ease',
                                                    boxSizing: 'border-box',
                                                    background: formData.job_type === 'unpaid' ? 'var(--surface-3)' : 'var(--surface)',
                                                    cursor: formData.job_type === 'unpaid' ? 'not-allowed' : 'text',
                                                    color: formData.job_type === 'unpaid' ? 'var(--text-subtle)' : 'var(--text)'
                                                }}
                                                onFocus={(e) => {
                                                    if (formData.job_type !== 'unpaid') {
                                                        e.currentTarget.style.borderColor = 'var(--accent)';
                                                        e.currentTarget.style.boxShadow = 'var(--focus-ring)';
                                                    }
                                                }}
                                                onBlur={(e) => {
                                                    e.currentTarget.style.borderColor = 'var(--border-strong)';
                                                    e.currentTarget.style.boxShadow = 'none';
                                                }}
                                                placeholder={formData.job_type === 'unpaid' ? '0' : 'e.g., 4'}
                                            />
                                        </div>
                                        <div>
                                            <label className="jp-label" style={{ color: 'var(--text-muted)' }}>Max LPA</label>
                                            <input
                                                type="number"
                                                step="0.1"
                                                min="0"
                                                value={formData.job_package_lpa_max}
                                                onChange={(e) => handleInputChange('job_package_lpa_max', parseFloat(e.target.value) || 0)}
                                                disabled={formData.job_type === 'unpaid'}
                                                style={{
                                                    width: '100%',
                                                    padding: '0 12px',
                                                    border: '1px solid var(--border-strong)',
                                                    borderRadius: '10px',
                                                    fontSize: '14px',
                                                    outline: 'none',
                                                    transition: 'all 0.15s ease',
                                                    boxSizing: 'border-box',
                                                    background: formData.job_type === 'unpaid' ? 'var(--surface-3)' : 'var(--surface)',
                                                    cursor: formData.job_type === 'unpaid' ? 'not-allowed' : 'text',
                                                    color: formData.job_type === 'unpaid' ? 'var(--text-subtle)' : 'var(--text)'
                                                }}
                                                onFocus={(e) => {
                                                    if (formData.job_type !== 'unpaid') {
                                                        e.currentTarget.style.borderColor = 'var(--accent)';
                                                        e.currentTarget.style.boxShadow = 'var(--focus-ring)';
                                                    }
                                                }}
                                                onBlur={(e) => {
                                                    e.currentTarget.style.borderColor = 'var(--border-strong)';
                                                    e.currentTarget.style.boxShadow = 'none';
                                                }}
                                                placeholder={formData.job_type === 'unpaid' ? '0' : 'e.g., 8'}
                                            />
                                        </div>
                                    </div>
                                    {formData.job_type !== 'unpaid' && (
                                        <p className="jp-help">
                                            Enter the annual package range (Min – Max LPA) for this position
                                        </p>
                                    )}
                                </div>

                                {/* Applicant Intake Limit (credits-based) */}
                                <div>
                                    <label className="jp-label">
                                        Maximum Applicants (per job posting)
                                    </label>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                        <input
                                            type="number"
                                            min={50}
                                            step={50}
                                            value={formData.applicant_limit}
                                            onChange={(e) => {
                                                const val = parseInt(e.target.value, 10);
                                                handleInputChange('applicant_limit', Number.isNaN(val) || val < 50 ? 50 : val);
                                            }}
                                            style={{
                                                width: '100%',
                                                padding: '0 12px',
                                                borderRadius: '10px',
                                                border: '1px solid var(--border-strong)',
                                                background: 'var(--surface)',
                                                fontSize: '14px',
                                                color: 'var(--text)',
                                                outline: 'none',
                                                transition: 'all 0.15s ease',
                                                boxSizing: 'border-box'
                                            }}
                                            onFocus={(e) => {
                                                e.currentTarget.style.borderColor = 'var(--accent)';
                                                e.currentTarget.style.boxShadow = 'var(--focus-ring)';
                                            }}
                                            onBlur={(e) => {
            e.currentTarget.style.borderColor = 'var(--border-strong)';
            e.currentTarget.style.boxShadow = 'none';
                                            }}
                                        />
                                        <span className="jp-help" style={{ margin: 0 }}>
                                            50 applicants use 1 job credit. For example, 100 applicants = 2 credits. You will only be charged for the additional capacity.
                                        </span>
                                    </div>
                                </div>

                                {/* Job Type */}
                                <div>
                                    <label className="jp-label">
                                        Job Type *
                                    </label>
                                    <select
                                        value={formData.job_type}
                                        onChange={(e) => handleInputChange('job_type', e.target.value)}
                                        style={{
                                            width: '100%',
                                            padding: '0 12px',
                                            border: '1px solid var(--border-strong)',
                                            borderRadius: '10px',
                                            fontSize: '14px',
                                            outline: 'none',
                                            transition: 'all 0.15s ease',
                                            boxSizing: 'border-box',
                                            background: 'var(--surface)'
                                        }}
                                        onFocus={(e) => {
                                            e.currentTarget.style.borderColor = 'var(--accent)';
                                            e.currentTarget.style.boxShadow = 'var(--focus-ring)';
                                        }}
                                        onBlur={(e) => {
                                            e.currentTarget.style.borderColor = 'var(--border-strong)';
                                            e.currentTarget.style.boxShadow = 'none';
                                        }}
                                        required
                                    >
                                        <option value="full_time">Full Time</option>
                                        <option value="internship">Internship</option>
                                        <option value="unpaid">Unpaid</option>
                                    </select>
                                    <p className="jp-help">
                                        {formData.job_type === 'unpaid' ? 'Package will be set to 0 LPA' : 'Package must be specified for paid positions'}
                                    </p>
                                </div>
                            </div>
                            </div>

                            <div className="jp-form-section">
                            <div>
                                <h3 className="jp-section-title">Description and visibility</h3>
                                <p className="jp-section-sub">Attach the job description candidates will read</p>
                            </div>
                            {/* Job Description File */}
                            <div>
                                <label className="jp-label">
                                    Job Description File *
                                </label>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    <input
                                        type="file"
                                        accept=".pdf,.doc,.docx"
                                        onChange={handleFileChange}
                                        style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
                                        id="jd-file"
                                        required
                                    />
                                    <label
                                        htmlFor="jd-file"
                                        className="jp-dropzone"
                                    >
                                        <span style={{ width: 40, height: 40, flexShrink: 0, borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-2)' }}>
                                            <Upload style={{ width: '18px', height: '18px' }} />
                                        </span>
                                        <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                                            <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text)' }}>Choose File</span>
                                            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Supported formats: PDF, DOC, DOCX</span>
                                        </span>
                                    </label>
                                    {formData.jd_file && (
                                        <span style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            alignSelf: 'flex-start',
                                            maxWidth: '100%',
                                            fontSize: '13px',
                                            color: 'var(--success-text)',
                                            fontWeight: 500,
                                            padding: '6px 12px',
                                            background: 'var(--success-soft)',
                                            borderRadius: '10px',
                                            border: '1px solid var(--success-border)',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap'
                                        }}>
                                            <CheckCircle style={{ width: '14px', height: '14px', flexShrink: 0 }} />
                                            {formData.jd_file.name}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Notes */}
                            <div>
                                <label className="jp-label">
                                    Additional Notes <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(optional)</span>
                                </label>
                                <textarea
                                    value={formData.notes}
                                    onChange={(e) => handleInputChange('notes', e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '10px',
                                        fontSize: '14px',
                                        outline: 'none',
                                        transition: 'all 0.15s ease',
                                        boxSizing: 'border-box',
                                        resize: 'vertical',
                                        fontFamily: 'inherit',
                                        lineHeight: '1.5'
                                    }}
                                    onFocus={(e) => {
                                        e.currentTarget.style.borderColor = 'var(--accent)';
                                        e.currentTarget.style.boxShadow = 'var(--focus-ring)';
                                    }}
                                    onBlur={(e) => {
                                        e.currentTarget.style.borderColor = 'var(--border-strong)';
                                        e.currentTarget.style.boxShadow = 'none';
                                    }}
                                    rows={4}
                                    placeholder="Optional: anything else candidates should know, such as team, perks or interview process"
                                />
                            </div>

                            {/* Post on LinkedIn - org only */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 14px', border: '1px solid var(--border)', borderRadius: '10px' }}>
                                <input
                                    type="checkbox"
                                    id="post-on-linkedin"
                                    checked={postOnLinkedIn}
                                    onChange={(e) => setPostOnLinkedIn(e.target.checked)}
                                    style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                                />
                                <label htmlFor="post-on-linkedin" style={{ cursor: 'pointer', fontWeight: 500, fontSize: '14px', color: 'var(--text)' }}>
                                    Post this job on LinkedIn
                                </label>
                            </div>

                            </div>

                            {/* Submit Button */}
                            <div style={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: '12px', paddingTop: '20px', borderTop: '1px solid var(--border)' }}>
                                <button
                                    type="button"
                                    onClick={() => setShowForm(false)}
                                    disabled={loading}
                                    className="jp-btn jp-btn-secondary"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="jp-btn jp-btn-primary"
                                >
                                    {loading ? (
                                        <>
                                            <div style={{
                                                width: '16px',
                                                height: '16px',
                                                border: '2px solid white',
                                                borderTop: '2px solid transparent',
                                                borderRadius: '50%',
                                                animation: 'spin 1s linear infinite'
                                            }}></div>
                                            Creating...
                                        </>
                                    ) : (
                                        <>
                                            <Briefcase style={{ width: '16px', height: '16px' }} />
                                            Create Job Posting
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Content */}
            {!showForm && (
                <div className="jp-main">
                    {/* Tabs */}
                    <div style={{ marginBottom: '20px' }}>
                        <div>
                            <nav className="jp-segmented" role="tablist" aria-label="Job status">
                                {[
                                    { id: 'open', label: 'Open Jobs', count: jobs.open.length },
                                    { id: 'ongoing', label: 'Ongoing Jobs', count: jobs.ongoing.length },
                                    { id: 'closed', label: 'Closed Jobs', count: jobs.closed.length }
                                ].map((tab) => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id as any)}
                                        role="tab"
                                        aria-selected={activeTab === tab.id}
                                        className="jp-segment"
                                    >
                                        {tab.label}
                                        <span className="jp-segment-count">{tab.count}</span>
                                    </button>
                                ))}
                            </nav>
                        </div>
                    </div>

                    {/* Job Listings */}
                    <div key={activeTab}>
                    {(() => {
                        const currentJobs = jobs[activeTab] || [];
                        return currentJobs.length === 0 ? (
                            <div style={{
                                textAlign: 'center',
                                padding: '64px 20px',
                                background: 'var(--surface)',
                                borderRadius: '10px',
                                border: '1px solid var(--border)'
                            }}>
                                <div style={{
                                    background: 'var(--surface-3)',
                                    border: '1px solid var(--border)',
                                    borderRadius: '12px',
                                    width: '56px',
                                    height: '56px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    margin: '0 auto 16px'
                                }}>
                                    <Briefcase style={{ width: '24px', height: '24px', color: 'var(--text-muted)' }} />
                                </div>
                                <h3 style={{ fontSize: '17px', fontWeight: 600, color: 'var(--text)', margin: '0 0 6px 0' }}>
                                    No {activeTab} job postings
                                </h3>
                                <p style={{ color: 'var(--text-muted)', margin: '0 0 24px 0', fontSize: '14px' }}>
                                    {activeTab === 'open' && "Create job postings to attract talented candidates"}
                                    {activeTab === 'ongoing' && "Jobs with expired deadlines will appear here"}
                                    {activeTab === 'closed' && "Closed job postings will appear here"}
                                </p>
                                {activeTab === 'open' && (
                                    <button
                                        onClick={() => setShowForm(true)}
                                        className="jp-btn jp-btn-primary"
                                    >
                                        <Plus style={{ width: '16px', height: '16px' }} />
                                        Create Your First Job Posting
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div className="jp-jobs-grid">
                                {currentJobs.map((job) => (
                                    <JobCard
                                        key={job.job_id}
                                        job={job}
                                        status={activeTab}
                                        onClose={activeTab === 'ongoing' ? handleCloseJob : undefined}
                                        onViewApplicants={handleViewApplicants}
                                        onPushToSalesforce={FEATURES.salesforce && activeTab === 'closed' ? handlePushToSalesforce : undefined}
                                        onTriggerWebhook={undefined /* external webhook disabled for now */}
                                        onModify={activeTab === 'open' ? handleOpenModifyJob : undefined}
                                    />
                                ))}
                            </div>
                        );
                    })()}
                    </div>
                </div>
            )}

            {/* Modify Job Modal */}
            {showModifyModal && modifyJob && (
                <div
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 17, 20, 0.48)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 60,
                        padding: 16,
                    }}
                    onClick={() => {
                        if (!modifyLoading) {
                            setShowModifyModal(false);
                            setModifyMode(null);
                            setModifyJob(null);
                        }
                    }}
                >
                    <div
                        style={{
                            background: 'var(--surface)',
                            borderRadius: 12,
                            border: '1px solid var(--border)',
                            padding: 24,
                            maxWidth: 440,
                            width: '100%',
                            boxShadow: '0 16px 48px rgba(0, 0, 0, 0.18)',
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 4 }}>
                            <h3 style={{ fontSize: 17, fontWeight: 600, letterSpacing: '-0.01em', color: 'var(--text)', margin: 0, lineHeight: 1.35 }}>
                                Modify Job – {modifyJob.role}
                            </h3>
                            <button
                                type="button"
                                onClick={() => {
                                    if (!modifyLoading) {
                                        setShowModifyModal(false);
                                        setModifyMode(null);
                                        setModifyJob(null);
                                    }
                                }}
                                aria-label="Close"
                                className="jp-icon-btn"
                                style={{
                                    cursor: modifyLoading ? 'not-allowed' : 'pointer',
                                }}
                            >
                                <X style={{ width: 18, height: 18 }} />
                            </button>
                        </div>
                        <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '0 0 16px 0' }}>
                            Choose what you’d like to change for this job.
                        </p>

                        <div data-testid="pause-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: '12px 14px', marginBottom: 16, border: '1px solid var(--border)', borderRadius: 10, background: modifyJob.applications_paused ? 'var(--warning-soft)' : 'var(--surface-2)' }}>
                            <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>
                                    Applications: {modifyJob.applications_paused ? 'Paused' : 'Open'}
                                </div>
                                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2, lineHeight: 1.45 }}>
                                    {modifyJob.applications_paused
                                        ? 'Candidates cannot apply right now. Date and limit are unchanged.'
                                        : 'Pause to stop new applications without changing the date or limit.'}
                                </div>
                            </div>
                            <button
                                type="button"
                                data-testid="pause-toggle"
                                onClick={handleTogglePause}
                                disabled={modifyLoading}
                                className={`jp-btn ${modifyJob.applications_paused ? 'jp-btn-primary' : 'jp-btn-secondary'}`}
                                style={{ height: 36, flexShrink: 0, cursor: modifyLoading ? 'not-allowed' : 'pointer' }}
                            >
                                {modifyLoading ? 'Saving…' : modifyJob.applications_paused ? 'Resume applications' : 'Pause applications'}
                            </button>
                        </div>

                        <div className="jp-segmented" role="tablist" style={{ display: 'flex', marginBottom: 20 }}>
                            <button
                                type="button"
                                onClick={() => setModifyMode('date')}
                                role="tab"
                                aria-selected={modifyMode === 'date'}
                                className="jp-segment"
                                style={{ flex: 1, justifyContent: 'center' }}
                            >
                                Change close date
                            </button>
                            <button
                                type="button"
                                onClick={() => setModifyMode('limit')}
                                role="tab"
                                aria-selected={modifyMode === 'limit'}
                                className="jp-segment"
                                style={{ flex: 1, justifyContent: 'center' }}
                            >
                                Change intake limit
                            </button>
                        </div>

                        {modifyMode === 'date' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                <label className="jp-label" style={{ marginBottom: 0 }}>
                                    New Application Close Date
                                </label>
                                <input
                                    type="date"
                                    min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)}
                                    value={newCloseDate}
                                    onChange={(e) => setNewCloseDate(e.target.value)}
                                    style={{
                                        padding: '0 12px',
                                        borderRadius: 10,
                                        border: '1px solid var(--border-strong)',
                                        fontSize: 14,
                                    }}
                                />
                                <button
                                    type="button"
                                    disabled={modifyLoading}
                                    onClick={handleSubmitModifyDate}
                                    className="jp-btn jp-btn-primary"
                                    style={{ marginTop: 14, width: '100%' }}
                                >
                                    {modifyLoading ? 'Updating…' : 'Save Date'}
                                </button>
                            </div>
                        )}

                        {modifyMode === 'limit' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                <label className="jp-label" style={{ marginBottom: 0 }}>
                                    New applicant intake limit
                                </label>
                                <input
                                    type="number"
                                    data-testid="limit-input"
                                    min={Math.max(1, (modifyJob.applied_candidates || []).length)}
                                    step={1}
                                    value={newApplicantLimit}
                                    onChange={(e) => setNewApplicantLimit(parseInt(e.target.value, 10) || 0)}
                                    style={{
                                        padding: '0 12px',
                                        borderRadius: 10,
                                        border: '1px solid var(--border-strong)',
                                        fontSize: 14,
                                    }}
                                />
                                {(() => {
                                    const applied = (modifyJob.applied_candidates || []).length;
                                    const cur = modifyJob.applicant_limit || 50;
                                    const tier = (n: number) => Math.ceil(Math.max(n, 1) / 50);
                                    const diff = tier(newApplicantLimit || 0) - tier(cur);
                                    const tooLow = (newApplicantLimit || 0) < Math.max(1, applied);
                                    return (
                                        <small data-testid="limit-help" className="jp-help" style={{ marginTop: 0, lineHeight: 1.5 }}>
                                            Current limit {cur}, {applied} applied. 50 applicants use 1 job credit.{' '}
                                            {tooLow ? (
                                                <strong style={{ color: 'var(--danger-text)' }}>The limit cannot be lower than {Math.max(1, applied)} (people who already applied).</strong>
                                            ) : newApplicantLimit === cur ? 'No change.' : diff > 0 ? (
                                                <strong>Raising it uses {diff} more credit{diff !== 1 ? 's' : ''}.</strong>
                                            ) : diff < 0 ? (
                                                <strong style={{ color: 'var(--success-text)' }}>Lowering it returns {-diff} credit{-diff !== 1 ? 's' : ''} to you.</strong>
                                            ) : (
                                                <strong>No credit change (same 50-applicant step).</strong>
                                            )}
                                        </small>
                                    );
                                })()}
                                <button
                                    type="button"
                                    disabled={modifyLoading}
                                    onClick={handleSubmitModifyLimit}
                                    className="jp-btn jp-btn-primary"
                                    style={{ marginTop: 14, width: '100%' }}
                                >
                                    {modifyLoading ? 'Updating…' : 'Save Limit'}
                                </button>
                            </div>
                        )}

                        {modifyError && (
                            <p style={{ margin: '12px 0 0', padding: '8px 12px', borderRadius: 10, fontSize: 13, color: 'var(--danger-text)', background: 'var(--danger-soft)', border: '1px solid var(--danger-border)' }}>{modifyError}</p>
                        )}
                    </div>
                </div>
            )}

            {/* Applicants Modal */}
            <ApplicantsModal
                job={selectedJobForApplicants}
                isOpen={showApplicantsModal}
                onClose={handleCloseApplicantsModal}
                filterStatus={applicantFilterStatus}
                getApplicantsForJob={getApplicantsForJob}
            />

            {/* Add keyframe animations */}
            <style>{`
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
                @keyframes slideIn {
                    from {
                        opacity: 0;
                        transform: scale(0.95);
                    }
                    to {
                        opacity: 1;
                        transform: scale(1);
                    }
                }
            `}</style>
            </div>
        </>
    );
}
