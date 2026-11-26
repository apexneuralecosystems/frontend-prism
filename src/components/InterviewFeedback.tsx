import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';
import { CircleCheck as IcCheck, Info as IcInfo, TriangleAlert as IcAlert, Users as IcUsers, Star as IcStar, MessageSquare as IcMessage, Target as IcTarget } from 'lucide-react';
import { BrandMark } from './BrandMark';

export function InterviewFeedback() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    
    const feedbackId = searchParams.get('feedback_id');
    const webhookId = searchParams.get('webhook_id');
    
    const [isFinalRound, setIsFinalRound] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [alreadySubmitted, setAlreadySubmitted] = useState(false);
    const [formData, setFormData] = useState({
        candidate_attended: '',
        technical_configuration: '',
        technical_customization: '',
        communication_skills: '',
        leadership_abilities: '',
        enthusiasm: '',
        teamwork: '',
        attitude: '',
        comments: '',
        interview_outcome: ''
    });
    
    useEffect(() => {
        if (!feedbackId) {
            setError('Invalid feedback form link. Missing feedback ID.');
            return;
        }
        
        checkFeedbackStatus();
    }, [feedbackId]);
    
    const checkFeedbackStatus = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${API_BASE_URL}/api/check-feedback-status`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ feedback_id: feedbackId })
            });
            
            if (res.ok) {
                const data = await res.json();
                if (data.success && data.submitted) {
                    setAlreadySubmitted(true);
                }
                setIsFinalRound(!!data.is_final_round);
            }
        } catch (err) {
            console.error('Error checking feedback status:', err);
        } finally {
            setLoading(false);
        }
    };
    
    const handleChange = (e: React.ChangeEvent<HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };
    
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        // Validation
        if (!formData.candidate_attended) {
            setError('Please select whether the candidate attended the interview');
            return;
        }
        
        if (formData.candidate_attended === 'yes') {
            const requiredFields = [
                'technical_configuration', 'technical_customization',
                'communication_skills', 'leadership_abilities',
                'enthusiasm', 'teamwork', 'attitude',
                ...(isFinalRound ? [] : ['interview_outcome'])
            ];
            
            for (const field of requiredFields) {
                if (!formData[field as keyof typeof formData]) {
                    setError(`Please fill all required fields`);
                    return;
                }
            }
        }
        
        setSubmitting(true);
        setError('');
        
        try {
            const res = await fetch(`${API_BASE_URL}/api/submit-interview-feedback`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    feedback_id: feedbackId,
                    candidate_attended: formData.candidate_attended,
                    technical_configuration: parseInt(formData.technical_configuration) || 0,
                    technical_customization: parseInt(formData.technical_customization) || 0,
                    communication_skills: parseInt(formData.communication_skills) || 0,
                    leadership_abilities: parseInt(formData.leadership_abilities) || 0,
                    enthusiasm: parseInt(formData.enthusiasm) || 0,
                    teamwork: parseInt(formData.teamwork) || 0,
                    attitude: parseInt(formData.attitude) || 0,
                    comments: formData.comments || '',
                    interview_outcome: isFinalRound ? 'final_review' : formData.interview_outcome
                })
            });
            
            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.detail || 'Failed to submit feedback');
            }
            
            const data = await res.json();
            if (data.success) {
                alert('Feedback submitted successfully!');
                navigate('/');
            } else {
                throw new Error(data.message || 'Failed to submit feedback');
            }
        } catch (err: any) {
            setError(err.message || 'Failed to submit feedback. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };
    
    const ratingFields: { name: keyof typeof formData; label: string }[] = [
        { name: 'technical_configuration', label: 'Technical Skills: Configuration' },
        { name: 'technical_customization', label: 'Technical Skills: Customization' },
        { name: 'communication_skills', label: 'Communication Skills' },
        { name: 'leadership_abilities', label: 'Leadership Abilities' },
        { name: 'enthusiasm', label: 'Enthusiasm' },
        { name: 'teamwork', label: 'Team Work' },
        { name: 'attitude', label: 'Attitude' },
    ];
    const chevron = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236f7680' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")";
    const selectStyle: React.CSSProperties = {
        width: '100%',
        height: '40px',
        padding: '0 36px 0 12px',
        border: '1px solid var(--border-strong)',
        borderRadius: '10px',
        fontSize: '14px',
        fontWeight: 500,
        color: 'var(--text)',
        background: `var(--surface) ${chevron} no-repeat right 12px center`,
        appearance: 'none',
        WebkitAppearance: 'none',
        cursor: 'pointer',
        outline: 'none',
    };
    const labelStyle: React.CSSProperties = { display: 'block', fontSize: '14px', fontWeight: 500, color: 'var(--text)', marginBottom: '6px' };
    const req = <span aria-hidden="true" style={{ color: 'var(--danger-text)', marginLeft: '2px' }}>*</span>;
    const sectionHead = (icon: React.ReactNode, title: string, hint?: string) => (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', marginBottom: '16px' }}>
            <span style={{ display: 'flex', marginTop: '2px', color: 'var(--text-subtle)' }}>{icon}</span>
            <div>
                <h3 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text)', margin: 0 }}>{title}</h3>
                {hint && <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>{hint}</p>}
            </div>
        </div>
    );
    const section: React.CSSProperties = { borderTop: '1px solid var(--border)', paddingTop: '24px' };
    const spin = (
        <style>{`
            @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }
            @media (max-width: 520px) { .fb-submit { width: 100%; } }
        `}</style>
    );
    const shell = (children: React.ReactNode, max = 720) => (
        <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '32px 16px 56px' }}>
            <div style={{ maxWidth: `${max}px`, margin: '0 auto' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '28px' }}>
                    <BrandMark size={28} radius={7} />
                    <span style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text)' }}>PRISM</span>
                </div>
                {children}
            </div>
            {spin}
        </div>
    );
    const card: React.CSSProperties = {
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: '12px',
        boxShadow: 'var(--shadow-xs)',
        padding: 'clamp(20px, 5vw, 32px)',
    };

    if (loading) {
        return shell(
            <div style={{ ...card, textAlign: 'center', padding: '56px 24px' }}>
                <div style={{
                    display: 'inline-block',
                    width: '28px',
                    height: '28px',
                    border: '2px solid var(--border-strong)',
                    borderTop: '2px solid var(--accent)',
                    borderRadius: '50%',
                    animation: 'spin 0.9s linear infinite'
                }} />
                <p style={{ marginTop: '14px', marginBottom: 0, fontSize: '14px', color: 'var(--text-muted)', fontWeight: 500 }}>Loading feedback form...</p>
            </div>
        );
    }

    if (alreadySubmitted) {
        return shell(
            <div style={card}>
                <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: 'var(--success-soft)', border: '1px solid var(--success-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '18px' }}>
                    <IcCheck style={{ width: 22, height: 22, color: 'var(--success-text)' }} />
                </div>
                <h3 style={{ fontSize: '20px', fontWeight: 600, color: 'var(--text)', margin: '0 0 6px 0' }}>Feedback Already Submitted</h3>
                <p style={{ fontSize: '15px', color: 'var(--text-muted)', margin: 0, lineHeight: 1.6 }}>You have already submitted feedback for this interview. Thank you for your time and input!</p>
            </div>,
            480
        );
    }

    return shell(
        <>
            {/* Header Section */}
            <div style={{ marginBottom: '20px' }}>
                <h1 style={{ fontSize: '26px', fontWeight: 600, letterSpacing: '-0.015em', color: 'var(--text)', margin: '0 0 6px 0' }}>Interview Feedback Form</h1>
                <p style={{ fontSize: '15px', color: 'var(--text-muted)', margin: 0, lineHeight: 1.55 }}>
                    Please provide your honest feedback for the interview conducted
                </p>
            </div>

            <div style={card}>
                {error && (
                    <div role="alert" style={{
                        background: 'var(--danger-soft)',
                        border: '1px solid var(--danger-border)',
                        borderRadius: '10px',
                        padding: '12px 14px',
                        marginBottom: '20px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px'
                    }}>
                        <IcAlert style={{ width: 16, height: 16, color: 'var(--danger-text)', flexShrink: 0 }} />
                        <span style={{ color: 'var(--danger-text)', fontSize: '14px', fontWeight: 500 }}>{error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                    <div>
                        {sectionHead(<IcUsers style={{ width: 16, height: 16 }} />, 'Attendance')}
                        <label htmlFor="fb-attended" style={labelStyle}>
                            Did the candidate attend the Interview? {req}
                        </label>
                        <select
                            id="fb-attended"
                            name="candidate_attended"
                            value={formData.candidate_attended}
                            onChange={handleChange}
                            required
                            style={selectStyle}
                        >
                            <option value="">Select attendance status...</option>
                            <option value="yes">Yes - Candidate attended</option>
                            <option value="no">No - Candidate did not attend</option>
                            <option value="reschedule">Reschedule required</option>
                        </select>
                    </div>

                    {formData.candidate_attended === 'yes' && (
                        <>
                            <div style={section}>
                                {sectionHead(<IcStar style={{ width: 16, height: 16 }} />, 'Rate Candidate Performance (1-5 scale)', '1 Poor, 2 Below Average, 3 Average, 4 Good, 5 Excellent')}
                                <div style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                                    gap: '16px 20px'
                                }}>
                                    {ratingFields.map(({ name, label }) => (
                                        <div key={name}>
                                            <label htmlFor={`fb-${name}`} style={labelStyle}>
                                                {label} {req}
                                            </label>
                                            <select
                                                id={`fb-${name}`}
                                                name={name}
                                                value={formData[name]}
                                                onChange={handleChange}
                                                required
                                                style={selectStyle}
                                            >
                                                <option value="">Rate (1-5)</option>
                                                {[1, 2, 3, 4, 5].map(num => (
                                                    <option key={num} value={num}>
                                                        {num} {num === 5 ? 'Excellent' : num === 4 ? 'Good' : num === 3 ? 'Average' : num === 2 ? 'Below Average' : 'Poor'}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div style={section}>
                                {sectionHead(<IcMessage style={{ width: 16, height: 16 }} />, 'Comments')}
                                <label htmlFor="fb-comments" style={labelStyle}>
                                    Additional Comments
                                </label>
                                <textarea
                                    id="fb-comments"
                                    name="comments"
                                    value={formData.comments}
                                    onChange={handleChange}
                                    placeholder="Enter any additional comments, observations, or feedback about the candidate..."
                                    rows={5}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '10px',
                                        fontSize: '14px',
                                        lineHeight: 1.55,
                                        color: 'var(--text)',
                                        background: 'var(--surface)',
                                        resize: 'vertical',
                                        fontFamily: 'inherit',
                                        outline: 'none',
                                        minHeight: '120px',
                                        display: 'block'
                                    }}
                                />
                            </div>

                            <div style={section}>
                                {sectionHead(<IcTarget style={{ width: 16, height: 16 }} />, 'Final Decision')}

                                {isFinalRound ? (
                                    <div data-testid="final-round-note" style={{ background: 'var(--accent-soft)', border: '1px solid var(--accent-border)', borderRadius: '10px', padding: '12px 14px', fontSize: '14px', color: 'var(--text-2)', lineHeight: 1.55, display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                                        <IcInfo style={{ width: 16, height: 16, color: 'var(--accent-text)', flexShrink: 0, marginTop: '2px' }} />
                                        <span><strong style={{ color: 'var(--accent-text)', fontWeight: 600 }}>This is the final round.</strong> Just submit your review - HR will make the final decision (Selected / On hold / Rejected).</span>
                                    </div>
                                ) : (
                                    <>
                                        <label htmlFor="fb-outcome" style={labelStyle}>
                                            Interview Outcome {req}
                                        </label>
                                        <select
                                            id="fb-outcome"
                                            name="interview_outcome"
                                            value={formData.interview_outcome}
                                            onChange={handleChange}
                                            required
                                            style={selectStyle}
                                        >
                                            <option value="">Select final decision...</option>
                                            <option value="selected">Selected - Hire the candidate</option>
                                            <option value="proceed">Proceed - Next round of interview</option>
                                            <option value="rejected">Rejected - Not suitable</option>
                                        </select>
                                    </>
                                )}
                            </div>
                        </>
                    )}

                    <div style={{ borderTop: '1px solid var(--border)', paddingTop: '20px', display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                            type="submit"
                            className="fb-submit"
                            disabled={submitting}
                            style={{
                                minWidth: '200px',
                                flex: '0 1 auto',
                                height: '40px',
                                padding: '0 20px',
                                background: submitting ? 'var(--surface-4)' : 'var(--primary)',
                                color: submitting ? 'var(--text-muted)' : 'var(--primary-contrast)',
                                border: 'none',
                                borderRadius: '10px',
                                fontSize: '14px',
                                fontWeight: 600,
                                cursor: submitting ? 'not-allowed' : 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px'
                            }}
                            onMouseEnter={(e) => { if (!submitting) e.currentTarget.style.background = 'var(--primary-hover)'; }}
                            onMouseLeave={(e) => { if (!submitting) e.currentTarget.style.background = 'var(--primary)'; }}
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
                                    }} />
                                    <span>Submitting Feedback...</span>
                                </>
                            ) : (
                                <span>Submit Feedback</span>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </>
    );
}
