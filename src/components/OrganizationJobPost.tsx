import React, { useState, useEffect, useCallback } from 'react';
import {
    Briefcase, Plus, X, FileText, MapPin, Users, Calendar,
    IndianRupee, CheckCircle, AlertCircle, Upload, LogOut, Building2,
    ChevronDown, ChevronRight, Eye, Menu, UserCircle, ArrowLeft, Cloud
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { authenticatedFetch, clearAuthAndRedirect } from '../utils/auth';
import { CandidateName } from './CandidateProfileModal';
import { API_ENDPOINTS, API_BASE_URL, getStorageUrl, fetchPresignedStorageUrl } from '../config/api';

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
    offer_accepted_count?: number;
    created_at: string;
    closed_at?: string;
    salesforce_pushed?: boolean;
    salesforce_record_id?: string;
    applicant_limit?: number;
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
        return new Date(dateString).toLocaleDateString('en-IN', {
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
            case 'full_time': return { bg: '#EEF2FF', color: '#1D4ED8', border: '#C7D2FE' };
            case 'internship': return { bg: '#FEF3C7', color: '#92400E', border: '#FCD34D' };
            case 'unpaid': return { bg: '#F3E8FF', color: '#6B21A8', border: '#E9D5FF' };
            default: return { bg: '#E5E7EB', color: '#374151', border: '#D1D5DB' };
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
            style={{
                background: '#ffffff',
                borderRadius: 16,
                boxShadow: '0 14px 40px rgba(15, 23, 42, 0.08)',
                border: '1px solid #E2E8F0',
                padding: 20,
                transition: 'transform 0.2s ease-out, box-shadow 0.2s ease-out',
                transform: 'translateY(0)'
            }}
            onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 18px 45px rgba(15, 23, 42, 0.12)';
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 14px 40px rgba(15, 23, 42, 0.08)';
            }}
        >
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14, gap: 12 }}>
                <div style={{ flex: 1 }}>
                    <h3 style={{ fontSize: 18, fontWeight: 600, color: '#111827', margin: '0 0 6px 0' }}>{job.role}</h3>
                    {job.job_id && (
                        <p style={{ fontSize: 11, color: '#9CA3AF', margin: '0 0 6px 0', fontFamily: 'JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace', letterSpacing: '0.04em' }}>
                            ID: {job.job_id}
                        </p>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
                        <p style={{ color: '#64748b', margin: 0, fontSize: 14, fontWeight: 500 }}>{job.company.name}</p>
                        {/* For all jobs (open, ongoing, closed), show total applicants if any */}
                        {job.applied_candidates && job.applied_candidates.length > 0 && onViewApplicants && (
                            <button
                                onClick={() => onViewApplicants(job)}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 4,
                                    fontSize: 11,
                                    color: '#1D4ED8',
                                    background: '#EFF6FF',
                                    padding: '4px 8px',
                                    borderRadius: 999,
                                    border: '1px solid #BFDBFE',
                                    cursor: 'pointer',
                                    fontWeight: 500,
                                    transition: 'background 0.15s ease, color 0.15s ease'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.background = '#1D4ED8';
                                    e.currentTarget.style.color = '#ffffff';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.background = '#EFF6FF';
                                    e.currentTarget.style.color = '#1D4ED8';
                                }}
                            >
                                <Eye style={{ width: 12, height: 12 }} />
                                {job.applied_candidates.length}
                                {typeof job.applicant_limit === 'number'
                                    ? ` / ${job.applicant_limit} applicant${job.applicant_limit !== 1 ? 's' : ''}`
                                    : ` applicant${job.applied_candidates.length !== 1 ? 's' : ''}`}
                            </button>
                        )}
                    </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                    <span style={{ 
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: '5px 10px',
                        borderRadius: 999,
                        fontSize: 11,
                        fontWeight: 600,
                        background: typeColors.bg,
                        color: typeColors.color,
                        border: `1px solid ${typeColors.border}`
                    }}>
                        {getJobTypeLabel(job.job_type)}
                    </span>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <MapPin style={{ width: 16, height: 16, color: '#64748b' }} />
                    <span style={{ fontSize: 14, color: '#475569' }}>{job.location}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Users style={{ width: 16, height: 16, color: '#64748b' }} />
                    <span style={{ fontSize: 14, color: '#475569' }}>{job.number_of_openings} openings</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Calendar style={{ width: 16, height: 16, color: '#64748b' }} />
                    <span style={{ fontSize: 14, color: '#475569' }}>Closes: {formatDate(job.application_close_date)}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <IndianRupee style={{ width: 16, height: 16, color: '#64748b' }} />
                    <span style={{ fontSize: 14, color: '#475569', fontWeight: 600 }}>{formatPackageLpa(job)}</span>
                </div>
            </div>

            {job.notes && (
                <div style={{ marginBottom: 12, padding: 10, background: '#F9FAFB', borderRadius: 10, border: '1px solid #e5e7eb' }}>
                    <p style={{ fontSize: 13, color: '#475569', margin: 0, lineHeight: 1.5 }}>{job.notes}</p>
                </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginTop: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <FileText style={{ width: 16, height: 16, color: '#64748b' }} />
                    <a
                        href={getStorageUrl(job.file_path)}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                            fontSize: 13,
                            color: '#2563eb',
                            textDecoration: 'none',
                            fontWeight: 500,
                            transition: 'color 0.15s ease, text-decoration 0.15s ease'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                        onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                    >
                        View Job Description
                    </a>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    {status === 'open' && onModify && (
                        <button
                            onClick={() => onModify(job)}
                            style={{
                                padding: '7px 16px',
                                fontSize: 12,
                                background: '#EEF2FF',
                                color: '#1D4ED8',
                                border: '1px solid #C7D2FE',
                                borderRadius: 999,
                                cursor: 'pointer',
                                fontWeight: 600,
                                boxShadow: '0 4px 10px rgba(129, 140, 248, 0.25)',
                                transition: 'background 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease',
                                transform: 'translateY(0)'
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.transform = 'translateY(-1px)';
                                e.currentTarget.style.boxShadow = '0 8px 18px rgba(129, 140, 248, 0.35)';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.transform = 'translateY(0)';
                                e.currentTarget.style.boxShadow = '0 4px 10px rgba(129, 140, 248, 0.25)';
                            }}
                        >
                            Modify
                        </button>
                    )}
                    {status === 'ongoing' && onClose && (
                        <button
                            onClick={() => onClose(job.job_id)}
                            style={{
                                padding: '7px 16px',
                                fontSize: 12,
                                background: '#FEF2F2',
                                color: '#B91C1C',
                                border: '1px solid #FCA5A5',
                                borderRadius: 999,
                                cursor: 'pointer',
                                fontWeight: 600,
                                boxShadow: '0 4px 10px rgba(248, 113, 113, 0.25)',
                                transition: 'background 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease',
                                transform: 'translateY(0)'
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.transform = 'translateY(-1px)';
                                e.currentTarget.style.boxShadow = '0 8px 18px rgba(248, 113, 113, 0.35)';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.transform = 'translateY(0)';
                                e.currentTarget.style.boxShadow = '0 4px 10px rgba(248, 113, 113, 0.25)';
                            }}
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
                                    color: '#166534',
                                    background: '#dcfce7',
                                    padding: '5px 10px',
                                    borderRadius: '8px',
                                    fontWeight: '500',
                                    border: '1px solid #86efac'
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
                                        background: sfPushing ? '#e2e8f0' : 'linear-gradient(to bottom right, #00A1E0, #0070D2)',
                                        color: sfPushing ? '#94a3b8' : '#ffffff',
                                        border: 'none',
                                        borderRadius: '8px',
                                        cursor: sfPushing ? 'not-allowed' : 'pointer',
                                        fontWeight: '500',
                                        boxShadow: sfPushing ? 'none' : '0 2px 6px rgba(0, 161, 224, 0.35)',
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
                                    background: sfDownloading ? '#e2e8f0' : '#f1f5f9',
                                    color: sfDownloading ? '#94a3b8' : '#334155',
                                    border: '1px solid #e2e8f0',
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
                                        background: webhookSending ? '#e2e8f0' : '#ecfeff',
                                        color: webhookSending ? '#94a3b8' : '#0f172a',
                                        border: '1px solid #bae6fd',
                                        borderRadius: '8px',
                                        cursor: webhookSending ? 'not-allowed' : 'pointer',
                                        fontWeight: '500',
                                        transition: 'all 0.15s ease',
                                    }}
                                >
                                    <Cloud style={{ width: '14px', height: '14px', color: '#0EA5E9' }} />
                                    {webhookSending ? 'Triggering…' : (webhookLocalTriggered ? 'Trigger again' : 'Webhook trigger')}
                                </button>
                            )}
                        </div>
                    )}
                    <div style={{ fontSize: '12px', color: '#94a3b8' }}>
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
                    marginTop: '10px',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: '500',
                    background: sfMessage.type === 'error' ? '#fef2f2' : sfMessage.type === 'success' ? '#f0fdf4' : '#eff6ff',
                    color: sfMessage.type === 'error' ? '#dc2626' : sfMessage.type === 'success' ? '#16a34a' : '#2563eb',
                    border: `1px solid ${sfMessage.type === 'error' ? '#fecaca' : sfMessage.type === 'success' ? '#bbf7d0' : '#bfdbfe'}`,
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
            return new Date(dateString).toLocaleString('en-IN', {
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
            background: 'rgba(0, 0, 0, 0.5)', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            zIndex: 50, 
            padding: '16px',
            backdropFilter: 'blur(4px)'
        }}>
            <div style={{ 
                background: '#ffffff', 
                borderRadius: '16px', 
                boxShadow: '0 20px 50px rgba(0, 0, 0, 0.2)', 
                maxWidth: '800px', 
                width: '100%', 
                maxHeight: '80vh', 
                overflow: 'hidden',
                animation: 'slideIn 0.2s ease-out'
            }}>
                <div style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'space-between', 
                    padding: '24px', 
                    borderBottom: '1px solid #e2e8f0',
                    background: 'linear-gradient(to right, #6366f1, #8b5cf6)'
                }}>
                    <div>
                        <h2 style={{ fontSize: '20px', fontWeight: '600', color: '#ffffff', margin: 0 }}>{job.role}</h2>
                        <p style={{ color: 'rgba(255, 255, 255, 0.9)', margin: '4px 0 0 0', fontSize: '14px' }}>{job.company.name}</p>
                        <p style={{ fontSize: '13px', color: 'rgba(255, 255, 255, 0.8)', margin: '4px 0 0 0' }}>
                            {displayTitle}: {filteredCandidates.length} candidate{filteredCandidates.length !== 1 ? 's' : ''}
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        style={{ 
                            padding: '8px', 
                            background: 'rgba(255, 255, 255, 0.2)',
                            border: 'none',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.3)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)'}
                    >
                        <X style={{ width: '20px', height: '20px', color: '#ffffff' }} />
                    </button>
                </div>

                {/* Tabs for grouping applicants by status */}
                <div style={{ padding: '12px 24px 0 24px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
                    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                        {[
                            { id: 'all', label: 'All' },
                            { id: 'in_rounds', label: 'In Rounds' },
                            { id: 'selected', label: 'Selected' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                                style={{
                                    padding: '6px 12px',
                                    borderRadius: '999px',
                                    border: `1px solid ${activeTab === tab.id ? '#6366f1' : '#e2e8f0'}`,
                                    background: activeTab === tab.id ? 'rgba(99,102,241,0.08)' : '#ffffff',
                                    color: activeTab === tab.id ? '#3730a3' : '#475569',
                                    fontSize: '13px',
                                    fontWeight: activeTab === tab.id ? 600 : 500,
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                }}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div style={{ padding: '24px', overflowY: 'auto', maxHeight: '60vh' }}>
                    {selectedApplicantForDetails ? (
                        /* Detail panel: resume, collected details, rounds, offer letter, when accepted */
                        <div>
                            <button
                                type="button"
                                onClick={() => setSelectedApplicantForDetails(null)}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    marginBottom: '20px',
                                    padding: '8px 12px',
                                    background: '#f1f5f9',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '8px',
                                    fontSize: '14px',
                                    fontWeight: '500',
                                    color: '#475569',
                                    cursor: 'pointer'
                                }}
                            >
                                <ArrowLeft style={{ width: '18px', height: '18px' }} />
                                Back to list
                            </button>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                <div style={{ padding: '16px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                                    <h4 style={{ margin: '0 0 8px 0', fontSize: '16px', color: '#1e293b' }}>{selectedApplicantForDetails.name || selectedApplicantForDetails.profile?.name}</h4>
                                    <p style={{ margin: 0, fontSize: '14px', color: '#64748b' }}>{selectedApplicantForDetails.email}</p>
                                    {selectedApplicantForDetails.status && (
                                        <p style={{ margin: '8px 0 0 0', fontSize: '13px', color: '#0f172a' }}>
                                            <span style={{ fontWeight: 600 }}>Status:</span>{' '}
                                            <span style={{ padding: '2px 8px', borderRadius: '999px', background: '#e0f2fe', color: '#0369a1' }}>
                                                {formatStatus(selectedApplicantForDetails.status)}
                                            </span>
                                        </p>
                                    )}
                                </div>
                                {/* Profile info from candidate profile (not from resume parser) */}
                                {selectedApplicantForDetails.profile && (
                                    <div style={{ padding: '16px', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                                        <p style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: '600', color: '#475569' }}>Profile info</p>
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
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px', color: '#475569' }}>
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
                                    <div style={{ padding: '16px', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                                        <p style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: '600', color: '#475569' }}>Resume</p>
                                        <a href={buildFileUrl(selectedApplicantForDetails.resume_url || selectedApplicantForDetails.profile?.resume_url)} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#2563eb', fontSize: '14px', textDecoration: 'none', fontWeight: '500' }}>
                                            <FileText style={{ width: '16px', height: '16px' }} /> View / Download resume
                                        </a>
                                    </div>
                                )}
                                {(selectedApplicantForDetails.additional_details || selectedApplicantForDetails.profile?.additional_details) && (
                                    <div style={{ padding: '16px', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                                        <p style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: '600', color: '#475569' }}>Collected details</p>
                                        <p style={{ margin: 0, fontSize: '14px', color: '#475569', whiteSpace: 'pre-wrap' }}>{selectedApplicantForDetails.additional_details || selectedApplicantForDetails.profile?.additional_details}</p>
                                    </div>
                                )}
                                {((selectedApplicantForDetails.previous_rounds?.length) || (selectedApplicantForDetails.ongoing_rounds?.length)) > 0 && (
                                    <div style={{ padding: '16px', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                                        <p style={{ margin: '0 0 12px 0', fontSize: '13px', fontWeight: '600', color: '#475569' }}>Rounds</p>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                            {(selectedApplicantForDetails.previous_rounds || []).map((r: any, i: number) => {
                                                const key = `prev-${i}`;
                                                const expanded = expandedRoundsDetail.has(key);
                                                return (
                                                    <div key={key} style={{ background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)', border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden', boxShadow: '0 2px 6px rgba(0,0,0,0.04)' }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                const next = new Set(expandedRoundsDetail);
                                                                if (expanded) next.delete(key); else next.add(key);
                                                                setExpandedRoundsDetail(next);
                                                            }}
                                                            style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left', fontSize: '13px', color: '#475569' }}
                                                        >
                                                            <span style={{ fontWeight: '600', color: '#1e293b' }}>{r.round || 'Round'}</span>
                                                            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                {r.interview_date && <span>{r.interview_date}</span>}
                                                                {r.type === 'ai_interview' && <span style={{ background: '#e0e7ff', color: '#4338ca', padding: '2px 6px', borderRadius: '4px', fontSize: '11px' }}>AI</span>}
                                                                {expanded ? <ChevronDown style={{ width: '18px', height: '18px' }} /> : <ChevronRight style={{ width: '18px', height: '18px' }} />}
                                                            </span>
                                                        </button>
                                                        {expanded && (
                                                            <div style={{ padding: '0 14px 14px', borderTop: '1px solid #e2e8f0', fontSize: '12px' }}>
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
                                                                            style={{ padding: '8px 12px', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '8px', fontSize: '11px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                                                                        >
                                                                            View Transcript
                                                                        </button>
                                                                        {r.recording_path && (
                                                                            <a href={getStorageUrl(r.recording_path)} target="_blank" rel="noopener noreferrer" style={{ padding: '8px 12px', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', borderRadius: '8px', fontSize: '11px', fontWeight: '600', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                                                                                Download Recording
                                                                            </a>
                                                                        )}
                                                                    </div>
                                                                ) : (
                                                                    r.interviewer_name && (
                                                                        <p style={{ color: '#475569', margin: '10px 0 4px 0' }}>
                                                                            <span style={{ fontWeight: '600' }}>Interviewer:</span> {r.interviewer_name}{r.interviewer_email ? ` (${r.interviewer_email})` : ''}
                                                                        </p>
                                                                    )
                                                                )}
                                                                {r.interview_date && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Date:</span> {r.interview_date}</p>}
                                                                {r.interview_time && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Time:</span> {r.interview_time}</p>}
                                                                {(!r.type || r.type !== 'ai_interview') && (
                                                                    <>
                                                                        {r.candidate_attended && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Attended:</span> {r.candidate_attended}</p>}
                                                                        {r.interview_outcome && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Outcome:</span> {r.interview_outcome}</p>}
                                                                    </>
                                                                )}
                                                                {r.scores && (
                                                                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #cbd5e1' }}>
                                                                        <p style={{ fontWeight: '600', color: '#1e293b', margin: '0 0 8px 0', fontSize: '12px' }}>Scores</p>
                                                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px', fontSize: '11px' }}>
                                                                            {Object.entries(r.scores).map(([k, v]: [string, any]) => (
                                                                                <p key={k} style={{ color: '#475569', margin: 0 }}><span style={{ fontWeight: '600' }}>{String(k).replace(/_/g, ' ')}:</span> {v}/5</p>
                                                                            ))}
                                                                        </div>
                                                                        {r.comments && <p style={{ marginTop: '8px', color: '#475569', fontSize: '11px', whiteSpace: 'pre-wrap' }}>Comments: {r.comments}</p>}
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
                                                    <div key={key} style={{ background: 'linear-gradient(to bottom right, #fef3c7, #fde68a)', border: '1px solid #fcd34d', borderRadius: '10px', overflow: 'hidden' }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => { const next = new Set(expandedRoundsDetail); if (expanded) next.delete(key); else next.add(key); setExpandedRoundsDetail(next); }}
                                                            style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left', fontSize: '13px', color: '#92400e' }}
                                                        >
                                                            <span style={{ fontWeight: '600' }}>{r.round || 'Round'}</span>
                                                            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                <span style={{ fontSize: '12px' }}>(ongoing)</span>
                                                                {expanded ? <ChevronDown style={{ width: '18px', height: '18px' }} /> : <ChevronRight style={{ width: '18px', height: '18px' }} />}
                                                            </span>
                                                        </button>
                                                        {expanded && (
                                                            <div style={{ padding: '0 14px 14px', borderTop: '1px solid #fcd34d', fontSize: '12px', color: '#92400e' }}>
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
                                    <div style={{ padding: '16px', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                                        <p style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: '600', color: '#475569' }}>Offer letter we sent</p>
                                        <a href={buildFileUrl(selectedApplicantForDetails.offer_letter_path)} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#2563eb', fontSize: '14px', textDecoration: 'none', fontWeight: '500' }}>
                                            <FileText style={{ width: '16px', height: '16px' }} /> View / Download offer letter
                                        </a>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : loadingOfferAccepted ? (
                        <div style={{ textAlign: 'center', padding: '40px 20px' }}>
                            <div style={{ width: '40px', height: '40px', border: '3px solid #e2e8f0', borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 16px' }} />
                            <p style={{ color: '#64748b', fontSize: '14px' }}>Loading candidates...</p>
                        </div>
                    ) : filteredCandidates && filteredCandidates.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            {filteredCandidates.map((candidate: any, index: number) => (
                                <div key={candidate._id || candidate.email || index} style={{ 
                                    border: '1px solid #e2e8f0', 
                                    borderRadius: '12px', 
                                    padding: '16px',
                                    background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)',
                                    transition: 'all 0.15s ease',
                                    transform: 'translateY(0)'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = 'translateY(-2px)';
                                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.08)';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = 'translateY(0)';
                                    e.currentTarget.style.boxShadow = 'none';
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                                        <div>
                                            <h4 style={{ fontWeight: '500', color: '#1e293b', margin: '0 0 4px 0', fontSize: '15px' }}><CandidateName jobId={job.job_id} email={candidate.email} name={candidate.name || candidate.profile?.name} /></h4>
                                            <p style={{ fontSize: '14px', color: '#64748b', margin: 0 }}>{candidate.email}</p>
                                            {candidate.status && (
                                                <p style={{ fontSize: '12px', color: '#0f172a', margin: '4px 0 0 0' }}>
                                                    <span style={{ fontWeight: 600 }}>Status:</span>{' '}
                                                    <span style={{ padding: '2px 8px', borderRadius: '999px', background: '#e0f2fe', color: '#0369a1' }}>
                                                        {formatStatus(candidate.status)}
                                                    </span>
                                                </p>
                                            )}
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedApplicantForDetails(candidate)}
                                                style={{
                                                    padding: '8px 14px',
                                                    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                                                    color: 'white',
                                                    border: 'none',
                                                    borderRadius: '8px',
                                                    fontSize: '13px',
                                                    fontWeight: '600',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                More details
                                            </button>
                                            {candidate.applied_at && (
                                                <p style={{ fontSize: '12px', color: '#94a3b8', margin: 0, padding: '4px 8px', background: '#ffffff', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                                                    Applied on {formatDate(candidate.applied_at)}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                            <div style={{ 
                                background: filterStatus === 'offer_accepted' 
                                    ? 'linear-gradient(to bottom right, #dcfce7, #bbf7d0)' 
                                    : 'linear-gradient(to bottom right, #dbeafe, #e0e7ff)',
                                borderRadius: '20px',
                                width: '100px',
                                height: '100px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                margin: '0 auto 20px'
                            }}>
                                <Users style={{ width: '48px', height: '48px', color: filterStatus === 'offer_accepted' ? '#16a34a' : '#3b82f6' }} />
                            </div>
                            <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1e293b', margin: '0 0 8px 0' }}>
                                {filterStatus === 'offer_accepted' ? 'No one accepted the offer yet' : 'No applicants yet'}
                            </h3>
                            <p style={{ color: '#64748b', margin: 0, fontSize: '14px' }}>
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
                    <div style={{ background: '#fff', borderRadius: '16px', boxShadow: '0 20px 50px rgba(0,0,0,0.25)', maxWidth: '600px', width: '100%', maxHeight: '80vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                        <div style={{ padding: '20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'linear-gradient(to right, #6366f1, #8b5cf6)' }}>
                            <p style={{ margin: 0, fontSize: '16px', fontWeight: '600', color: '#fff' }}>
                                {transcriptModal.data.applicant_name} • {transcriptModal.data.round}
                            </p>
                            <button type="button" onClick={() => setTranscriptModal({ show: false, data: null })} style={{ padding: '8px', background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '8px', cursor: 'pointer', color: '#fff' }}>
                                <X style={{ width: '20px', height: '20px' }} />
                            </button>
                        </div>
                        {/* LLM Evaluation (score + suggestion) */}
                        {transcriptModal.data.llm_evaluation && (
                            <div style={{ padding: '16px 20px', background: 'linear-gradient(to right, #f0fdf4, #dcfce7)', borderBottom: '1px solid #bbf7d0' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', flexWrap: 'wrap' }}>
                                    <span style={{ fontSize: '13px', fontWeight: 700, color: '#166534' }}>Panel evaluation</span>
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
                                <p style={{ margin: 0, fontSize: '12px', color: '#14532d', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                                    {transcriptModal.data.llm_evaluation.suggestion}
                                </p>
                            </div>
                        )}
                        <div style={{ padding: '20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>
                            {transcriptModal.data.transcript && transcriptModal.data.transcript.length > 0 ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                    {transcriptModal.data.transcript.map((msg: any, idx: number) => (
                                        <div key={idx} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '12px', background: msg.role === 'assistant' ? '#f0f7ff' : '#f0fdf4', borderRadius: '10px', borderLeft: `4px solid ${msg.role === 'assistant' ? '#667eea' : '#10b981'}` }}>
                                            <span style={{ fontSize: '14px', flexShrink: 0 }}>{msg.role === 'assistant' ? '🤖' : '👤'}</span>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px', fontWeight: '600' }}>{msg.role === 'assistant' ? 'AI' : 'Candidate'} • {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString() : ''}</div>
                                                <div style={{ fontSize: '13px', color: '#1e293b', lineHeight: 1.5, wordBreak: 'break-word' }}>{msg.text}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p style={{ textAlign: 'center', color: '#94a3b8', margin: 0 }}>No transcript available</p>
                            )}

                            {/* Face & Eye Annotated Video + Full Log */}
                            {transcriptModal.data.face_eye_metrics && !transcriptModal.data.face_eye_metrics.error && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                    {(transcriptModal.data.face_eye_metrics.annotated_video_url || transcriptModal.data.camera_recording_path) && (() => {
                                        const videoUrl = presignedVideoUrl || getStorageUrl(transcriptModal.data.face_eye_metrics.annotated_video_url || transcriptModal.data.camera_recording_path);
                                        return (
                                        <div style={{ background: '#1e293b', borderRadius: '12px', overflow: 'hidden', border: '1px solid #334155' }}>
                                            <div style={{ padding: '8px 12px', background: '#1e40af', color: '#fff', fontWeight: 600, fontSize: '11px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                                <span>📹 Face & Eye Annotated Video</span>
                                                {videoUrl && (
                                                <a href={videoUrl} target="_blank" rel="noopener noreferrer" download style={{ padding: '6px 12px', background: 'rgba(255,255,255,0.2)', color: '#fff', borderRadius: '8px', fontSize: '11px', fontWeight: 600, textDecoration: 'none' }}>
                                                    🎬 Open / Download Video
                                                </a>
                                                )}
                                            </div>
                                            <div style={{ padding: '10px' }}>
                                                {loadingPresignedVideo ? (
                                                    <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontSize: '12px' }}>Loading video...</div>
                                                ) : videoUrl ? (
                                                    <>
                                                        <video
                                                            src={videoUrl}
                                                            controls
                                                            style={{ width: '100%', maxHeight: '300px', borderRadius: '8px' }}
                                                            playsInline
                                                        />
                                                        <p style={{ margin: '8px 0 0', fontSize: '11px', color: '#94a3b8' }}>
                                                            If the video doesn&apos;t play above, use the <a href={videoUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#60a5fa' }}>Open / Download Video</a> link.
                                                        </p>
                                                    </>
                                                ) : null}
                                            </div>
                                        </div>
                                        );
                                    })()}
                                <div style={{ background: '#0f172a', borderRadius: '12px', border: '1px solid #334155', overflow: 'hidden' }}>
                                    <div style={{ padding: '10px 14px', background: '#1e40af', color: '#fff', fontWeight: 700, fontSize: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span>UNIFIED EYE, FACE & PERSON TRACKING LOG</span>
                                        {transcriptModal.data.face_eye_metrics.full_log_file_url && (
                                            <a href={transcriptModal.data.face_eye_metrics.full_log_file_url} target="_blank" rel="noopener noreferrer" style={{ color: '#93c5fd', fontSize: '11px', textDecoration: 'none' }}>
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
                                            <div style={{ fontSize: '11px', color: '#94a3b8' }}>No tracking log available (older recordings).</div>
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
    });
    const [postOnLinkedIn, setPostOnLinkedIn] = useState(false);
    const [linkedInStatus, setLinkedInStatus] = useState<boolean | null>(null);

    useEffect(() => {
        // Check authentication and user type
        const token = localStorage.getItem('access_token');
        const storedUserData = localStorage.getItem('user');

        if (!token) {
            navigate('/');
            return;
        }

        if (storedUserData) {
            const parsedUser = JSON.parse(storedUserData);
            if (parsedUser.user_type !== 'organization') {
                navigate('/');
                return;
            }
            setUserData(parsedUser);
        }

        // Fetch jobs data
        fetchAllJobs();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const fetchAllJobs = async () => {
        try {
            setLoading(true);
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
            setMessage(null); // Clear any error messages on successful fetch

        } catch (err) {
            console.error('Failed to fetch jobs:', err);
            setMessage({ type: 'error', text: 'Error loading job postings' });
        } finally {
            setLoading(false);
        }
    };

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

    const handleSubmitModifyLimit = async () => {
        if (!modifyJob || !newApplicantLimit || newApplicantLimit <= 0) return;
        setModifyLoading(true);
        setModifyError(null);
        try {
            const res = await authenticatedFetch(
                API_ENDPOINTS.ORGANIZATION_JOBPOST_INCREASE_LIMIT(modifyJob.job_id),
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
                setModifyError(data?.detail || 'Failed to increase intake limit');
                return;
            }
            await fetchAllJobs();
            setShowModifyModal(false);
        } catch (err) {
            // eslint-disable-next-line no-console
            console.error('Modify limit error:', err);
            setModifyError('Error increasing limit. Please try again.');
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
                    jd_file: null
                });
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
                    background: 'linear-gradient(to bottom right, #f8fafc, #dbeafe)',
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
                            border: '5px solid #0052FF',
                            borderTop: '5px solid transparent',
                            borderRadius: '50%',
                            animation: 'spin 1s linear infinite',
                            margin: '0 auto 16px'
                        }}
                    />
                    <p
                        style={{
                            color: '#6B7280',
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
            `}</style>
            <div style={{ minHeight: '100vh', background: 'linear-gradient(to bottom right, #f8fafc, #dbeafe)', paddingBottom: '80px' }}>
                {/* Header */}
                <div
                    style={{
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        background: 'rgba(245, 247, 250, 0.92)',
                        backdropFilter: 'blur(16px)',
                        borderBottom: '1px solid #E5E7EB'
                    }}
                >
                    <div
                        style={{
                            maxWidth: 1360,
                            margin: '0 auto',
                            padding: '16px 32px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 24
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                            <div
                                style={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: 12,
                                    background: '#0052FF',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    boxShadow: '0 10px 25px rgba(0, 82, 255, 0.45)'
                                }}
                            >
                                <Briefcase style={{ width: 22, height: 22, color: '#ffffff' }} />
                            </div>
                            <div>
                                <p
                                    style={{
                                        fontSize: 12,
                                        letterSpacing: 2,
                                        textTransform: 'uppercase',
                                        fontWeight: 500,
                                        color: '#6B7280',
                                        margin: 0
                                    }}
                                >
                                    Prism · Organization
                                </p>
                                <h1
                                    style={{
                                        fontSize: 22,
                                        fontWeight: 700,
                                        color: '#111827',
                                        margin: '4px 0 0',
                                        lineHeight: 1.2
                                    }}
                                >
                                    Job Postings
                                </h1>
                            </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <button
                                onClick={() => setShowForm(!showForm)}
                                style={{ 
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    padding: '9px 18px',
                                    borderRadius: 999,
                                    fontWeight: 600,
                                    fontSize: 13,
                                    border: 'none',
                                    cursor: 'pointer',
                                    background: '#0052FF',
                                    color: '#ffffff',
                                    boxShadow: '0 12px 30px rgba(0, 82, 255, 0.35)',
                                    transition: 'background 0.2s ease-out, box-shadow 0.2s ease-out, transform 0.2s ease-out',
                                    transform: 'translateY(0)'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = 'translateY(-1px)';
                                    e.currentTarget.style.boxShadow = '0 16px 40px rgba(0, 82, 255, 0.40)';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = 'translateY(0)';
                                    e.currentTarget.style.boxShadow = '0 12px 30px rgba(0, 82, 255, 0.35)';
                                }}
                            >
                                <Plus style={{ width: 16, height: 16 }} />
                                Post Job
                            </button>
                            <button
                                onClick={handleManageJobStatus}
                                style={{ 
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    padding: '9px 18px',
                                    borderRadius: 999,
                                    fontWeight: 500,
                                    fontSize: 13,
                                    color: '#374151',
                                    background: '#FFFFFF',
                                    border: '1px solid #E5E7EB',
                                    cursor: 'pointer',
                                    boxShadow: '0 4px 10px rgba(15, 23, 42, 0.06)',
                                    transition: 'background 0.2s ease-out, box-shadow 0.2s ease-out, transform 0.2s ease-out',
                                    transform: 'translateY(0)'
                                }}
                                onMouseEnter={(e) => {
                                    setUpdateStatusHovered(true);
                                    e.currentTarget.style.transform = 'translateY(-1px)';
                                    e.currentTarget.style.boxShadow = '0 12px 30px rgba(15, 23, 42, 0.14)';
                                }}
                                onMouseLeave={(e) => {
                                    setUpdateStatusHovered(false);
                                    e.currentTarget.style.transform = 'translateY(0)';
                                    e.currentTarget.style.boxShadow = '0 4px 10px rgba(15, 23, 42, 0.06)';
                                }}
                                title="Move expired jobs to ongoing"
                            >
                                <Cloud style={{ width: 16, height: 16 }} />
                                Refresh Status
                            </button>
                            <button
                                data-menu-button
                                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: 40,
                                    height: 40,
                                    borderRadius: 999,
                                    fontWeight: 500,
                                    color: '#111827',
                                    background: menuHovered ? '#EEF2FF' : '#FFFFFF',
                                    border: '1px solid #E5E7EB',
                                    cursor: 'pointer',
                                    boxShadow: '0 4px 10px rgba(15, 23, 42, 0.08)',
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
                        background: '#ffffff',
                        boxShadow: '16px 0 45px rgba(15, 23, 42, 0.18)',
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
                        borderBottom: '1px solid #e2e8f0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: '#ffffff'
                    }}>
                        <div>
                            <p style={{
                                fontSize: 11,
                                letterSpacing: 1.8,
                                textTransform: 'uppercase',
                                color: '#9CA3AF',
                                fontWeight: 500,
                                margin: 0
                            }}>
                                Navigation
                            </p>
                            <p style={{
                                fontSize: 13,
                                color: '#4B5563',
                                margin: '4px 0 0 0'
                            }}>
                                Move across Prism
                            </p>
                        </div>
                        <button
                            onClick={() => setIsSidebarOpen(false)}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: 30,
                                height: 30,
                                borderRadius: 999,
                                border: '1px solid #E5E7EB',
                                background: '#F9FAFB',
                                cursor: 'pointer',
                                transition: 'background 0.15s ease'
                            }}
                        >
                            <X style={{ width: 16, height: 16, color: '#64748b' }} />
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
                                        background: isActive ? '#EEF2FF' : 'transparent',
                                        cursor: 'pointer',
                                        fontSize: 13,
                                        fontWeight: 500,
                                        letterSpacing: 0.4,
                                        textTransform: 'uppercase',
                                        color: isActive ? '#111827' : '#4B5563',
                                        transition: 'background 200ms ease-out, color 200ms ease-out'
                                    }}
                                >
                                    <item.icon
                                        style={{
                                            width: 18,
                                            height: 18,
                                            color: isActive ? '#0052FF' : '#6B7280'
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
                        borderTop: '1px solid #e2e8f0',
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
                                letterSpacing: 0.4,
                                textTransform: 'uppercase',
                                color: '#dc2626',
                                transition: 'background 0.15s ease'
                            }}
                        >
                            <LogOut style={{ width: 18, height: 18, color: '#dc2626' }} />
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
                        background: message.type === 'success' ? '#ECFDF3' : '#FEF2F2',
                        border: `1px solid ${message.type === 'success' ? '#BBF7D0' : '#FCA5A5'}`,
                        color: message.type === 'success' ? '#166534' : '#B91C1C',
                        boxShadow: '0 18px 45px rgba(15, 23, 42, 0.12)',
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
                <div style={{ maxWidth: 1360, margin: '0 auto', padding: '24px 32px' }}>
                    <div style={{ 
                        background: '#ffffff', 
                        borderRadius: '16px', 
                        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.1)', 
                        border: '1px solid #e2e8f0',
                        overflow: 'hidden'
                    }}>
                        <div style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'space-between', 
                            padding: '20px 24px',
                            borderBottom: '1px solid #e2e8f0',
                            background: '#F9FAFB'
                        }}>
                            <h2 style={{ fontSize: 18, fontWeight: 600, color: '#111827', margin: 0 }}>Create Job Posting</h2>
                            <button
                                onClick={() => setShowForm(false)}
                                style={{ 
                                    padding: 8, 
                                    background: '#E5E7EB',
                                    border: 'none',
                                    borderRadius: 999,
                                    cursor: 'pointer',
                                    transition: 'background 0.15s ease',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                }}
                                onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.3)'}
                                onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)'}
                            >
                                <X style={{ width: 18, height: 18, color: '#4B5563' }} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px' }}>
                                {/* Role */}
                                <div>
                                    <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>
                                        Job Role *
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.role}
                                        onChange={(e) => handleInputChange('role', e.target.value)}
                                        style={{ 
                                            width: '100%', 
                                            padding: '10px 14px', 
                                            border: '1px solid #cbd5e1', 
                                            borderRadius: '8px',
                                            fontSize: '14px',
                                            outline: 'none',
                                            transition: 'all 0.15s ease',
                                            boxSizing: 'border-box'
                                        }}
                                        onFocus={(e) => {
                                            e.currentTarget.style.borderColor = '#2563eb';
                                            e.currentTarget.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)';
                                        }}
                                        onBlur={(e) => {
                                            e.currentTarget.style.borderColor = '#cbd5e1';
                                            e.currentTarget.style.boxShadow = 'none';
                                        }}
                                        placeholder="e.g., Software Engineer"
                                        required
                                    />
                                </div>

                                {/* Location */}
                                <div>
                                    <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>
                                        Location *
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.location}
                                        onChange={(e) => handleInputChange('location', e.target.value)}
                                        style={{ 
                                            width: '100%', 
                                            padding: '10px 14px', 
                                            border: '1px solid #cbd5e1', 
                                            borderRadius: '8px',
                                            fontSize: '14px',
                                            outline: 'none',
                                            transition: 'all 0.15s ease',
                                            boxSizing: 'border-box'
                                        }}
                                        onFocus={(e) => {
                                            e.currentTarget.style.borderColor = '#2563eb';
                                            e.currentTarget.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)';
                                        }}
                                        onBlur={(e) => {
                                            e.currentTarget.style.borderColor = '#cbd5e1';
                                            e.currentTarget.style.boxShadow = 'none';
                                        }}
                                        placeholder="e.g., Bangalore, India"
                                        required
                                    />
                                </div>

                                {/* Number of Openings */}
                                <div>
                                    <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>
                                        Number of Openings *
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={formData.number_of_openings}
                                        onChange={(e) => handleInputChange('number_of_openings', parseInt(e.target.value) || 1)}
                                        style={{ 
                                            width: '100%', 
                                            padding: '10px 14px', 
                                            border: '1px solid #cbd5e1', 
                                            borderRadius: '8px',
                                            fontSize: '14px',
                                            outline: 'none',
                                            transition: 'all 0.15s ease',
                                            boxSizing: 'border-box'
                                        }}
                                        onFocus={(e) => {
                                            e.currentTarget.style.borderColor = '#2563eb';
                                            e.currentTarget.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)';
                                        }}
                                        onBlur={(e) => {
                                            e.currentTarget.style.borderColor = '#cbd5e1';
                                            e.currentTarget.style.boxShadow = 'none';
                                        }}
                                        required
                                    />
                                </div>

                                {/* Application Close Date */}
                                <div>
                                    <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>
                                        Application Close Date *
                                    </label>
                                    <input
                                        type="date"
                                        value={formData.application_close_date}
                                        onChange={(e) => handleInputChange('application_close_date', e.target.value)}
                                        style={{ 
                                            width: '100%', 
                                            padding: '10px 14px', 
                                            border: '1px solid #cbd5e1', 
                                            borderRadius: '8px',
                                            fontSize: '14px',
                                            outline: 'none',
                                            transition: 'all 0.15s ease',
                                            boxSizing: 'border-box'
                                        }}
                                        onFocus={(e) => {
                                            e.currentTarget.style.borderColor = '#2563eb';
                                            e.currentTarget.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)';
                                        }}
                                        onBlur={(e) => {
                                            e.currentTarget.style.borderColor = '#cbd5e1';
                                            e.currentTarget.style.boxShadow = 'none';
                                        }}
                                        required
                                    />
                                </div>

                                {/* Job Package (Range) */}
                                <div style={{ gridColumn: '1 / -1' }}>
                                    <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>
                                        Job Package (LPA) * {formData.job_type === 'unpaid' && <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: '400' }}>(Auto-set to 0 for unpaid)</span>}
                                    </label>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Min LPA</label>
                                            <input
                                                type="number"
                                                step="0.1"
                                                min="0"
                                                value={formData.job_package_lpa_min}
                                                onChange={(e) => handleInputChange('job_package_lpa_min', parseFloat(e.target.value) || 0)}
                                                disabled={formData.job_type === 'unpaid'}
                                                style={{
                                                    width: '100%',
                                                    padding: '10px 14px',
                                                    border: '1px solid #cbd5e1',
                                                    borderRadius: '8px',
                                                    fontSize: '14px',
                                                    outline: 'none',
                                                    transition: 'all 0.15s ease',
                                                    boxSizing: 'border-box',
                                                    background: formData.job_type === 'unpaid' ? '#f1f5f9' : '#ffffff',
                                                    cursor: formData.job_type === 'unpaid' ? 'not-allowed' : 'text',
                                                    color: formData.job_type === 'unpaid' ? '#94a3b8' : '#1e293b'
                                                }}
                                                onFocus={(e) => {
                                                    if (formData.job_type !== 'unpaid') {
                                                        e.currentTarget.style.borderColor = '#2563eb';
                                                        e.currentTarget.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)';
                                                    }
                                                }}
                                                onBlur={(e) => {
                                                    e.currentTarget.style.borderColor = '#cbd5e1';
                                                    e.currentTarget.style.boxShadow = 'none';
                                                }}
                                                placeholder={formData.job_type === 'unpaid' ? '0' : 'e.g., 4'}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Max LPA</label>
                                            <input
                                                type="number"
                                                step="0.1"
                                                min="0"
                                                value={formData.job_package_lpa_max}
                                                onChange={(e) => handleInputChange('job_package_lpa_max', parseFloat(e.target.value) || 0)}
                                                disabled={formData.job_type === 'unpaid'}
                                                style={{
                                                    width: '100%',
                                                    padding: '10px 14px',
                                                    border: '1px solid #cbd5e1',
                                                    borderRadius: '8px',
                                                    fontSize: '14px',
                                                    outline: 'none',
                                                    transition: 'all 0.15s ease',
                                                    boxSizing: 'border-box',
                                                    background: formData.job_type === 'unpaid' ? '#f1f5f9' : '#ffffff',
                                                    cursor: formData.job_type === 'unpaid' ? 'not-allowed' : 'text',
                                                    color: formData.job_type === 'unpaid' ? '#94a3b8' : '#1e293b'
                                                }}
                                                onFocus={(e) => {
                                                    if (formData.job_type !== 'unpaid') {
                                                        e.currentTarget.style.borderColor = '#2563eb';
                                                        e.currentTarget.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)';
                                                    }
                                                }}
                                                onBlur={(e) => {
                                                    e.currentTarget.style.borderColor = '#cbd5e1';
                                                    e.currentTarget.style.boxShadow = 'none';
                                                }}
                                                placeholder={formData.job_type === 'unpaid' ? '0' : 'e.g., 8'}
                                            />
                                        </div>
                                    </div>
                                    {formData.job_type !== 'unpaid' && (
                                        <p style={{ fontSize: '12px', color: '#64748b', margin: '6px 0 0 0' }}>
                                            Enter the annual package range (Min – Max LPA) for this position
                                        </p>
                                    )}
                                </div>

                                {/* Applicant Intake Limit (credits-based) */}
                                <div style={{ gridColumn: '1 / -1' }}>
                                    <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>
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
                                                padding: '10px 14px',
                                                borderRadius: '8px',
                                                border: '1px solid #cbd5e1',
                                                background: '#ffffff',
                                                fontSize: '14px',
                                                color: '#0f172a',
                                                outline: 'none',
                                                transition: 'all 0.15s ease',
                                                boxSizing: 'border-box'
                                            }}
                                            onFocus={(e) => {
                                                e.currentTarget.style.borderColor = '#2563eb';
                                                e.currentTarget.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)';
                                            }}
                                            onBlur={(e) => {
            e.currentTarget.style.borderColor = '#cbd5e1';
            e.currentTarget.style.boxShadow = 'none';
                                            }}
                                        />
                                        <span style={{ fontSize: 12, color: '#94a3b8' }}>
                                            50 applicants use 1 job credit. For example, 100 applicants = 2 credits. You will only be charged for the additional capacity.
                                        </span>
                                    </div>
                                </div>

                                {/* Job Type */}
                                <div>
                                    <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>
                                        Job Type *
                                    </label>
                                    <select
                                        value={formData.job_type}
                                        onChange={(e) => handleInputChange('job_type', e.target.value)}
                                        style={{ 
                                            width: '100%', 
                                            padding: '10px 14px', 
                                            border: '1px solid #cbd5e1', 
                                            borderRadius: '8px',
                                            fontSize: '14px',
                                            outline: 'none',
                                            transition: 'all 0.15s ease',
                                            boxSizing: 'border-box',
                                            background: '#ffffff'
                                        }}
                                        onFocus={(e) => {
                                            e.currentTarget.style.borderColor = '#2563eb';
                                            e.currentTarget.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)';
                                        }}
                                        onBlur={(e) => {
                                            e.currentTarget.style.borderColor = '#cbd5e1';
                                            e.currentTarget.style.boxShadow = 'none';
                                        }}
                                        required
                                    >
                                        <option value="full_time">Full Time</option>
                                        <option value="internship">Internship</option>
                                        <option value="unpaid">Unpaid</option>
                                    </select>
                                    <p style={{ fontSize: '12px', color: '#64748b', margin: '6px 0 0 0' }}>
                                        {formData.job_type === 'unpaid' ? '💡 Package will be set to 0 LPA' : '💰 Package must be specified for paid positions'}
                                    </p>
                                </div>
                            </div>

                            {/* Job Description File */}
                            <div>
                                <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>
                                    Job Description File *
                                </label>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                                    <input
                                        type="file"
                                        accept=".pdf,.doc,.docx"
                                        onChange={handleFileChange}
                                        style={{ display: 'none' }}
                                        id="jd-file"
                                        required
                                    />
                                    <label
                                        htmlFor="jd-file"
                                        style={{ 
                                            display: 'flex', 
                                            alignItems: 'center', 
                                            gap: '8px', 
                                            padding: '10px 16px', 
                                            background: 'linear-gradient(to bottom right, #f1f5f9, #e2e8f0)',
                                            color: '#475569',
                                            borderRadius: '8px',
                                            cursor: 'pointer',
                                            border: '1px solid #cbd5e1',
                                            fontWeight: '500',
                                            fontSize: '14px',
                                            transition: 'all 0.15s ease'
                                        }}
                                        onMouseEnter={(e) => e.currentTarget.style.background = 'linear-gradient(to bottom right, #e2e8f0, #cbd5e1)'}
                                        onMouseLeave={(e) => e.currentTarget.style.background = 'linear-gradient(to bottom right, #f1f5f9, #e2e8f0)'}
                                    >
                                        <Upload style={{ width: '16px', height: '16px' }} />
                                        Choose File
                                    </label>
                                    {formData.jd_file && (
                                        <span style={{ 
                                            fontSize: '14px', 
                                            color: '#16a34a',
                                            fontWeight: '500',
                                            padding: '6px 12px',
                                            background: '#dcfce7',
                                            borderRadius: '6px',
                                            border: '1px solid #86efac'
                                        }}>
                                            ✓ {formData.jd_file.name}
                                        </span>
                                    )}
                                </div>
                                <p style={{ fontSize: '12px', color: '#94a3b8', margin: '8px 0 0 0' }}>
                                    Supported formats: PDF, DOC, DOCX
                                </p>
                            </div>

                            {/* Notes */}
                            <div>
                                <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>
                                    Additional Notes
                                </label>
                                <textarea
                                    value={formData.notes}
                                    onChange={(e) => handleInputChange('notes', e.target.value)}
                                    style={{ 
                                        width: '100%', 
                                        padding: '12px 14px', 
                                        border: '1px solid #cbd5e1', 
                                        borderRadius: '8px',
                                        fontSize: '14px',
                                        outline: 'none',
                                        transition: 'all 0.15s ease',
                                        boxSizing: 'border-box',
                                        resize: 'vertical',
                                        fontFamily: 'inherit',
                                        lineHeight: '1.5'
                                    }}
                                    onFocus={(e) => {
                                        e.currentTarget.style.borderColor = '#2563eb';
                                        e.currentTarget.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)';
                                    }}
                                    onBlur={(e) => {
                                        e.currentTarget.style.borderColor = '#cbd5e1';
                                        e.currentTarget.style.boxShadow = 'none';
                                    }}
                                    rows={4}
                                    placeholder="Any additional information about the job..."
                                />
                            </div>

                            {/* Post on LinkedIn - org only */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <input
                                    type="checkbox"
                                    id="post-on-linkedin"
                                    checked={postOnLinkedIn}
                                    onChange={(e) => setPostOnLinkedIn(e.target.checked)}
                                    style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                                />
                                <label htmlFor="post-on-linkedin" style={{ cursor: 'pointer', fontWeight: '500', color: '#475569' }}>
                                    Post this job on LinkedIn
                                </label>
                            </div>

                            {/* Submit Button */}
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', paddingTop: '16px', borderTop: '1px solid #e2e8f0' }}>
                                <button
                                    type="button"
                                    onClick={() => setShowForm(false)}
                                    disabled={loading}
                                    style={{ 
                                        padding: '10px 20px',
                                        color: '#475569',
                                        background: '#ffffff',
                                        border: '1px solid #cbd5e1',
                                        borderRadius: '8px',
                                        cursor: loading ? 'not-allowed' : 'pointer',
                                        transition: 'all 0.15s ease',
                                        fontWeight: '500',
                                        fontSize: '14px',
                                        opacity: loading ? 0.5 : 1
                                    }}
                                    onMouseEnter={(e) => !loading && (e.currentTarget.style.background = '#f1f5f9')}
                                    onMouseLeave={(e) => !loading && (e.currentTarget.style.background = '#ffffff')}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    style={{ 
                                        display: 'flex', 
                                        alignItems: 'center', 
                                        gap: '8px', 
                                        padding: '10px 24px',
                                        background: loading ? '#94a3b8' : 'linear-gradient(to bottom right, #2563eb, #1d4ed8)',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: '8px',
                                        cursor: loading ? 'not-allowed' : 'pointer',
                                        opacity: loading ? 0.7 : 1,
                                        transition: 'all 0.15s ease',
                                        fontWeight: '600',
                                        fontSize: '14px',
                                        boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)',
                                        transform: 'translateY(0)'
                                    }}
                                    onMouseEnter={(e) => !loading && (e.currentTarget.style.transform = 'translateY(-2px)')}
                                    onMouseLeave={(e) => !loading && (e.currentTarget.style.transform = 'translateY(0)')}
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
                <div style={{ maxWidth: 1360, margin: '0 auto', padding: '24px 32px 40px' }}>
                    {/* Tabs */}
                    <div style={{ marginBottom: '24px' }}>
                        <div style={{ borderBottom: '2px solid #e2e8f0' }}>
                            <nav style={{ display: 'flex', gap: '32px', marginBottom: '-2px', flexWrap: 'wrap' }}>
                                {[
                                    { id: 'open', label: 'Open Jobs', count: jobs.open.length },
                                    { id: 'ongoing', label: 'Ongoing Jobs', count: jobs.ongoing.length },
                                    { id: 'closed', label: 'Closed Jobs', count: jobs.closed.length }
                                ].map((tab) => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id as any)}
                                        style={{ 
                                            padding: '12px 4px',
                                            fontWeight: '600',
                                            fontSize: '15px',
                                            color: activeTab === tab.id ? '#2563eb' : '#64748b',
                                            background: 'none',
                                            border: 'none',
                                            borderBottom: activeTab === tab.id ? '3px solid #2563eb' : '3px solid transparent',
                                            cursor: 'pointer',
                                            transition: 'all 0.15s ease',
                                            whiteSpace: 'nowrap'
                                        }}
                                        onMouseEnter={(e) => {
                                            if (activeTab !== tab.id) {
                                                e.currentTarget.style.color = '#475569';
                                                e.currentTarget.style.borderBottom = '3px solid #cbd5e1';
                                            }
                                        }}
                                        onMouseLeave={(e) => {
                                            if (activeTab !== tab.id) {
                                                e.currentTarget.style.color = '#64748b';
                                                e.currentTarget.style.borderBottom = '3px solid transparent';
                                            }
                                        }}
                                    >
                                        {tab.label} ({tab.count})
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
                                padding: '80px 20px',
                                background: '#ffffff',
                                borderRadius: '16px',
                                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.06)'
                            }}>
                                <div style={{ 
                                    background: 'linear-gradient(to bottom right, #dbeafe, #e0e7ff)',
                                    borderRadius: '20px',
                                    width: '120px',
                                    height: '120px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    margin: '0 auto 24px'
                                }}>
                                    <Briefcase style={{ width: '64px', height: '64px', color: '#3b82f6' }} />
                                </div>
                                <h3 style={{ fontSize: '24px', fontWeight: '600', color: '#1e293b', margin: '0 0 8px 0' }}>
                                    No {activeTab} job postings
                                </h3>
                                <p style={{ color: '#64748b', margin: '0 0 32px 0', fontSize: '15px' }}>
                                    {activeTab === 'open' && "Create job postings to attract talented candidates"}
                                    {activeTab === 'ongoing' && "Jobs with expired deadlines will appear here"}
                                    {activeTab === 'closed' && "Closed job postings will appear here"}
                                </p>
                                {activeTab === 'open' && (
                                    <button
                                        onClick={() => setShowForm(true)}
                                        style={{ 
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '10px',
                                            background: 'linear-gradient(to bottom right, #2563eb, #1d4ed8)',
                                            color: '#ffffff',
                                            padding: '14px 28px',
                                            borderRadius: '10px',
                                            fontWeight: '600',
                                            fontSize: '15px',
                                            border: 'none',
                                            cursor: 'pointer',
                                            boxShadow: '0 4px 16px rgba(37, 99, 235, 0.4)',
                                            transition: 'all 0.2s ease',
                                            transform: 'translateY(0)'
                                        }}
                                        onMouseEnter={(e) => {
                                            e.currentTarget.style.transform = 'translateY(-3px)';
                                            e.currentTarget.style.boxShadow = '0 8px 24px rgba(37, 99, 235, 0.5)';
                                        }}
                                        onMouseLeave={(e) => {
                                            e.currentTarget.style.transform = 'translateY(0)';
                                            e.currentTarget.style.boxShadow = '0 4px 16px rgba(37, 99, 235, 0.4)';
                                        }}
                                    >
                                        <Plus style={{ width: '20px', height: '20px' }} />
                                        Create Your First Job Posting
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div style={{ 
                                display: 'grid', 
                                gridTemplateColumns: 'repeat(auto-fill, minmax(450px, 1fr))', 
                                gap: '24px' 
                            }}>
                                {currentJobs.map((job) => (
                                    <JobCard
                                        key={job.job_id}
                                        job={job}
                                        status={activeTab}
                                        onClose={activeTab === 'ongoing' ? handleCloseJob : undefined}
                                        onViewApplicants={handleViewApplicants}
                                        onPushToSalesforce={activeTab === 'closed' ? handlePushToSalesforce : undefined}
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
                        background: 'rgba(15,23,42,0.45)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 60,
                        padding: 20,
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
                            background: '#ffffff',
                            borderRadius: 12,
                            padding: 24,
                            maxWidth: 420,
                            width: '100%',
                            boxShadow: '0 18px 40px rgba(15,23,42,0.25)',
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                            <h3 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>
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
                                style={{
                                    border: 'none',
                                    background: 'transparent',
                                    cursor: modifyLoading ? 'not-allowed' : 'pointer',
                                }}
                            >
                                <X style={{ width: 18, height: 18, color: '#6b7280' }} />
                            </button>
                        </div>
                        <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 16px 0' }}>
                            Choose what you’d like to change for this job.
                        </p>

                        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                            <button
                                type="button"
                                onClick={() => setModifyMode('date')}
                                style={{
                                    flex: 1,
                                    padding: '8px 10px',
                                    borderRadius: 999,
                                    border: modifyMode === 'date' ? '1px solid #2563eb' : '1px solid #e5e7eb',
                                    background: modifyMode === 'date' ? '#eff6ff' : '#f9fafb',
                                    fontSize: 13,
                                    fontWeight: 500,
                                    color: modifyMode === 'date' ? '#1d4ed8' : '#475569',
                                    cursor: 'pointer',
                                }}
                            >
                                Change close date
                            </button>
                            <button
                                type="button"
                                onClick={() => setModifyMode('limit')}
                                style={{
                                    flex: 1,
                                    padding: '8px 10px',
                                    borderRadius: 999,
                                    border: modifyMode === 'limit' ? '1px solid #2563eb' : '1px solid #e5e7eb',
                                    background: modifyMode === 'limit' ? '#eff6ff' : '#f9fafb',
                                    fontSize: 13,
                                    fontWeight: 500,
                                    color: modifyMode === 'limit' ? '#1d4ed8' : '#475569',
                                    cursor: 'pointer',
                                }}
                            >
                                Increase intake limit
                            </button>
                        </div>

                        {modifyMode === 'date' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                <label style={{ fontSize: 13, color: '#475569' }}>
                                    New Application Close Date
                                </label>
                                <input
                                    type="date"
                                    value={newCloseDate}
                                    onChange={(e) => setNewCloseDate(e.target.value)}
                                    style={{
                                        padding: '10px 14px',
                                        borderRadius: 8,
                                        border: '1px solid #e2e8f0',
                                        fontSize: 14,
                                    }}
                                />
                                <button
                                    type="button"
                                    disabled={modifyLoading}
                                    onClick={handleSubmitModifyDate}
                                    style={{
                                        marginTop: 4,
                                        padding: '10px 16px',
                                        borderRadius: 8,
                                        border: 'none',
                                        background: modifyLoading ? '#93c5fd' : 'linear-gradient(to bottom right, #2563eb, #1d4ed8)',
                                        color: '#ffffff',
                                        fontWeight: 600,
                                        fontSize: 14,
                                        cursor: modifyLoading ? 'not-allowed' : 'pointer',
                                    }}
                                >
                                    {modifyLoading ? 'Updating…' : 'Save Date'}
                                </button>
                            </div>
                        )}

                        {modifyMode === 'limit' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                <label style={{ fontSize: 13, color: '#475569' }}>
                                    New applicant intake limit
                                </label>
                                <input
                                    type="number"
                                    min={50}
                                    step={50}
                                    value={newApplicantLimit}
                                    onChange={(e) => setNewApplicantLimit(parseInt(e.target.value, 10) || 50)}
                                    style={{
                                        padding: '10px 14px',
                                        borderRadius: 8,
                                        border: '1px solid #e2e8f0',
                                        fontSize: 14,
                                    }}
                                />
                                <small style={{ fontSize: 12, color: '#94a3b8' }}>
                                    50 applicants use 1 job credit. You will only be charged for the additional capacity.
                                </small>
                                <button
                                    type="button"
                                    disabled={modifyLoading}
                                    onClick={handleSubmitModifyLimit}
                                    style={{
                                        marginTop: 4,
                                        padding: '10px 16px',
                                        borderRadius: 8,
                                        border: 'none',
                                        background: modifyLoading ? '#93c5fd' : 'linear-gradient(to bottom right, #2563eb, #1d4ed8)',
                                        color: '#ffffff',
                                        fontWeight: 600,
                                        fontSize: 14,
                                        cursor: modifyLoading ? 'not-allowed' : 'pointer',
                                    }}
                                >
                                    {modifyLoading ? 'Updating…' : 'Save Limit'}
                                </button>
                            </div>
                        )}

                        {modifyError && (
                            <p style={{ marginTop: 12, fontSize: 12, color: '#dc2626' }}>{modifyError}</p>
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
