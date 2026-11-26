import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle, UserCheck, FileText, Mail, User } from 'lucide-react';
import { API_BASE_URL, getStorageUrl } from '../config/api';
import { BrandMark } from './BrandMark';

export function ReviewForm() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const reviewId = searchParams.get('review_id');
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [reviewData, setReviewData] = useState<any>(null);
    const [selectedDecision, setSelectedDecision] = useState<string>('');
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

    useEffect(() => {
        if (!reviewId) {
            setMessage({ type: 'error', text: 'Invalid review form link. Missing review ID.' });
            setLoading(false);
            return;
        }
        fetchReviewData(reviewId);
    }, [reviewId]);

    const fetchReviewData = async (id: string) => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/review-request/${id}`);
            if (res.ok) {
                const data = await res.json();
                if (data.success) {
                    setReviewData(data);
                    // If already submitted, show message
                    if (data.already_submitted) {
                        setMessage({ type: 'success', text: 'This review has already been submitted.' });
                    }
                } else {
                    setMessage({ type: 'error', text: 'Review request not found or expired' });
                }
            } else {
                const errorData = await res.json().catch(() => ({ detail: 'Review request not found' }));
                setMessage({ type: 'error', text: errorData.detail || 'Review request not found or expired' });
            }
        } catch (err) {
            console.error('Failed to fetch review data:', err);
            setMessage({ type: 'error', text: 'Error loading review request. Please check your connection.' });
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async () => {
        if (!selectedDecision || !reviewId) {
            setMessage({ type: 'error', text: 'Please select a decision' });
            return;
        }

        setSubmitting(true);
        setMessage(null);

        try {
            const res = await fetch(`${API_BASE_URL}/api/review-form/${reviewId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ decision: selectedDecision })
            });

            const responseData = await res.json().catch(() => ({}));

            if (res.ok && responseData.success) {
                setMessage({ type: 'success', text: 'Your review has been submitted successfully! Thank you.' });
                // Disable form after successful submission
                setReviewData({ ...reviewData, already_submitted: true, status: selectedDecision });
                setTimeout(() => {
                    navigate('/');
                }, 3000);
            } else {
                setMessage({ type: 'error', text: responseData.detail || 'Failed to submit review. Please try again.' });
            }
        } catch (err: any) {
            console.error('Failed to submit review:', err);
            setMessage({ type: 'error', text: err.message || 'Error submitting review. Please check your connection and try again.' });
        } finally {
            setSubmitting(false);
        }
    };

    const disabledDecision = !!reviewData?.already_submitted;
    const decisionOptions = [
        { value: 'selected', label: 'Selected', hint: 'Candidate is selected for the position', Icon: CheckCircle, color: 'var(--success-text)' },
        { value: 'selected_for_interview', label: 'Interview', hint: 'Candidate should proceed to interview rounds', Icon: UserCheck, color: 'var(--accent-text)' },
        { value: 'rejected', label: 'Rejected', hint: 'Candidate is not suitable for this position', Icon: XCircle, color: 'var(--danger-text)' },
    ];
    const card: React.CSSProperties = { background: 'var(--surface)', borderRadius: '12px', border: '1px solid var(--border)', boxShadow: 'var(--shadow-xs)' };
    const sectionTitle: React.CSSProperties = { fontSize: '15px', fontWeight: 600, color: 'var(--text)', margin: 0 };
    const spinStyle = (
        <style>{`
            @keyframes spin {
                from { transform: rotate(0deg); }
                to { transform: rotate(360deg); }
            }
        `}</style>
    );
    const brandBar = (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '28px' }}>
            <BrandMark size={28} radius={7} />
            <span style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text)' }}>PRISM</span>
        </div>
    );

    if (loading) {
        return (
            <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
                <div style={{ textAlign: 'center' }}>
                    <div style={{
                        width: '28px',
                        height: '28px',
                        border: '2px solid var(--border-strong)',
                        borderTop: '2px solid var(--accent)',
                        borderRadius: '50%',
                        animation: 'spin 0.9s linear infinite',
                        margin: '0 auto 14px'
                    }}></div>
                    <p style={{ color: 'var(--text-muted)', fontSize: '14px', fontWeight: 500, margin: 0 }}>Loading review request...</p>
                </div>
                {spinStyle}
            </div>
        );
    }

    if (!reviewData) {
        return (
            <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
                <div style={{ ...card, padding: 'clamp(24px, 6vw, 36px)', maxWidth: '440px', width: '100%' }}>
                    <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: 'var(--danger-soft)', border: '1px solid var(--danger-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '18px' }}>
                        <XCircle style={{ width: '22px', height: '22px', color: 'var(--danger-text)' }} />
                    </div>
                    <h2 style={{ color: 'var(--text)', margin: '0 0 6px 0', fontSize: '20px', fontWeight: 600 }}>Review Not Found</h2>
                    <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '15px', lineHeight: 1.55 }}>This review request is invalid or has expired.</p>
                </div>
            </div>
        );
    }

    const submitDisabled = !selectedDecision || submitting || reviewData?.already_submitted;

    return (
        <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '32px 16px 56px' }}>
            <div style={{ maxWidth: '640px', margin: '0 auto' }}>
                {brandBar}
                {/* Header */}
                <div style={{ marginBottom: '24px' }}>
                    <h1 style={{ fontSize: '26px', fontWeight: 600, letterSpacing: '-0.015em', color: 'var(--text)', margin: '0 0 6px 0' }}>
                        Candidate Review Request
                    </h1>
                    <p style={{ fontSize: '15px', color: 'var(--text-muted)', margin: 0, lineHeight: 1.55 }}>
                        Please review the candidate profile and provide your decision
                    </p>
                </div>

                {/* Candidate Info Card */}
                <div style={{ ...card, marginBottom: '16px', overflow: 'hidden' }}>
                    <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
                        <h2 style={sectionTitle}>Candidate Information</h2>
                    </div>
                    <div style={{ padding: '4px 20px' }}>
                        {[
                            { Icon: User, label: 'Name', value: reviewData.applicant_name },
                            { Icon: Mail, label: 'Email', value: reviewData.applicant_email },
                        ].map(({ Icon, label, value }, idx, arr) => (
                            <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 0', borderBottom: idx < arr.length - 1 || reviewData.resume_url || reviewData.additional_details ? '1px solid var(--border)' : 'none' }}>
                                <Icon style={{ width: '16px', height: '16px', color: 'var(--text-subtle)', flexShrink: 0 }} />
                                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)', width: '64px', flexShrink: 0 }}>{label}</p>
                                <p style={{ margin: 0, fontSize: '15px', color: 'var(--text)', fontWeight: 500, minWidth: 0, overflowWrap: 'anywhere' }}>{value}</p>
                            </div>
                        ))}

                        {reviewData.resume_url && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 0', borderBottom: reviewData.additional_details ? '1px solid var(--border)' : 'none' }}>
                                <FileText style={{ width: '16px', height: '16px', color: 'var(--text-subtle)', flexShrink: 0 }} />
                                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)', width: '64px', flexShrink: 0 }}>Resume</p>
                                <a
                                    href={getStorageUrl(reviewData.resume_url)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{ color: 'var(--accent-text)', textDecoration: 'none', fontWeight: 500, fontSize: '15px' }}
                                    onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                                    onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                                >
                                    View Resume
                                </a>
                            </div>
                        )}

                        {reviewData.additional_details && (
                            <div style={{ padding: '14px 0 16px' }}>
                                <p style={{ margin: '0 0 6px 0', fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500 }}>Additional Details</p>
                                <div style={{ fontSize: '14px', lineHeight: 1.6, color: 'var(--text-2)', whiteSpace: 'pre-wrap', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: '10px', padding: '12px 14px' }}>
                                    {reviewData.additional_details}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Decision Form */}
                <div style={{ ...card, padding: '20px' }}>
                    <h2 style={{ ...sectionTitle, marginBottom: '14px' }}>
                        Your Decision
                    </h2>

                    <div role="radiogroup" style={{ display: 'grid', gap: '8px', marginBottom: '20px' }}>
                        {decisionOptions.map(({ value, label, hint, Icon, color }) => {
                            const active = selectedDecision === value;
                            return (
                                <label
                                    key={value}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '12px',
                                        padding: '14px 16px',
                                        border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                                        boxShadow: active ? 'inset 0 0 0 1px var(--accent)' : 'none',
                                        borderRadius: '10px',
                                        cursor: disabledDecision ? 'not-allowed' : 'pointer',
                                        background: active ? 'var(--accent-soft)' : 'var(--surface)',
                                        opacity: disabledDecision ? 0.6 : 1,
                                        transition: 'background-color 150ms ease, border-color 150ms ease'
                                    }}
                                    onClick={() => !reviewData?.already_submitted && setSelectedDecision(value)}
                                >
                                    <input
                                        type="radio"
                                        name="decision"
                                        value={value}
                                        checked={selectedDecision === value}
                                        onChange={() => !reviewData?.already_submitted && setSelectedDecision(value)}
                                        disabled={reviewData?.already_submitted}
                                        style={{ width: '16px', height: '16px', margin: 0, flexShrink: 0, cursor: disabledDecision ? 'not-allowed' : 'pointer' }}
                                    />
                                    <Icon style={{ width: '18px', height: '18px', color, flexShrink: 0 }} />
                                    <div style={{ minWidth: 0 }}>
                                        <p style={{ margin: 0, fontSize: '15px', fontWeight: 600, color: 'var(--text)' }}>{label}</p>
                                        <p style={{ margin: '2px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>{hint}</p>
                                    </div>
                                </label>
                            );
                        })}
                    </div>

                    {message && (
                        <div role={message.type === 'error' ? 'alert' : 'status'} style={{
                            padding: '12px 14px',
                            borderRadius: '10px',
                            marginBottom: '16px',
                            fontSize: '14px',
                            background: message.type === 'success' ? 'var(--success-soft)' : 'var(--danger-soft)',
                            border: `1px solid ${message.type === 'success' ? 'var(--success-border)' : 'var(--danger-border)'}`,
                            color: message.type === 'success' ? 'var(--success-text)' : 'var(--danger-text)'
                        }}>
                            {message.text}
                        </div>
                    )}

                    {reviewData?.already_submitted ? (
                        <div style={{
                            padding: '12px 14px',
                            background: 'var(--success-soft)',
                            border: '1px solid var(--success-border)',
                            borderRadius: '10px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px'
                        }}>
                            <CheckCircle style={{ width: 16, height: 16, color: 'var(--success-text)', flexShrink: 0 }} />
                            <p style={{ margin: 0, color: 'var(--success-text)', fontWeight: 600, fontSize: '14px' }}>
                                Review already submitted: {reviewData.status === 'selected' ? 'Selected' : reviewData.status === 'rejected' ? 'Rejected' : 'Interview'}
                            </p>
                        </div>
                    ) : (
                        <button
                            onClick={handleSubmit}
                            disabled={!selectedDecision || submitting || reviewData?.already_submitted}
                            style={{
                                width: '100%',
                                height: '40px',
                                padding: '0 16px',
                                fontSize: '14px',
                                fontWeight: 600,
                                color: submitDisabled ? 'var(--text-muted)' : 'var(--primary-contrast)',
                                background: submitDisabled ? 'var(--surface-4)' : 'var(--primary)',
                                border: 'none',
                                borderRadius: '10px',
                                cursor: submitDisabled ? 'not-allowed' : 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px'
                            }}
                            onMouseEnter={(e) => { if (!submitDisabled) e.currentTarget.style.background = 'var(--primary-hover)'; }}
                            onMouseLeave={(e) => { if (!submitDisabled) e.currentTarget.style.background = 'var(--primary)'; }}
                        >
                            {submitting ? (
                                <>
                                    <div style={{
                                        width: '14px',
                                        height: '14px',
                                        border: '2px solid var(--border-strong)',
                                        borderTop: '2px solid var(--text-muted)',
                                        borderRadius: '50%',
                                        animation: 'spin 1s linear infinite'
                                    }}></div>
                                    Submitting...
                                </>
                            ) : (
                                'Submit Review'
                            )}
                        </button>
                    )}
                </div>
            </div>

            {spinStyle}
        </div>
    );
}
