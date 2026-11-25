import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    Briefcase, Users, CheckCircle, X, Clock, UserCheck, LogOut,
    ChevronDown, Mail, FileText, Download, Calendar, Menu, UserCircle, RefreshCw, Cloud
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { authenticatedFetch, clearAuthAndRedirect, refreshAccessToken } from '../utils/auth';
import { API_ENDPOINTS, API_BASE_URL, getStorageUrl, fetchPresignedStorageUrl } from '../config/api';
import { CandidateName } from './CandidateProfileModal';
import { BulkAddCandidatesModal } from './BulkAddCandidatesModal';

interface Job {
    job_id: string;
    role: string;
    location: string;
    company: {
        name: string;
        email: string;
    };
    jobStatus?: 'open' | 'ongoing';
}

interface Applicant {
    _id: string;
    job_id: string;
    name: string;
    email: string;
    status: string;
    applied_at: string;
    resume_url?: string;
    additional_details?: string;
    ongoing_rounds?: any[];
    previous_rounds?: any[];
    profile?: {
        name: string;
        resume_url: string;
        parsed_resume_data?: any;
        additional_details?: string;
    };
}

export function ManageJobs() {
    const navigate = useNavigate();
    const [ongoingJobs, setOngoingJobs] = useState<Job[]>([]);
    const [selectedJobId, setSelectedJobId] = useState<string>('');
    const [applicants, setApplicants] = useState<Applicant[]>([]);
    const [loading, setLoading] = useState(true);
    const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [userData, setUserData] = useState<any>(null);
    const [activeTab, setActiveTab] = useState<'pending' | 'decision_review' | 'ongoing' | 'conduct_rounds' | 'selected' | 'invitation_sent' | 'offer_sent' | 'offer_accepted'>('pending');
    
    // Schedule Interview form state
    const [teams, setTeams] = useState<any[]>([]);
    const [showScheduleForm, setShowScheduleForm] = useState<string | null>(null);
    const [scheduleFormError, setScheduleFormError] = useState<string | null>(null);
    const [selectedRound, setSelectedRound] = useState<string>('');
    const [selectedTeam, setSelectedTeam] = useState<string>('');
    const [selectedLocationType, setSelectedLocationType] = useState<string>('');
    const [isAIInterview, setIsAIInterview] = useState<boolean>(false);
    const [aiSettings, setAiSettings] = useState({
        num_questions: 6,
        difficulty: 'medium',
        interview_type: 'mixed',
        duration_minutes: 20,
        focus_areas: '',
    });
    
    // Offer form state
    const [showOfferForm, setShowOfferForm] = useState<string | null>(null);
    const [offerStartDate, setOfferStartDate] = useState<string>('');
    const [offerEndDate, setOfferEndDate] = useState<string>('');
    const [offerDuration, setOfferDuration] = useState<string>('');
    const [offerCtc, setOfferCtc] = useState<string>('');
    const [offerCurrency, setOfferCurrency] = useState<'INR' | 'USD'>('INR');
    const [offerPayFrequency, setOfferPayFrequency] = useState<string>('monthly');
    const [offerBenefits, setOfferBenefits] = useState<string>('');
    const [sendingOffer, setSendingOffer] = useState(false);
    
    // Expandable details state
    const [expandedDetails, setExpandedDetails] = useState<Set<string>>(new Set());
    const [expandedRounds, setExpandedRounds] = useState<Set<string>>(new Set());

    // Review request state
    const [showReviewModal, setShowReviewModal] = useState<string | null>(null);
    const [reviewEmail, setReviewEmail] = useState('');
    const [sendingReview, setSendingReview] = useState(false);
    const [selectedApplicant, setSelectedApplicant] = useState<Applicant | null>(null);

    // AI Interview transcript state
    const [showTranscriptModal, setShowTranscriptModal] = useState(false);
    const [selectedTranscript, setSelectedTranscript] = useState<any>(null);
    const [presignedVideoUrl, setPresignedVideoUrl] = useState<string | null>(null);
    const [loadingPresignedVideo, setLoadingPresignedVideo] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [menuHovered, setMenuHovered] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [showBulkAdd, setShowBulkAdd] = useState(false);
    const [sfPushing, setSfPushing] = useState(false);
    const [sfPushResult, setSfPushResult] = useState<{ jobId: string; alreadyPushed: boolean; message: string } | null>(null);
    const [sfPushError, setSfPushError] = useState<string | null>(null);
    
    // Make setters globally accessible to bypass closure issues
    (window as any).openTranscriptModal = (data: any) => {
        setSelectedTranscript(data);
        setShowTranscriptModal(true);
    };

    // Round options for interview scheduling
    const roundOptions = [
        'Initial Screening Round',
        'Technical Round 1',
        'Technical Round 2',
        'Managerial Round',
        'Final Technical Round',
        'Discussion Round',
        'Negotiation / Offer Round'
    ];

    // When round changes to non–Initial Screening, clear AI interview so Team/Location dropdowns show
    useEffect(() => {
        if (selectedRound && selectedRound !== 'Initial Screening Round') {
            setIsAIInterview(false);
        }
    }, [selectedRound]);

    // Fetch presigned URL for S3 video when transcript modal shows video
    useEffect(() => {
        if (!showTranscriptModal || !selectedTranscript) {
            setPresignedVideoUrl(null);
            setLoadingPresignedVideo(false);
            return;
        }
        const raw = selectedTranscript.face_eye_metrics?.annotated_video_url || selectedTranscript.camera_recording_path;
        if (!raw) {
            setPresignedVideoUrl(null);
            return;
        }
        setLoadingPresignedVideo(true);
        setPresignedVideoUrl(null);
        fetchPresignedStorageUrl(raw, () => localStorage.getItem('access_token'))
            .then((url) => { setPresignedVideoUrl(url); setLoadingPresignedVideo(false); })
            .catch(() => { setPresignedVideoUrl(getStorageUrl(raw)); setLoadingPresignedVideo(false); });
    }, [showTranscriptModal, selectedTranscript]);

    const submitReviewRequest = async () => {
        if (!selectedJobId || !selectedApplicant || !reviewEmail) return;
        setSendingReview(true);
        setMessage(null);
        try {
            const res = await authenticatedFetch(
                API_ENDPOINTS.CREATE_REVIEW_REQUEST,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        job_id: selectedJobId,
                        applicant_email: selectedApplicant.email,
                        applicant_name: selectedApplicant.name,
                        reviewer_email: reviewEmail,
                        resume_url: selectedApplicant.resume_url || selectedApplicant.profile?.resume_url,
                        additional_details: selectedApplicant.additional_details || selectedApplicant.profile?.additional_details || ''
                    })
                },
                navigate
            );
            if (res && res.ok) {
                setMessage({ type: 'success', text: 'Review request sent successfully! Updating status...' });
                // Close modal first
                setShowReviewModal(null);
                setReviewEmail('');
                setSelectedApplicant(null);
                // Then update status and refresh
                await handleStatusChange(selectedApplicant.email, 'decision_pending_review');
                // Refresh applicants to show updated status
                await fetchApplicants(selectedJobId);
            } else {
                const err = await res?.json();
                setMessage({ type: 'error', text: err?.detail || 'Failed to send review request' });
            }
        } catch (e) {
            console.error('Failed to send review request', e);
            setMessage({ type: 'error', text: 'Failed to send review request' });
        } finally {
            setSendingReview(false);
        }
    };

    const loadTranscript = async (feedbackId: string) => {
        try {
            console.log('Fetching transcript for feedback_id:', feedbackId);
            
            // Get auth token
            const token = localStorage.getItem('access_token');
            if (!token) {
                alert('Please log in again');
                navigate('/company-login');
                return;
            }
            
            const res = await fetch(
                `${API_BASE_URL}/api/interview-feedback/${feedbackId}`,
                {
                    method: 'GET',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                }
            );
            
            if (res && res.ok) {
                const data = await res.json();
                console.log('Transcript data received:', data);
                console.log('Transcript array:', data.transcript);
                console.log('Transcript length:', data.transcript?.length);
                setSelectedTranscript(data);
                setShowTranscriptModal(true);
            } else {
                console.error('Failed to fetch transcript, status:', res?.status);
                alert('Failed to load transcript');
            }
        } catch (err) {
            console.error('Failed to load transcript:', err);
            alert('Failed to load transcript: ' + (err as Error).message);
        }
    };

    useEffect(() => {
        // Check authentication
        const token = localStorage.getItem('access_token');
        const storedUserData = localStorage.getItem('user');

        if (!token) {
            navigate('/auth');
            return;
        }

        if (storedUserData) {
            const parsedUser = JSON.parse(storedUserData);
            if (parsedUser.user_type !== 'organization') {
                navigate('/organization-profile');
                return;
            }
            setUserData(parsedUser);
        }

        fetchOngoingJobs();
    }, [navigate]);

    const fetchOngoingJobs = async () => {
        try {
            const [openRes, ongoingRes] = await Promise.all([
                authenticatedFetch(API_ENDPOINTS.ORGANIZATION_JOBPOST, { method: 'GET' }, navigate),
                authenticatedFetch(API_ENDPOINTS.ORGANIZATION_JOBPOST_ONGOING, { method: 'GET' }, navigate)
            ]);

            const openJobs: Job[] = (openRes?.ok ? ((await openRes.json()).jobs || []) : []).map((j: Job) => ({ ...j, jobStatus: 'open' as const }));
            const ongoingJobsList: Job[] = (ongoingRes?.ok ? ((await ongoingRes.json()).jobs || []) : []).map((j: Job) => ({ ...j, jobStatus: 'ongoing' as const }));
            setOngoingJobs([...openJobs, ...ongoingJobsList]);
        } catch (err) {
            console.error('Failed to fetch jobs:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchApplicants = async (jobId: string) => {
        if (!jobId) {
            setApplicants([]);
            return;
        }

        setLoading(true);
        try {
            const res = await authenticatedFetch(
                API_ENDPOINTS.GET_JOB_APPLICANTS(jobId),
                { method: 'GET' },
                navigate
            );

            if (!res) {
                setLoading(false);
                return;
            }

            if (res.ok) {
                const result = await res.json();
                setApplicants(result.applicants || []);
            }
        } catch (err) {
            console.error('Failed to fetch applicants:', err);
            setMessage({ type: 'error', text: 'Error loading applicants' });
        } finally {
            setLoading(false);
        }
    };

    const handleJobSelect = (jobId: string) => {
        setSelectedJobId(jobId);
        setSfPushResult(null);
        setSfPushError(null);
        if (jobId) {
            fetchApplicants(jobId);
        }
    };

    const handleStatusChange = async (applicantEmail: string, newStatus: string) => {
        if (!selectedJobId) return;

        setUpdatingStatus(applicantEmail);
        setMessage(null);

        try {
            const res = await authenticatedFetch(
                API_ENDPOINTS.UPDATE_APPLICANT_STATUS(selectedJobId, applicantEmail),
                {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: newStatus })
                },
                navigate
            );

            if (!res) {
                setUpdatingStatus(null);
                return;
            }

            if (res.ok) {
                setMessage({ type: 'success', text: 'Status updated successfully!' });
                // Refresh applicants; stay on current tab (no tab switch)
                await fetchApplicants(selectedJobId);
            } else {
                const error = await res.json();
                setMessage({ type: 'error', text: error.detail || 'Failed to update status' });
            }
        } catch (err) {
            console.error('Failed to update status:', err);
            setMessage({ type: 'error', text: 'Error updating status' });
        } finally {
            setUpdatingStatus(null);
        }
    };

    const handleSendOffer = async (applicant: Applicant) => {
        if (!selectedJobId) return;
        
        setSendingOffer(true);
        setMessage(null);
        
        try {
            const payload = {
                applicantEmail: applicant.email,
                applicantName: applicant.name,
                orgEmail: userData?.email || '',
                orgName: userData?.name || '',
                job_id: selectedJobId,
                start_date: offerStartDate,
                end_date: offerEndDate || null,
                duration: offerDuration,
                annual_ctc: offerCtc,
                currency: offerCurrency,
                pay_frequency: offerPayFrequency,
                benefits: offerBenefits,
            };

            const res = await authenticatedFetch(
                API_ENDPOINTS.SEND_OFFER_LETTER_AUTO,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                },
                navigate
            );

            if (res === null) {
                setSendingOffer(false);
                return;
            }

            if (res.status === 401) {
                const newToken = await refreshAccessToken();
                if (!newToken) {
                    clearAuthAndRedirect(navigate);
                    setSendingOffer(false);
                    return;
                }
                const retryRes = await authenticatedFetch(
                    API_ENDPOINTS.SEND_OFFER_LETTER_AUTO,
                    {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload),
                    },
                    navigate
                );
                if (retryRes?.ok) {
                    setMessage({ type: 'success', text: 'Offer letter sent successfully!' });
                    setShowOfferForm(null);
                    await fetchApplicants(selectedJobId);
                } else {
                    const error = await retryRes?.json();
                    setMessage({ type: 'error', text: error?.detail || 'Failed to send offer letter' });
                }
            } else if (res.ok) {
                setMessage({ type: 'success', text: 'Offer letter sent successfully!' });
                setShowOfferForm(null);
                await fetchApplicants(selectedJobId);
            } else {
                const error = await res.json();
                setMessage({ type: 'error', text: error.detail || 'Failed to send offer letter' });
            }
        } catch (err) {
            console.error('Failed to send offer:', err);
            setMessage({ type: 'error', text: 'Error sending offer letter' });
        } finally {
            setSendingOffer(false);
        }
    };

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
        navigate("/auth");
    };

    // Refresh jobs list and applicants for current job; keep dropdown and tab unchanged
    const handleRefresh = async () => {
        setRefreshing(true);
        setMessage(null);
        try {
            await fetchOngoingJobs();
            if (selectedJobId) {
                await fetchApplicants(selectedJobId);
            }
        } catch (err) {
            console.error('Refresh failed:', err);
            setMessage({ type: 'error', text: 'Failed to refresh data' });
        } finally {
            setRefreshing(false);
        }
    };

    const handlePushToSalesforce = async (jobId: string) => {
        setSfPushing(true);
        setSfPushError(null);
        setSfPushResult(null);
        try {
            const res = await authenticatedFetch(
                API_ENDPOINTS.SALESFORCE_PUSH_JOB(jobId),
                { method: 'POST' },
                navigate
            );
            if (!res) return;
            const data = await res.json();
            if (!res.ok) {
                setSfPushError(data?.detail || 'Failed to push to Salesforce');
                return;
            }
            setSfPushResult({
                jobId,
                alreadyPushed: !!data.already_pushed,
                message: data.already_pushed ? 'Data already pushed to Salesforce' : 'Job data pushed to Salesforce!',
            });
        } catch (err) {
            console.error('Salesforce push error:', err);
            setSfPushError('Error pushing to Salesforce. Please try again.');
        } finally {
            setSfPushing(false);
        }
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

    // Fetch teams for schedule interview
    const fetchTeams = async () => {
        try {
            const res = await authenticatedFetch(
                API_ENDPOINTS.ORGANIZATION_TEAMS,
                { method: 'GET' },
                navigate
            );

            if (!res) return;

            if (res.ok) {
                const result = await res.json();
                setTeams(result.teams || []);
            }
        } catch (err) {
            console.error('Failed to fetch teams:', err);
        }
    };

    // Handle schedule interview submit
    const handleScheduleSubmit = async (email: string) => {
        const applicant = conductRounds.find(a => a.email === email);
        
        if (!applicant) {
            console.error('Applicant not found');
            return;
        }
        
        // Validation: skip location type check for AI interviews
        if (!isAIInterview && !selectedLocationType) {
            setMessage({ type: 'error', text: 'Please select interview location type (Online or Offline)' });
            return;
        }
        
        const scheduleData = {
            applicantName: applicant.name,
            applicantEmail: email,
            round: selectedRound,
            team: selectedTeam,
            orgName: userData?.name,
            orgEmail: userData?.email,
            job_id: selectedJobId,
            location_type: isAIInterview ? 'ai_online' : selectedLocationType,
            is_ai_interview: isAIInterview,
            ...(isAIInterview ? { ai_interview_settings: aiSettings } : {})
        };
        
        console.log('Schedule Interview Details:', scheduleData);
        
        try {
            // Call backend to send interview form email
            const res = await authenticatedFetch(
                `${API_BASE_URL}/api/send-interview-form`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(scheduleData)
                },
                navigate
            );
            
            if (res && res.ok) {
                const result = await res.json();
                console.log('✅ Interview form email sent:', result);
                setScheduleFormError(null);
                setMessage({ type: 'success', text: 'Interview scheduling form has been sent to the applicant!' });
                
                // Close form and reset
                setShowScheduleForm(null);
                setSelectedRound('');
                setSelectedTeam('');
                setSelectedLocationType('');
                setIsAIInterview(false);
                
                // Refresh applicants; stay on current tab
                if (selectedJobId) {
                    await fetchApplicants(selectedJobId);
                }
            } else {
                const errorData = await res?.json().catch(() => ({}));
                const errorText = errorData?.detail || 'Failed to send interview form. Please try again.';
                setScheduleFormError(errorText);
                setMessage({ type: 'error', text: errorText });
            }
        } catch (error: any) {
            console.error('Error sending interview form:', error);
            const errorText = 'Error sending interview form. Please try again.';
            setScheduleFormError(errorText);
            setMessage({ type: 'error', text: errorText });
        }
    };

    // Categorize applicants into panels
    const decisionPending = applicants.filter(app => 
        app.status === 'applied' || app.status === 'decision_pending' || !app.status
    );
    const decisionReview = applicants.filter(app =>
        app.status === 'decision_pending_review'
    );
    const invitationSent = applicants.filter(app => 
        app.status === 'invitation_sent'
    );
    const ongoingRounds = applicants.filter(app => 
        app.status === 'processing'
    );
    const conductRounds = applicants.filter(app => 
        app.status === 'selected_for_interview'
    );
    const selected = applicants.filter(app => app.status === 'selected');
    const offerSent = applicants.filter(app => app.status === 'offer_sent');
    const offerAccepted = applicants.filter(app => app.status === 'offer_accepted');

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'selected': return 'bg-green-100 text-green-700';
            case 'selected_for_interview': return 'bg-blue-100 text-blue-700';
            case 'rejected': return 'bg-red-100 text-red-700';
            case 'decision_pending': return 'bg-yellow-100 text-yellow-700';
            case 'decision_pending_review': return 'bg-yellow-100 text-yellow-700';
            case 'invitation_sent': return 'bg-orange-100 text-orange-700';
            case 'processing': return 'bg-blue-100 text-blue-700';
            case 'offer_sent': return 'bg-orange-100 text-orange-700';
            case 'offer_accepted': return 'bg-green-100 text-green-700';
            default: return 'bg-slate-100 text-slate-700';
        }
    };

    if (loading && ongoingJobs.length === 0) {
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
                        Loading...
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
                                <FileText style={{ width: 22, height: 22, color: '#ffffff' }} />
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
                                    Manage Jobs
                                </h1>
                            </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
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
                            : <X style={{ width: 16, height: 16, flexShrink: 0 }} />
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

            {/* Content: left fixed sidebar + main */}
            <div className="mj-layout" style={{ maxWidth: 1360, margin: '0 auto', padding: '24px 32px 40px', display: 'flex', gap: 24, alignItems: 'flex-start' }}>
                {/* Left sidebar - sticky, dropdown + status nav top to bottom */}
                <aside className="mj-sidebar" style={{
                    width: '280px',
                    flexShrink: 0,
                    position: 'sticky',
                    top: '24px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                    background: '#ffffff',
                    borderRadius: '12px',
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)',
                    border: '1px solid #e2e8f0',
                    padding: '20px',
                    alignSelf: 'flex-start'
                }}>
                    <label style={{ display: 'block', fontSize: '14px', fontWeight: '600', color: '#475569', marginBottom: '8px' }}>
                        <Briefcase style={{ width: '16px', height: '16px', display: 'inline', marginRight: '8px', verticalAlign: 'text-bottom', color: '#2563eb' }} />
                        Select Ongoing Job
                    </label>
                    <div style={{ position: 'relative' }}>
                        <select
                            value={selectedJobId}
                            onChange={(e) => handleJobSelect(e.target.value)}
                            style={{
                                width: '100%',
                                padding: '12px 40px 12px 16px',
                                border: '1px solid #cbd5e1',
                                borderRadius: '10px',
                                fontSize: '14px',
                                fontWeight: '500',
                                outline: 'none',
                                transition: 'all 0.15s ease',
                                background: '#ffffff',
                                appearance: 'none',
                                cursor: 'pointer',
                                color: selectedJobId ? '#1e293b' : '#94a3b8'
                            }}
                            onFocus={(e) => {
                                e.currentTarget.style.borderColor = '#2563eb';
                                e.currentTarget.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)';
                            }}
                            onBlur={(e) => {
                                e.currentTarget.style.borderColor = '#cbd5e1';
                                e.currentTarget.style.boxShadow = 'none';
                            }}
                        >
                            <option value="">-- Select a job to manage --</option>
                            {ongoingJobs.map((job) => (
                                <option key={job.job_id} value={job.job_id}>
                                    {job.role} - {job.location} [{job.jobStatus === 'open' ? 'Open' : 'Ongoing'}]
                                </option>
                            ))}
                        </select>
                        <ChevronDown style={{
                            position: 'absolute',
                            right: '12px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            width: '20px',
                            height: '20px',
                            color: '#64748b',
                            pointerEvents: 'none'
                        }} />
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowBulkAdd(true)}
                        disabled={!selectedJobId}
                        title={selectedJobId ? 'Add resumes you received from LinkedIn, Naukri, referrals…' : 'Select a job first'}
                        style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                            padding: '10px 16px', borderRadius: '8px', fontSize: '13px', fontWeight: 600,
                            color: '#ffffff', background: selectedJobId ? '#2563eb' : '#93c5fd', border: 'none',
                            cursor: selectedJobId ? 'pointer' : 'not-allowed', marginBottom: '8px'
                        }}
                    >
                        + Add Candidates
                    </button>
                    <button
                        type="button"
                        onClick={handleRefresh}
                        disabled={refreshing}
                        title="Refresh job list and applicants"
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            padding: '10px 16px',
                            borderRadius: '8px',
                            fontSize: '13px',
                            fontWeight: '500',
                            color: '#334155',
                            background: '#f1f5f9',
                            border: '1px solid #e2e8f0',
                            cursor: refreshing ? 'wait' : 'pointer',
                            transition: 'all 0.15s ease'
                        }}
                        onMouseEnter={(e) => {
                            if (!refreshing) e.currentTarget.style.background = '#e2e8f0';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.background = '#f1f5f9';
                        }}
                    >
                        <RefreshCw style={{ width: '16px', height: '16px', animation: refreshing ? 'spin 1s linear infinite' : undefined }} />
                        Refresh
                    </button>
                    {/* Push to Salesforce button (UI removed as requested) */}
                    {ongoingJobs.length === 0 && (
                        <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0 0', fontStyle: 'italic' }}>
                            No jobs available. Post a job from Organization Job Post to get started.
                        </p>
                    )}
                    {selectedJobId && (
                        <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid #e2e8f0', paddingTop: '16px', marginTop: '4px' }}>
                            {[
                                { tab: 'pending' as const, label: 'Decision Pending', count: decisionPending.length, Icon: Clock, activeBg: 'linear-gradient(to bottom, #fef9c3, #fef08a)', activeColor: '#a16207', activeBorder: '#eab308' },
                                { tab: 'decision_review' as const, label: 'Decision Review', count: decisionReview.length, Icon: Clock, activeBg: 'linear-gradient(to bottom, #fef3c7, #fde68a)', activeColor: '#b45309', activeBorder: '#facc15' },
                                { tab: 'conduct_rounds' as const, label: 'Conduct Rounds', count: conductRounds.length, Icon: UserCheck, activeBg: 'linear-gradient(to bottom, #f3e8ff, #e9d5ff)', activeColor: '#7e22ce', activeBorder: '#a855f7' },
                                { tab: 'invitation_sent' as const, label: 'Invitation Sent', count: invitationSent.length, Icon: Calendar, activeBg: 'linear-gradient(to bottom, #fed7aa, #fdba74)', activeColor: '#c2410c', activeBorder: '#f97316' },
                                { tab: 'ongoing' as const, label: 'Ongoing Rounds', count: ongoingRounds.length, Icon: UserCheck, activeBg: 'linear-gradient(to bottom, #dbeafe, #bfdbfe)', activeColor: '#1e40af', activeBorder: '#3b82f6' },
                                { tab: 'selected' as const, label: 'Selected', count: selected.length, Icon: CheckCircle, activeBg: 'linear-gradient(to bottom, #dcfce7, #bbf7d0)', activeColor: '#15803d', activeBorder: '#22c55e' },
                                { tab: 'offer_sent' as const, label: 'Offer Sent', count: offerSent.length, Icon: Mail, activeBg: 'linear-gradient(to bottom, #fed7aa, #fdba74)', activeColor: '#c2410c', activeBorder: '#f97316' },
                                { tab: 'offer_accepted' as const, label: 'Offer Accepted', count: offerAccepted.length, Icon: CheckCircle, activeBg: 'linear-gradient(to bottom, #dcfce7, #bbf7d0)', activeColor: '#15803d', activeBorder: '#22c55e' }
                            ].map(({ tab, label, count, Icon, activeBg, activeColor, activeBorder }) => {
                                const isActive = activeTab === tab;
                                return (
                                    <button
                                        key={tab}
                                        type="button"
                                        onClick={() => setActiveTab(tab)}
                                        style={{
                                            width: '100%',
                                            padding: '12px 14px',
                                            fontSize: '13px',
                                            fontWeight: '600',
                                            transition: 'all 0.15s ease',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '10px',
                                            border: 'none',
                                            borderLeft: isActive ? `4px solid ${activeBorder}` : '4px solid transparent',
                                            background: isActive ? activeBg : 'transparent',
                                            color: isActive ? activeColor : '#64748b',
                                            cursor: 'pointer',
                                            borderRadius: '8px',
                                            textAlign: 'left'
                                        }}
                                        onMouseEnter={(e) => {
                                            if (!isActive) {
                                                e.currentTarget.style.background = '#f8fafc';
                                                e.currentTarget.style.color = '#475569';
                                            }
                                        }}
                                        onMouseLeave={(e) => {
                                            if (!isActive) {
                                                e.currentTarget.style.background = 'transparent';
                                                e.currentTarget.style.color = '#64748b';
                                            }
                                        }}
                                    >
                                        <Icon style={{ width: '16px', height: '16px', flexShrink: 0 }} />
                                        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label} ({count})</span>
                                    </button>
                                );
                            })}
                        </nav>
                    )}
                </aside>

                {/* Main content */}
                <main style={{ flex: 1, minWidth: 0 }}>
                {selectedJobId ? (
                    <div style={{
                        background: '#ffffff',
                        borderRadius: '12px',
                        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)',
                        border: '1px solid #e2e8f0',
                        overflow: 'hidden'
                    }}>
                            <div style={{ padding: '24px' }}>
                                {activeTab === 'pending' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '600px', overflowY: 'auto' }}>
                                        {decisionPending.length === 0 ? (
                                            <div style={{ 
                                                textAlign: 'center', 
                                                padding: '40px 20px',
                                                background: 'linear-gradient(to bottom right, #fef9c3, #fef08a)',
                                                borderRadius: '12px',
                                                border: '1px solid #fde047'
                                            }}>
                                                <Clock style={{ width: '48px', height: '48px', color: '#a16207', margin: '0 auto 12px' }} />
                                                <p style={{ color: '#713f12', fontSize: '14px', fontWeight: '500', margin: 0 }}>No applicants pending decision</p>
                                            </div>
                                        ) : (
                                            decisionPending.map((applicant) => {
                                                const showDetails = expandedDetails.has(applicant.email);
                                                const showRounds = expandedRounds.has(applicant.email);
                                                return (
                                                    <div key={applicant._id} style={{ 
                                                        background: 'linear-gradient(135deg, #fefce8 0%, #fef9c3 100%)', 
                                                        border: '1px solid #fde047', 
                                                        borderRadius: '12px', 
                                                        padding: '16px',
                                                        boxShadow: '0 2px 10px rgba(234, 179, 8, 0.15)',
                                                        transition: 'all 0.15s ease',
                                                        transform: 'translateY(0)'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.currentTarget.style.transform = 'translateY(-2px)';
                                                        e.currentTarget.style.boxShadow = '0 6px 16px rgba(234, 179, 8, 0.25)';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.currentTarget.style.transform = 'translateY(0)';
                                                        e.currentTarget.style.boxShadow = '0 2px 10px rgba(234, 179, 8, 0.15)';
                                                    }}>
                                                        {/* Name/Email on Left, Buttons on Right - SAME LINE */}
                                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '12px' , flexWrap: 'wrap' }}>
                                                            <div style={{ flex: 1, minWidth: '160px' }}>
                                                                <h3 style={{ fontWeight: '600', color: '#854d0e', fontSize: '15px', margin: '0 0 4px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><CandidateName jobId={applicant.job_id || selectedJobId} email={applicant.email} name={applicant.name} source={(applicant as any).source} /></h3>
                                                                <p style={{ fontSize: '12px', color: '#a16207', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{applicant.email}</p>
                                                            </div>
                                                            
                                                            {/* Buttons on Right */}
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                                                                <button
                                                                    onClick={() => {
                                                                        const newSet = new Set(expandedDetails);
                                                                        if (newSet.has(applicant.email)) {
                                                                            newSet.delete(applicant.email);
                                                                        } else {
                                                                            newSet.add(applicant.email);
                                                                        }
                                                                        setExpandedDetails(newSet);
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '11px',
                                                                        color: '#2563eb',
                                                                        background: showDetails ? '#dbeafe' : '#eff6ff',
                                                                        border: `1px solid ${showDetails ? '#93c5fd' : '#bfdbfe'}`,
                                                                        borderRadius: '6px',
                                                                        cursor: 'pointer',
                                                                        fontWeight: '500',
                                                                        transition: 'all 0.15s ease',
                                                                        whiteSpace: 'nowrap'
                                                                    }}
                                                                    onMouseEnter={(e) => e.currentTarget.style.background = '#bfdbfe'}
                                                                    onMouseLeave={(e) => e.currentTarget.style.background = showDetails ? '#dbeafe' : '#eff6ff'}
                                                                >
                                                                    {showDetails ? '▼' : '▶'} Details
                                                                </button>
                                                                
                                                                {/* Status Dropdown - Small */}
                                                                <div style={{ position: 'relative', minWidth: '200px' }}>
                                                                    <select
                                                                        value={applicant.status || 'decision_pending'}
                                                                        onChange={(e) => {
                                                                            const value = e.target.value;
                                                                            if (value === 'ask_for_review') {
                                                                                setSelectedApplicant(applicant);
                                                                                setShowReviewModal(applicant.email);
                                                                                return;
                                                                            }
                                                                            handleStatusChange(applicant.email, value);
                                                                        }}
                                                                        disabled={updatingStatus === applicant.email}
                                                                        style={{
                                                                            width: '100%',
                                                                            padding: '6px 12px',
                                                                            fontSize: '11px',
                                                                            border: '1px solid #cbd5e1',
                                                                            borderRadius: '6px',
                                                                            background: '#ffffff',
                                                                            color: '#1e293b',
                                                                            fontWeight: '500',
                                                                            cursor: updatingStatus === applicant.email ? 'not-allowed' : 'pointer',
                                                                            opacity: updatingStatus === applicant.email ? 0.5 : 1,
                                                                            outline: 'none',
                                                                            transition: 'all 0.15s ease',
                                                                            appearance: 'none',
                                                                            paddingRight: '32px',
                                                                            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08)'
                                                                        }}
                                                                        onFocus={(e) => {
                                                                            e.currentTarget.style.borderColor = '#2563eb';
                                                                            e.currentTarget.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)';
                                                                        }}
                                                                        onBlur={(e) => {
                                                                            e.currentTarget.style.borderColor = '#cbd5e1';
                                                                            e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08)';
                                                                        }}
                                                                    >
                                                                        <option value="decision_pending">⏳ Pending</option>
                                                                        <option value="ask_for_review">📧 Ask for review</option>
                                                                        <option value="selected_for_interview">✅ Interview</option>
                                                                        <option value="selected">🎯 Selected</option>
                                                                        <option value="rejected">❌ Rejected</option>
                                                                    </select>
                                                                    <ChevronDown style={{ 
                                                                        position: 'absolute', 
                                                                        right: '10px', 
                                                                        top: '50%', 
                                                                        transform: 'translateY(-50%)',
                                                                        width: '14px', 
                                                                        height: '14px', 
                                                                        color: '#94a3b8', 
                                                                        pointerEvents: 'none' 
                                                                    }} />
                                                                    {updatingStatus === applicant.email && (
                                                                        <div style={{ 
                                                                            position: 'absolute',
                                                                            right: '36px',
                                                                            top: '50%',
                                                                            transform: 'translateY(-50%)',
                                                                            width: '12px', 
                                                                            height: '12px', 
                                                                            border: '2px solid #2563eb', 
                                                                            borderTop: '2px solid transparent', 
                                                                            borderRadius: '50%', 
                                                                            animation: 'spin 1s linear infinite'
                                                                        }}></div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        
                                                        {showDetails && (
                                                            <div style={{
                                                                marginTop: '12px',
                                                                padding: '14px',
                                                                background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)',
                                                                borderRadius: '10px',
                                                                border: '1px solid #e2e8f0',
                                                                fontSize: '11px'
                                                            }}>
                                                                {(applicant.resume_url || applicant.profile?.resume_url) && (
                                                                    <div style={{ marginBottom: '12px', padding: '10px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                                        <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                            <span style={{ fontWeight: '600', color: '#475569' }}>📄 Resume:</span>
                                                                            <a 
                                                                                href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')} 
                                                                                target="_blank" 
                                                                                rel="noopener noreferrer" 
                                                                                style={{
                                                                                    color: '#2563eb',
                                                                                    textDecoration: 'none',
                                                                                    fontWeight: '500',
                                                                                    transition: 'all 0.15s ease'
                                                                                }}
                                                                                onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                                                                onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                                                            >
                                                                                View Resume →
                                                                            </a>
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {(applicant.additional_details || applicant.profile?.additional_details) && (
                                                                    <div style={{
                                                                        marginBottom: '12px',
                                                                        padding: '14px',
                                                                        background: 'linear-gradient(to bottom right, #f0f9ff, #e0f2fe)',
                                                                        borderRadius: '8px',
                                                                        border: '1px solid #bae6fd',
                                                                        maxHeight: '350px',
                                                                        overflowY: 'auto'
                                                                    }}>
                                                                        <div style={{ fontSize: '11px', lineHeight: '1.8', color: '#475569' }}>
                                                                            {(() => {
                                                                                const details = applicant.additional_details || applicant.profile?.additional_details || '';
                                                                                const lines = details.split('\n').filter((l: string) => l.trim());
                                                                                return lines.map((line: string, idx: number) => {
                                                                                    const trimmed = line.trim();
                                                                                    
                                                                                    // Main section headers (no colon, all caps or title case without value)
                                                                                    if (!trimmed.includes(':') || trimmed.match(/^[A-Z][a-z\s]+$/)) {
                                                                                        return (
                                                                                            <p key={idx} style={{
                                                                                                fontWeight: '700',
                                                                                                color: '#1e40af',
                                                                                                fontSize: '12px',
                                                                                                margin: idx === 0 ? '0 0 12px 0' : '16px 0 12px 0',
                                                                                                textTransform: 'uppercase',
                                                                                                letterSpacing: '0.5px'
                                                                                            }}>
                                                                                                {trimmed}
                                                                                            </p>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    // Key-value pairs
                                                                                    const colonIndex = trimmed.indexOf(':');
                                                                                    if (colonIndex > 0) {
                                                                                        const key = trimmed.substring(0, colonIndex).trim();
                                                                                        const value = trimmed.substring(colonIndex + 1).trim();
                                                                                        
                                                                                        return (
                                                                                            <div key={idx} style={{ marginBottom: '8px', paddingLeft: '0' }}>
                                                                                                <p style={{ margin: 0 }}>
                                                                                                    <span style={{ 
                                                                                                        fontWeight: '600', 
                                                                                                        color: '#0c4a6e',
                                                                                                        fontSize: '11px'
                                                                                                    }}>
                                                                                                        {key}:
                                                                                                    </span>
                                                                                                    <span style={{ 
                                                                                                        color: '#475569',
                                                                                                        fontSize: '11px',
                                                                                                        marginLeft: '6px'
                                                                                                    }}>
                                                                                                        {value}
                                                                                                    </span>
                                                                                                </p>
                                                                                            </div>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    // Regular text
                                                                                    return (
                                                                                        <p key={idx} style={{ 
                                                                                            margin: '6px 0', 
                                                                                            color: '#64748b',
                                                                                            fontSize: '11px'
                                                                                        }}>
                                                                                            {trimmed}
                                                                                        </p>
                                                                                    );
                                                                                });
                                                                            })()}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {applicant.applied_at && (
                                                                    <div style={{ padding: '8px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                                        <p style={{ margin: 0, color: '#64748b', fontSize: '10px' }}>
                                                                            <span style={{ fontWeight: '600' }}>📅 Applied:</span> {formatDate(applicant.applied_at)}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                        
                                                        {showRounds && applicant.previous_rounds && applicant.previous_rounds.length > 0 && (
                                                            <div style={{
                                                                marginTop: '12px',
                                                                padding: '12px',
                                                                background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)',
                                                                borderRadius: '10px',
                                                                border: '1px solid #e2e8f0'
                                                            }}>
                                                                <p style={{ fontSize: '11px', fontWeight: '600', color: '#475569', margin: '0 0 10px 0' }}>📜 Previous Rounds:</p>
                                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                                    {applicant.previous_rounds.map((round: any, idx: number) => (
                                                                        <div key={idx} style={{
                                                                            fontSize: '10px',
                                                                            background: '#ffffff',
                                                                            padding: '10px',
                                                                            borderRadius: '8px',
                                                                            border: '1px solid #e2e8f0',
                                                                            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)'
                                                                        }}>
                                                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                                                                                <p style={{ margin: 0, color: '#1e293b' }}>
                                                                                    <span style={{ fontWeight: '600', color: '#2563eb' }}>Round:</span> {round.round}
                                                                                </p>
                                                                                {round.type === 'ai_interview' && (
                                                                                    <span style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', padding: '2px 6px', borderRadius: '4px', fontSize: '9px', fontWeight: '700' }}>🤖 AI</span>
                                                                                )}
                                                                            </div>
                                                                            {round.type === 'ai_interview' ? (
                                                                                <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                                                    <button
                                                                                        onClick={async () => {
                                                                                            if (!round.feedback_id) return;
                                                                                            try {
                                                                                                const token = localStorage.getItem('access_token');
                                                                                                if (!token) return;
                                                                                                const res = await fetch(`${API_BASE_URL}/api/interview-feedback/${round.feedback_id}`, { method: 'GET', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } });
                                                                                                if (res?.ok) { const data = await res.json(); (window as any).openTranscriptModal(data); } else { alert('Failed to load transcript.'); }
                                                                                            } catch { alert('Error loading transcript.'); }
                                                                                        }}
                                                                                        style={{ padding: '6px 10px', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '6px', fontSize: '10px', fontWeight: '600', cursor: 'pointer' }}
                                                                                    >📝 View Transcript</button>
                                                                                    {round.recording_path && (
                                                                                        <a href={getStorageUrl(round.recording_path)} target="_blank" rel="noopener noreferrer" style={{ padding: '8px 12px', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', borderRadius: '8px', fontSize: '11px', fontWeight: '600', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>🎥 Download Recording</a>
                                                                                    )}
                                                                                </div>
                                                                            ) : (
                                                                                <>
                                                                                    {round.interviewer_name && <p style={{ margin: '4px 0', color: '#475569' }}><span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name}</p>}
                                                                                </>
                                                                            )}
                                                                            {round.interview_date && <p style={{ margin: '4px 0', color: '#475569' }}><span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}</p>}
                                                                            {round.interview_time && <p style={{ margin: '4px 0', color: '#475569' }}><span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}</p>}
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                )}

                                {activeTab === 'decision_review' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '600px', overflowY: 'auto' }}>
                                        {decisionReview.length === 0 ? (
                                            <div style={{ 
                                                textAlign: 'center', 
                                                padding: '40px 20px',
                                                background: 'linear-gradient(to bottom right, #fefce8, #fef9c3)',
                                                borderRadius: '12px',
                                                border: '1px solid #fde047'
                                            }}>
                                                <Clock style={{ width: '48px', height: '48px', color: '#a16207', margin: '0 auto 12px' }} />
                                                <p style={{ color: '#713f12', fontSize: '14px', fontWeight: '500', margin: 0 }}>No candidates currently in decision review</p>
                                            </div>
                                        ) : (
                                            decisionReview.map((applicant) => {
                                                const showDetails = expandedDetails.has(applicant.email);
                                                return (
                                                    <div key={applicant._id} style={{ 
                                                        background: 'linear-gradient(135deg, #fefce8 0%, #fef9c3 100%)', 
                                                        border: '1px solid #fde047', 
                                                        borderRadius: '12px', 
                                                        padding: '16px',
                                                        boxShadow: '0 2px 10px rgba(234, 179, 8, 0.15)',
                                                        transition: 'all 0.15s ease',
                                                        transform: 'translateY(0)'
                                                    }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '12px' , flexWrap: 'wrap' }}>
                                                            <div style={{ flex: 1, minWidth: '160px' }}>
                                                                <h3 style={{ fontWeight: '600', color: '#854d0e', fontSize: '15px', margin: '0 0 4px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><CandidateName jobId={applicant.job_id || selectedJobId} email={applicant.email} name={applicant.name} source={(applicant as any).source} /></h3>
                                                                <p style={{ fontSize: '12px', color: '#a16207', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{applicant.email}</p>
                                                            </div>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                                                                <button
                                                                    onClick={() => {
                                                                        const newSet = new Set(expandedDetails);
                                                                        if (newSet.has(applicant.email)) {
                                                                            newSet.delete(applicant.email);
                                                                        } else {
                                                                            newSet.add(applicant.email);
                                                                        }
                                                                        setExpandedDetails(newSet);
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '11px',
                                                                        color: '#2563eb',
                                                                        background: showDetails ? '#dbeafe' : '#eff6ff',
                                                                        border: `1px solid ${showDetails ? '#93c5fd' : '#bfdbfe'}`,
                                                                        borderRadius: '6px',
                                                                        cursor: 'pointer',
                                                                        fontWeight: '500',
                                                                        transition: 'all 0.15s ease',
                                                                        whiteSpace: 'nowrap'
                                                                    }}
                                                                    onMouseEnter={(e) => e.currentTarget.style.background = '#bfdbfe'}
                                                                    onMouseLeave={(e) => e.currentTarget.style.background = showDetails ? '#dbeafe' : '#eff6ff'}
                                                                >
                                                                    {showDetails ? '▼' : '▶'} Details
                                                                </button>
                                                            </div>
                                                        </div>
                                                        
                                                        {showDetails && (
                                                            <div style={{
                                                                marginTop: '12px',
                                                                padding: '14px',
                                                                background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)',
                                                                borderRadius: '10px',
                                                                border: '1px solid #e2e8f0',
                                                                fontSize: '11px'
                                                            }}>
                                                                {(applicant.resume_url || applicant.profile?.resume_url) && (
                                                                    <div style={{ marginBottom: '12px', padding: '10px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                                        <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                            <span style={{ fontWeight: '600', color: '#475569' }}>📄 Resume:</span>
                                                                            <a 
                                                                                href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')} 
                                                                                target="_blank" 
                                                                                rel="noopener noreferrer" 
                                                                                style={{
                                                                                    color: '#2563eb',
                                                                                    textDecoration: 'none',
                                                                                    fontWeight: '500',
                                                                                    transition: 'all 0.15s ease'
                                                                                }}
                                                                                onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                                                                onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                                                            >
                                                                                View Resume →
                                                                            </a>
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {(applicant.additional_details || applicant.profile?.additional_details) && (
                                                                    <div style={{
                                                                        marginBottom: '12px',
                                                                        padding: '14px',
                                                                        background: 'linear-gradient(to bottom right, #f0f9ff, #e0f2fe)',
                                                                        borderRadius: '8px',
                                                                        border: '1px solid #bae6fd',
                                                                        maxHeight: '350px',
                                                                        overflowY: 'auto'
                                                                    }}>
                                                                        <div style={{ fontSize: '11px', lineHeight: '1.8', color: '#475569' }}>
                                                                            {(() => {
                                                                                const details = applicant.additional_details || applicant.profile?.additional_details || '';
                                                                                const lines = details.split('\n').filter((l: string) => l.trim());
                                                                                return lines.map((line: string, idx: number) => {
                                                                                    const trimmed = line.trim();
                                                                                    
                                                                                    // Main section headers (no colon, all caps or title case without value)
                                                                                    if (!trimmed.includes(':') || trimmed.match(/^[A-Z][a-z\s]+$/)) {
                                                                                        return (
                                                                                            <p key={idx} style={{
                                                                                                fontWeight: '700',
                                                                                                color: '#1e40af',
                                                                                                fontSize: '12px',
                                                                                                margin: idx === 0 ? '0 0 12px 0' : '16px 0 12px 0',
                                                                                                textTransform: 'uppercase',
                                                                                                letterSpacing: '0.5px'
                                                                                            }}>
                                                                                                {trimmed}
                                                                                            </p>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    // Key-value pairs
                                                                                    const colonIndex = trimmed.indexOf(':');
                                                                                    if (colonIndex > 0) {
                                                                                        const key = trimmed.substring(0, colonIndex).trim();
                                                                                        const value = trimmed.substring(colonIndex + 1).trim();
                                                                                        
                                                                                        return (
                                                                                            <div key={idx} style={{ marginBottom: '8px', paddingLeft: '0' }}>
                                                                                                <p style={{ margin: 0 }}>
                                                                                                    <span style={{ 
                                                                                                        fontWeight: '600', 
                                                                                                        color: '#0c4a6e',
                                                                                                        fontSize: '11px'
                                                                                                    }}>
                                                                                                        {key}:
                                                                                                    </span>
                                                                                                    <span style={{ 
                                                                                                        color: '#475569',
                                                                                                        fontSize: '11px',
                                                                                                        marginLeft: '6px'
                                                                                                    }}>
                                                                                                        {value}
                                                                                                    </span>
                                                                                                </p>
                                                                                            </div>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    // Regular text
                                                                                    return (
                                                                                        <p key={idx} style={{ 
                                                                                            margin: '6px 0', 
                                                                                            color: '#64748b',
                                                                                            fontSize: '11px'
                                                                                        }}>
                                                                                            {trimmed}
                                                                                        </p>
                                                                                    );
                                                                                });
                                                                            })()}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {applicant.applied_at && (
                                                                    <div style={{ padding: '8px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                                        <p style={{ margin: 0, color: '#64748b', fontSize: '10px' }}>
                                                                            <span style={{ fontWeight: '600' }}>📅 Applied:</span> {formatDate(applicant.applied_at)}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                )}

                                {activeTab === 'invitation_sent' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '600px', overflowY: 'auto' }}>
                                        {invitationSent.length === 0 ? (
                                            <p style={{ color: '#64748b', fontSize: '14px', textAlign: 'center', padding: '32px 0' }}>No invitations sent</p>
                                        ) : (
                                            invitationSent.map((applicant) => {
                                                const showDetails = expandedDetails.has(applicant.email);
                                                const showRounds = expandedRounds.has(applicant.email);
                                                return (
                                                    <div key={applicant._id} style={{
                                                        background: 'linear-gradient(135deg, #fff7ed, #ffedd5)',
                                                        border: '1px solid #fed7aa',
                                                        borderRadius: '10px',
                                                        padding: '16px',
                                                        boxShadow: '0 4px 12px rgba(249, 115, 22, 0.15)',
                                                        transition: 'all 0.2s ease-in-out',
                                                        transform: 'translateY(0)'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.currentTarget.style.transform = 'translateY(-3px)';
                                                        e.currentTarget.style.boxShadow = '0 6px 16px rgba(249, 115, 22, 0.25)';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.currentTarget.style.transform = 'translateY(0)';
                                                        e.currentTarget.style.boxShadow = '0 4px 12px rgba(249, 115, 22, 0.15)';
                                                    }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                                                            <div style={{ flex: 1, minWidth: '160px' }}>
                                                                <h3 style={{ fontWeight: '700', color: '#9a3412', fontSize: '15px', margin: '0 0 2px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><CandidateName jobId={applicant.job_id || selectedJobId} email={applicant.email} name={applicant.name} source={(applicant as any).source} /></h3>
                                                                <p style={{ fontSize: '12px', color: '#c2410c', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{applicant.email}</p>
                                                            </div>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '12px', flexShrink: 0 }}>
                                                                <button
                                                                    onClick={() => {
                                                                        const newSet = new Set(expandedDetails);
                                                                        if (newSet.has(applicant.email)) {
                                                                            newSet.delete(applicant.email);
                                                                        } else {
                                                                            newSet.add(applicant.email);
                                                                        }
                                                                        setExpandedDetails(newSet);
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '11px',
                                                                        fontWeight: '600',
                                                                        color: '#ffffff',
                                                                        background: 'linear-gradient(to right, #3b82f6, #2563eb)',
                                                                        border: 'none',
                                                                        borderRadius: '8px',
                                                                        cursor: 'pointer',
                                                                        boxShadow: '0 2px 6px rgba(37, 99, 235, 0.2)',
                                                                        transition: 'all 0.15s ease',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px',
                                                                        minWidth: '80px',
                                                                        justifyContent: 'center'
                                                                    }}
                                                                    onMouseEnter={(e) => { e.currentTarget.style.background = 'linear-gradient(to right, #2563eb, #1d4ed8)'; e.currentTarget.style.boxShadow = '0 3px 8px rgba(37, 99, 235, 0.3)'; }}
                                                                    onMouseLeave={(e) => { e.currentTarget.style.background = 'linear-gradient(to right, #3b82f6, #2563eb)'; e.currentTarget.style.boxShadow = '0 2px 6px rgba(37, 99, 235, 0.2)'; }}
                                                                >
                                                                    {showDetails ? 'Hide' : '▶'} Details
                                                                </button>
                                                                <button
                                                                    onClick={() => {
                                                                        const newSet = new Set(expandedRounds);
                                                                        if (newSet.has(applicant.email)) {
                                                                            newSet.delete(applicant.email);
                                                                        } else {
                                                                            newSet.add(applicant.email);
                                                                        }
                                                                        setExpandedRounds(newSet);
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '11px',
                                                                        fontWeight: '600',
                                                                        color: '#ffffff',
                                                                        background: 'linear-gradient(to right, #f97316, #ea580c)',
                                                                        border: 'none',
                                                                        borderRadius: '8px',
                                                                        cursor: 'pointer',
                                                                        boxShadow: '0 2px 6px rgba(249, 115, 22, 0.3)',
                                                                        transition: 'all 0.15s ease',
                                                                        whiteSpace: 'nowrap',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px'
                                                                    }}
                                                                    onMouseEnter={(e) => {
                                                                        e.currentTarget.style.background = 'linear-gradient(to right, #ea580c, #c2410c)';
                                                                        e.currentTarget.style.boxShadow = '0 3px 8px rgba(249, 115, 22, 0.4)';
                                                                    }}
                                                                    onMouseLeave={(e) => {
                                                                        e.currentTarget.style.background = 'linear-gradient(to right, #f97316, #ea580c)';
                                                                        e.currentTarget.style.boxShadow = '0 2px 6px rgba(249, 115, 22, 0.3)';
                                                                    }}
                                                                >
                                                                    📅 {showRounds ? 'Hide' : 'View'} Rounds
                                                                </button>
                                                            </div>
                                                        </div>
                                                        
                                                        {showDetails && (
                                                            <div style={{
                                                                marginTop: '12px',
                                                                padding: '14px',
                                                                background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)',
                                                                borderRadius: '10px',
                                                                border: '1px solid #e2e8f0',
                                                                fontSize: '11px'
                                                            }}>
                                                                {(applicant.resume_url || applicant.profile?.resume_url) && (
                                                                    <div style={{ marginBottom: '12px', padding: '10px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                                        <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                            <span style={{ fontWeight: '600', color: '#475569' }}>📄 Resume:</span>
                                                                            <a 
                                                                                href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')} 
                                                                                target="_blank" 
                                                                                rel="noopener noreferrer" 
                                                                                style={{
                                                                                    color: '#2563eb',
                                                                                    textDecoration: 'none',
                                                                                    fontWeight: '500',
                                                                                    transition: 'all 0.15s ease'
                                                                                }}
                                                                                onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                                                                onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                                                            >
                                                                                View Resume →
                                                                            </a>
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {(applicant.additional_details || applicant.profile?.additional_details) && (
                                                                    <div style={{
                                                                        marginBottom: '12px',
                                                                        padding: '14px',
                                                                        background: 'linear-gradient(to bottom right, #f0f9ff, #e0f2fe)',
                                                                        borderRadius: '8px',
                                                                        border: '1px solid #bae6fd',
                                                                        maxHeight: '350px',
                                                                        overflowY: 'auto'
                                                                    }}>
                                                                        <div style={{ fontSize: '11px', lineHeight: '1.8', color: '#475569' }}>
                                                                            {(() => {
                                                                                const details = applicant.additional_details || applicant.profile?.additional_details || '';
                                                                                const lines = details.split('\n').filter((l: string) => l.trim());
                                                                                return lines.map((line: string, idx: number) => {
                                                                                    const trimmed = line.trim();
                                                                                    
                                                                                    if (!trimmed.includes(':') || trimmed.match(/^[A-Z][a-z\s]+$/)) {
                                                                                        return (
                                                                                            <p key={idx} style={{
                                                                                                fontWeight: '700',
                                                                                                color: '#1e40af',
                                                                                                fontSize: '12px',
                                                                                                margin: idx === 0 ? '0 0 12px 0' : '16px 0 12px 0',
                                                                                                textTransform: 'uppercase',
                                                                                                letterSpacing: '0.5px'
                                                                                            }}>
                                                                                                {trimmed}
                                                                                            </p>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    const colonIndex = trimmed.indexOf(':');
                                                                                    if (colonIndex > 0) {
                                                                                        const key = trimmed.substring(0, colonIndex).trim();
                                                                                        const value = trimmed.substring(colonIndex + 1).trim();
                                                                                        
                                                                                        return (
                                                                                            <div key={idx} style={{ marginBottom: '8px', paddingLeft: '0' }}>
                                                                                                <p style={{ margin: 0 }}>
                                                                                                    <span style={{ 
                                                                                                        fontWeight: '600', 
                                                                                                        color: '#0c4a6e',
                                                                                                        fontSize: '11px'
                                                                                                    }}>
                                                                                                        {key}:
                                                                                                    </span>
                                                                                                    <span style={{ 
                                                                                                        marginLeft: '6px',
                                                                                                        color: '#475569'
                                                                                                    }}>
                                                                                                        {value}
                                                                                                    </span>
                                                                                                </p>
                                                                                            </div>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    return (
                                                                                        <p key={idx} style={{ margin: '4px 0', color: '#64748b' }}>
                                                                                            {trimmed}
                                                                                        </p>
                                                                                    );
                                                                                });
                                                                            })()}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {applicant.applied_at && (
                                                                    <div style={{ padding: '10px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                                        <p style={{ margin: 0, fontSize: '11px', color: '#64748b' }}>
                                                                            <span style={{ fontWeight: '600', color: '#475569' }}>📅 Applied:</span> {formatDate(applicant.applied_at)}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                        
                                                        {showRounds && (
                                                            <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                                                {/* Current Invited Round */}
                                                                {applicant.ongoing_rounds && applicant.ongoing_rounds.length > 0 ? (
                                                                    <div>
                                                                        <div style={{
                                                                            padding: '12px 16px',
                                                                            background: 'linear-gradient(to right, #fff7ed, #ffedd5)',
                                                                            borderRadius: '10px',
                                                                            marginBottom: '12px',
                                                                            border: '2px solid #f97316'
                                                                        }}>
                                                                            <p style={{ fontSize: '14px', fontWeight: '700', color: '#f97316', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                                📨 Invitation Sent For Interview Round
                                                                            </p>
                                                                        </div>
                                                                        {applicant.ongoing_rounds.map((round: any, idx: number) => (
                                                                            <div key={idx} style={{
                                                                                background: round.status === 'scheduled' 
                                                                                    ? 'linear-gradient(to bottom right, #f0f9ff, #e0f2fe)' 
                                                                                    : 'linear-gradient(to bottom right, #fefce8, #fef3c7)',
                                                                                border: round.status === 'scheduled' 
                                                                                    ? '2px solid #3b82f6' 
                                                                                    : '2px solid #eab308',
                                                                                borderRadius: '12px',
                                                                                padding: '18px',
                                                                                fontSize: '12px',
                                                                                boxShadow: round.status === 'scheduled' 
                                                                                    ? '0 4px 12px rgba(59, 130, 246, 0.2)' 
                                                                                    : '0 4px 12px rgba(234, 179, 8, 0.2)',
                                                                                marginBottom: '10px'
                                                                            }}>
                                                                                <p style={{ fontWeight: '800', color: round.status === 'scheduled' ? '#1e40af' : '#713f12', margin: '0 0 12px 0', fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                                    {round.status === 'scheduled' ? '🎯' : '⏳'} <span style={{ color: round.status === 'scheduled' ? '#2563eb' : '#ca8a04' }}>Interview Round:</span> {round.round}
                                                                                </p>
                                                                                
                                                                                {round.team && (
                                                                                    <div style={{
                                                                                        background: 'rgba(255, 255, 255, 0.7)',
                                                                                        padding: '8px 12px',
                                                                                        borderRadius: '6px',
                                                                                        marginBottom: '8px'
                                                                                    }}>
                                                                                        <p style={{ color: '#475569', margin: 0, display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px' }}>
                                                                                            <span style={{ fontWeight: '700', color: '#64748b' }}>👥 Team:</span> {round.team}
                                                                                        </p>
                                                                                    </div>
                                                                                )}
                                                                                
                                                                                {round.status === 'scheduled' ? (
                                                                                    <>
                                                                                        <div style={{
                                                                                            background: 'rgba(255, 255, 255, 0.7)',
                                                                                            padding: '12px',
                                                                                            borderRadius: '8px',
                                                                                            marginTop: '8px'
                                                                                        }}>
                                                                                            {round.interviewer_name && (
                                                                                                <p style={{ color: '#475569', margin: '6px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                                                    <span style={{ fontWeight: '700', color: '#1e40af' }}>👤 Interviewer:</span> {round.interviewer_name} ({round.interviewer_email})
                                                                                                </p>
                                                                                            )}
                                                                                            {round.interview_date && (
                                                                                                <p style={{ color: '#475569', margin: '6px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                                                    <span style={{ fontWeight: '700', color: '#1e40af' }}>📅 Date:</span> {round.interview_date}
                                                                                                </p>
                                                                                            )}
                                                                                            {round.interview_time && (
                                                                                                <p style={{ color: '#475569', margin: '6px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                                                    <span style={{ fontWeight: '700', color: '#1e40af' }}>⏰ Time:</span> {round.interview_time}
                                                                                                </p>
                                                                                            )}
                                                                                            {round.location_type && (
                                                                                                <p style={{ color: '#475569', margin: '6px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                                                    <span style={{ fontWeight: '700', color: '#1e40af' }}>📍 Location:</span> {round.location_type === 'online' ? '💻 Online' : '🏢 Offline'}
                                                                                                </p>
                                                                                            )}
                                                                                            {round.location_type === 'online' && round.meeting_link && (
                                                                                                <p style={{ color: '#475569', margin: '6px 0' }}>
                                                                                                    <span style={{ fontWeight: '700', color: '#1e40af', display: 'block', marginBottom: '4px' }}>🔗 Meeting Link:</span>
                                                                                                    <a href={round.meeting_link} target="_blank" rel="noopener noreferrer" style={{
                                                                                                        color: '#2563eb',
                                                                                                        textDecoration: 'none',
                                                                                                        wordBreak: 'break-all',
                                                                                                        transition: 'all 0.15s ease',
                                                                                                        fontWeight: '500'
                                                                                                    }}
                                                                                                    onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                                                                                    onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}>
                                                                                                        {round.meeting_link}
                                                                                                    </a>
                                                                                                </p>
                                                                                            )}
                                                                                            {round.location_type === 'offline' && round.location && (
                                                                                                <p style={{ color: '#475569', margin: '6px 0', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                                                                                                    <span style={{ fontWeight: '700', color: '#1e40af' }}>📍 Address:</span> {round.location}
                                                                                                </p>
                                                                                            )}
                                                                                        </div>
                                                                                        <div style={{
                                                                                            marginTop: '12px',
                                                                                            padding: '10px',
                                                                                            background: 'linear-gradient(to right, #d1fae5, #a7f3d0)',
                                                                                            borderRadius: '8px',
                                                                                            border: '1px solid #10b981'
                                                                                        }}>
                                                                                            <p style={{ fontSize: '11px', color: '#065f46', margin: 0, fontWeight: '600' }}>
                                                                                                ✅ Interview scheduled successfully. Both parties have been notified.
                                                                                            </p>
                                                                                        </div>
                                                                                    </>
                                                                                ) : (
                                                                                    <div style={{
                                                                                        marginTop: '12px',
                                                                                        padding: '14px',
                                                                                        background: 'linear-gradient(to right, #fef3c7, #fde68a)',
                                                                                        borderRadius: '8px',
                                                                                        border: '1px solid #f59e0b',
                                                                                        textAlign: 'center'
                                                                                    }}>
                                                                                        <p style={{ fontSize: '12px', color: '#92400e', margin: '0 0 4px 0', fontWeight: '700' }}>
                                                                                            ⏳ Awaiting Candidate Response
                                                                                        </p>
                                                                                        <p style={{ fontSize: '11px', color: '#78350f', margin: 0, fontWeight: '500' }}>
                                                                                            Invitation email has been sent. Waiting for the candidate to select their preferred interview slot.
                                                                                        </p>
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                ) : (
                                                                    <div style={{
                                                                        padding: '20px',
                                                                        background: 'linear-gradient(to bottom right, #fee2e2, #fecaca)',
                                                                        border: '2px solid #ef4444',
                                                                        borderRadius: '12px',
                                                                        textAlign: 'center'
                                                                    }}>
                                                                        <p style={{ fontSize: '13px', color: '#991b1b', margin: 0, fontWeight: '600' }}>
                                                                            ⚠️ No invitation details found for this candidate.
                                                                        </p>
                                                                        <p style={{ fontSize: '11px', color: '#b91c1c', margin: '6px 0 0 0', fontWeight: '500' }}>
                                                                            This may be a data inconsistency. Please try sending the invitation again.
                                                                        </p>
                                                                    </div>
                                                                )}

                                                                {/* Previous Completed Rounds */}
                                                                {applicant.previous_rounds && applicant.previous_rounds.length > 0 && (
                                                                    <div>
                                                                        <p style={{ fontSize: '13px', fontWeight: '700', color: '#64748b', margin: '0 0 12px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                            📜 Previous Completed Rounds
                                                                        </p>
                                                                        {applicant.previous_rounds.map((round: any, idx: number) => (
                                                                            <div key={idx} style={{
                                                                                background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)',
                                                                                border: '1px solid #e2e8f0',
                                                                                borderRadius: '10px',
                                                                                padding: '14px',
                                                                                fontSize: '12px',
                                                                                boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)',
                                                                                marginBottom: '8px'
                                                                            }}>
                                                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                                                                    <p style={{ fontWeight: '700', color: '#1e293b', margin: 0, fontSize: '13px' }}>
                                                                                        <span style={{ color: '#64748b' }}>Round:</span> {round.round}
                                                                                    </p>
                                                                                    {round.type === 'ai_interview' && (
                                                                                        <span style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', padding: '4px 8px', borderRadius: '6px', fontSize: '10px', fontWeight: '700' }}>🤖 AI Interview</span>
                                                                                    )}
                                                                                </div>
                                                                                {round.type === 'ai_interview' ? (
                                                                                    <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                                                        <button onClick={async () => { if (!round.feedback_id) return; try { const token = localStorage.getItem('access_token'); if (!token) return; const res = await fetch(`${API_BASE_URL}/api/interview-feedback/${round.feedback_id}`, { method: 'GET', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } }); if (res?.ok) { const data = await res.json(); (window as any).openTranscriptModal(data); } else { alert('Failed to load transcript.'); } } catch { alert('Error loading transcript.'); } }} style={{ padding: '8px 12px', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '8px', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}>📝 View Transcript</button>
                                                                                        {round.recording_path && <a href={getStorageUrl(round.recording_path)} target="_blank" rel="noopener noreferrer" style={{ padding: '8px 12px', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', borderRadius: '8px', fontSize: '11px', fontWeight: '600', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>🎥 Download Recording</a>}
                                                                                    </div>
                                                                                ) : (
                                                                                    round.interviewer_name && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name}</p>
                                                                                )}
                                                                                {round.interview_date && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}</p>}
                                                                                {round.interview_time && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}</p>}
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                )}

                                {activeTab === 'conduct_rounds' && (
                                    <div className="space-y-4 max-h-[600px] overflow-y-auto">
                                        {conductRounds.length === 0 ? (
                                            <p className="text-slate-500 text-sm text-center py-8">No applicants selected for interview</p>
                                        ) : (
                                            conductRounds.map((applicant) => (
                                                <ApplicantCard
                                                    key={applicant._id}
                                                    applicant={applicant}
                                                    onStatusChange={handleStatusChange}
                                                    updatingStatus={updatingStatus === applicant.email}
                                                    formatDate={formatDate}
                                                    getStatusColor={getStatusColor}
                                                    viewMode="conduct"
                                                    teams={teams}
                                                    showScheduleForm={showScheduleForm === applicant.email}
                                                    onOpenScheduleForm={(email) => {
                                                        setShowScheduleForm(email);
                                                        setScheduleFormError(null);
                                                        setSelectedRound('');
                                                        setSelectedTeam('');
                                                        fetchTeams();
                                                    }}
                                                    onCloseScheduleForm={() => {
                                                        setShowScheduleForm(null);
                                                        setScheduleFormError(null);
                                                        setSelectedRound('');
                                                        setSelectedTeam('');
                                                        setSelectedLocationType('');
                                                        setIsAIInterview(false);
                                                    }}
                                                    selectedRound={selectedRound}
                                                    selectedTeam={selectedTeam}
                                                    selectedLocationType={selectedLocationType}
                                                    onRoundChange={setSelectedRound}
                                                    onTeamChange={setSelectedTeam}
                                                    onLocationTypeChange={setSelectedLocationType}
                                                    onSubmitSchedule={handleScheduleSubmit}
                                                />
                                            ))
                                        )}
                                    </div>
                                )}

                                {activeTab === 'ongoing' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '600px', overflowY: 'auto' }}>
                                        {ongoingRounds.length === 0 ? (
                                            <p style={{ color: '#64748b', fontSize: '14px', textAlign: 'center', padding: '32px 0' }}>No applicants in ongoing rounds</p>
                                        ) : (
                                            ongoingRounds.map((applicant) => {
                                                const showDetails = expandedDetails.has(applicant.email);
                                                const showRounds = expandedRounds.has(applicant.email);
                                                return (
                                                    <div key={applicant._id} style={{
                                                        background: 'linear-gradient(135deg, #dbeafe, #bfdbfe)',
                                                        border: '1px solid #93c5fd',
                                                        borderRadius: '10px',
                                                        padding: '16px',
                                                        boxShadow: '0 4px 12px rgba(59, 130, 246, 0.2)',
                                                        transition: 'all 0.2s ease-in-out',
                                                        transform: 'translateY(0)'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.currentTarget.style.transform = 'translateY(-3px)';
                                                        e.currentTarget.style.boxShadow = '0 6px 16px rgba(59, 130, 246, 0.3)';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.currentTarget.style.transform = 'translateY(0)';
                                                        e.currentTarget.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.2)';
                                                    }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                                                            <div style={{ flex: 1, minWidth: '160px' }}>
                                                                <h3 style={{ fontWeight: '700', color: '#1e40af', fontSize: '15px', margin: '0 0 2px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><CandidateName jobId={applicant.job_id || selectedJobId} email={applicant.email} name={applicant.name} source={(applicant as any).source} /></h3>
                                                                <p style={{ fontSize: '12px', color: '#2563eb', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{applicant.email}</p>
                                                            </div>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '12px', flexShrink: 0 }}>
                                                                <button
                                                                    onClick={() => {
                                                                        const newSet = new Set(expandedDetails);
                                                                        if (newSet.has(applicant.email)) {
                                                                            newSet.delete(applicant.email);
                                                                        } else {
                                                                            newSet.add(applicant.email);
                                                                        }
                                                                        setExpandedDetails(newSet);
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '11px',
                                                                        fontWeight: '600',
                                                                        color: '#ffffff',
                                                                        background: 'linear-gradient(to right, #3b82f6, #2563eb)',
                                                                        border: 'none',
                                                                        borderRadius: '8px',
                                                                        cursor: 'pointer',
                                                                        boxShadow: '0 2px 6px rgba(37, 99, 235, 0.2)',
                                                                        transition: 'all 0.15s ease',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px',
                                                                        minWidth: '80px',
                                                                        justifyContent: 'center'
                                                                    }}
                                                                    onMouseEnter={(e) => { e.currentTarget.style.background = 'linear-gradient(to right, #2563eb, #1d4ed8)'; e.currentTarget.style.boxShadow = '0 3px 8px rgba(37, 99, 235, 0.3)'; }}
                                                                    onMouseLeave={(e) => { e.currentTarget.style.background = 'linear-gradient(to right, #3b82f6, #2563eb)'; e.currentTarget.style.boxShadow = '0 2px 6px rgba(37, 99, 235, 0.2)'; }}
                                                                >
                                                                    {showDetails ? 'Hide' : '▶'} Details
                                                                </button>
                                                                {(applicant.previous_rounds && applicant.previous_rounds.length > 0) && (
                                                                    <button
                                                                        onClick={() => {
                                                                            const newSet = new Set(expandedRounds);
                                                                            if (newSet.has(applicant.email)) {
                                                                                newSet.delete(applicant.email);
                                                                            } else {
                                                                                newSet.add(applicant.email);
                                                                            }
                                                                            setExpandedRounds(newSet);
                                                                        }}
                                                                        style={{
                                                                            padding: '6px 12px',
                                                                            fontSize: '11px',
                                                                            fontWeight: '600',
                                                                            color: '#475569',
                                                                            background: '#ffffff',
                                                                            border: '1px solid #e2e8f0',
                                                                            borderRadius: '8px',
                                                                            cursor: 'pointer',
                                                                            transition: 'all 0.15s ease',
                                                                            whiteSpace: 'nowrap'
                                                                        }}
                                                                        onMouseEnter={(e) => e.currentTarget.style.background = '#f1f5f9'}
                                                                        onMouseLeave={(e) => e.currentTarget.style.background = '#ffffff'}
                                                                    >
                                                                        Rounds
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                        
                                                        {showDetails && (
                                                            <div style={{
                                                                marginTop: '12px',
                                                                padding: '14px',
                                                                background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)',
                                                                borderRadius: '10px',
                                                                border: '1px solid #e2e8f0',
                                                                fontSize: '11px'
                                                            }}>
                                                                {(applicant.resume_url || applicant.profile?.resume_url) && (
                                                                    <div style={{ marginBottom: '12px', padding: '10px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                                        <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                            <span style={{ fontWeight: '600', color: '#475569' }}>📄 Resume:</span>
                                                                            <a 
                                                                                href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')} 
                                                                                target="_blank" 
                                                                                rel="noopener noreferrer" 
                                                                                style={{
                                                                                    color: '#2563eb',
                                                                                    textDecoration: 'none',
                                                                                    fontWeight: '500',
                                                                                    transition: 'all 0.15s ease'
                                                                                }}
                                                                                onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                                                                onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                                                            >
                                                                                View Resume →
                                                                            </a>
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {(applicant.additional_details || applicant.profile?.additional_details) && (
                                                                    <div style={{
                                                                        marginBottom: '12px',
                                                                        padding: '14px',
                                                                        background: 'linear-gradient(to bottom right, #f0f9ff, #e0f2fe)',
                                                                        borderRadius: '8px',
                                                                        border: '1px solid #bae6fd',
                                                                        maxHeight: '350px',
                                                                        overflowY: 'auto'
                                                                    }}>
                                                                        <div style={{ fontSize: '11px', lineHeight: '1.8', color: '#475569' }}>
                                                                            {(() => {
                                                                                const details = applicant.additional_details || applicant.profile?.additional_details || '';
                                                                                const lines = details.split('\n').filter((l: string) => l.trim());
                                                                                return lines.map((line: string, idx: number) => {
                                                                                    const trimmed = line.trim();
                                                                                    
                                                                                    if (!trimmed.includes(':') || trimmed.match(/^[A-Z][a-z\s]+$/)) {
                                                                                        return (
                                                                                            <p key={idx} style={{
                                                                                                fontWeight: '700',
                                                                                                color: '#1e40af',
                                                                                                fontSize: '12px',
                                                                                                margin: idx === 0 ? '0 0 12px 0' : '16px 0 12px 0',
                                                                                                textTransform: 'uppercase',
                                                                                                letterSpacing: '0.5px'
                                                                                            }}>
                                                                                                {trimmed}
                                                                                            </p>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    const colonIndex = trimmed.indexOf(':');
                                                                                    if (colonIndex > 0) {
                                                                                        const key = trimmed.substring(0, colonIndex).trim();
                                                                                        const value = trimmed.substring(colonIndex + 1).trim();
                                                                                        
                                                                                        return (
                                                                                            <div key={idx} style={{ marginBottom: '8px', paddingLeft: '0' }}>
                                                                                                <p style={{ margin: 0 }}>
                                                                                                    <span style={{ 
                                                                                                        fontWeight: '600', 
                                                                                                        color: '#0c4a6e',
                                                                                                        fontSize: '11px'
                                                                                                    }}>
                                                                                                        {key}:
                                                                                                    </span>
                                                                                                    <span style={{ 
                                                                                                        marginLeft: '6px',
                                                                                                        color: '#475569'
                                                                                                    }}>
                                                                                                        {value}
                                                                                                    </span>
                                                                                                </p>
                                                                                            </div>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    return (
                                                                                        <p key={idx} style={{ margin: '4px 0', color: '#64748b' }}>
                                                                                            {trimmed}
                                                                                        </p>
                                                                                    );
                                                                                });
                                                                            })()}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {applicant.applied_at && (
                                                                    <div style={{ padding: '10px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                                        <p style={{ margin: 0, fontSize: '11px', color: '#64748b' }}>
                                                                            <span style={{ fontWeight: '600', color: '#475569' }}>📅 Applied:</span> {formatDate(applicant.applied_at)}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                        
                                                        {showRounds && (
                                                            <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                                                {/* Show Ongoing Rounds */}
                                                                {applicant.ongoing_rounds && applicant.ongoing_rounds.length > 0 && (
                                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                                                        <p style={{ fontSize: '12px', fontWeight: '700', color: '#1e40af', margin: 0 }}>📍 Ongoing Rounds:</p>
                                                                        {applicant.ongoing_rounds.map((round: any, idx: number) => {
                                                                            const roundDateTime = new Date(`${round.interview_date} ${round.interview_time}`);
                                                                            const now = new Date();
                                                                            const daysDiff = Math.floor((roundDateTime.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                                                                            const isToday = daysDiff === 0 && roundDateTime.toDateString() === now.toDateString();
                                                                            const isPast = roundDateTime < now;
                                                                            
                                                                            let statusBadge = { text: '📅 Scheduled', color: '#3b82f6', bg: '#dbeafe' };
                                                                            if (isToday) {
                                                                                statusBadge = { text: '🔴 Today', color: '#dc2626', bg: '#fee2e2' };
                                                                            } else if (isPast && round.status !== 'completed') {
                                                                                statusBadge = { text: '⏳ Pending Feedback', color: '#f59e0b', bg: '#fef3c7' };
                                                                            } else if (round.status === 'completed' || round.scores) {
                                                                                statusBadge = { text: '✅ Completed', color: '#16a34a', bg: '#dcfce7' };
                                                                            } else if (daysDiff === 1) {
                                                                                statusBadge = { text: '⚡ Tomorrow', color: '#8b5cf6', bg: '#ede9fe' };
                                                                            }
                                                                            
                                                                            return (
                                                                                <div key={idx} style={{
                                                                                    background: round.scores || round.status === 'completed' 
                                                                                        ? 'linear-gradient(to bottom right, #f0fdf4, #dcfce7)' 
                                                                                        : isToday 
                                                                                        ? 'linear-gradient(to bottom right, #fef2f2, #fee2e2)'
                                                                                        : 'linear-gradient(to bottom right, #dbeafe, #bfdbfe)',
                                                                                    border: round.scores || round.status === 'completed'
                                                                                        ? '2px solid #16a34a'
                                                                                        : isToday
                                                                                        ? '2px solid #dc2626'
                                                                                        : '1px solid #93c5fd',
                                                                                    borderRadius: '10px',
                                                                                    padding: '14px',
                                                                                    fontSize: '12px',
                                                                                    boxShadow: '0 2px 6px rgba(37, 99, 235, 0.1)',
                                                                                    position: 'relative'
                                                                                }}>
                                                                                    <div style={{
                                                                                        position: 'absolute',
                                                                                        top: '10px',
                                                                                        right: '10px',
                                                                                        padding: '4px 10px',
                                                                                        borderRadius: '12px',
                                                                                        fontSize: '10px',
                                                                                        fontWeight: '700',
                                                                                        color: statusBadge.color,
                                                                                        background: statusBadge.bg,
                                                                                        border: `1px solid ${statusBadge.color}30`
                                                                                    }}>
                                                                                        {statusBadge.text}
                                                                                    </div>
                                                                                    
                                                                                    <p style={{ fontWeight: '600', color: '#1e293b', margin: '0 0 6px 0', paddingRight: '120px' }}>
                                                                                        <span style={{ color: '#2563eb' }}>Round:</span> {round.round}
                                                                                    </p>
                                                                                    <p style={{ color: '#475569', margin: '4px 0' }}>
                                                                                        <span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name} ({round.interviewer_email})
                                                                                    </p>
                                                                                    <p style={{ color: '#475569', margin: '4px 0' }}>
                                                                                        <span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}
                                                                                    </p>
                                                                                    <p style={{ color: '#475569', margin: '4px 0' }}>
                                                                                        <span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}
                                                                                    </p>
                                                                                    {round.location_type && (
                                                                                        <p style={{ color: '#475569', margin: '4px 0' }}>
                                                                                            <span style={{ fontWeight: '600' }}>Location:</span> {round.location_type === 'online' ? '💻 Online' : '🏢 Offline'}
                                                                                        </p>
                                                                                    )}
                                                                                    {round.meeting_link && (
                                                                                        <p style={{ color: '#475569', margin: '4px 0' }}>
                                                                                            <span style={{ fontWeight: '600' }}>Meeting:</span>{' '}
                                                                                            <a href={round.meeting_link} target="_blank" rel="noopener noreferrer" style={{ color: '#2563eb', textDecoration: 'underline' }}>
                                                                                                {round.meeting_link}
                                                                                            </a>
                                                                                        </p>
                                                                                    )}
                                                                                    {round.location && (
                                                                                        <p style={{ color: '#475569', margin: '4px 0' }}>
                                                                                            <span style={{ fontWeight: '600' }}>Address:</span> {round.location}
                                                                                        </p>
                                                                                    )}
                                                                                    
                                                                                    {round.scores && (
                                                                                        <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '2px solid #86efac' }}>
                                                                                            <p style={{ fontWeight: '700', color: '#16a34a', margin: '0 0 8px 0', fontSize: '12px' }}>📊 Interview Scores:</p>
                                                                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px', fontSize: '11px' }}>
                                                                                                {Object.entries(round.scores).map(([key, value]: [string, any]) => (
                                                                                                    <p key={key} style={{ color: '#475569', margin: 0 }}>
                                                                                                        <span style={{ fontWeight: '600' }}>{key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}:</span> {value}/5
                                                                                                    </p>
                                                                                                ))}
                                                                                            </div>
                                                                                            {round.comments && (
                                                                                                <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '2px solid #86efac' }}>
                                                                                                    <p style={{ fontWeight: '700', color: '#16a34a', margin: '0 0 8px 0', fontSize: '12px' }}>💬 Comments:</p>
                                                                                                    <p style={{ 
                                                                                                        color: '#475569', 
                                                                                                        margin: 0, 
                                                                                                        fontSize: '11px',
                                                                                                        lineHeight: '1.5',
                                                                                                        padding: '8px 12px',
                                                                                                        background: '#dcfce7',
                                                                                                        borderRadius: '6px',
                                                                                                        whiteSpace: 'pre-wrap',
                                                                                                        wordBreak: 'break-word'
                                                                                                    }}>
                                                                                                        {round.comments}
                                                                                                    </p>
                                                                                                </div>
                                                                                            )}
                                                                                            {(() => {
                                                                                                const scores = Object.values(round.scores) as number[];
                                                                                                const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
                                                                                                return (
                                                                                                    <p style={{ 
                                                                                                        marginTop: '8px', 
                                                                                                        padding: '6px 10px',
                                                                                                        background: '#dcfce7',
                                                                                                        borderRadius: '6px',
                                                                                                        color: '#16a34a', 
                                                                                                        fontWeight: '700',
                                                                                                        fontSize: '11px',
                                                                                                        margin: '8px 0 0 0'
                                                                                                    }}>
                                                                                                        Average Score: {avg}/5
                                                                                                    </p>
                                                                                                );
                                                                                            })()}
                                                                                        </div>
                                                                                    )}
                                                                                    
                                                                                    {round.interview_outcome && (
                                                                                        <p style={{ 
                                                                                            marginTop: '8px', 
                                                                                            padding: '6px 10px',
                                                                                            background: round.interview_outcome === 'selected' || round.interview_outcome === 'proceed'
                                                                                                ? '#dcfce7' 
                                                                                                : '#fee2e2',
                                                                                            borderRadius: '6px',
                                                                                            color: round.interview_outcome === 'selected' || round.interview_outcome === 'proceed'
                                                                                                ? '#16a34a' 
                                                                                                : '#dc2626',
                                                                                            fontWeight: '600',
                                                                                            fontSize: '11px',
                                                                                            margin: '8px 0 0 0'
                                                                                        }}>
                                                                                            <span style={{ fontWeight: '700' }}>Outcome:</span> {round.interview_outcome.toUpperCase()}
                                                                                        </p>
                                                                                    )}
                                                                                    
                                                                                    {round.candidate_attended && (
                                                                                        <p style={{ color: '#475569', margin: '8px 0 0 0', fontSize: '11px' }}>
                                                                                            <span style={{ fontWeight: '600' }}>Attended:</span> {round.candidate_attended}
                                                                                        </p>
                                                                                    )}
                                                                                </div>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                )}
                                                                
                                                                {/* Show Previous Rounds */}
                                                                {applicant.previous_rounds && applicant.previous_rounds.length > 0 && (
                                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                                                        <p style={{ fontSize: '12px', fontWeight: '700', color: '#64748b', margin: 0 }}>📜 Previous Rounds:</p>
                                                                        {applicant.previous_rounds.map((round: any, idx: number) => (
                                                                            <div key={idx} style={{
                                                                                background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)',
                                                                                border: '1px solid #e2e8f0',
                                                                                borderRadius: '10px',
                                                                                padding: '14px',
                                                                                fontSize: '12px',
                                                                                boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)'
                                                                            }}>
                                                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                                                                    <p style={{ fontWeight: '600', color: '#1e293b', margin: 0 }}>
                                                                                        <span style={{ color: '#64748b' }}>Round:</span> {round.round}
                                                                                    </p>
                                                                                    {round.type === 'ai_interview' && (
                                                                                        <span style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', padding: '4px 8px', borderRadius: '6px', fontSize: '10px', fontWeight: '700' }}>🤖 AI Interview</span>
                                                                                    )}
                                                                                </div>
                                                                                {round.type === 'ai_interview' ? (
                                                                                    <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                                                        <button onClick={async () => { if (!round.feedback_id) return; try { const token = localStorage.getItem('access_token'); if (!token) return; const res = await fetch(`${API_BASE_URL}/api/interview-feedback/${round.feedback_id}`, { method: 'GET', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } }); if (res?.ok) { const data = await res.json(); (window as any).openTranscriptModal(data); } else { alert('Failed to load transcript.'); } } catch { alert('Error loading transcript.'); } }} style={{ padding: '8px 12px', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '8px', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}>📝 View Transcript</button>
                                                                                        {round.recording_path && <a href={getStorageUrl(round.recording_path)} target="_blank" rel="noopener noreferrer" style={{ padding: '8px 12px', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', borderRadius: '8px', fontSize: '11px', fontWeight: '600', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>🎥 Download Recording</a>}
                                                                                    </div>
                                                                                ) : (
                                                                                    round.interviewer_name && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name} ({round.interviewer_email})</p>
                                                                                )}
                                                                                {round.interview_date && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}</p>}
                                                                                {round.interview_time && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}</p>}
                                                                                {(!round.type || round.type !== 'ai_interview') && (
                                                                                    <>
                                                                                        {round.candidate_attended && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Attended:</span> {round.candidate_attended}</p>}
                                                                                        {round.interview_outcome && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Outcome:</span> {round.interview_outcome}</p>}
                                                                                    </>
                                                                                )}
                                                                                {round.scores && (
                                                                                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #cbd5e1' }}>
                                                                                        <p style={{ fontWeight: '600', color: '#1e293b', margin: '0 0 8px 0', fontSize: '12px' }}>📊 Scores:</p>
                                                                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px', fontSize: '11px' }}>
                                                                                            {Object.entries(round.scores).map(([key, value]: [string, any]) => (
                                                                                                <p key={key} style={{ color: '#475569', margin: 0 }}>
                                                                                                    <span style={{ fontWeight: '600' }}>{key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}:</span> {value}/5
                                                                                                </p>
                                                                                            ))}
                                                                                        </div>
                                                                                        {round.comments && (
                                                                                            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #cbd5e1' }}>
                                                                                                <p style={{ fontWeight: '600', color: '#1e293b', margin: '0 0 8px 0', fontSize: '12px' }}>💬 Comments:</p>
                                                                                                <p style={{ 
                                                                                                    color: '#475569', 
                                                                                                    margin: 0, 
                                                                                                    fontSize: '11px',
                                                                                                    lineHeight: '1.5',
                                                                                                    padding: '8px 12px',
                                                                                                    background: '#f8fafc',
                                                                                                    borderRadius: '6px',
                                                                                                    whiteSpace: 'pre-wrap',
                                                                                                    wordBreak: 'break-word'
                                                                                                }}>
                                                                                                    {round.comments}
                                                                                                </p>
                                                                                            </div>
                                                                                        )}
                                                                                        {(() => {
                                                                                            const scores = Object.values(round.scores) as number[];
                                                                                            const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
                                                                                            return (
                                                                                                <p style={{ 
                                                                                                    marginTop: '8px', 
                                                                                                    padding: '6px 10px',
                                                                                                    background: '#f1f5f9',
                                                                                                    borderRadius: '6px',
                                                                                                    color: '#475569', 
                                                                                                    fontWeight: '700',
                                                                                                    fontSize: '11px',
                                                                                                    margin: '8px 0 0 0'
                                                                                                }}>
                                                                                                    Average Score: {avg}/5
                                                                                                </p>
                                                                                            );
                                                                                        })()}
                                                                                    </div>
                                                                                )}
                                                                                {round.reason && (
                                                                                    <p style={{ color: '#475569', margin: '8px 0 0 0', fontSize: '11px', fontStyle: 'italic' }}>
                                                                                        <span style={{ fontWeight: '600' }}>Reason:</span> {round.reason}
                                                                                    </p>
                                                                                )}
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                )}

                                {activeTab === 'selected' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '600px', overflowY: 'auto' }}>
                                        {selected.length === 0 ? (
                                            <p style={{ color: '#64748b', fontSize: '14px', textAlign: 'center', padding: '32px 0' }}>No selected applicants yet</p>
                                        ) : (
                                            selected.map((applicant) => {
                                                const showDetails = expandedDetails.has(applicant.email);
                                                const showRounds = expandedRounds.has(applicant.email);
                                                return (
                                                    <div key={applicant._id} style={{
                                                        background: 'linear-gradient(135deg, #dcfce7, #bbf7d0)',
                                                        border: '1px solid #86efac',
                                                        borderRadius: '10px',
                                                        padding: '16px',
                                                        boxShadow: '0 4px 12px rgba(34, 197, 94, 0.2)',
                                                        transition: 'all 0.2s ease-in-out',
                                                        transform: 'translateY(0)'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.currentTarget.style.transform = 'translateY(-3px)';
                                                        e.currentTarget.style.boxShadow = '0 6px 16px rgba(34, 197, 94, 0.3)';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.currentTarget.style.transform = 'translateY(0)';
                                                        e.currentTarget.style.boxShadow = '0 4px 12px rgba(34, 197, 94, 0.2)';
                                                    }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                                                            <div style={{ flex: 1, minWidth: '160px' }}>
                                                                <h3 style={{ fontWeight: '700', color: '#15803d', fontSize: '15px', margin: '0 0 2px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><CandidateName jobId={applicant.job_id || selectedJobId} email={applicant.email} name={applicant.name} source={(applicant as any).source} /></h3>
                                                                <p style={{ fontSize: '12px', color: '#16a34a', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{applicant.email}</p>
                                                            </div>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '12px', flexShrink: 0 }}>
                                                                <button
                                                                    onClick={() => {
                                                                        const newSet = new Set(expandedDetails);
                                                                        if (newSet.has(applicant.email)) {
                                                                            newSet.delete(applicant.email);
                                                                        } else {
                                                                            newSet.add(applicant.email);
                                                                        }
                                                                        setExpandedDetails(newSet);
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '11px',
                                                                        fontWeight: '600',
                                                                        color: '#ffffff',
                                                                        background: 'linear-gradient(to right, #22c55e, #16a34a)',
                                                                        border: 'none',
                                                                        borderRadius: '8px',
                                                                        cursor: 'pointer',
                                                                        boxShadow: '0 2px 6px rgba(34, 197, 94, 0.2)',
                                                                        transition: 'all 0.15s ease',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px',
                                                                        minWidth: '80px',
                                                                        justifyContent: 'center'
                                                                    }}
                                                                    onMouseEnter={(e) => { e.currentTarget.style.background = 'linear-gradient(to right, #16a34a, #15803d)'; e.currentTarget.style.boxShadow = '0 3px 8px rgba(34, 197, 94, 0.3)'; }}
                                                                    onMouseLeave={(e) => { e.currentTarget.style.background = 'linear-gradient(to right, #22c55e, #16a34a)'; e.currentTarget.style.boxShadow = '0 2px 6px rgba(34, 197, 94, 0.2)'; }}
                                                                >
                                                                    {showDetails ? 'Hide' : '▶'} Details
                                                                </button>
                                                                {(applicant.previous_rounds && applicant.previous_rounds.length > 0) && (
                                                                    <button
                                                                        onClick={() => {
                                                                            const newSet = new Set(expandedRounds);
                                                                            if (newSet.has(applicant.email)) {
                                                                                newSet.delete(applicant.email);
                                                                            } else {
                                                                                newSet.add(applicant.email);
                                                                            }
                                                                            setExpandedRounds(newSet);
                                                                        }}
                                                                        style={{
                                                                            padding: '6px 12px',
                                                                            fontSize: '11px',
                                                                            fontWeight: '600',
                                                                            color: '#475569',
                                                                            background: '#ffffff',
                                                                            border: '1px solid #e2e8f0',
                                                                            borderRadius: '8px',
                                                                            cursor: 'pointer',
                                                                            transition: 'all 0.15s ease',
                                                                            whiteSpace: 'nowrap'
                                                                        }}
                                                                        onMouseEnter={(e) => e.currentTarget.style.background = '#f1f5f9'}
                                                                        onMouseLeave={(e) => e.currentTarget.style.background = '#ffffff'}
                                                                    >
                                                                        Rounds
                                                                    </button>
                                                                )}
                                                                <button
                                                                    onClick={() => {
                                                                        if (showOfferForm === applicant.email) {
                                                                            setShowOfferForm(null);
                                                                            setOfferLetterFile(null);
                                                                        } else {
                                                                            setShowOfferForm(applicant.email);
                                                                            setOfferLetterFile(null);
                                                                        }
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '11px',
                                                                        fontWeight: '600',
                                                                        color: showOfferForm === applicant.email ? '#475569' : '#ffffff',
                                                                        background: showOfferForm === applicant.email ? '#cbd5e1' : 'linear-gradient(to right, #22c55e, #16a34a)',
                                                                        border: 'none',
                                                                        borderRadius: '8px',
                                                                        cursor: 'pointer',
                                                                        boxShadow: showOfferForm === applicant.email ? 'none' : '0 2px 6px rgba(34, 197, 94, 0.2)',
                                                                        transition: 'all 0.15s ease',
                                                                        whiteSpace: 'nowrap'
                                                                    }}
                                                                    onMouseEnter={(e) => { 
                                                                        if (showOfferForm !== applicant.email) {
                                                                            e.currentTarget.style.background = 'linear-gradient(to right, #16a34a, #15803d)';
                                                                            e.currentTarget.style.boxShadow = '0 3px 8px rgba(34, 197, 94, 0.3)';
                                                                        } else {
                                                                            e.currentTarget.style.background = '#94a3b8';
                                                                        }
                                                                    }}
                                                                    onMouseLeave={(e) => { 
                                                                        if (showOfferForm !== applicant.email) {
                                                                            e.currentTarget.style.background = 'linear-gradient(to right, #22c55e, #16a34a)';
                                                                            e.currentTarget.style.boxShadow = '0 2px 6px rgba(34, 197, 94, 0.2)';
                                                                        } else {
                                                                            e.currentTarget.style.background = '#cbd5e1';
                                                                        }
                                                                    }}
                                                                >
                                                                    {showOfferForm === applicant.email ? 'Cancel' : '📧 Send Offer'}
                                                                </button>
                                                            </div>
                                                        </div>
                                                        
                                                        {showOfferForm === applicant.email && (
                                                            <div style={{
                                                                marginTop: '14px',
                                                                padding: '20px',
                                                                background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
                                                                borderRadius: '12px',
                                                                border: '2px solid #86efac',
                                                                boxShadow: '0 4px 12px rgba(34, 197, 94, 0.15)'
                                                            }}>
                                                                <div style={{
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: '10px',
                                                                    marginBottom: '14px',
                                                                    paddingBottom: '12px',
                                                                    borderBottom: '2px solid #bbf7d0'
                                                                }}>
                                                                    <div style={{
                                                                        width: '36px',
                                                                        height: '36px',
                                                                        background: 'linear-gradient(135deg, #22c55e, #16a34a)',
                                                                        borderRadius: '10px',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        justifyContent: 'center',
                                                                        boxShadow: '0 2px 8px rgba(34, 197, 94, 0.3)'
                                                                    }}>
                                                                        <span style={{ fontSize: '18px' }}>📧</span>
                                                                    </div>
                                                                    <div>
                                                                        <h4 style={{
                                                                            fontSize: '14px',
                                                                            fontWeight: '700',
                                                                            color: '#15803d',
                                                                            margin: 0,
                                                                            letterSpacing: '-0.2px'
                                                                        }}>
                                                                            Send Offer Letter
                                                                        </h4>
                                                                        <p style={{
                                                                            fontSize: '11px',
                                                                            color: '#16a34a',
                                                                            margin: '2px 0 0 0',
                                                                            fontWeight: '500'
                                                                        }}>
                                                                            Upload and send offer to {applicant.name}
                                                                        </p>
                                                                    </div>
                                                                </div>

                                                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                                                                    <div>
                                                                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#15803d', marginBottom: '4px', display: 'block' }}>
                                                                            Start Date
                                                                        </label>
                                                                        <input
                                                                            type="date"
                                                                            value={offerStartDate}
                                                                            onChange={(e) => setOfferStartDate(e.target.value)}
                                                                            style={{
                                                                                width: '100%',
                                                                                padding: '8px 10px',
                                                                                borderRadius: '8px',
                                                                                border: '1px solid #86efac',
                                                                                fontSize: '12px'
                                                                            }}
                                                                        />
                                                                    </div>
                                                                    <div>
                                                                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#15803d', marginBottom: '4px', display: 'block' }}>
                                                                            End Date (optional)
                                                                        </label>
                                                                        <input
                                                                            type="date"
                                                                            value={offerEndDate}
                                                                            onChange={(e) => setOfferEndDate(e.target.value)}
                                                                            style={{
                                                                                width: '100%',
                                                                                padding: '8px 10px',
                                                                                borderRadius: '8px',
                                                                                border: '1px solid #86efac',
                                                                                fontSize: '12px'
                                                                            }}
                                                                        />
                                                                    </div>
                                                                    <div>
                                                                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#15803d', marginBottom: '4px', display: 'block' }}>
                                                                            Duration
                                                                        </label>
                                                                        <input
                                                                            type="text"
                                                                            value={offerDuration}
                                                                            onChange={(e) => setOfferDuration(e.target.value)}
                                                                            placeholder="e.g. Full-time, 6 months"
                                                                            style={{
                                                                                width: '100%',
                                                                                padding: '8px 10px',
                                                                                borderRadius: '8px',
                                                                                border: '1px solid #86efac',
                                                                                fontSize: '12px'
                                                                            }}
                                                                        />
                                                                    </div>
                                                                    <div>
                                                                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#15803d', marginBottom: '4px', display: 'block' }}>
                                                                            Annual CTC
                                                                        </label>
                                                                        <input
                                                                            type="text"
                                                                            value={offerCtc}
                                                                            onChange={(e) => setOfferCtc(e.target.value)}
                                                                            placeholder="e.g. 12,00,000"
                                                                            style={{
                                                                                width: '100%',
                                                                                padding: '8px 10px',
                                                                                borderRadius: '8px',
                                                                                border: '1px solid #86efac',
                                                                                fontSize: '12px'
                                                                            }}
                                                                        />
                                                                    </div>
                                                                    <div>
                                                                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#15803d', marginBottom: '4px', display: 'block' }}>
                                                                            Currency
                                                                        </label>
                                                                        <select
                                                                            value={offerCurrency}
                                                                            onChange={(e) => setOfferCurrency(e.target.value as 'INR' | 'USD')}
                                                                            style={{
                                                                                width: '100%',
                                                                                padding: '8px 10px',
                                                                                borderRadius: '8px',
                                                                                border: '1px solid #86efac',
                                                                                fontSize: '12px'
                                                                            }}
                                                                        >
                                                                            <option value="INR">₹ INR</option>
                                                                            <option value="USD">$ USD</option>
                                                                        </select>
                                                                    </div>
                                                                    <div>
                                                                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#15803d', marginBottom: '4px', display: 'block' }}>
                                                                            Pay Frequency
                                                                        </label>
                                                                        <select
                                                                            value={offerPayFrequency}
                                                                            onChange={(e) => setOfferPayFrequency(e.target.value)}
                                                                            style={{
                                                                                width: '100%',
                                                                                padding: '8px 10px',
                                                                                borderRadius: '8px',
                                                                                border: '1px solid #86efac',
                                                                                fontSize: '12px'
                                                                            }}
                                                                        >
                                                                            <option value="monthly">Monthly</option>
                                                                            <option value="quarterly">Quarterly</option>
                                                                            <option value="annual">Annual</option>
                                                                        </select>
                                                                    </div>
                                                                </div>
                                                                <div>
                                                                    <label style={{ fontSize: '12px', fontWeight: 600, color: '#15803d', marginBottom: '4px', display: 'block' }}>
                                                                        Benefits / Notes
                                                                    </label>
                                                                    <textarea
                                                                        value={offerBenefits}
                                                                        onChange={(e) => setOfferBenefits(e.target.value)}
                                                                        placeholder="List key benefits, bonus, ESOP, health insurance, etc."
                                                                        rows={3}
                                                                        style={{
                                                                            width: '100%',
                                                                            padding: '8px 10px',
                                                                            borderRadius: '8px',
                                                                            border: '1px solid #86efac',
                                                                            fontSize: '12px',
                                                                            resize: 'vertical'
                                                                        }}
                                                                    />
                                                                </div>

                                                                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                                                                    <button
                                                                        onClick={() => handleSendOffer(applicant)}
                                                                        disabled={sendingOffer || !offerStartDate || !offerDuration || !offerCtc}
                                                                        style={{
                                                                            flex: 1,
                                                                            padding: '12px 20px',
                                                                            background: (sendingOffer || !offerStartDate || !offerDuration || !offerCtc)
                                                                                ? '#cbd5e1'
                                                                                : 'linear-gradient(135deg, #22c55e, #16a34a)',
                                                                            color: '#ffffff',
                                                                            border: 'none',
                                                                            borderRadius: '10px',
                                                                            fontSize: '13px',
                                                                            fontWeight: '700',
                                                                            cursor: (sendingOffer || !offerStartDate || !offerDuration || !offerCtc) ? 'not-allowed' : 'pointer',
                                                                            transition: 'all 0.2s ease',
                                                                            boxShadow: (sendingOffer || !offerStartDate || !offerDuration || !offerCtc)
                                                                                ? 'none'
                                                                                : '0 4px 12px rgba(34, 197, 94, 0.3)',
                                                                            letterSpacing: '0.3px',
                                                                            display: 'flex',
                                                                            alignItems: 'center',
                                                                            justifyContent: 'center',
                                                                            gap: '6px'
                                                                        }}
                                                                        onMouseEnter={(e) => {
                                                                            if (!(sendingOffer || !offerStartDate || !offerDuration || !offerCtc)) {
                                                                                e.currentTarget.style.transform = 'translateY(-2px)';
                                                                                e.currentTarget.style.boxShadow = '0 6px 16px rgba(34, 197, 94, 0.4)';
                                                                            }
                                                                        }}
                                                                        onMouseLeave={(e) => {
                                                                            if (!(sendingOffer || !offerStartDate || !offerDuration || !offerCtc)) {
                                                                                e.currentTarget.style.transform = 'translateY(0)';
                                                                                e.currentTarget.style.boxShadow = '0 4px 12px rgba(34, 197, 94, 0.3)';
                                                                            }
                                                                        }}
                                                                    >
                                                                        {sendingOffer ? (
                                                                            <>
                                                                                <span style={{
                                                                                    width: '14px',
                                                                                    height: '14px',
                                                                                    border: '2px solid #ffffff',
                                                                                    borderTop: '2px solid transparent',
                                                                                    borderRadius: '50%',
                                                                                    animation: 'spin 1s linear infinite'
                                                                                }}></span>
                                                                                Sending Offer...
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                <span style={{ fontSize: '16px' }}>📧</span>
                                                                                Send Offer Letter
                                                                            </>
                                                                        )}
                                                                    </button>
                                                                    <button
                                                                        onClick={() => {
                                                                            setShowOfferForm(null);
                                                                        }}
                                                                        disabled={sendingOffer}
                                                                        style={{
                                                                            padding: '12px 20px',
                                                                            background: sendingOffer ? '#e5e7eb' : '#f1f5f9',
                                                                            color: sendingOffer ? '#9ca3af' : '#475569',
                                                                            border: '2px solid',
                                                                            borderColor: sendingOffer ? '#e5e7eb' : '#e2e8f0',
                                                                            borderRadius: '10px',
                                                                            fontSize: '13px',
                                                                            fontWeight: '600',
                                                                            cursor: sendingOffer ? 'not-allowed' : 'pointer',
                                                                            transition: 'all 0.2s ease',
                                                                            whiteSpace: 'nowrap'
                                                                        }}
                                                                        onMouseEnter={(e) => {
                                                                            if (!sendingOffer) {
                                                                                e.currentTarget.style.background = '#e2e8f0';
                                                                                e.currentTarget.style.borderColor = '#cbd5e1';
                                                                            }
                                                                        }}
                                                                        onMouseLeave={(e) => {
                                                                            if (!sendingOffer) {
                                                                                e.currentTarget.style.background = '#f1f5f9';
                                                                                e.currentTarget.style.borderColor = '#e2e8f0';
                                                                            }
                                                                        }}
                                                                    >
                                                                        ✕ Cancel
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        )}
                                                        
                                                        {showDetails && (
                                                            <div style={{
                                                                marginTop: '12px',
                                                                padding: '14px',
                                                                background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)',
                                                                borderRadius: '10px',
                                                                border: '1px solid #e2e8f0',
                                                                fontSize: '11px'
                                                            }}>
                                                                {(applicant.resume_url || applicant.profile?.resume_url) && (
                                                                    <div style={{ marginBottom: '12px', padding: '10px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                                        <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                            <span style={{ fontWeight: '600', color: '#475569' }}>📄 Resume:</span>
                                                                            <a 
                                                                                href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')} 
                                                                                target="_blank" 
                                                                                rel="noopener noreferrer" 
                                                                                style={{
                                                                                    color: '#22c55e',
                                                                                    textDecoration: 'none',
                                                                                    fontWeight: '500',
                                                                                    transition: 'all 0.15s ease'
                                                                                }}
                                                                                onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                                                                onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                                                            >
                                                                                View Resume →
                                                                            </a>
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {(applicant.additional_details || applicant.profile?.additional_details) && (
                                                                    <div style={{
                                                                        marginBottom: '12px',
                                                                        padding: '14px',
                                                                        background: 'linear-gradient(to bottom right, #f0fdf4, #dcfce7)',
                                                                        borderRadius: '8px',
                                                                        border: '1px solid #bbf7d0',
                                                                        maxHeight: '350px',
                                                                        overflowY: 'auto'
                                                                    }}>
                                                                        <div style={{ fontSize: '11px', lineHeight: '1.8', color: '#475569' }}>
                                                                            {(() => {
                                                                                const details = applicant.additional_details || applicant.profile?.additional_details || '';
                                                                                const lines = details.split('\n').filter((l: string) => l.trim());
                                                                                return lines.map((line: string, idx: number) => {
                                                                                    const trimmed = line.trim();
                                                                                    
                                                                                    if (!trimmed.includes(':') || trimmed.match(/^[A-Z][a-z\s]+$/)) {
                                                                                        return (
                                                                                            <p key={idx} style={{
                                                                                                fontWeight: '700',
                                                                                                color: '#15803d',
                                                                                                fontSize: '12px',
                                                                                                margin: idx === 0 ? '0 0 12px 0' : '16px 0 12px 0',
                                                                                                textTransform: 'uppercase',
                                                                                                letterSpacing: '0.5px'
                                                                                            }}>
                                                                                                {trimmed}
                                                                                            </p>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    const colonIndex = trimmed.indexOf(':');
                                                                                    if (colonIndex > 0) {
                                                                                        const key = trimmed.substring(0, colonIndex).trim();
                                                                                        const value = trimmed.substring(colonIndex + 1).trim();
                                                                                        
                                                                                        return (
                                                                                            <div key={idx} style={{ marginBottom: '8px', paddingLeft: '0' }}>
                                                                                                <p style={{ margin: 0 }}>
                                                                                                    <span style={{ 
                                                                                                        fontWeight: '600', 
                                                                                                        color: '#166534',
                                                                                                        fontSize: '11px'
                                                                                                    }}>
                                                                                                        {key}:
                                                                                                    </span>
                                                                                                    <span style={{ 
                                                                                                        marginLeft: '6px',
                                                                                                        color: '#475569'
                                                                                                    }}>
                                                                                                        {value}
                                                                                                    </span>
                                                                                                </p>
                                                                                            </div>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    return (
                                                                                        <p key={idx} style={{ margin: '4px 0', color: '#64748b' }}>
                                                                                            {trimmed}
                                                                                        </p>
                                                                                    );
                                                                                });
                                                                            })()}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {applicant.applied_at && (
                                                                    <div style={{ padding: '10px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                                        <p style={{ margin: 0, fontSize: '11px', color: '#64748b' }}>
                                                                            <span style={{ fontWeight: '600', color: '#475569' }}>📅 Applied:</span> {formatDate(applicant.applied_at)}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                        
                                                        {showRounds && applicant.previous_rounds && applicant.previous_rounds.length > 0 && (
                                                            <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                                                <p style={{ fontSize: '12px', fontWeight: '700', color: '#15803d', margin: 0 }}>📜 Interview Rounds:</p>
                                                                {applicant.previous_rounds.map((round: any, idx: number) => (
                                                                    <div key={idx} style={{
                                                                        background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)',
                                                                        border: '1px solid #e2e8f0',
                                                                        borderRadius: '10px',
                                                                        padding: '14px',
                                                                        fontSize: '12px',
                                                                        boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)'
                                                                    }}>
                                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                                                            <p style={{ fontWeight: '600', color: '#1e293b', margin: 0 }}>
                                                                                <span style={{ color: '#64748b' }}>Round:</span> {round.round}
                                                                            </p>
                                                                            {round.type === 'ai_interview' && (
                                                                                <span style={{
                                                                                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                                                                    color: 'white',
                                                                                    padding: '4px 8px',
                                                                                    borderRadius: '6px',
                                                                                    fontSize: '10px',
                                                                                    fontWeight: '700',
                                                                                    display: 'inline-flex',
                                                                                    alignItems: 'center',
                                                                                    gap: '4px'
                                                                                }}>
                                                                                    🤖 AI Interview
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        {round.type === 'ai_interview' ? (
                                                                            <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                                                <button
                                                                                    onClick={async () => {
                                                                                        const feedbackId = round.feedback_id;
                                                                                        if (!feedbackId) return;
                                                                                        try {
                                                                                            const token = localStorage.getItem('access_token');
                                                                                            if (!token) { alert('Please log in again'); return; }
                                                                                            const res = await fetch(`${API_BASE_URL}/api/interview-feedback/${feedbackId}`, {
                                                                                                method: 'GET',
                                                                                                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
                                                                                            });
                                                                                            if (res && res.ok) {
                                                                                                const data = await res.json();
                                                                                                (window as any).openTranscriptModal(data);
                                                                                            } else {
                                                                                                alert('Failed to load transcript.');
                                                                                            }
                                                                                        } catch (err) {
                                                                                            alert('Error loading transcript.');
                                                                                        }
                                                                                    }}
                                                                                    style={{
                                                                                        padding: '8px 12px',
                                                                                        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                                                                                        color: 'white',
                                                                                        border: 'none',
                                                                                        borderRadius: '8px',
                                                                                        fontSize: '11px',
                                                                                        fontWeight: '600',
                                                                                        cursor: 'pointer',
                                                                                        display: 'flex',
                                                                                        alignItems: 'center',
                                                                                        justifyContent: 'center',
                                                                                        gap: '6px'
                                                                                    }}
                                                                                >
                                                                                    📝 View Transcript
                                                                                </button>
                                                                                {round.recording_path && (
                                                                                    <a
                                                                                        href={getStorageUrl(round.recording_path)}
                                                                                        target="_blank"
                                                                                        rel="noopener noreferrer"
                                                                                        style={{
                                                                                            padding: '8px 12px',
                                                                                            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                                                                            color: 'white',
                                                                                            border: 'none',
                                                                                            borderRadius: '8px',
                                                                                            fontSize: '11px',
                                                                                            fontWeight: '600',
                                                                                            cursor: 'pointer',
                                                                                            display: 'flex',
                                                                                            alignItems: 'center',
                                                                                            justifyContent: 'center',
                                                                                            gap: '6px',
                                                                                            textDecoration: 'none'
                                                                                        }}
                                                                                    >
                                                                                        🎥 Download Recording
                                                                                    </a>
                                                                                )}
                                                                            </div>
                                                                        ) : (
                                                                            <>
                                                                                {round.interviewer_name && (
                                                                                    <p style={{ color: '#475569', margin: '4px 0' }}>
                                                                                        <span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name} ({round.interviewer_email})
                                                                                    </p>
                                                                                )}
                                                                            </>
                                                                        )}
                                                                        {round.interview_date && (
                                                                            <p style={{ color: '#475569', margin: '4px 0' }}>
                                                                                <span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}
                                                                            </p>
                                                                        )}
                                                                        {round.interview_time && (
                                                                            <p style={{ color: '#475569', margin: '4px 0' }}>
                                                                                <span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}
                                                                            </p>
                                                                        )}
                                                                        {!round.type || round.type !== 'ai_interview' ? (
                                                                            <>
                                                                                {round.candidate_attended && (
                                                                                    <p style={{ color: '#475569', margin: '4px 0' }}>
                                                                                        <span style={{ fontWeight: '600' }}>Attended:</span> {round.candidate_attended}
                                                                                    </p>
                                                                                )}
                                                                                {round.interview_outcome && (
                                                                                    <p style={{ color: '#475569', margin: '4px 0' }}>
                                                                                        <span style={{ fontWeight: '600' }}>Outcome:</span> {round.interview_outcome}
                                                                                    </p>
                                                                                )}
                                                                            </>
                                                                        ) : null}
                                                                        {round.scores && (
                                                                            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #cbd5e1' }}>
                                                                                <p style={{ fontWeight: '600', color: '#1e293b', margin: '0 0 8px 0', fontSize: '12px' }}>📊 Scores:</p>
                                                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px', fontSize: '11px' }}>
                                                                                    {Object.entries(round.scores).map(([key, value]: [string, any]) => (
                                                                                        <p key={key} style={{ color: '#475569', margin: 0 }}>
                                                                                            <span style={{ fontWeight: '600' }}>{key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}:</span> {value}/5
                                                                                        </p>
                                                                                    ))}
                                                                                </div>
                                                                                {round.comments && (
                                                                                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #cbd5e1' }}>
                                                                                        <p style={{ fontWeight: '600', color: '#1e293b', margin: '0 0 8px 0', fontSize: '12px' }}>💬 Comments:</p>
                                                                                        <p style={{ 
                                                                                            color: '#475569', 
                                                                                            margin: 0, 
                                                                                            fontSize: '11px',
                                                                                            lineHeight: '1.5',
                                                                                            padding: '8px 12px',
                                                                                            background: '#f8fafc',
                                                                                            borderRadius: '6px',
                                                                                            whiteSpace: 'pre-wrap',
                                                                                            wordBreak: 'break-word'
                                                                                        }}>
                                                                                            {round.comments}
                                                                                        </p>
                                                                                    </div>
                                                                                )}
                                                                                {(() => {
                                                                                    const scores = Object.values(round.scores) as number[];
                                                                                    const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
                                                                                    return (
                                                                                        <p style={{ 
                                                                                            marginTop: '8px', 
                                                                                            padding: '6px 10px',
                                                                                            background: '#f1f5f9',
                                                                                            borderRadius: '6px',
                                                                                            color: '#475569', 
                                                                                            fontWeight: '700',
                                                                                            fontSize: '11px',
                                                                                            margin: '8px 0 0 0'
                                                                                        }}>
                                                                                            Average Score: {avg}/5
                                                                                        </p>
                                                                                    );
                                                                                })()}
                                                                            </div>
                                                                        )}
                                                                        {round.reason && (
                                                                            <p style={{ color: '#475569', margin: '8px 0 0 0', fontSize: '11px', fontStyle: 'italic' }}>
                                                                                <span style={{ fontWeight: '600' }}>Reason:</span> {round.reason}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                )}

                                {activeTab === 'offer_sent' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '600px', overflowY: 'auto' }}>
                                        {offerSent.length === 0 ? (
                                            <p style={{ color: '#64748b', fontSize: '14px', textAlign: 'center', padding: '32px 0' }}>No offers sent yet</p>
                                        ) : (
                                            offerSent.map((applicant) => {
                                                const showDetails = expandedDetails.has(applicant.email);
                                                const showRounds = expandedRounds.has(applicant.email);
                                                return (
                                                    <div key={applicant._id} style={{
                                                        background: 'linear-gradient(135deg, #fed7aa, #fdba74)',
                                                        border: '1px solid #fb923c',
                                                        borderRadius: '10px',
                                                        padding: '16px',
                                                        boxShadow: '0 4px 12px rgba(249, 115, 22, 0.2)',
                                                        transition: 'all 0.2s ease-in-out',
                                                        transform: 'translateY(0)'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.currentTarget.style.transform = 'translateY(-3px)';
                                                        e.currentTarget.style.boxShadow = '0 6px 16px rgba(249, 115, 22, 0.3)';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.currentTarget.style.transform = 'translateY(0)';
                                                        e.currentTarget.style.boxShadow = '0 4px 12px rgba(249, 115, 22, 0.2)';
                                                    }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                                                            <div style={{ flex: 1, minWidth: '160px' }}>
                                                                <h3 style={{ fontWeight: '700', color: '#c2410c', fontSize: '15px', margin: '0 0 2px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><CandidateName jobId={applicant.job_id || selectedJobId} email={applicant.email} name={applicant.name} source={(applicant as any).source} /></h3>
                                                                <p style={{ fontSize: '12px', color: '#ea580c', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{applicant.email}</p>
                                                            </div>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '12px', flexShrink: 0 }}>
                                                                <button
                                                                    onClick={() => {
                                                                        const newSet = new Set(expandedDetails);
                                                                        if (newSet.has(applicant.email)) {
                                                                            newSet.delete(applicant.email);
                                                                        } else {
                                                                            newSet.add(applicant.email);
                                                                        }
                                                                        setExpandedDetails(newSet);
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '11px',
                                                                        fontWeight: '600',
                                                                        color: '#ffffff',
                                                                        background: 'linear-gradient(to right, #f97316, #ea580c)',
                                                                        border: 'none',
                                                                        borderRadius: '8px',
                                                                        cursor: 'pointer',
                                                                        boxShadow: '0 2px 6px rgba(249, 115, 22, 0.2)',
                                                                        transition: 'all 0.15s ease',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px',
                                                                        minWidth: '80px',
                                                                        justifyContent: 'center'
                                                                    }}
                                                                    onMouseEnter={(e) => { e.currentTarget.style.background = 'linear-gradient(to right, #ea580c, #c2410c)'; e.currentTarget.style.boxShadow = '0 3px 8px rgba(249, 115, 22, 0.3)'; }}
                                                                    onMouseLeave={(e) => { e.currentTarget.style.background = 'linear-gradient(to right, #f97316, #ea580c)'; e.currentTarget.style.boxShadow = '0 2px 6px rgba(249, 115, 22, 0.2)'; }}
                                                                >
                                                                    {showDetails ? 'Hide' : '▶'} Details
                                                                </button>
                                                                {(applicant.previous_rounds && applicant.previous_rounds.length > 0) && (
                                                                    <button
                                                                        onClick={() => {
                                                                            const newSet = new Set(expandedRounds);
                                                                            if (newSet.has(applicant.email)) {
                                                                                newSet.delete(applicant.email);
                                                                            } else {
                                                                                newSet.add(applicant.email);
                                                                            }
                                                                            setExpandedRounds(newSet);
                                                                        }}
                                                                        style={{
                                                                            padding: '6px 12px',
                                                                            fontSize: '11px',
                                                                            fontWeight: '600',
                                                                            color: '#475569',
                                                                            background: '#ffffff',
                                                                            border: '1px solid #e2e8f0',
                                                                            borderRadius: '8px',
                                                                            cursor: 'pointer',
                                                                            transition: 'all 0.15s ease',
                                                                            whiteSpace: 'nowrap'
                                                                        }}
                                                                        onMouseEnter={(e) => e.currentTarget.style.background = '#f1f5f9'}
                                                                        onMouseLeave={(e) => e.currentTarget.style.background = '#ffffff'}
                                                                    >
                                                                        Rounds
                                                                    </button>
                                                                )}
                                                                <span style={{
                                                                    padding: '6px 14px',
                                                                    background: 'linear-gradient(to right, #fff7ed, #ffedd5)',
                                                                    color: '#c2410c',
                                                                    borderRadius: '20px',
                                                                    fontSize: '11px',
                                                                    fontWeight: '700',
                                                                    border: '1px solid #fb923c',
                                                                    whiteSpace: 'nowrap',
                                                                    boxShadow: '0 2px 4px rgba(249, 115, 22, 0.1)'
                                                                }}>
                                                                    📧 Offer Sent
                                                                </span>
                                                            </div>
                                                        </div>
                                                        
                                                        {showDetails && (
                                                            <div style={{
                                                                marginTop: '12px',
                                                                padding: '14px',
                                                                background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)',
                                                                borderRadius: '10px',
                                                                border: '1px solid #e2e8f0',
                                                                fontSize: '11px'
                                                            }}>
                                                                {(applicant.resume_url || applicant.profile?.resume_url) && (
                                                                    <div style={{ marginBottom: '12px', padding: '10px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                                        <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                            <span style={{ fontWeight: '600', color: '#475569' }}>📄 Resume:</span>
                                                                            <a 
                                                                                href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')} 
                                                                                target="_blank" 
                                                                                rel="noopener noreferrer" 
                                                                                style={{
                                                                                    color: '#f97316',
                                                                                    textDecoration: 'none',
                                                                                    fontWeight: '500',
                                                                                    transition: 'all 0.15s ease'
                                                                                }}
                                                                                onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                                                                onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                                                            >
                                                                                View Resume →
                                                                            </a>
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {(applicant.additional_details || applicant.profile?.additional_details) && (
                                                                    <div style={{
                                                                        marginBottom: '12px',
                                                                        padding: '14px',
                                                                        background: 'linear-gradient(to bottom right, #fff7ed, #ffedd5)',
                                                                        borderRadius: '8px',
                                                                        border: '1px solid #fed7aa',
                                                                        maxHeight: '350px',
                                                                        overflowY: 'auto'
                                                                    }}>
                                                                        <div style={{ fontSize: '11px', lineHeight: '1.8', color: '#475569' }}>
                                                                            {(() => {
                                                                                const details = applicant.additional_details || applicant.profile?.additional_details || '';
                                                                                const lines = details.split('\n').filter((l: string) => l.trim());
                                                                                return lines.map((line: string, idx: number) => {
                                                                                    const trimmed = line.trim();
                                                                                    
                                                                                    if (!trimmed.includes(':') || trimmed.match(/^[A-Z][a-z\s]+$/)) {
                                                                                        return (
                                                                                            <p key={idx} style={{
                                                                                                fontWeight: '700',
                                                                                                color: '#c2410c',
                                                                                                fontSize: '12px',
                                                                                                margin: idx === 0 ? '0 0 12px 0' : '16px 0 12px 0',
                                                                                                textTransform: 'uppercase',
                                                                                                letterSpacing: '0.5px'
                                                                                            }}>
                                                                                                {trimmed}
                                                                                            </p>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    const colonIndex = trimmed.indexOf(':');
                                                                                    if (colonIndex > 0) {
                                                                                        const key = trimmed.substring(0, colonIndex).trim();
                                                                                        const value = trimmed.substring(colonIndex + 1).trim();
                                                                                        
                                                                                        return (
                                                                                            <div key={idx} style={{ marginBottom: '8px', paddingLeft: '0' }}>
                                                                                                <p style={{ margin: 0 }}>
                                                                                                    <span style={{ 
                                                                                                        fontWeight: '600', 
                                                                                                        color: '#ea580c',
                                                                                                        fontSize: '11px'
                                                                                                    }}>
                                                                                                        {key}:
                                                                                                    </span>
                                                                                                    <span style={{ 
                                                                                                        marginLeft: '6px',
                                                                                                        color: '#475569'
                                                                                                    }}>
                                                                                                        {value}
                                                                                                    </span>
                                                                                                </p>
                                                                                            </div>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    return (
                                                                                        <p key={idx} style={{ margin: '4px 0', color: '#64748b' }}>
                                                                                            {trimmed}
                                                                                        </p>
                                                                                    );
                                                                                });
                                                                            })()}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {applicant.applied_at && (
                                                                    <div style={{ padding: '10px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                                        <p style={{ margin: 0, fontSize: '11px', color: '#64748b' }}>
                                                                            <span style={{ fontWeight: '600', color: '#475569' }}>📅 Applied:</span> {formatDate(applicant.applied_at)}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                        
                                                        {showRounds && applicant.previous_rounds && applicant.previous_rounds.length > 0 && (
                                                            <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                                                <p style={{ fontSize: '12px', fontWeight: '700', color: '#c2410c', margin: 0 }}>📜 Interview Rounds:</p>
                                                                {applicant.previous_rounds.map((round: any, idx: number) => (
                                                                    <div key={idx} style={{
                                                                        background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)',
                                                                        border: '1px solid #e2e8f0',
                                                                        borderRadius: '10px',
                                                                        padding: '14px',
                                                                        fontSize: '12px',
                                                                        boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)'
                                                                    }}>
                                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                                                            <p style={{ fontWeight: '600', color: '#1e293b', margin: 0 }}>
                                                                                <span style={{ color: '#64748b' }}>Round:</span> {round.round}
                                                                            </p>
                                                                            {round.type === 'ai_interview' && (
                                                                                <span style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', padding: '4px 8px', borderRadius: '6px', fontSize: '10px', fontWeight: '700' }}>🤖 AI Interview</span>
                                                                            )}
                                                                        </div>
                                                                        {round.type === 'ai_interview' ? (
                                                                            <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                                                <button onClick={async () => { if (!round.feedback_id) return; try { const token = localStorage.getItem('access_token'); if (!token) return; const res = await fetch(`${API_BASE_URL}/api/interview-feedback/${round.feedback_id}`, { method: 'GET', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } }); if (res?.ok) { const data = await res.json(); (window as any).openTranscriptModal(data); } else { alert('Failed to load transcript.'); } } catch { alert('Error loading transcript.'); } }} style={{ padding: '8px 12px', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '8px', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}>📝 View Transcript</button>
                                                                                {round.recording_path && <a href={getStorageUrl(round.recording_path)} target="_blank" rel="noopener noreferrer" style={{ padding: '8px 12px', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', borderRadius: '8px', fontSize: '11px', fontWeight: '600', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>🎥 Download Recording</a>}
                                                                            </div>
                                                                        ) : (
                                                                            round.interviewer_name && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name} ({round.interviewer_email})</p>
                                                                        )}
                                                                        {round.interview_date && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}</p>}
                                                                        {round.interview_time && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}</p>}
                                                                        {(!round.type || round.type !== 'ai_interview') && (
                                                                            <>
                                                                                {round.candidate_attended && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Attended:</span> {round.candidate_attended}</p>}
                                                                                {round.interview_outcome && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Outcome:</span> {round.interview_outcome}</p>}
                                                                            </>
                                                                        )}
                                                                        {round.scores && (
                                                                            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #cbd5e1' }}>
                                                                                <p style={{ fontWeight: '600', color: '#1e293b', margin: '0 0 8px 0', fontSize: '12px' }}>📊 Scores:</p>
                                                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px', fontSize: '11px' }}>
                                                                                    {Object.entries(round.scores).map(([key, value]: [string, any]) => (
                                                                                        <p key={key} style={{ color: '#475569', margin: 0 }}>
                                                                                            <span style={{ fontWeight: '600' }}>{key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}:</span> {value}/5
                                                                                        </p>
                                                                                    ))}
                                                                                </div>
                                                                                {round.comments && (
                                                                                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #cbd5e1' }}>
                                                                                        <p style={{ fontWeight: '600', color: '#1e293b', margin: '0 0 8px 0', fontSize: '12px' }}>💬 Comments:</p>
                                                                                        <p style={{ 
                                                                                            color: '#475569', 
                                                                                            margin: 0, 
                                                                                            fontSize: '11px',
                                                                                            lineHeight: '1.5',
                                                                                            padding: '8px 12px',
                                                                                            background: '#f8fafc',
                                                                                            borderRadius: '6px',
                                                                                            whiteSpace: 'pre-wrap',
                                                                                            wordBreak: 'break-word'
                                                                                        }}>
                                                                                            {round.comments}
                                                                                        </p>
                                                                                    </div>
                                                                                )}
                                                                                {(() => {
                                                                                    const scores = Object.values(round.scores) as number[];
                                                                                    const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
                                                                                    return (
                                                                                        <p style={{ 
                                                                                            marginTop: '8px', 
                                                                                            padding: '6px 10px',
                                                                                            background: '#f1f5f9',
                                                                                            borderRadius: '6px',
                                                                                            color: '#475569', 
                                                                                            fontWeight: '700',
                                                                                            fontSize: '11px',
                                                                                            margin: '8px 0 0 0'
                                                                                        }}>
                                                                                            Average Score: {avg}/5
                                                                                        </p>
                                                                                    );
                                                                                })()}
                                                                            </div>
                                                                        )}
                                                                        {round.reason && (
                                                                            <p style={{ color: '#475569', margin: '8px 0 0 0', fontSize: '11px', fontStyle: 'italic' }}>
                                                                                <span style={{ fontWeight: '600' }}>Reason:</span> {round.reason}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                )}

                                {activeTab === 'offer_accepted' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '600px', overflowY: 'auto' }}>
                                        {offerAccepted.length === 0 ? (
                                            <p style={{ color: '#64748b', fontSize: '14px', textAlign: 'center', padding: '32px 0' }}>No offers accepted yet</p>
                                        ) : (
                                            offerAccepted.map((applicant) => {
                                                const showDetails = expandedDetails.has(applicant.email);
                                                const showRounds = expandedRounds.has(applicant.email);
                                                return (
                                                    <div key={applicant._id} style={{
                                                        background: 'linear-gradient(135deg, #d1fae5, #a7f3d0)',
                                                        border: '1px solid #6ee7b7',
                                                        borderRadius: '10px',
                                                        padding: '16px',
                                                        boxShadow: '0 4px 12px rgba(16, 185, 129, 0.2)',
                                                        transition: 'all 0.2s ease-in-out',
                                                        transform: 'translateY(0)'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.currentTarget.style.transform = 'translateY(-3px)';
                                                        e.currentTarget.style.boxShadow = '0 6px 16px rgba(16, 185, 129, 0.3)';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.currentTarget.style.transform = 'translateY(0)';
                                                        e.currentTarget.style.boxShadow = '0 4px 12px rgba(16, 185, 129, 0.2)';
                                                    }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                                                            <div style={{ flex: 1, minWidth: '160px' }}>
                                                                <h3 style={{ fontWeight: '700', color: '#047857', fontSize: '15px', margin: '0 0 2px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><CandidateName jobId={applicant.job_id || selectedJobId} email={applicant.email} name={applicant.name} source={(applicant as any).source} /></h3>
                                                                <p style={{ fontSize: '12px', color: '#059669', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{applicant.email}</p>
                                                            </div>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '12px', flexShrink: 0 }}>
                                                                <button
                                                                    onClick={() => {
                                                                        const newSet = new Set(expandedDetails);
                                                                        if (newSet.has(applicant.email)) {
                                                                            newSet.delete(applicant.email);
                                                                        } else {
                                                                            newSet.add(applicant.email);
                                                                        }
                                                                        setExpandedDetails(newSet);
                                                                    }}
                                                                    style={{
                                                                        padding: '6px 12px',
                                                                        fontSize: '11px',
                                                                        fontWeight: '600',
                                                                        color: '#ffffff',
                                                                        background: 'linear-gradient(to right, #10b981, #059669)',
                                                                        border: 'none',
                                                                        borderRadius: '8px',
                                                                        cursor: 'pointer',
                                                                        boxShadow: '0 2px 6px rgba(16, 185, 129, 0.2)',
                                                                        transition: 'all 0.15s ease',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px',
                                                                        minWidth: '80px',
                                                                        justifyContent: 'center'
                                                                    }}
                                                                    onMouseEnter={(e) => { e.currentTarget.style.background = 'linear-gradient(to right, #059669, #047857)'; e.currentTarget.style.boxShadow = '0 3px 8px rgba(16, 185, 129, 0.3)'; }}
                                                                    onMouseLeave={(e) => { e.currentTarget.style.background = 'linear-gradient(to right, #10b981, #059669)'; e.currentTarget.style.boxShadow = '0 2px 6px rgba(16, 185, 129, 0.2)'; }}
                                                                >
                                                                    {showDetails ? 'Hide' : '▶'} Details
                                                                </button>
                                                                {(applicant.previous_rounds && applicant.previous_rounds.length > 0) && (
                                                                    <button
                                                                        onClick={() => {
                                                                            const newSet = new Set(expandedRounds);
                                                                            if (newSet.has(applicant.email)) {
                                                                                newSet.delete(applicant.email);
                                                                            } else {
                                                                                newSet.add(applicant.email);
                                                                            }
                                                                            setExpandedRounds(newSet);
                                                                        }}
                                                                        style={{
                                                                            padding: '6px 12px',
                                                                            fontSize: '11px',
                                                                            fontWeight: '600',
                                                                            color: '#475569',
                                                                            background: '#ffffff',
                                                                            border: '1px solid #e2e8f0',
                                                                            borderRadius: '8px',
                                                                            cursor: 'pointer',
                                                                            transition: 'all 0.15s ease',
                                                                            whiteSpace: 'nowrap'
                                                                        }}
                                                                        onMouseEnter={(e) => e.currentTarget.style.background = '#f1f5f9'}
                                                                        onMouseLeave={(e) => e.currentTarget.style.background = '#ffffff'}
                                                                    >
                                                                        Rounds
                                                                    </button>
                                                                )}
                                                                <span style={{
                                                                    padding: '6px 14px',
                                                                    background: 'linear-gradient(to right, #ecfdf5, #d1fae5)',
                                                                    color: '#047857',
                                                                    borderRadius: '20px',
                                                                    fontSize: '11px',
                                                                    fontWeight: '700',
                                                                    border: '1px solid #6ee7b7',
                                                                    whiteSpace: 'nowrap',
                                                                    boxShadow: '0 2px 4px rgba(16, 185, 129, 0.1)'
                                                                }}>
                                                                    ✓ Accepted
                                                                </span>
                                                            </div>
                                                        </div>
                                                        
                                                        {showDetails && (
                                                            <div style={{
                                                                marginTop: '12px',
                                                                padding: '14px',
                                                                background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)',
                                                                borderRadius: '10px',
                                                                border: '1px solid #e2e8f0',
                                                                fontSize: '11px'
                                                            }}>
                                                                {(applicant.resume_url || applicant.profile?.resume_url) && (
                                                                    <div style={{ marginBottom: '12px', padding: '10px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                                        <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                            <span style={{ fontWeight: '600', color: '#475569' }}>📄 Resume:</span>
                                                                            <a 
                                                                                href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')} 
                                                                                target="_blank" 
                                                                                rel="noopener noreferrer" 
                                                                                style={{
                                                                                    color: '#10b981',
                                                                                    textDecoration: 'none',
                                                                                    fontWeight: '500',
                                                                                    transition: 'all 0.15s ease'
                                                                                }}
                                                                                onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                                                                onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                                                            >
                                                                                View Resume →
                                                                            </a>
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {(applicant.additional_details || applicant.profile?.additional_details) && (
                                                                    <div style={{
                                                                        marginBottom: '12px',
                                                                        padding: '14px',
                                                                        background: 'linear-gradient(to bottom right, #ecfdf5, #d1fae5)',
                                                                        borderRadius: '8px',
                                                                        border: '1px solid #a7f3d0',
                                                                        maxHeight: '350px',
                                                                        overflowY: 'auto'
                                                                    }}>
                                                                        <div style={{ fontSize: '11px', lineHeight: '1.8', color: '#475569' }}>
                                                                            {(() => {
                                                                                const details = applicant.additional_details || applicant.profile?.additional_details || '';
                                                                                const lines = details.split('\n').filter((l: string) => l.trim());
                                                                                return lines.map((line: string, idx: number) => {
                                                                                    const trimmed = line.trim();
                                                                                    
                                                                                    if (!trimmed.includes(':') || trimmed.match(/^[A-Z][a-z\s]+$/)) {
                                                                                        return (
                                                                                            <p key={idx} style={{
                                                                                                fontWeight: '700',
                                                                                                color: '#047857',
                                                                                                fontSize: '12px',
                                                                                                margin: idx === 0 ? '0 0 12px 0' : '16px 0 12px 0',
                                                                                                textTransform: 'uppercase',
                                                                                                letterSpacing: '0.5px'
                                                                                            }}>
                                                                                                {trimmed}
                                                                                            </p>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    const colonIndex = trimmed.indexOf(':');
                                                                                    if (colonIndex > 0) {
                                                                                        const key = trimmed.substring(0, colonIndex).trim();
                                                                                        const value = trimmed.substring(colonIndex + 1).trim();
                                                                                        
                                                                                        return (
                                                                                            <div key={idx} style={{ marginBottom: '8px', paddingLeft: '0' }}>
                                                                                                <p style={{ margin: 0 }}>
                                                                                                    <span style={{ 
                                                                                                        fontWeight: '600', 
                                                                                                        color: '#059669',
                                                                                                        fontSize: '11px'
                                                                                                    }}>
                                                                                                        {key}:
                                                                                                    </span>
                                                                                                    <span style={{ 
                                                                                                        marginLeft: '6px',
                                                                                                        color: '#475569'
                                                                                                    }}>
                                                                                                        {value}
                                                                                                    </span>
                                                                                                </p>
                                                                                            </div>
                                                                                        );
                                                                                    }
                                                                                    
                                                                                    return (
                                                                                        <p key={idx} style={{ margin: '4px 0', color: '#64748b' }}>
                                                                                            {trimmed}
                                                                                        </p>
                                                                                    );
                                                                                });
                                                                            })()}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {applicant.applied_at && (
                                                                    <div style={{ padding: '10px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                                        <p style={{ margin: 0, fontSize: '11px', color: '#64748b' }}>
                                                                            <span style={{ fontWeight: '600', color: '#475569' }}>📅 Applied:</span> {formatDate(applicant.applied_at)}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                        
                                                        {showRounds && applicant.previous_rounds && applicant.previous_rounds.length > 0 && (
                                                            <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                                                <p style={{ fontSize: '12px', fontWeight: '700', color: '#047857', margin: 0 }}>📜 Interview Rounds:</p>
                                                                {applicant.previous_rounds.map((round: any, idx: number) => (
                                                                    <div key={idx} style={{
                                                                        background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)',
                                                                        border: '1px solid #e2e8f0',
                                                                        borderRadius: '10px',
                                                                        padding: '14px',
                                                                        fontSize: '12px',
                                                                        boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)'
                                                                    }}>
                                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                                                            <p style={{ fontWeight: '600', color: '#1e293b', margin: 0 }}>
                                                                                <span style={{ color: '#64748b' }}>Round:</span> {round.round}
                                                                            </p>
                                                                            {round.type === 'ai_interview' && (
                                                                                <span style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', padding: '4px 8px', borderRadius: '6px', fontSize: '10px', fontWeight: '700' }}>🤖 AI Interview</span>
                                                                            )}
                                                                        </div>
                                                                        {round.type === 'ai_interview' ? (
                                                                            <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                                                <button onClick={async () => { if (!round.feedback_id) return; try { const token = localStorage.getItem('access_token'); if (!token) return; const res = await fetch(`${API_BASE_URL}/api/interview-feedback/${round.feedback_id}`, { method: 'GET', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } }); if (res?.ok) { const data = await res.json(); (window as any).openTranscriptModal(data); } else { alert('Failed to load transcript.'); } } catch { alert('Error loading transcript.'); } }} style={{ padding: '8px 12px', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '8px', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}>📝 View Transcript</button>
                                                                                {round.recording_path && <a href={getStorageUrl(round.recording_path)} target="_blank" rel="noopener noreferrer" style={{ padding: '8px 12px', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', borderRadius: '8px', fontSize: '11px', fontWeight: '600', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>🎥 Download Recording</a>}
                                                                            </div>
                                                                        ) : (
                                                                            round.interviewer_name && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name} ({round.interviewer_email})</p>
                                                                        )}
                                                                        {round.interview_date && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}</p>}
                                                                        {round.interview_time && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}</p>}
                                                                        {(!round.type || round.type !== 'ai_interview') && (
                                                                            <>
                                                                                {round.candidate_attended && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Attended:</span> {round.candidate_attended}</p>}
                                                                                {round.interview_outcome && <p style={{ color: '#475569', margin: '4px 0' }}><span style={{ fontWeight: '600' }}>Outcome:</span> {round.interview_outcome}</p>}
                                                                            </>
                                                                        )}
                                                                        {round.scores && (
                                                                            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #cbd5e1' }}>
                                                                                <p style={{ fontWeight: '600', color: '#1e293b', margin: '0 0 8px 0', fontSize: '12px' }}>📊 Scores:</p>
                                                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px', fontSize: '11px' }}>
                                                                                    {Object.entries(round.scores).map(([key, value]: [string, any]) => (
                                                                                        <p key={key} style={{ color: '#475569', margin: 0 }}>
                                                                                            <span style={{ fontWeight: '600' }}>{key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}:</span> {value}/5
                                                                                        </p>
                                                                                    ))}
                                                                                </div>
                                                                                {round.comments && (
                                                                                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #cbd5e1' }}>
                                                                                        <p style={{ fontWeight: '600', color: '#1e293b', margin: '0 0 8px 0', fontSize: '12px' }}>💬 Comments:</p>
                                                                                        <p style={{ 
                                                                                            color: '#475569', 
                                                                                            margin: 0, 
                                                                                            fontSize: '11px',
                                                                                            lineHeight: '1.5',
                                                                                            padding: '8px 12px',
                                                                                            background: '#f8fafc',
                                                                                            borderRadius: '6px',
                                                                                            whiteSpace: 'pre-wrap',
                                                                                            wordBreak: 'break-word'
                                                                                        }}>
                                                                                            {round.comments}
                                                                                        </p>
                                                                                    </div>
                                                                                )}
                                                                                {(() => {
                                                                                    const scores = Object.values(round.scores) as number[];
                                                                                    const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
                                                                                    return (
                                                                                        <p style={{ 
                                                                                            marginTop: '8px', 
                                                                                            padding: '6px 10px',
                                                                                            background: '#f1f5f9',
                                                                                            borderRadius: '6px',
                                                                                            color: '#475569', 
                                                                                            fontWeight: '700',
                                                                                            fontSize: '11px',
                                                                                            margin: '8px 0 0 0'
                                                                                        }}>
                                                                                            Average Score: {avg}/5
                                                                                        </p>
                                                                                    );
                                                                                })()}
                                                                            </div>
                                                                        )}
                                                                        {round.reason && (
                                                                            <p style={{ color: '#475569', margin: '8px 0 0 0', fontSize: '11px', fontStyle: 'italic' }}>
                                                                                <span style={{ fontWeight: '600' }}>Reason:</span> {round.reason}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                ) : (
                    <div style={{ 
                        textAlign: 'center', 
                        padding: '80px 20px',
                        background: '#ffffff',
                        borderRadius: '16px',
                        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.06)',
                        border: '1px solid #e2e8f0'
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
                            {ongoingJobs.length === 0 ? 'No jobs to manage' : 'Select a job to manage applicants'}
                        </h3>
                        <p style={{ color: '#64748b', margin: 0, fontSize: '15px' }}>
                            {ongoingJobs.length === 0 
                                ? 'Post a job from Organization Job Post, then manage applicants here.' 
                                : 'Select an open or ongoing job from the dropdown above.'}
                        </p>
                    </div>
                )}
                </main>
            </div>

            {/* Schedule Interview Form Modal - Rendered at Root Level */}
            {showScheduleForm && (
                <div style={{
                    position: 'fixed',
                    top: '0',
                    left: '0',
                    right: '0',
                    bottom: '0',
                    background: 'rgba(0, 0, 0, 0.6)',
                    backdropFilter: 'blur(8px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: '9999',
                    padding: '16px',
                    animation: 'fadeIn 0.2s ease-out'
                }}
                onClick={(e) => {
                    if (e.target === e.currentTarget) {
                        setShowScheduleForm(null);
                        setScheduleFormError(null);
                        setSelectedRound('');
                        setSelectedTeam('');
                        setSelectedLocationType('');
                        setIsAIInterview(false);
                    }
                }}>
                    <div style={{
                        background: '#ffffff',
                        borderRadius: 16,
                        maxWidth: 520,
                        width: '100%',
                        boxShadow: '0 18px 45px rgba(15, 23, 42, 0.25)',
                        overflow: 'hidden',
                        animation: 'slideUpFade 0.3s ease-out'
                    }}
                    onClick={(e) => e.stopPropagation()}>
                        {/* Header */}
                        <div style={{
                            background: '#F9FAFB',
                            padding: '18px 22px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderBottom: '1px solid #E5E7EB'
                        }}>
                            <div>
                                <h3 style={{
                                    fontSize: 18,
                                    fontWeight: 600,
                                    color: '#111827',
                                    margin: 0,
                                    letterSpacing: 0
                                }}>
                                    Schedule Interview
                                </h3>
                                <p style={{
                                    fontSize: 13,
                                    color: '#6B7280',
                                    margin: '4px 0 0 0'
                                }}>
                                    Send a structured interview invite to this candidate.
                                </p>
                            </div>
                            <button
                                onClick={() => {
                                    setShowScheduleForm(null);
                                    setScheduleFormError(null);
                                    setSelectedRound('');
                                    setSelectedTeam('');
                                    setSelectedLocationType('');
                                    setIsAIInterview(false);
                                }}
                                style={{
                                    background: '#E5E7EB',
                                    border: 'none',
                                    borderRadius: 999,
                                    padding: 8,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    transition: 'background 0.15s ease'
                                }}
                            >
                                <X style={{ width: 18, height: 18, color: '#4B5563' }} />
                            </button>
                        </div>

                        {/* Form Content */}
                        <div style={{ padding: '28px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
                                {/* Select Round */}
                                <div>
                                    <label style={{
                                        fontSize: '14px',
                                        fontWeight: '600',
                                        color: '#334155',
                                        marginBottom: '10px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px'
                                    }}>
                                        🎯 Select Interview Round <span style={{ color: '#ef4444' }}>*</span>
                                    </label>
                                    <div style={{ position: 'relative' }}>
                                        <select
                                            value={selectedRound}
                                            onChange={(e) => {
                                                const newRound = e.target.value;
                                                setSelectedRound(newRound);
                                                // When switching to a non–Initial Screening round, clear AI interview so Team/Location dropdowns show
                                                if (newRound !== 'Initial Screening Round') {
                                                    setIsAIInterview(false);
                                                }
                                            }}
                                            style={{
                                                width: '100%',
                                                padding: '12px 14px',
                                                fontSize: '14px',
                                                border: '2px solid #e2e8f0',
                                                borderRadius: '12px',
                                                background: '#f8fafc',
                                                color: '#1e293b',
                                                outline: 'none',
                                                appearance: 'none',
                                                cursor: 'pointer',
                                                transition: 'all 0.2s ease',
                                                paddingRight: '40px',
                                                fontWeight: '500'
                                            }}
                                            onFocus={(e) => {
                                                e.currentTarget.style.borderColor = '#667eea';
                                                e.currentTarget.style.background = '#ffffff';
                                                e.currentTarget.style.boxShadow = '0 0 0 4px rgba(102, 126, 234, 0.12)';
                                            }}
                                            onBlur={(e) => {
                                                e.currentTarget.style.borderColor = '#e2e8f0';
                                                e.currentTarget.style.background = '#f8fafc';
                                                e.currentTarget.style.boxShadow = 'none';
                                            }}
                                        >
                                            <option value="">-- Choose Interview Round --</option>
                                            {roundOptions.map((round) => (
                                                <option key={round} value={round}>
                                                    {round}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown style={{
                                            position: 'absolute',
                                            right: '14px',
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            width: '18px',
                                            height: '18px',
                                            color: '#64748b',
                                            pointerEvents: 'none'
                                        }} />
                                    </div>
                                </div>

                                {/* AI Interview Checkbox - Only show for Initial Screening Round */}
                                {selectedRound === 'Initial Screening Round' && (
                                    <div style={{
                                        padding: '16px',
                                        background: 'linear-gradient(to right, #d1fae5, #a7f3d0)',
                                        border: '2px solid #10b981',
                                        borderRadius: '12px',
                                        marginTop: '-6px'
                                    }}>
                                        <label style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '12px',
                                            cursor: 'pointer',
                                            fontSize: '14px',
                                            fontWeight: '600',
                                            color: '#065f46'
                                        }}>
                                            <input
                                                type="checkbox"
                                                checked={isAIInterview}
                                                onChange={(e) => {
                                                    setIsAIInterview(e.target.checked);
                                                    if (e.target.checked) {
                                                        // Reset team and location when AI interview is selected
                                                        setSelectedTeam('');
                                                        setSelectedLocationType('');
                                                    }
                                                }}
                                                style={{
                                                    width: '20px',
                                                    height: '20px',
                                                    cursor: 'pointer',
                                                    accentColor: '#10b981'
                                                }}
                                            />
                                            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                🤖 Conduct interview with AI
                                            </span>
                                        </label>
                                        {isAIInterview && (
                                            <p style={{
                                                margin: '8px 0 0 32px',
                                                fontSize: '12px',
                                                color: '#047857',
                                                lineHeight: '1.5'
                                            }}>
                                                The candidate will be interviewed by our AI system. Team and location are not required for AI interviews.
                                            </p>
                                        )}
                                        {isAIInterview && (
                                            <div style={{ margin: '12px 0 0 32px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(140px, 100%), 1fr))', gap: '10px', minWidth: 0 }}>
                                                <label style={{ fontSize: '12px', fontWeight: 600, color: '#065f46', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                    Questions
                                                    <select value={aiSettings.num_questions} onChange={(e) => setAiSettings({ ...aiSettings, num_questions: Number(e.target.value) })} style={{ padding: '8px', borderRadius: '8px', border: '1px solid #a7f3d0', fontSize: '13px', width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                        {[4, 5, 6, 7, 8, 10].map((n) => <option key={n} value={n}>{n} questions</option>)}
                                                    </select>
                                                </label>
                                                <label style={{ fontSize: '12px', fontWeight: 600, color: '#065f46', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                    Duration
                                                    <select value={aiSettings.duration_minutes} onChange={(e) => setAiSettings({ ...aiSettings, duration_minutes: Number(e.target.value) })} style={{ padding: '8px', borderRadius: '8px', border: '1px solid #a7f3d0', fontSize: '13px', width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                        {[10, 15, 20, 25, 30, 40].map((n) => <option key={n} value={n}>{n} minutes</option>)}
                                                    </select>
                                                </label>
                                                <label style={{ fontSize: '12px', fontWeight: 600, color: '#065f46', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                    Difficulty
                                                    <select value={aiSettings.difficulty} onChange={(e) => setAiSettings({ ...aiSettings, difficulty: e.target.value })} style={{ padding: '8px', borderRadius: '8px', border: '1px solid #a7f3d0', fontSize: '13px', width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                        <option value="easy">Easy</option>
                                                        <option value="medium">Medium</option>
                                                        <option value="hard">Hard</option>
                                                    </select>
                                                </label>
                                                <label style={{ fontSize: '12px', fontWeight: 600, color: '#065f46', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                    Type
                                                    <select value={aiSettings.interview_type} onChange={(e) => setAiSettings({ ...aiSettings, interview_type: e.target.value })} style={{ padding: '8px', borderRadius: '8px', border: '1px solid #a7f3d0', fontSize: '13px', width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                        <option value="mixed">Technical + Behavioral</option>
                                                        <option value="technical">Technical</option>
                                                        <option value="behavioral">Behavioral</option>
                                                    </select>
                                                </label>
                                                <label style={{ gridColumn: '1 / -1', fontSize: '12px', fontWeight: 600, color: '#065f46', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                    Focus areas (optional)
                                                    <input type="text" maxLength={300} value={aiSettings.focus_areas} onChange={(e) => setAiSettings({ ...aiSettings, focus_areas: e.target.value })} placeholder="e.g. React, REST APIs, communication" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #a7f3d0', fontSize: '13px', width: '100%', minWidth: 0, boxSizing: 'border-box' }} />
                                                </label>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Select Team - Hide if AI interview */}
                                {!isAIInterview && (
                                <div>
                                    <label style={{
                                        fontSize: '14px',
                                        fontWeight: '600',
                                        color: '#334155',
                                        marginBottom: '10px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px'
                                    }}>
                                        👥 Select Interview Team <span style={{ color: '#ef4444' }}>*</span>
                                    </label>
                                    <div style={{ position: 'relative' }}>
                                        <select
                                            value={selectedTeam}
                                            onChange={(e) => setSelectedTeam(e.target.value)}
                                            style={{
                                                width: '100%',
                                                padding: '12px 14px',
                                                fontSize: '14px',
                                                border: '2px solid #e2e8f0',
                                                borderRadius: '12px',
                                                background: '#f8fafc',
                                                color: '#1e293b',
                                                outline: 'none',
                                                appearance: 'none',
                                                cursor: 'pointer',
                                                transition: 'all 0.2s ease',
                                                paddingRight: '40px',
                                                fontWeight: '500'
                                            }}
                                            onFocus={(e) => {
                                                e.currentTarget.style.borderColor = '#667eea';
                                                e.currentTarget.style.background = '#ffffff';
                                                e.currentTarget.style.boxShadow = '0 0 0 4px rgba(102, 126, 234, 0.12)';
                                            }}
                                            onBlur={(e) => {
                                                e.currentTarget.style.borderColor = '#e2e8f0';
                                                e.currentTarget.style.background = '#f8fafc';
                                                e.currentTarget.style.boxShadow = 'none';
                                            }}
                                        >
                                            <option value="">-- Choose Interview Team --</option>
                                            {teams.map((team) => (
                                                <option key={team.team_id} value={team.team_name}>
                                                    {team.team_name}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown style={{
                                            position: 'absolute',
                                            right: '14px',
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            width: '18px',
                                            height: '18px',
                                            color: '#64748b',
                                            pointerEvents: 'none'
                                        }} />
                                    </div>
                                </div>
                                )}

                                {/* Interview Location - Hide if AI interview */}
                                {!isAIInterview && (
                                <div>
                                    <label style={{
                                        fontSize: '14px',
                                        fontWeight: '600',
                                        color: '#334155',
                                        marginBottom: '10px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px'
                                    }}>
                                        📍 Interview Location Type <span style={{ color: '#ef4444' }}>*</span>
                                    </label>
                                    <div style={{ position: 'relative' }}>
                                        <select
                                            value={selectedLocationType}
                                            onChange={(e) => setSelectedLocationType(e.target.value)}
                                            style={{
                                                width: '100%',
                                                padding: '12px 14px',
                                                fontSize: '14px',
                                                border: '2px solid #e2e8f0',
                                                borderRadius: '12px',
                                                background: '#f8fafc',
                                                color: '#1e293b',
                                                outline: 'none',
                                                appearance: 'none',
                                                cursor: 'pointer',
                                                transition: 'all 0.2s ease',
                                                paddingRight: '40px',
                                                fontWeight: '500'
                                            }}
                                            onFocus={(e) => {
                                                e.currentTarget.style.borderColor = '#667eea';
                                                e.currentTarget.style.background = '#ffffff';
                                                e.currentTarget.style.boxShadow = '0 0 0 4px rgba(102, 126, 234, 0.12)';
                                            }}
                                            onBlur={(e) => {
                                                e.currentTarget.style.borderColor = '#e2e8f0';
                                                e.currentTarget.style.background = '#f8fafc';
                                                e.currentTarget.style.boxShadow = 'none';
                                            }}
                                        >
                                            <option value="">-- Choose Location Type --</option>
                                            <option value="online">💻 Online Interview</option>
                                            <option value="offline">🏢 Offline Interview</option>
                                        </select>
                                        <ChevronDown style={{
                                            position: 'absolute',
                                            right: '14px',
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            width: '18px',
                                            height: '18px',
                                            color: '#64748b',
                                            pointerEvents: 'none'
                                        }} />
                                    </div>
                                    {selectedLocationType === 'offline' && (
                                        <div style={{
                                            marginTop: '10px',
                                            padding: '12px 14px',
                                            background: 'linear-gradient(to right, #dbeafe, #e0e7ff)',
                                            border: '1px solid #93c5fd',
                                            borderRadius: '10px',
                                            display: 'flex',
                                            alignItems: 'flex-start',
                                            gap: '8px'
                                        }}>
                                            <span style={{ fontSize: '16px', marginTop: '1px' }}>ℹ️</span>
                                            <p style={{
                                                fontSize: '12px',
                                                color: '#1e40af',
                                                margin: 0,
                                                lineHeight: '1.5',
                                                fontWeight: '500'
                                            }}>
                                                The interview location will be automatically fetched from your organization profile.
                                            </p>
                                        </div>
                                    )}
                                </div>
                                )}

                                {/* Inline error - same modal, above buttons */}
                                {scheduleFormError && (
                                    <div style={{
                                        margin: '0 24px',
                                        marginTop: '16px',
                                        padding: '14px 18px',
                                        background: 'linear-gradient(to right, #fee2e2, #fecaca)',
                                        border: '1px solid #fca5a5',
                                        borderRadius: '12px',
                                        color: '#991b1b',
                                        fontSize: '14px',
                                        fontWeight: '500',
                                        display: 'flex',
                                        alignItems: 'flex-start',
                                        gap: '10px'
                                    }}>
                                        <X style={{ width: '18px', height: '18px', flexShrink: 0, marginTop: '1px' }} />
                                        <span style={{ flex: 1 }}>{scheduleFormError}</span>
                                        <button
                                            type="button"
                                            onClick={() => setScheduleFormError(null)}
                                            style={{
                                                padding: '2px',
                                                background: 'transparent',
                                                border: 'none',
                                                cursor: 'pointer',
                                                color: '#991b1b',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center'
                                            }}
                                            aria-label="Dismiss"
                                        >
                                            <X style={{ width: '16px', height: '16px' }} />
                                        </button>
                                    </div>
                                )}

                                {/* Action Buttons */}
                                <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                                    <button
                                        onClick={() => {
                                            setShowScheduleForm(null);
                                            setScheduleFormError(null);
                                            setSelectedRound('');
                                            setSelectedTeam('');
                                            setSelectedLocationType('');
                                            setIsAIInterview(false);
                                        }}
                                        style={{
                                            flex: '1',
                                            padding: '14px 18px',
                                            fontSize: '14px',
                                            fontWeight: '600',
                                            color: '#475569',
                                            background: '#f1f5f9',
                                            border: '2px solid #e2e8f0',
                                            borderRadius: '12px',
                                            cursor: 'pointer',
                                            transition: 'all 0.2s ease'
                                        }}
                                        onMouseEnter={(e) => {
                                            e.currentTarget.style.background = '#e2e8f0';
                                            e.currentTarget.style.borderColor = '#cbd5e1';
                                        }}
                                        onMouseLeave={(e) => {
                                            e.currentTarget.style.background = '#f1f5f9';
                                            e.currentTarget.style.borderColor = '#e2e8f0';
                                        }}
                                    >
                                        ✕ Cancel
                                    </button>
                                    <button
                                        onClick={() => handleScheduleSubmit(showScheduleForm)}
                                        disabled={!selectedRound || (!isAIInterview && (!selectedTeam || !selectedLocationType))}
                                        style={{
                                            flex: '1',
                                            padding: '14px 18px',
                                            fontSize: '14px',
                                            fontWeight: '700',
                                            color: '#ffffff',
                                            background: (!selectedRound || (!isAIInterview && (!selectedTeam || !selectedLocationType))) 
                                                ? '#cbd5e1' 
                                                : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                                            border: 'none',
                                            borderRadius: '12px',
                                            cursor: (!selectedRound || (!isAIInterview && (!selectedTeam || !selectedLocationType))) ? 'not-allowed' : 'pointer',
                                            transition: 'all 0.2s ease',
                                            boxShadow: (!selectedRound || (!isAIInterview && (!selectedTeam || !selectedLocationType))) 
                                                ? 'none' 
                                                : '0 6px 20px rgba(102, 126, 234, 0.4)',
                                            letterSpacing: '0.3px'
                                        }}
                                        onMouseEnter={(e) => {
                                            const isValid = selectedRound && (isAIInterview || (selectedTeam && selectedLocationType));
                                            if (isValid) {
                                                e.currentTarget.style.transform = 'translateY(-2px)';
                                                e.currentTarget.style.boxShadow = '0 8px 25px rgba(102, 126, 234, 0.5)';
                                            }
                                        }}
                                        onMouseLeave={(e) => {
                                            const isValid = selectedRound && (isAIInterview || (selectedTeam && selectedLocationType));
                                            if (isValid) {
                                                e.currentTarget.style.transform = 'translateY(0)';
                                                e.currentTarget.style.boxShadow = '0 6px 20px rgba(102, 126, 234, 0.4)';
                                            }
                                        }}
                                    >
                                        ✉️ Send Invitation
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {showReviewModal && selectedApplicant && (
                <div style={{
                    position: 'fixed',
                    inset: 0,
                    background: 'rgba(15, 23, 42, 0.5)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 50
                }}>
                    <div style={{
                        background: '#ffffff',
                        borderRadius: '12px',
                        padding: '20px 24px',
                        width: 'min(420px, 90vw)',
                        boxShadow: '0 20px 60px rgba(15, 23, 42, 0.25)',
                        display: 'grid',
                        gap: '12px'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: '#0f172a' }}>Ask for decision review</h3>
                                <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                                    Send {selectedApplicant.name}&apos;s profile to a reviewer to mark Selected / Rejected / Interview.
                                </p>
                            </div>
                            <button
                                onClick={() => { setShowReviewModal(null); setReviewEmail(''); setSelectedApplicant(null); }}
                                style={{
                                    border: 'none',
                                    background: 'transparent',
                                    cursor: 'pointer',
                                    color: '#94a3b8',
                                    padding: '4px'
                                }}
                            >
                                <X style={{ width: '16px', height: '16px' }} />
                            </button>
                        </div>

                        <div style={{ fontSize: '12px', color: '#0f172a', background: '#f8fafc', borderRadius: '8px', padding: '10px 12px', border: '1px solid #e2e8f0' }}>
                            <div style={{ fontWeight: 600 }}>{selectedApplicant.name}</div>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>{selectedApplicant.email}</div>
                        </div>

                        <label style={{ display: 'grid', gap: '6px', fontSize: '13px', color: '#0f172a' }}>
                            Reviewer email
                            <input
                                type="email"
                                value={reviewEmail}
                                onChange={(e) => setReviewEmail(e.target.value)}
                                placeholder="reviewer@example.com"
                                style={{
                                    padding: '10px 12px',
                                    borderRadius: '8px',
                                    border: '1px solid #e2e8f0',
                                    fontSize: '13px',
                                    outline: 'none'
                                }}
                                onFocus={(e) => {
                                    e.currentTarget.style.borderColor = '#2563eb';
                                    e.currentTarget.style.boxShadow = '0 0 0 1px rgba(37, 99, 235, 0.2)';
                                }}
                                onBlur={(e) => {
                                    e.currentTarget.style.borderColor = '#e2e8f0';
                                    e.currentTarget.style.boxShadow = 'none';
                                }}
                            />
                        </label>

                        <button
                            onClick={submitReviewRequest}
                            disabled={sendingReview || !reviewEmail}
                            style={{
                                marginTop: '4px',
                                padding: '10px 14px',
                                borderRadius: '8px',
                                border: 'none',
                                background: sendingReview ? 'linear-gradient(to right, #93c5fd, #60a5fa)' : 'linear-gradient(to right, #2563eb, #1d4ed8)',
                                color: '#ffffff',
                                fontWeight: 600,
                                fontSize: '14px',
                                cursor: sendingReview || !reviewEmail ? 'not-allowed' : 'pointer',
                                opacity: sendingReview || !reviewEmail ? 0.8 : 1,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px'
                            }}
                        >
                            {sendingReview ? 'Sending review request...' : 'Send review request'}
                        </button>
                    </div>
                </div>
            )}

            {/* AI Interview Transcript Modal */}
            {showTranscriptModal && selectedTranscript && (
                <div style={{
                    position: 'fixed',
                    inset: 0,
                    background: 'rgba(15, 23, 42, 0.7)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 60,
                    padding: '20px'
                }}
                onClick={() => setShowTranscriptModal(false)}>
                    <div style={{
                        background: '#ffffff',
                        borderRadius: 16,
                        width: 'min(900px, 95vw)',
                        maxHeight: '92vh',
                        overflow: 'hidden',
                        boxShadow: '0 24px 60px rgba(15, 23, 42, 0.45)',
                        display: 'flex',
                        flexDirection: 'column'
                    }}
                    onClick={(e) => e.stopPropagation()}>
                        {/* Header */}
                        <div style={{
                            background: '#F9FAFB',
                            padding: '18px 22px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderBottom: '1px solid #E5E7EB'
                        }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: '#111827' }}>
                                    AI Interview Transcript
                                </h3>
                                <p style={{ margin: '4px 0 0 0', fontSize: 13, color: '#6B7280' }}>
                                    {selectedTranscript.applicant_name} • {selectedTranscript.round}
                                </p>
                            </div>
                            <button
                                onClick={() => setShowTranscriptModal(false)}
                                style={{
                                    background: '#E5E7EB',
                                    border: 'none',
                                    borderRadius: 999,
                                    padding: 8,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                }}
                            >
                                <X style={{ width: 18, height: 18, color: '#4B5563' }} />
                            </button>
                        </div>

                        {/* LLM Evaluation (score + suggestion) */}
                        {selectedTranscript.llm_evaluation && (
                            <div style={{
                                padding: '14px 22px',
                                background: '#F0FDF4',
                                borderBottom: '1px solid #BBF7D0',
                                margin: 0
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
                                    <span style={{ fontSize: 13, fontWeight: 600, color: '#166534' }}>Panel evaluation</span>
                                    <span style={{
                                        padding: '4px 12px',
                                        borderRadius: 999,
                                        background: selectedTranscript.llm_evaluation.score >= 70 ? '#22c55e' : selectedTranscript.llm_evaluation.score >= 50 ? '#eab308' : '#ef4444',
                                        color: '#fff',
                                        fontSize: 14,
                                        fontWeight: 700
                                    }}>
                                        Score: {selectedTranscript.llm_evaluation.score}/100
                                    </span>
                                </div>
                                <p style={{ margin: 0, fontSize: 13, color: '#14532d', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                                    {selectedTranscript.llm_evaluation.suggestion}
                                </p>
                            </div>
                        )}

                        {/* Scrollable: Transcript + Face/Eye Full Log */}
                        <div style={{
                            flex: 1,
                            overflowY: 'auto',
                            padding: 22,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 20
                        }}>
                            {selectedTranscript.transcript && selectedTranscript.transcript.length > 0 ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                                    {selectedTranscript.transcript.map((msg: any, idx: number) => (
                                        <div key={idx} style={{
                                            display: 'flex',
                                            gap: '12px',
                                            alignItems: 'flex-start',
                                            padding: 14,
                                            background: msg.role === 'assistant' 
                                                ? '#EFF6FF'
                                                : '#F9FAFB',
                                            borderRadius: 12,
                                            borderLeft: `4px solid ${msg.role === 'assistant' ? '#667eea' : '#10b981'}`
                                        }}>
                                            <div style={{
                                                width: 32,
                                                height: 32,
                                                borderRadius: 999,
                                                background: msg.role === 'assistant' ? '#667eea' : '#10b981',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                fontSize: 16,
                                                flexShrink: 0
                                            }}>
                                                {msg.role === 'assistant' ? '🤖' : '👤'}
                                            </div>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{
                                                    fontSize: 11,
                                                    color: '#6B7280',
                                                    marginBottom: 6,
                                                    fontWeight: 600
                                                }}>
                                                    {msg.role === 'assistant' ? 'AI Interviewer' : 'Candidate'} • {new Date(msg.timestamp).toLocaleTimeString()}
                                                </div>
                                                <div style={{
                                                    fontSize: 13,
                                                    color: '#111827',
                                                    lineHeight: 1.6,
                                                    wordWrap: 'break-word'
                                                }}>
                                                    {msg.text}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div style={{
                                    textAlign: 'center',
                                    padding: '40px',
                                    color: '#94a3b8'
                                }}>
                                    No transcript available
                                </div>
                            )}

                            {/* Face & Eye Annotated Video + Full Log */}
                            {selectedTranscript.face_eye_metrics && !selectedTranscript.face_eye_metrics.error && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                    {(selectedTranscript.face_eye_metrics.annotated_video_url || selectedTranscript.camera_recording_path) && (() => {
                                        const videoUrl = presignedVideoUrl || getStorageUrl(selectedTranscript.face_eye_metrics.annotated_video_url || selectedTranscript.camera_recording_path);
                                        return (
                                        <div style={{ background: '#1e293b', borderRadius: '12px', overflow: 'hidden', border: '1px solid #334155' }}>
                                            <div style={{ padding: '10px 14px', background: '#1e40af', color: '#fff', fontWeight: 600, fontSize: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                                <span>📹 Face & Eye Annotated Video</span>
                                                {videoUrl && (
                                                <a href={videoUrl} target="_blank" rel="noopener noreferrer" download style={{ padding: '6px 12px', background: 'rgba(255,255,255,0.2)', color: '#fff', borderRadius: '8px', fontSize: '11px', fontWeight: 600, textDecoration: 'none' }}>
                                                    🎬 Open / Download Video
                                                </a>
                                                )}
                                            </div>
                                            <div style={{ padding: '12px' }}>
                                                {loadingPresignedVideo ? (
                                                    <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>Loading video...</div>
                                                ) : videoUrl ? (
                                                    <>
                                                        <video
                                                            src={videoUrl}
                                                            controls
                                                            style={{ width: '100%', maxHeight: '360px', borderRadius: '8px' }}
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
                                <div style={{
                                    background: '#0f172a',
                                    borderRadius: '12px',
                                    border: '1px solid #334155',
                                    overflow: 'hidden'
                                }}>
                                    <div style={{ padding: '12px 16px', background: '#1e40af', color: '#fff', fontWeight: 700, fontSize: '13px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span>UNIFIED EYE, FACE & PERSON TRACKING LOG</span>
                                        {selectedTranscript.face_eye_metrics.full_log_file_url && (
                                            <a href={selectedTranscript.face_eye_metrics.full_log_file_url} target="_blank" rel="noopener noreferrer" style={{ color: '#93c5fd', fontSize: '12px', textDecoration: 'none' }}>
                                                Download .txt
                                            </a>
                                        )}
                                    </div>
                                    <div style={{ maxHeight: '450px', overflowY: 'auto', overflowX: 'auto', padding: '16px' }}>
                                        {selectedTranscript.face_eye_metrics.full_log ? (
                                            <pre style={{
                                                margin: 0,
                                                fontSize: '11px',
                                                fontFamily: 'ui-monospace, monospace',
                                                color: '#e2e8f0',
                                                whiteSpace: 'pre',
                                                lineHeight: 1.4
                                            }}>
                                                {selectedTranscript.face_eye_metrics.full_log}
                                            </pre>
                                        ) : (
                                            <div style={{ fontSize: '12px', color: '#94a3b8' }}>No tracking log available (older recordings).</div>
                                        )}
                                    </div>
                                </div>
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div style={{
                            padding: '16px 24px',
                            borderTop: '1px solid #e2e8f0',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            background: '#f8fafc'
                        }}>
                            <div style={{ fontSize: '12px', color: '#64748b' }}>
                                Session: {selectedTranscript.session_id}
                            </div>
                            <button
                                onClick={() => {
                                    const text = selectedTranscript.transcript
                                        .map((msg: any) => `[${new Date(msg.timestamp).toLocaleTimeString()}] ${msg.role === 'assistant' ? 'AI' : 'Candidate'}: ${msg.text}`)
                                        .join('\n\n');
                                    const blob = new Blob([text], { type: 'text/plain' });
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement('a');
                                    a.href = url;
                                    a.download = `transcript_${selectedTranscript.session_id}.txt`;
                                    a.click();
                                    URL.revokeObjectURL(url);
                                }}
                                style={{
                                    padding: '10px 16px',
                                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '8px',
                                    fontSize: '13px',
                                    fontWeight: '600',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px'
                                }}
                            >
                                📥 Download Transcript
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showBulkAdd && selectedJobId && (
                <BulkAddCandidatesModal
                    jobId={selectedJobId}
                    jobTitle={(() => { const j = ongoingJobs.find((x) => x.job_id === selectedJobId); return j ? `${j.role} · ${j.location}` : ''; })()}
                    onClose={() => setShowBulkAdd(false)}
                    onFinished={() => fetchApplicants(selectedJobId)}
                />
            )}

            {/* Add keyframe animations */}
            <style>{`
                @media (max-width: 860px) {
                    .mj-layout { flex-direction: column !important; padding: 16px !important; gap: 16px !important; }
                    .mj-sidebar { width: 100% !important; position: static !important; box-sizing: border-box; }
                    .mj-layout > main { width: 100%; }
                }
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
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                @keyframes slideUpFade {
                    from {
                        opacity: 0;
                        transform: translateY(20px) scale(0.95);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0) scale(1);
                    }
                }
            `}</style>
            </div>
        </>
    );
}

// Applicant Card Component
const ApplicantCard = ({
    applicant,
    onStatusChange,
    updatingStatus,
    formatDate,
    getStatusColor,
    viewMode = 'default',
    teams = [],
    showScheduleForm = false,
    onOpenScheduleForm,
    onCloseScheduleForm,
    selectedRound = '',
    selectedTeam = '',
    selectedLocationType = '',
    onRoundChange,
    onTeamChange,
    onLocationTypeChange,
    onSubmitSchedule
}: {
    applicant: Applicant;
    onStatusChange: (email: string, status: string) => void;
    updatingStatus: boolean;
    formatDate: (date: string) => string;
    getStatusColor: (status: string) => string;
    viewMode?: 'default' | 'conduct' | 'view_only';
    teams?: any[];
    showScheduleForm?: boolean;
    onOpenScheduleForm?: (email: string) => void;
    onCloseScheduleForm?: () => void;
    selectedRound?: string;
    selectedTeam?: string;
    selectedLocationType?: string;
    onRoundChange?: (round: string) => void;
    onTeamChange?: (team: string) => void;
    onLocationTypeChange?: (locationType: string) => void;
    onSubmitSchedule?: (email: string) => void;
}) => {
    const [showDetails, setShowDetails] = useState(false);
    const [showPreviousRounds, setShowPreviousRounds] = useState(false);
    const isConductMode = viewMode === 'conduct';
    const isViewOnly = viewMode === 'view_only';

    const statusOptions = [
        { value: 'decision_pending', label: 'Decision Pending' },
        { value: 'selected_for_interview', label: 'Selected for Interview' },
        { value: 'selected', label: 'Selected' },
        { value: 'rejected', label: 'Rejected' }
    ];

    if (isConductMode) {
        return (
            <div style={{
                border: '1px solid #d8b4fe',
                borderRadius: '12px',
                padding: '16px',
                transition: 'all 0.2s ease-in-out',
                boxShadow: '0 2px 10px rgba(168, 85, 247, 0.15)',
                background: 'linear-gradient(135deg, #faf5ff 0%, #f3e8ff 100%)',
                transform: 'translateY(0)'
            }}
            onMouseEnter={(e) => {
                e.currentTarget.style.boxShadow = '0 6px 16px rgba(168, 85, 247, 0.25)';
                e.currentTarget.style.transform = 'translateY(-2px)';
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.boxShadow = '0 2px 10px rgba(168, 85, 247, 0.15)';
                e.currentTarget.style.transform = 'translateY(0)';
            }}>
                {/* Name/Email on Left, Buttons on Right - SAME LINE */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '12px' , flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: '160px' }}>
                        <h3 style={{ fontWeight: '600', color: '#6b21a8', fontSize: '15px', margin: '0 0 4px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            <CandidateName jobId={applicant.job_id} email={applicant.email} name={applicant.name} />
                        </h3>
                        <p style={{ fontSize: '12px', color: '#7e22ce', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {applicant.email}
                        </p>
                    </div>
                    
                    {/* Buttons on Right */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, flexWrap: 'wrap' }}>
                        {(applicant.resume_url || applicant.profile?.resume_url || applicant.additional_details || applicant.profile?.additional_details) && (
                            <button
                                onClick={() => setShowDetails(!showDetails)}
                                style={{
                                    fontSize: '11px',
                                    color: '#2563eb',
                                    fontWeight: '500',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '4px',
                                    padding: '6px 12px',
                                    background: showDetails ? '#dbeafe' : '#eff6ff',
                                    border: `1px solid ${showDetails ? '#93c5fd' : '#bfdbfe'}`,
                                    borderRadius: '6px',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                    whiteSpace: 'nowrap'
                                }}
                                onMouseEnter={(e) => e.currentTarget.style.background = '#bfdbfe'}
                                onMouseLeave={(e) => e.currentTarget.style.background = showDetails ? '#dbeafe' : '#eff6ff'}
                            >
                                {showDetails ? '▼' : '▶'} Details
                            </button>
                        )}
                        {(applicant.status !== 'decision_pending' && applicant.status !== 'applied') && (
                            <button
                                onClick={() => setShowPreviousRounds(!showPreviousRounds)}
                                disabled={!applicant.previous_rounds || applicant.previous_rounds.length === 0}
                                style={{
                                    fontSize: '11px',
                                    color: (!applicant.previous_rounds || applicant.previous_rounds.length === 0) ? '#94a3b8' : '#475569',
                                    fontWeight: '500',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '4px',
                                    padding: '6px 12px',
                                    background: showPreviousRounds ? '#f1f5f9' : '#ffffff',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '6px',
                                    cursor: (!applicant.previous_rounds || applicant.previous_rounds.length === 0) ? 'not-allowed' : 'pointer',
                                    opacity: (!applicant.previous_rounds || applicant.previous_rounds.length === 0) ? 0.5 : 1,
                                    transition: 'all 0.15s ease',
                                    whiteSpace: 'nowrap'
                                }}
                                onMouseEnter={(e) => {
                                    if (applicant.previous_rounds && applicant.previous_rounds.length > 0) {
                                        e.currentTarget.style.background = '#e2e8f0';
                                    }
                                }}
                                onMouseLeave={(e) => {
                                    if (applicant.previous_rounds && applicant.previous_rounds.length > 0) {
                                        e.currentTarget.style.background = showPreviousRounds ? '#f1f5f9' : '#ffffff';
                                    }
                                }}
                            >
                                Rounds {applicant.previous_rounds && applicant.previous_rounds.length > 0 && `(${applicant.previous_rounds.length})`}
                            </button>
                        )}
                        {applicant.status === 'invitation_sent' ? (
                            <div style={{
                                fontSize: '11px',
                                color: '#475569',
                                background: '#f1f5f9',
                                fontWeight: '500',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '4px',
                                borderRadius: '6px',
                                padding: '6px 12px',
                                border: '1px solid #cbd5e1',
                                whiteSpace: 'nowrap'
                            }}>
                                <Calendar style={{ width: '13px', height: '13px' }} />
                                Invited
                            </div>
                        ) : (
                            <button
                                onClick={() => onOpenScheduleForm?.(applicant.email)}
                                style={{
                                    fontSize: '11px',
                                    color: '#ffffff',
                                    background: 'linear-gradient(to right, #2563eb, #1d4ed8)',
                                    fontWeight: '500',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '4px',
                                    borderRadius: '6px',
                                    padding: '6px 12px',
                                    border: 'none',
                                    cursor: 'pointer',
                                    boxShadow: '0 2px 6px rgba(37, 99, 235, 0.3)',
                                    transition: 'all 0.15s ease',
                                    whiteSpace: 'nowrap'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.background = 'linear-gradient(to right, #1d4ed8, #1e40af)';
                                    e.currentTarget.style.boxShadow = '0 4px 10px rgba(37, 99, 235, 0.4)';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.background = 'linear-gradient(to right, #2563eb, #1d4ed8)';
                                    e.currentTarget.style.boxShadow = '0 2px 6px rgba(37, 99, 235, 0.3)';
                                }}
                            >
                                <Calendar style={{ width: '13px', height: '13px' }} />
                                Schedule
                            </button>
                        )}
                    </div>
                </div>

                {/* Details Section - Resume & AI Analysis */}
                {showDetails && (
                    <div style={{
                        marginTop: '12px',
                        padding: '14px',
                        background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)',
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0',
                        fontSize: '11px'
                    }}>
                        {(applicant.resume_url || applicant.profile?.resume_url) && (
                            <div style={{ marginBottom: '12px', padding: '10px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <span style={{ fontWeight: '600', color: '#475569' }}>📄 Resume:</span>
                                    <a 
                                        href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')} 
                                        target="_blank" 
                                        rel="noopener noreferrer" 
                                        style={{
                                            color: '#2563eb',
                                            textDecoration: 'none',
                                            fontWeight: '500',
                                            transition: 'all 0.15s ease'
                                        }}
                                        onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                        onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                    >
                                        View Resume →
                                    </a>
                                </p>
                            </div>
                        )}
                        {(applicant.additional_details || applicant.profile?.additional_details) && (
                            <div style={{
                                marginBottom: '12px',
                                padding: '14px',
                                background: 'linear-gradient(to bottom right, #f0f9ff, #e0f2fe)',
                                borderRadius: '8px',
                                border: '1px solid #bae6fd',
                                maxHeight: '350px',
                                overflowY: 'auto'
                            }}>
                                <div style={{ fontSize: '11px', lineHeight: '1.8', color: '#475569' }}>
                                    {(() => {
                                        const details = applicant.additional_details || applicant.profile?.additional_details || '';
                                        const lines = details.split('\n').filter((l: string) => l.trim());
                                        return lines.map((line: string, idx: number) => {
                                            const trimmed = line.trim();
                                            
                                            // Main section headers (no colon, all caps or title case without value)
                                            if (!trimmed.includes(':') || trimmed.match(/^[A-Z][a-z\s]+$/)) {
                                                return (
                                                    <p key={idx} style={{
                                                        fontWeight: '700',
                                                        color: '#1e40af',
                                                        fontSize: '12px',
                                                        margin: idx === 0 ? '0 0 12px 0' : '16px 0 12px 0',
                                                        textTransform: 'uppercase',
                                                        letterSpacing: '0.5px'
                                                    }}>
                                                        {trimmed}
                                                    </p>
                                                );
                                            }
                                            
                                            // Key-value pairs
                                            const colonIndex = trimmed.indexOf(':');
                                            if (colonIndex > 0) {
                                                const key = trimmed.substring(0, colonIndex).trim();
                                                const value = trimmed.substring(colonIndex + 1).trim();
                                                
                                                return (
                                                    <div key={idx} style={{ marginBottom: '8px', paddingLeft: '0' }}>
                                                        <p style={{ margin: 0 }}>
                                                            <span style={{ 
                                                                fontWeight: '600', 
                                                                color: '#0c4a6e',
                                                                fontSize: '11px'
                                                            }}>
                                                                {key}:
                                                            </span>
                                                            <span style={{ 
                                                                marginLeft: '6px',
                                                                color: '#475569'
                                                            }}>
                                                                {value}
                                                            </span>
                                                        </p>
                                                    </div>
                                                );
                                            }
                                            
                                            // Regular text
                                            return (
                                                <p key={idx} style={{ margin: '4px 0', color: '#64748b' }}>
                                                    {trimmed}
                                                </p>
                                            );
                                        });
                                    })()}
                                </div>
                            </div>
                        )}
                        {applicant.applied_at && (
                            <div style={{ padding: '10px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                <p style={{ margin: 0, fontSize: '11px', color: '#64748b' }}>
                                    <span style={{ fontWeight: '600', color: '#475569' }}>📅 Applied:</span> {formatDate(applicant.applied_at)}
                                </p>
                            </div>
                        )}
                    </div>
                )}

                {/* Show ongoing rounds */}
                {applicant.ongoing_rounds && applicant.ongoing_rounds.length > 0 && (
                    <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <p style={{ fontSize: '12px', fontWeight: '600', color: '#475569', margin: 0 }}>📍 Ongoing Rounds:</p>
                        {applicant.ongoing_rounds.map((round: any, idx: number) => {
                            // Determine if this round is currently ongoing based on date/time
                            const roundDateTime = new Date(`${round.interview_date} ${round.interview_time}`);
                            const now = new Date();
                            const daysDiff = Math.floor((roundDateTime.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                            const isToday = daysDiff === 0 && roundDateTime.toDateString() === now.toDateString();
                            const isPast = roundDateTime < now;
                            
                            // Determine status badge
                            let statusBadge = { text: '📅 Scheduled', color: '#3b82f6', bg: '#dbeafe' };
                            if (isToday) {
                                statusBadge = { text: '🔴 Today', color: '#dc2626', bg: '#fee2e2' };
                            } else if (isPast && round.status !== 'completed') {
                                statusBadge = { text: '⏳ Pending Feedback', color: '#f59e0b', bg: '#fef3c7' };
                            } else if (round.status === 'completed' || round.scores) {
                                statusBadge = { text: '✅ Completed', color: '#16a34a', bg: '#dcfce7' };
                            } else if (daysDiff === 1) {
                                statusBadge = { text: '⚡ Tomorrow', color: '#8b5cf6', bg: '#ede9fe' };
                            }
                            
                            return (
                                <div key={idx} style={{
                                    background: round.scores || round.status === 'completed' 
                                        ? 'linear-gradient(to bottom right, #f0fdf4, #dcfce7)' 
                                        : isToday 
                                        ? 'linear-gradient(to bottom right, #fef2f2, #fee2e2)'
                                        : 'linear-gradient(to bottom right, #dbeafe, #bfdbfe)',
                                    border: round.scores || round.status === 'completed'
                                        ? '2px solid #16a34a'
                                        : isToday
                                        ? '2px solid #dc2626'
                                        : '1px solid #93c5fd',
                                    borderRadius: '10px',
                                    padding: '14px',
                                    fontSize: '12px',
                                    boxShadow: '0 2px 6px rgba(37, 99, 235, 0.1)',
                                    position: 'relative'
                                }}>
                                    {/* Status Badge */}
                                    <div style={{
                                        position: 'absolute',
                                        top: '10px',
                                        right: '10px',
                                        padding: '4px 10px',
                                        borderRadius: '12px',
                                        fontSize: '10px',
                                        fontWeight: '700',
                                        color: statusBadge.color,
                                        background: statusBadge.bg,
                                        border: `1px solid ${statusBadge.color}30`
                                    }}>
                                        {statusBadge.text}
                                    </div>
                                    
                                    <p style={{ fontWeight: '600', color: '#1e293b', margin: '0 0 6px 0', paddingRight: '120px' }}>
                                        <span style={{ color: '#2563eb' }}>Round:</span> {round.round}
                                    </p>
                                    <p style={{ color: '#475569', margin: '4px 0' }}>
                                        <span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name} ({round.interviewer_email})
                                    </p>
                                    <p style={{ color: '#475569', margin: '4px 0' }}>
                                        <span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}
                                    </p>
                                    <p style={{ color: '#475569', margin: '4px 0' }}>
                                        <span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}
                                    </p>
                                    {round.location_type && (
                                        <p style={{ color: '#475569', margin: '4px 0' }}>
                                            <span style={{ fontWeight: '600' }}>Location Type:</span> {round.location_type === 'online' ? '💻 Online' : '🏢 Offline'}
                                        </p>
                                    )}
                                    {round.location_type === 'online' && round.meeting_link && (
                                        <p style={{ color: '#475569', margin: '4px 0' }}>
                                            <span style={{ fontWeight: '600' }}>Meeting:</span>{' '}
                                            <a href={round.meeting_link} target="_blank" rel="noopener noreferrer" style={{
                                                color: '#2563eb',
                                                textDecoration: 'none',
                                                wordBreak: 'break-all',
                                                transition: 'all 0.15s ease'
                                            }}
                                            onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                            onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}>
                                                {round.meeting_link}
                                            </a>
                                        </p>
                                    )}
                                    {round.location_type === 'offline' && round.location && (
                                        <p style={{ color: '#475569', margin: '4px 0' }}>
                                            <span style={{ fontWeight: '600' }}>Location:</span> {round.location}
                                        </p>
                                    )}
                                    
                                    {/* Show scores if available */}
                                    {round.scores && (
                                        <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '2px solid #86efac' }}>
                                            <p style={{ fontWeight: '700', color: '#16a34a', margin: '0 0 8px 0', fontSize: '12px' }}>📊 Interview Scores:</p>
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px', fontSize: '11px' }}>
                                                {Object.entries(round.scores).map(([key, value]: [string, any]) => (
                                                    <p key={key} style={{ color: '#475569', margin: 0 }}>
                                                        <span style={{ fontWeight: '600' }}>{key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}:</span> {value}/5
                                                    </p>
                                                ))}
                                            </div>
                                            
                                            {/* Show comments if available */}
                                            {round.comments && (
                                                <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '2px solid #86efac' }}>
                                                    <p style={{ fontWeight: '700', color: '#16a34a', margin: '0 0 8px 0', fontSize: '12px' }}>💬 Comments:</p>
                                                    <p style={{ 
                                                        color: '#475569', 
                                                        margin: 0, 
                                                        fontSize: '11px',
                                                        lineHeight: '1.5',
                                                        padding: '8px 12px',
                                                        background: '#dcfce7',
                                                        borderRadius: '6px',
                                                        whiteSpace: 'pre-wrap',
                                                        wordBreak: 'break-word'
                                                    }}>
                                                        {round.comments}
                                                    </p>
                                                </div>
                                            )}
                                            
                                            {/* Show average score */}
                                            {(() => {
                                                const scores = Object.values(round.scores) as number[];
                                                const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
                                                return (
                                                    <p style={{ 
                                                        marginTop: '8px', 
                                                        padding: '6px 10px',
                                                        background: '#dcfce7',
                                                        borderRadius: '6px',
                                                        color: '#16a34a', 
                                                        fontWeight: '700',
                                                        fontSize: '11px',
                                                        margin: '8px 0 0 0'
                                                    }}>
                                                        Average Score: {avg}/5
                                                    </p>
                                                );
                                            })()}
                                        </div>
                                    )}
                                    
                                    {/* Show outcome if available */}
                                    {round.interview_outcome && (
                                        <p style={{ 
                                            marginTop: '8px', 
                                            padding: '6px 10px',
                                            background: round.interview_outcome === 'selected' || round.interview_outcome === 'proceed'
                                                ? '#dcfce7' 
                                                : '#fee2e2',
                                            borderRadius: '6px',
                                            color: round.interview_outcome === 'selected' || round.interview_outcome === 'proceed'
                                                ? '#16a34a' 
                                                : '#dc2626',
                                            fontWeight: '600',
                                            fontSize: '11px',
                                            margin: '8px 0 0 0'
                                        }}>
                                            <span style={{ fontWeight: '700' }}>Outcome:</span> {round.interview_outcome.toUpperCase()}
                                        </p>
                                    )}
                                    
                                    {/* Show candidate attendance if available */}
                                    {round.candidate_attended && (
                                        <p style={{ color: '#475569', margin: '8px 0 0 0', fontSize: '11px' }}>
                                            <span style={{ fontWeight: '600' }}>Attended:</span> {round.candidate_attended}
                                        </p>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Show previous rounds - Hide for decision pending status */}
                {showPreviousRounds && applicant.previous_rounds && applicant.previous_rounds.length > 0 && 
                 applicant.status !== 'decision_pending' && applicant.status !== 'applied' && (
                    <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <p style={{ fontSize: '12px', fontWeight: '600', color: '#475569', margin: 0 }}>📜 Previous Rounds:</p>
                        {applicant.previous_rounds.map((round: any, idx: number) => (
                            <div key={idx} style={{
                                background: 'linear-gradient(to bottom right, #f8fafc, #f1f5f9)',
                                border: '1px solid #e2e8f0',
                                borderRadius: '10px',
                                padding: '14px',
                                fontSize: '12px',
                                boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)'
                            }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                    <p style={{ fontWeight: '600', color: '#1e293b', margin: 0 }}>
                                        <span style={{ color: '#64748b' }}>Round:</span> {round.round}
                                    </p>
                                    {round.type === 'ai_interview' && (
                                        <span style={{
                                            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                            color: 'white',
                                            padding: '4px 8px',
                                            borderRadius: '6px',
                                            fontSize: '10px',
                                            fontWeight: '700',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '4px'
                                        }}>
                                            🤖 AI Interview
                                        </span>
                                    )}
                                </div>
                                {!round.type || round.type !== 'ai_interview' ? (
                                    <p style={{ color: '#475569', margin: '4px 0' }}>
                                        <span style={{ fontWeight: '600' }}>Interviewer:</span> {round.interviewer_name} ({round.interviewer_email})
                                    </p>
                                ) : (
                                    <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        <button
                                            onClick={async () => {
                                                const feedbackId = round.feedback_id;
                                                try {
                                                    console.log('Fetching transcript for feedback_id:', feedbackId);
                                                    const token = localStorage.getItem('access_token');
                                                    if (!token) {
                                                        alert('Please log in again');
                                                        window.location.href = '/company-login';
                                                        return;
                                                    }
                                                    const res = await fetch(
                                                        `${API_BASE_URL}/api/interview-feedback/${feedbackId}`,
                                                        {
                                                            method: 'GET',
                                                            headers: {
                                                                'Authorization': `Bearer ${token}`,
                                                                'Content-Type': 'application/json'
                                                            }
                                                        }
                                                    );
                                                    if (res && res.ok) {
                                                        const data = await res.json();
                                                        console.log('Transcript data:', data);
                                                        console.log('Transcript array:', data.transcript);
                                                        // Use window object to bypass all React closure issues
                                                        (window as any).openTranscriptModal(data);
                                                    } else {
                                                        alert('Failed to load transcript. Status: ' + res.status);
                                                    }
                                                } catch (err) {
                                                    console.error('Error loading transcript:', err);
                                                    alert('Error: ' + (err instanceof Error ? err.message : 'Unknown error'));
                                                }
                                            }}
                                            style={{
                                                padding: '8px 12px',
                                                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                                                color: 'white',
                                                border: 'none',
                                                borderRadius: '8px',
                                                fontSize: '11px',
                                                fontWeight: '600',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '6px'
                                            }}
                                        >
                                            📝 View Transcript
                                        </button>
                                        {round.recording_path && (
                                            <a
                                                href={getStorageUrl(round.recording_path)}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                style={{
                                                    padding: '8px 12px',
                                                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                                    color: 'white',
                                                    border: 'none',
                                                    borderRadius: '8px',
                                                    fontSize: '11px',
                                                    fontWeight: '600',
                                                    cursor: 'pointer',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    gap: '6px',
                                                    textDecoration: 'none'
                                                }}
                                            >
                                                🎥 Download Recording
                                            </a>
                                        )}
                                    </div>
                                )}
                                <p style={{ color: '#475569', margin: '4px 0' }}>
                                    <span style={{ fontWeight: '600' }}>Date:</span> {round.interview_date}
                                </p>
                                <p style={{ color: '#475569', margin: '4px 0' }}>
                                    <span style={{ fontWeight: '600' }}>Time:</span> {round.interview_time}
                                </p>
                                {/* Only show Attended and Outcome for non-AI interviews */}
                                {(!round.type || round.type !== 'ai_interview') && (
                                    <>
                                        <p style={{ color: '#475569', margin: '4px 0' }}>
                                            <span style={{ fontWeight: '600' }}>Attended:</span> {round.candidate_attended}
                                        </p>
                                        <p style={{ color: '#475569', margin: '4px 0' }}>
                                            <span style={{ fontWeight: '600' }}>Outcome:</span> {round.interview_outcome}
                                        </p>
                                    </>
                                )}
                                {round.scores && (
                                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #cbd5e1' }}>
                                        <p style={{ fontWeight: '600', color: '#1e293b', margin: '0 0 8px 0', fontSize: '12px' }}>📊 Scores:</p>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px', fontSize: '11px' }}>
                                            {Object.entries(round.scores).map(([key, value]: [string, any]) => (
                                                <p key={key} style={{ color: '#475569', margin: 0 }}>
                                                    <span style={{ fontWeight: '600' }}>{key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}:</span> {value}/5
                                                </p>
                                            ))}
                                        </div>
                                        {round.comments && (
                                            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #cbd5e1' }}>
                                                <p style={{ fontWeight: '600', color: '#1e293b', margin: '0 0 8px 0', fontSize: '12px' }}>💬 Comments:</p>
                                                <p style={{ 
                                                    color: '#475569', 
                                                    margin: 0, 
                                                    fontSize: '11px',
                                                    lineHeight: '1.5',
                                                    padding: '8px 12px',
                                                    background: '#f8fafc',
                                                    borderRadius: '6px',
                                                    whiteSpace: 'pre-wrap',
                                                    wordBreak: 'break-word'
                                                }}>
                                                    {round.comments}
                                                </p>
                                            </div>
                                        )}
                                        {(() => {
                                            const scores = Object.values(round.scores) as number[];
                                            const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
                                            return (
                                                <p style={{ 
                                                    marginTop: '8px', 
                                                    padding: '6px 10px',
                                                    background: '#f1f5f9',
                                                    borderRadius: '6px',
                                                    color: '#475569', 
                                                    fontWeight: '700',
                                                    fontSize: '11px',
                                                    margin: '8px 0 0 0'
                                                }}>
                                                    Average Score: {avg}/5
                                                </p>
                                            );
                                        })()}
                                    </div>
                                )}
                                {round.reason && (
                                    <p style={{ color: '#475569', marginTop: '8px', margin: 0 }}>
                                        <span style={{ fontWeight: '600' }}>Reason:</span> {round.reason}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {(!applicant.previous_rounds || applicant.previous_rounds.length === 0) && 
                 applicant.status !== 'decision_pending' && applicant.status !== 'applied' && showPreviousRounds && (
                    <p style={{ fontSize: '11px', color: '#94a3b8', marginTop: '8px', marginBottom: '0', fontStyle: 'italic' }}>
                        No previous rounds yet.
                    </p>
                )}
            </div>
        );
    }

    return (
        <div style={{
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            padding: '20px',
            transition: 'all 0.2s ease-in-out',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
            background: 'linear-gradient(to bottom right, #ffffff, #f8fafc)',
            transform: 'translateY(0)'
        }}
        onMouseEnter={(e) => {
            e.currentTarget.style.boxShadow = '0 8px 20px rgba(0, 0, 0, 0.1)';
            e.currentTarget.style.transform = 'translateY(-4px)';
        }}
        onMouseLeave={(e) => {
            e.currentTarget.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.04)';
            e.currentTarget.style.transform = 'translateY(0)';
        }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '16px' }}>
                <div style={{ flex: 1 }}>
                    <h3 style={{ fontWeight: '600', color: '#1e293b', fontSize: '16px', margin: 0 }}><CandidateName jobId={applicant.job_id} email={applicant.email} name={applicant.name} /></h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
                        <Mail style={{ width: '14px', height: '14px', color: '#64748b' }} />
                        <p style={{ fontSize: '13px', color: '#64748b', margin: 0 }}>{applicant.email}</p>
                    </div>
                    <p style={{ fontSize: '11px', color: '#94a3b8', marginTop: '6px', margin: 0 }}>
                        📅 Applied: {formatDate(applicant.applied_at)}
                    </p>
                </div>
                <span className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(applicant.status || 'applied')}`}>
                    {(applicant.status || 'applied').replace('_', ' ').toUpperCase()}
                </span>
            </div>

            {/* Show ongoing rounds */}
            {applicant.ongoing_rounds && applicant.ongoing_rounds.length > 0 && (
                <div className="mb-3 space-y-2">
                    <p className="text-xs font-medium text-slate-700">Ongoing Rounds:</p>
                    {applicant.ongoing_rounds.map((round: any, idx: number) => (
                        <div key={idx} className="bg-blue-50 border border-blue-200 rounded p-3 text-xs">
                            <p className="font-medium text-slate-900"><strong>Round:</strong> {round.round}</p>
                            <p className="text-slate-700"><strong>Interviewer:</strong> {round.interviewer_name} ({round.interviewer_email})</p>
                            <p className="text-slate-700"><strong>Date:</strong> {round.interview_date}</p>
                            <p className="text-slate-700"><strong>Time:</strong> {round.interview_time}</p>
                            {round.location_type && (
                                <p className="text-slate-700"><strong>Location Type:</strong> {round.location_type === 'online' ? 'Online' : 'Offline'}</p>
                            )}
                            {round.location_type === 'online' && round.meeting_link && (
                                <p className="text-slate-700"><strong>Meeting:</strong> <a href={round.meeting_link} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline break-all">{round.meeting_link}</a></p>
                            )}
                            {round.location_type === 'offline' && round.location && (
                                <p className="text-slate-700"><strong>Location:</strong> {round.location}</p>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Previous Rounds Toggle - Hide for decision pending status */}
            {applicant.previous_rounds && applicant.previous_rounds.length > 0 && 
             applicant.status !== 'decision_pending' && applicant.status !== 'applied' && (
                <div className="mb-3">
                    <button
                        onClick={() => setShowPreviousRounds(!showPreviousRounds)}
                        className="w-full text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center justify-center gap-1 border border-blue-200 rounded-lg py-2 bg-blue-50"
                    >
                        <UserCheck className="w-3 h-3" />
                        {showPreviousRounds ? 'Hide' : 'View'} Previous Rounds ({applicant.previous_rounds.length})
                    </button>
                </div>
            )}

            {/* Show previous rounds */}
            {showPreviousRounds && applicant.previous_rounds && applicant.previous_rounds.length > 0 && (
                <div className="mb-3 space-y-2">
                    <p className="text-xs font-medium text-slate-700">Previous Rounds:</p>
                    {applicant.previous_rounds.map((round: any, idx: number) => (
                        <div key={idx} className="bg-slate-50 border border-slate-200 rounded p-3 text-xs">
                            <p className="font-medium text-slate-900"><strong>Round:</strong> {round.round}</p>
                            <p className="text-slate-700"><strong>Interviewer:</strong> {round.interviewer_name} ({round.interviewer_email})</p>
                            <p className="text-slate-700"><strong>Date:</strong> {round.interview_date}</p>
                            <p className="text-slate-700"><strong>Time:</strong> {round.interview_time}</p>
                            {round.location_type && (
                                <p className="text-slate-700"><strong>Location Type:</strong> {round.location_type === 'online' ? 'Online' : 'Offline'}</p>
                            )}
                            {round.location_type === 'online' && round.meeting_link && (
                                <p className="text-slate-700"><strong>Meeting:</strong> <a href={round.meeting_link} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline break-all">{round.meeting_link}</a></p>
                            )}
                            {round.location_type === 'offline' && round.location && (
                                <p className="text-slate-700"><strong>Location:</strong> {round.location}</p>
                            )}
                            <p className="text-slate-700"><strong>Attended:</strong> {round.candidate_attended}</p>
                            <p className="text-slate-700"><strong>Outcome:</strong> {round.interview_outcome}</p>
                            {round.scores && (
                                <div className="mt-2 pt-2 border-t border-slate-300">
                                    <p className="font-medium text-slate-900 mb-1">Scores:</p>
                                    <div className="grid grid-cols-2 gap-1 text-xs">
                                        {Object.entries(round.scores).map(([key, value]: [string, any]) => (
                                            <p key={key} className="text-slate-700"><strong>{key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}:</strong> {value}/5</p>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {round.reason && (
                                <p className="text-slate-700 mt-1"><strong>Reason:</strong> {round.reason}</p>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Status Dropdown - Only show if not in view-only mode and not in ongoing rounds */}
            {!isViewOnly && applicant.status !== 'processing' && (
                <div className="mb-3">
                    <select
                        value={applicant.status || 'decision_pending'}
                        onChange={(e) => onStatusChange(applicant.email, e.target.value)}
                        disabled={updatingStatus}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {statusOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                    {updatingStatus && (
                        <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mt-2"></div>
                    )}
                </div>
            )}

            {/* View Details Button */}
            {(applicant.resume_url || applicant.additional_details || applicant.profile?.additional_details) && (
                <button
                    onClick={() => setShowDetails(!showDetails)}
                    className="w-full text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center justify-center gap-1"
                >
                    <FileText className="w-4 h-4" />
                    {showDetails ? 'Hide' : 'View'} Details
                </button>
            )}

            {/* Additional Details */}
            {showDetails && (applicant.additional_details || applicant.profile?.additional_details) && (
                <div className="mt-3 p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <h4 className="text-sm font-semibold text-slate-800 mb-2">AI Comparison Details</h4>
                    <div className="text-xs text-slate-700 whitespace-pre-wrap max-h-60 overflow-y-auto leading-relaxed">
                        {applicant.additional_details || applicant.profile?.additional_details}
                    </div>
                </div>
            )}

            {/* Resume Link */}
            {(applicant.resume_url || applicant.profile?.resume_url) && (
                <a
                    href={getStorageUrl(applicant.resume_url || applicant.profile?.resume_url || '')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700"
                >
                    <Download className="w-3 h-3" />
                    View Resume
                </a>
            )}
        </div>
    );
};

