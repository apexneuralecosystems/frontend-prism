import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';
import { CircleCheck as IcCircleCheck, CircleX as IcCircleX, TriangleAlert as IcAlert } from 'lucide-react';
import { BrandMark } from './BrandMark';

const pageStyle: React.CSSProperties = {
    minHeight: '100vh',
    background: 'var(--bg)',
    padding: '24px 16px 48px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
};

const cardStyle: React.CSSProperties = {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '12px',
    boxShadow: 'var(--shadow-xs)',
    padding: 'clamp(24px, 6vw, 36px)',
    maxWidth: '460px',
    width: '100%',
};

const iconTile = (tone: 'success' | 'danger'): React.CSSProperties => ({
    width: '44px',
    height: '44px',
    borderRadius: '10px',
    background: tone === 'success' ? 'var(--success-soft)' : 'var(--danger-soft)',
    border: `1px solid ${tone === 'success' ? 'var(--success-border)' : 'var(--danger-border)'}`,
    color: tone === 'success' ? 'var(--success-text)' : 'var(--danger-text)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '20px',
});

const primaryBtn: React.CSSProperties = {
    width: '100%',
    height: '40px',
    padding: '0 16px',
    background: 'var(--primary)',
    color: 'var(--primary-contrast)',
    border: '1px solid transparent',
    borderRadius: '10px',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
};

const secondaryBtn: React.CSSProperties = {
    ...primaryBtn,
    background: 'var(--surface)',
    color: 'var(--text)',
    border: '1px solid var(--border-strong)',
};

function TopBrand() {
    return (
        <div style={{ width: '100%', maxWidth: '460px', display: 'flex', alignItems: 'center', gap: '10px', margin: '8px 0 auto', paddingBottom: '32px' }}>
            <BrandMark size={28} radius={7} />
            <span style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text)' }}>PRISM</span>
        </div>
    );
}

export function OfferResponse() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [error, setError] = useState('');

    const offerId = searchParams.get('offer_id');
    // 'accept' or 'reject' from the email buttons. The plain link in the email has no choice:
    // then the candidate picks here first (never treat a missing choice as a rejection).
    const linkChoice = searchParams.get('response');
    const [choice, setChoice] = useState<'accept' | 'reject' | null>(
        linkChoice === 'accept' || linkChoice === 'reject' ? linkChoice : null
    );
    const response = choice;

    useEffect(() => {
        if (!offerId) {
            setError('Invalid offer link');
        }
    }, [offerId]);

    const handleSubmit = async () => {
        if (!offerId || !response) return;

        setLoading(true);
        setError('');

        try {
            const res = await fetch(`${API_BASE_URL}/api/submit-offer-response`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    offer_id: offerId,
                    response: response
                })
            });

            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.detail || 'Failed to submit response');
            }

            setSubmitted(true);
        } catch (err: any) {
            setError(err.message || 'Error submitting response');
        } finally {
            setLoading(false);
        }
    };

    const tone = response === 'accept' ? 'success' : 'danger';

    if (submitted) {
        return (
            <div style={pageStyle}>
                <TopBrand />
                <div style={cardStyle}>
                    <div style={iconTile(tone)}>
                        {response === 'accept' ? <IcCircleCheck style={{ width: 22, height: 22 }} /> : <IcCircleX style={{ width: 22, height: 22 }} />}
                    </div>
                    <h2 style={{ fontSize: '22px', fontWeight: 600, letterSpacing: '-0.01em', color: 'var(--text)', margin: '0 0 8px 0' }}>
                        {response === 'accept' ? 'Offer Accepted!' : 'Offer Declined'}
                    </h2>
                    <p style={{ fontSize: '15px', color: 'var(--text-muted)', margin: '0 0 28px 0', lineHeight: 1.6 }}>
                        {response === 'accept'
                            ? 'Thank you for accepting the offer! We are thrilled to have you join our team. We will be in touch with you soon with next steps.'
                            : 'Thank you for your response. We appreciate your time and wish you the best in your future endeavors.'}
                    </p>
                    <button onClick={() => navigate('/')} style={primaryBtn}>
                        Go to Home
                    </button>
                </div>
                <div style={{ marginBottom: 'auto' }} />
            </div>
        );
    }

    if (!response) {
        return (
            <div style={pageStyle}>
                <TopBrand />
                <div style={cardStyle}>
                    <div style={iconTile('success')}>
                        <IcCircleCheck style={{ width: 22, height: 22 }} />
                    </div>
                    <h2 style={{ fontSize: '22px', fontWeight: 600, letterSpacing: '-0.01em', color: 'var(--text)', margin: '0 0 6px 0' }}>
                        Your job offer
                    </h2>
                    <p style={{ fontSize: '15px', color: 'var(--text-muted)', margin: '0 0 24px 0', lineHeight: 1.6 }}>
                        Please choose your response. You will be asked to confirm on the next step.
                    </p>
                    {error && (
                        <div role="alert" style={{ background: 'var(--danger-soft)', border: '1px solid var(--danger-border)', borderRadius: '10px', padding: '12px 14px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <IcAlert style={{ width: 16, height: 16, color: 'var(--danger-text)', flexShrink: 0 }} />
                            <span style={{ color: 'var(--danger-text)', fontSize: '14px', fontWeight: 500 }}>{error}</span>
                        </div>
                    )}
                    {offerId && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <button onClick={() => setChoice('accept')} style={{ ...primaryBtn, background: 'var(--cta)', color: '#ffffff' }}>
                                Accept offer
                            </button>
                            <button
                                onClick={() => setChoice('reject')}
                                style={secondaryBtn}
                                onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--surface-3)'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--surface)'; }}
                            >
                                Reject offer
                            </button>
                        </div>
                    )}
                </div>
                <div style={{ marginBottom: 'auto' }} />
            </div>
        );
    }

    return (
        <div style={pageStyle}>
            <TopBrand />
            <div style={cardStyle}>
                <div style={iconTile(tone)}>
                    {response === 'accept' ? <IcCircleCheck style={{ width: 22, height: 22 }} /> : <IcAlert style={{ width: 22, height: 22 }} />}
                </div>
                <h2 style={{ fontSize: '22px', fontWeight: 600, letterSpacing: '-0.01em', color: 'var(--text)', margin: '0 0 6px 0' }}>
                    {response === 'accept' ? 'Accept Offer' : 'Reject Offer'}
                </h2>
                <p style={{ fontSize: '15px', color: 'var(--text-muted)', margin: '0 0 24px 0' }}>
                    Please confirm your decision
                </p>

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

                <div style={{
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                    borderRadius: '10px',
                    padding: '16px 18px',
                    marginBottom: '24px',
                }}>
                    <p style={{ fontSize: '15px', color: 'var(--text)', margin: 0, fontWeight: 500, lineHeight: 1.5 }}>
                        Are you sure you want to <strong style={{ color: response === 'accept' ? 'var(--success-text)' : 'var(--danger-text)', fontWeight: 600 }}>
                            {response === 'accept' ? 'accept' : 'reject'}
                        </strong> this offer?
                    </p>
                    <p style={{ fontSize: '14px', color: 'var(--text-muted)', margin: '6px 0 0 0', lineHeight: 1.5 }}>
                        {response === 'accept'
                            ? 'This action will confirm your acceptance of the job offer.'
                            : 'This action will decline the job offer. This cannot be undone.'}
                    </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <button
                        onClick={handleSubmit}
                        disabled={loading}
                        style={{
                            ...primaryBtn,
                            background: loading
                                ? 'var(--surface-4)'
                                : response === 'accept'
                                    ? 'var(--cta)'
                                    : 'var(--danger-text)',
                            color: loading ? 'var(--text-muted)' : '#ffffff',
                            cursor: loading ? 'not-allowed' : 'pointer',
                        }}
                    >
                        {loading ? (
                            <>
                                <div style={{
                                    width: '16px',
                                    height: '16px',
                                    border: '2px solid var(--border-strong)',
                                    borderTop: '2px solid var(--text-muted)',
                                    borderRadius: '50%',
                                    animation: 'spin 1s linear infinite'
                                }} />
                                <span>Processing...</span>
                            </>
                        ) : (
                            <span>{response === 'accept' ? 'Yes, Accept Offer' : 'Yes, Reject Offer'}</span>
                        )}
                    </button>
                    <button
                        onClick={() => { if (linkChoice === 'accept' || linkChoice === 'reject') navigate('/'); else { setError(''); setChoice(null); } }}
                        style={secondaryBtn}
                        onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--surface-3)'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--surface)'; }}
                    >
                        Cancel
                    </button>
                </div>
                <style>{`
                    @keyframes spin {
                        0% { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }
                `}</style>
            </div>
            <div style={{ marginBottom: 'auto' }} />
        </div>
    );
}
