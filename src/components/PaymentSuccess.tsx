import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { authenticatedFetch } from '../utils/auth';
import { API_ENDPOINTS } from '../config/api';
import { CheckCircle, X, Loader2 } from 'lucide-react';

export function PaymentSuccess() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [creditsAdded, setCreditsAdded] = useState(0);
    const [totalCredits, setTotalCredits] = useState(0);
    const [creditType, setCreditType] = useState<'job_post' | 'ai_interview'>('job_post');

    useEffect(() => {
        const capturePayment = async () => {
            const orderId = searchParams.get('token') || searchParams.get('order_id');
            const userData = localStorage.getItem('user');
            
            if (!orderId) {
                setError('No order ID found in URL');
                setLoading(false);
                return;
            }

            if (!userData) {
                setError('User not authenticated');
                setLoading(false);
                return;
            }

            const parsedUser = JSON.parse(userData);
            const orgEmail = parsedUser.org_email || parsedUser.email;

            try {
                const res = await authenticatedFetch(
                    API_ENDPOINTS.CAPTURE_ORDER,
                    {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            order_id: orderId,
                            org_email: orgEmail
                        })
                    },
                    navigate
                );

                if (res?.ok) {
                    const result = await res.json();
                    setSuccess(true);
                    setCreditsAdded(result.credits_added || 0);
                    setTotalCredits(result.total_credits || 0);
                    setCreditType(result.credit_type === 'ai_interview' ? 'ai_interview' : 'job_post');
                } else {
                    const errorData = await res?.json();
                    throw new Error(errorData.detail || 'Failed to capture payment');
                }
            } catch (err: any) {
                console.error('Payment capture error:', err);
                setError(err.message || 'Failed to process payment');
            } finally {
                setLoading(false);
            }
        };

        capturePayment();
    }, [searchParams, navigate]);

    const pageStyle: CSSProperties = {
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg)',
        padding: '24px 16px'
    };
    const cardStyle: CSSProperties = {
        textAlign: 'center',
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        padding: '32px',
        borderRadius: '12px',
        boxShadow: 'var(--shadow-sm)',
        maxWidth: '440px',
        width: '100%'
    };
    const iconTile = (bg: string, border: string): CSSProperties => ({
        width: '48px',
        height: '48px',
        borderRadius: '12px',
        background: bg,
        border: `1px solid ${border}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        margin: '0 auto 16px'
    });
    const buttonStyle: CSSProperties = {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        height: '40px',
        padding: '0 16px',
        background: 'var(--primary)',
        color: 'var(--primary-contrast)',
        border: '1px solid transparent',
        borderRadius: '10px',
        fontWeight: 600,
        cursor: 'pointer',
        fontSize: '14px',
        transition: 'background 0.15s ease'
    };

    if (loading) {
        return (
            <>
                <style>{`
                    @keyframes spin {
                        from { transform: rotate(0deg); }
                        to { transform: rotate(360deg); }
                    }
                `}</style>
                <div style={pageStyle}>
                    <div style={cardStyle}>
                        <Loader2 style={{
                            width: '32px',
                            height: '32px',
                            color: 'var(--accent-text)',
                            margin: '0 auto 12px',
                            display: 'block',
                            animation: 'spin 1s linear infinite'
                        }} />
                        <p style={{
                            fontSize: '14px',
                            color: 'var(--text-muted)',
                            margin: 0
                        }}>Processing payment...</p>
                    </div>
                </div>
            </>
        );
    }

    if (error) {
        return (
            <div style={pageStyle}>
                <div style={cardStyle}>
                    <div style={iconTile('var(--danger-soft)', 'var(--danger-border)')}>
                        <X style={{ width: '22px', height: '22px', color: 'var(--danger-text)' }} />
                    </div>
                    <h2 style={{
                        fontSize: '20px',
                        fontWeight: 600,
                        letterSpacing: '-0.015em',
                        margin: '0 0 6px',
                        color: 'var(--text)'
                    }}>Payment failed</h2>
                    <p style={{
                        fontSize: '14px',
                        lineHeight: 1.6,
                        color: 'var(--text-muted)',
                        margin: '0 0 24px'
                    }}>{error}</p>
                    <button
                        onClick={() => navigate('/organization-profile')}
                        style={buttonStyle}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'var(--primary-hover)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'var(--primary)'}
                    >
                        Go to Profile
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div style={pageStyle}>
            <div style={cardStyle}>
                <div style={iconTile('var(--success-soft)', 'var(--success-border)')}>
                    <CheckCircle style={{ width: '22px', height: '22px', color: 'var(--success-text)' }} />
                </div>
                <h2 style={{
                    fontSize: '20px',
                    fontWeight: 600,
                    letterSpacing: '-0.015em',
                    margin: '0 0 6px',
                    color: 'var(--text)'
                }}>Payment successful</h2>
                <p style={{
                    fontSize: '14px',
                    lineHeight: 1.6,
                    color: 'var(--text-muted)',
                    margin: '0 0 20px'
                }}>
                    {creditsAdded} {creditType === 'ai_interview' ? 'AI Interview' : 'Job Post'} credit(s) have been added to your account.
                </p>
                <div style={{
                    padding: '16px',
                    background: 'var(--surface-2)',
                    borderRadius: '10px',
                    marginBottom: '24px',
                    border: '1px solid var(--border)'
                }}>
                    <p style={{
                        fontSize: '13px',
                        color: 'var(--text-muted)',
                        margin: '0 0 6px 0'
                    }}>
                        {creditType === 'ai_interview' ? 'Total AI Interview Credits (remaining)' : 'Total Job Post Credits (remaining)'}
                    </p>
                    <p style={{
                        fontSize: '32px',
                        fontWeight: 600,
                        lineHeight: 1,
                        letterSpacing: '-0.03em',
                        fontVariantNumeric: 'tabular-nums',
                        color: 'var(--text)',
                        margin: 0
                    }}>{totalCredits}</p>
                </div>
                <button
                    onClick={() => {
                        // Set flag to trigger refresh on profile page
                        localStorage.setItem('payment_success', 'true');
                        navigate('/organization-profile?payment_success=true');
                    }}
                    style={buttonStyle}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'var(--primary-hover)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'var(--primary)'}
                >
                    Go to Profile
                </button>
            </div>
        </div>
    );
}
