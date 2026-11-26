import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle } from 'lucide-react';
import { API_ENDPOINTS } from '../config/api';
import { BrandMark } from './BrandMark';

export function InviteAccept() {
    const { token } = useParams<{ token: string }>();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [action, setAction] = useState<'accept' | 'reject' | null>(null);
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

    const handleRespond = async (actionType: 'accept' | 'reject') => {
        if (actionType === 'accept') {
            if (!password) {
                setMessage({ type: 'error', text: 'Please enter a password' });
                return;
            }
            if (password.length < 8) {
                setMessage({ type: 'error', text: 'Password must be at least 8 characters' });
                return;
            }
            if (password !== confirmPassword) {
                setMessage({ type: 'error', text: 'Passwords do not match' });
                return;
            }
        }

        setLoading(true);
        setMessage(null);

        try {
            const res = await fetch(API_ENDPOINTS.RESPOND_INVITE, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    token,
                    action: actionType,
                    password: actionType === 'accept' ? password : undefined
                })
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.detail || 'Failed to respond to invitation');
            }

            if (actionType === 'accept') {
                setMessage({ type: 'success', text: 'Account created successfully! You can now login.' });
                setTimeout(() => {
                    navigate('/');
                }, 3000);
            } else {
                setMessage({ type: 'success', text: 'Invitation rejected.' });
            }
        } catch (err: any) {
            setMessage({ type: 'error', text: err.message || 'An error occurred' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="ia-page" style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '20px',
            background: 'var(--bg)',
            padding: '24px 16px'
        }}>
            <style>{`
                .ia-page input { height: 40px; }
                .ia-page input:focus { outline: none; border-color: var(--accent) !important; box-shadow: var(--focus-ring); }
                .ia-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 10px; font-size: 14px; font-weight: 600; white-space: nowrap; cursor: pointer; transition: background 150ms ease, border-color 150ms ease; }
                .ia-btn:disabled { cursor: not-allowed; opacity: 0.6; }
                .ia-btn-primary { background: var(--primary); color: var(--primary-contrast); border: 1px solid transparent; }
                .ia-btn-primary:hover:not(:disabled) { background: var(--primary-hover); }
                .ia-btn-secondary { background: var(--surface); color: var(--text); border: 1px solid var(--border-strong); }
                .ia-btn-secondary:hover:not(:disabled) { background: var(--surface-3); }
                .ia-btn-danger { background: var(--surface); color: var(--danger-text); border: 1px solid var(--danger-border); }
                .ia-btn-danger:hover:not(:disabled) { background: var(--danger-soft); }
                .ia-btn-danger-solid { background: var(--danger-text); color: #ffffff; border: 1px solid transparent; }
            `}</style>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <BrandMark size={32} radius={8} />
                <span style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text)' }}>PRISM</span>
            </div>
            <div style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: '12px',
                padding: '32px',
                maxWidth: '440px',
                width: '100%',
                boxShadow: 'var(--shadow-sm)'
            }}>
                <h1 style={{ fontSize: '20px', fontWeight: 600, letterSpacing: '-0.015em', color: 'var(--text)', margin: '0 0 6px' }}>
                    Organization invitation
                </h1>

                {!action ? (
                    <div>
                        <p style={{ margin: '0 0 24px', fontSize: '14px', lineHeight: 1.6, color: 'var(--text-muted)' }}>
                            You have been invited to join an organization. Would you like to accept or reject this invitation?
                        </p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <button
                                onClick={() => setAction('accept')}
                                className="ia-btn ia-btn-primary"
                            >
                                <CheckCircle style={{ width: '16px', height: '16px' }} />
                                Accept
                            </button>
                            <button
                                onClick={() => setAction('reject')}
                                className="ia-btn ia-btn-secondary"
                            >
                                <XCircle style={{ width: '16px', height: '16px' }} />
                                Reject
                            </button>
                        </div>
                    </div>
                ) : action === 'accept' ? (
                    <div>
                        <h2 style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-muted)', margin: '0 0 20px' }}>Set Your Password</h2>
                        <div style={{ marginBottom: '16px' }}>
                            <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: 500, color: 'var(--text-2)' }}>
                                Password
                            </label>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter password (min 8 characters)"
                                style={{
                                    width: '100%',
                                    padding: '0 12px',
                                    border: '1px solid var(--border-strong)',
                                    borderRadius: '10px',
                                    fontSize: '14px',
                                    background: 'var(--surface)',
                                    color: 'var(--text)',
                                    boxSizing: 'border-box'
                                }}
                            />
                            <p style={{ margin: '6px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>At least 8 characters</p>
                        </div>
                        <div style={{ marginBottom: '24px' }}>
                            <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: 500, color: 'var(--text-2)' }}>
                                Confirm Password
                            </label>
                            <input
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder="Confirm password"
                                style={{
                                    width: '100%',
                                    padding: '0 12px',
                                    border: '1px solid var(--border-strong)',
                                    borderRadius: '10px',
                                    fontSize: '14px',
                                    background: 'var(--surface)',
                                    color: 'var(--text)',
                                    boxSizing: 'border-box'
                                }}
                            />
                        </div>
                        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                            <button
                                onClick={() => setAction(null)}
                                className="ia-btn ia-btn-secondary"
                            >
                                Back
                            </button>
                            <button
                                onClick={() => handleRespond('accept')}
                                disabled={loading}
                                className="ia-btn ia-btn-primary"
                                style={{ flex: 1 }}
                            >
                                {loading ? 'Processing...' : 'Accept & Create Account'}
                            </button>
                        </div>
                    </div>
                ) : (
                    <div>
                        <p style={{ margin: '0 0 24px', fontSize: '14px', lineHeight: 1.6, color: 'var(--text-muted)' }}>Are you sure you want to reject this invitation?</p>
                        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                            <button
                                onClick={() => setAction(null)}
                                className="ia-btn ia-btn-secondary"
                            >
                                Back
                            </button>
                            <button
                                onClick={() => handleRespond('reject')}
                                disabled={loading}
                                className="ia-btn ia-btn-danger"
                                style={{ flex: 1 }}
                            >
                                {loading ? 'Processing...' : 'Confirm Reject'}
                            </button>
                        </div>
                    </div>
                )}

                {message && (
                    <div role="status" style={{
                        marginTop: '20px',
                        padding: '10px 12px',
                        fontSize: '13px',
                        lineHeight: 1.5,
                        background: message.type === 'success' ? 'var(--success-soft)' : 'var(--danger-soft)',
                        color: message.type === 'success' ? 'var(--success-text)' : 'var(--danger-text)',
                        border: `1px solid ${message.type === 'success' ? 'var(--success-border)' : 'var(--danger-border)'}`,
                        borderRadius: '10px'
                    }}>
                        {message.text}
                    </div>
                )}
            </div>
        </div>
    );
}
