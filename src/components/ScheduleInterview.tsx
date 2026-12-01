import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';
import { Calendar, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { BrandMark } from './BrandMark';

export function ScheduleInterview() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    
    const webhookId = searchParams.get('webhook_id');
    const orgEmail = searchParams.get('orgEmail');
    const orgName = searchParams.get('orgName');
    const round = searchParams.get('round');
    const team = searchParams.get('team');
    
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [freeSlots, setFreeSlots] = useState<Record<string, any[]>>({});
    const [selectedDate, setSelectedDate] = useState('');
    const [selectedSlot, setSelectedSlot] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [alreadyScheduled, setAlreadyScheduled] = useState(false);
    const [scheduledData, setScheduledData] = useState<any>(null);
    
    useEffect(() => {
        if (!webhookId || !orgEmail || !orgName || !team) {
            setError('Invalid form link. Missing required parameters.');
            return;
        }
        
        // Check if already scheduled first
        checkWebhookStatus();
    }, [webhookId, orgEmail, orgName, team]);
    
    const checkWebhookStatus = async () => {
        if (!webhookId) {
            // If no webhook_id, just fetch slots
            fetchFreeSlots();
            return;
        }
        
        try {
            const res = await fetch(`${API_BASE_URL}/api/check-webhook-status`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ webhook_id: webhookId })
            });
            
            if (res.ok) {
                const data = await res.json();
                if (data.success && data.submitted) {
                    // Already scheduled - show message
                    setAlreadyScheduled(true);
                    setScheduledData(data.data);
                    setLoading(false);
                } else {
                    // Not scheduled yet, fetch free slots (which will exclude already booked slots)
                    fetchFreeSlots();
                }
            } else {
                // If check fails, still try to fetch slots
                fetchFreeSlots();
            }
        } catch (err) {
            // If check fails, still try to fetch slots
            fetchFreeSlots();
        }
    };
    
    const fetchFreeSlots = async () => {
        setLoading(true);
        setError('');
        
        try {
            const res = await fetch(`${API_BASE_URL}/api/get-free-slots`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    orgEmail,
                    orgName,
                    teamName: team,
                    webhook_id: webhookId || undefined
                })
            });
            
            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.detail || 'Failed to fetch available slots');
            }
            
            const data = await res.json();
            if (data.success) {
                if (data.no_slots_available || Object.keys(data.free_slots || {}).length === 0) {
                    if (data.no_slots_reason === 'calendar_unreadable') {
                        setError('Interview times can\'t be shown right now because the interviewers\' calendars could not be checked. The company has been informed. Please try this link again later.');
                    } else {
                        setError(`No interview slots are available in the next ${data.days_checked || 30} days. All interviewers are busy. Please try again later or contact the organization for alternative arrangements.`);
                    }
                } else if (data.free_slots) {
                    setFreeSlots(data.free_slots);
                } else {
                    setError('No available slots found. Please contact the organization.');
                }
            } else {
                setError('No available slots found. Please contact the organization.');
            }
        } catch (err: any) {
            setError(err.message || 'Failed to load available time slots');
        } finally {
            setLoading(false);
        }
    };
    
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!selectedDate || !selectedSlot) {
            setError('Please select a date and time slot');
            return;
        }
        
        setSubmitting(true);
        setError('');
        let booked = false; // keep the button disabled after success (until the redirect)

        try {
            // Find the selected slot details
            const slotsForDate = freeSlots[selectedDate] || [];
            const slotDetails = slotsForDate.find(s => s.slot_id === selectedSlot);
            
            if (!slotDetails) {
                throw new Error('Invalid slot selected');
            }
            
            const res = await fetch(`${API_BASE_URL}/api/submit-interview-form`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    webhook_id: webhookId,
                    selected_date: selectedDate,
                    selected_slot_id: selectedSlot,
                    selected_time: `${slotDetails.start} - ${slotDetails.end}`
                })
            });
            
            if (!res.ok) {
                const errorData = await res.json();
                const errorMessage = errorData.detail || 'Failed to submit form';
                
                // Check if it's a conflict (slot already booked)
                if (res.status === 409) {
                    setError(`${errorMessage} Please refresh the page and select a different time slot.`);
                } else {
                    throw new Error(errorMessage);
                }
                return;
            }
            
            const data = await res.json();
            
            if (data.success) {
                booked = true;
                // Show success message
                setError(''); // Clear any errors
                alert('Interview scheduled successfully! You will receive a confirmation email shortly.');
                // Redirect to home page
                setTimeout(() => {
                    navigate('/');
                }, 2000);
            } else {
                throw new Error(data.message || 'Failed to schedule interview');
            }
        } catch (err: any) {
            setError(err.message || 'Failed to submit form. Please try again.');
        } finally {
            if (!booked) setSubmitting(false);
        }
    };
    
    const availableDates = Object.keys(freeSlots);
    const slotsForSelectedDate = selectedDate ? freeSlots[selectedDate] || [] : [];

    // Presentation helpers only: split "Friday 27-Nov-2026" into a weekday and a short date.
    const dayParts = (key: string) => {
        const [weekday, rest] = key.includes(' ') ? [key.slice(0, key.indexOf(' ')), key.slice(key.indexOf(' ') + 1)] : [key, ''];
        const bits = rest.split('-');
        return { weekday: weekday.slice(0, 3), date: bits.length >= 2 ? `${bits[0]} ${bits[1]}` : rest };
    };
    const submitDisabled = !selectedDate || !selectedSlot || submitting;
    const fieldLabel: React.CSSProperties = { display: 'block', fontSize: '14px', fontWeight: 600, color: 'var(--text)', marginBottom: '10px' };
    const notice = (tone: 'danger' | 'warning' | 'accent'): React.CSSProperties => ({
        background: `var(--${tone === 'accent' ? 'accent' : tone}-soft)`,
        border: `1px solid var(--${tone}-border)`,
        borderRadius: '10px',
        padding: '12px 14px',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '10px',
    });

    return (
        <div style={{
            minHeight: '100vh',
            background: 'var(--bg)',
            padding: '32px 16px 56px',
        }}>
            <div style={{ maxWidth: '640px', margin: '0 auto' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '28px' }}>
                    <BrandMark size={28} radius={7} />
                    <span style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text)' }}>PRISM</span>
                </div>

                {/* Header */}
                <div style={{ marginBottom: '20px' }}>
                    <h1 style={{
                        fontSize: '26px',
                        fontWeight: 600,
                        color: 'var(--text)',
                        margin: '0 0 6px 0',
                        letterSpacing: '-0.015em'
                    }}>
                        Schedule Your Interview
                    </h1>
                    <p style={{ fontSize: '15px', color: 'var(--text-muted)', margin: 0, lineHeight: 1.55 }}>
                        {round} at <strong style={{ color: 'var(--text)', fontWeight: 600 }}>{orgName}</strong>
                    </p>
                    {team && (
                        <p style={{ fontSize: '14px', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
                            Team: {team}
                        </p>
                    )}
                </div>

                <div style={{
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    borderRadius: '12px',
                    boxShadow: 'var(--shadow-xs)',
                    padding: 'clamp(18px, 5vw, 28px)',
                }}>
                    {alreadyScheduled && scheduledData && (
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                                <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--success-soft)', border: '1px solid var(--success-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <CheckCircle style={{ width: '20px', height: '20px', color: 'var(--success-text)' }} />
                                </div>
                                <div>
                                    <h3 style={{ fontSize: '17px', fontWeight: 600, color: 'var(--text)', margin: 0 }}>
                                        Interview Already Scheduled
                                    </h3>
                                    <p style={{ fontSize: '14px', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>
                                        Your interview has already been scheduled for:
                                    </p>
                                </div>
                            </div>
                            <div style={{ border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden' }}>
                                {[
                                    { icon: <Calendar style={{ width: 16, height: 16, color: 'var(--text-subtle)' }} />, label: 'Date:', value: scheduledData.selected_date },
                                    { icon: <Clock style={{ width: 16, height: 16, color: 'var(--text-subtle)' }} />, label: 'Time:', value: scheduledData.selected_time ? `${scheduledData.selected_time} IST` : scheduledData.selected_time },
                                    ...(scheduledData.location_type ? [{ icon: null, label: 'Location:', value: scheduledData.location_type === 'online' ? 'Online' : 'Offline' }] : []),
                                    ...(scheduledData.location ? [{ icon: null, label: 'Address:', value: scheduledData.location }] : []),
                                ].map((row, i) => (
                                    <p key={row.label} style={{
                                        fontSize: '15px',
                                        color: 'var(--text)',
                                        margin: 0,
                                        padding: '12px 14px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '10px',
                                        borderTop: i ? '1px solid var(--border)' : 'none',
                                        overflowWrap: 'anywhere'
                                    }}>
                                        <span style={{ width: 16, display: 'flex', flexShrink: 0 }}>{row.icon}</span>
                                        <strong style={{ fontWeight: 500, color: 'var(--text-muted)', fontSize: '14px', width: '72px', flexShrink: 0 }}>{row.label}</strong>
                                        <span style={{ minWidth: 0 }}>{row.value}</span>
                                    </p>
                                ))}
                            </div>
                            <p style={{ fontSize: '14px', color: 'var(--text-muted)', margin: '16px 0 0 0', lineHeight: 1.6 }}>
                                You will receive a confirmation email with the interview details. If you need to reschedule, please contact {orgName}.
                            </p>
                        </div>
                    )}

                    {loading && !alreadyScheduled && (
                        <div style={{ textAlign: 'center', padding: '48px 20px' }}>
                            <div style={{
                                width: '28px',
                                height: '28px',
                                border: '2px solid var(--border-strong)',
                                borderTop: '2px solid var(--accent)',
                                borderRadius: '50%',
                                margin: '0 auto 14px',
                                animation: 'spin 0.9s linear infinite'
                            }}></div>
                            <p style={{ fontSize: '14px', color: 'var(--text-muted)', margin: 0, fontWeight: 500 }}>
                                Loading available time slots...
                            </p>
                        </div>
                    )}

                    {error && !alreadyScheduled && (
                        <div role="alert" style={{ ...notice('danger'), marginBottom: availableDates.length > 0 ? '20px' : 0 }}>
                            <AlertCircle style={{ width: '18px', height: '18px', color: 'var(--danger-text)', flexShrink: 0, marginTop: '1px' }} />
                            <p style={{ fontSize: '14px', color: 'var(--danger-text)', margin: 0, lineHeight: 1.55, fontWeight: 500 }}>
                                {error}
                            </p>
                        </div>
                    )}

                    {!loading && !error && !alreadyScheduled && availableDates.length === 0 && (
                        <div style={notice('warning')}>
                            <AlertCircle style={{ width: '18px', height: '18px', color: 'var(--warning-text)', flexShrink: 0, marginTop: '1px' }} />
                            <p style={{ fontSize: '14px', color: 'var(--warning-text)', margin: 0, fontWeight: 500, lineHeight: 1.55 }}>
                                No available time slots found. Please contact {orgName} for alternative arrangements.
                            </p>
                        </div>
                    )}

                    {!loading && !error && !alreadyScheduled && availableDates.length > 0 && (
                        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                            {/* Select Date */}
                            <div>
                                <label id="schedule-date-label" style={fieldLabel}>
                                    Select Interview Date
                                </label>
                                <div role="radiogroup" aria-labelledby="schedule-date-label" style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))',
                                    gap: '8px'
                                }}>
                                    {availableDates.map(date => {
                                        const active = selectedDate === date;
                                        const { weekday, date: short } = dayParts(date);
                                        return (
                                            <button
                                                key={date}
                                                type="button"
                                                role="radio"
                                                aria-checked={active}
                                                aria-label={date}
                                                title={date}
                                                onClick={() => {
                                                    setSelectedDate(date);
                                                    setSelectedSlot(''); // Reset slot when date changes
                                                }}
                                                style={{
                                                    padding: '10px 8px',
                                                    borderRadius: '10px',
                                                    border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                                                    boxShadow: active ? 'inset 0 0 0 1px var(--accent)' : 'none',
                                                    background: active ? 'var(--accent-soft)' : 'var(--surface)',
                                                    color: 'var(--text)',
                                                    cursor: 'pointer',
                                                    textAlign: 'center',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    gap: '2px'
                                                }}
                                            >
                                                <span style={{ fontSize: '13px', color: active ? 'var(--accent-text)' : 'var(--text-muted)', fontWeight: 500 }}>{weekday}</span>
                                                <span style={{ fontSize: '15px', fontWeight: 600 }}>{short}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                                {/* Native select kept for keyboard / assistive fallback and form validation */}
                                <select
                                    aria-label="Select Interview Date"
                                    value={selectedDate}
                                    onChange={(e) => {
                                        setSelectedDate(e.target.value);
                                        setSelectedSlot(''); // Reset slot when date changes
                                    }}
                                    required
                                    tabIndex={-1}
                                    style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
                                >
                                    <option value="">Choose a date...</option>
                                    {availableDates.map(date => (
                                        <option key={date} value={date}>
                                            {date}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {!selectedDate && (
                                <div style={{ border: '1px dashed var(--border-strong)', borderRadius: '10px', padding: '18px', textAlign: 'center', fontSize: '14px', color: 'var(--text-muted)' }}>
                                    Choose a date...
                                </div>
                            )}

                            {selectedDate && slotsForSelectedDate.length > 0 && (
                                <div>
                                    <label id="schedule-slot-label" style={fieldLabel}>
                                        Select Time Slot
                                    </label>
                                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '-2px 0 8px 0' }}>
                                        All times are in India Standard Time (IST).
                                    </p>
                                    <div role="radiogroup" aria-labelledby="schedule-slot-label" style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fill, minmax(146px, 1fr))',
                                        gap: '8px'
                                    }}>
                                        {slotsForSelectedDate.map(slot => {
                                            const active = selectedSlot === slot.slot_id;
                                            return (
                                                <button
                                                    key={slot.slot_id}
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={active}
                                                    onClick={() => setSelectedSlot(slot.slot_id)}
                                                    style={{
                                                        height: '40px',
                                                        padding: '0 6px',
                                                        borderRadius: '10px',
                                                        border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                                                        boxShadow: active ? 'inset 0 0 0 1px var(--accent)' : 'none',
                                                        background: active ? 'var(--accent-soft)' : 'var(--surface)',
                                                        color: active ? 'var(--accent-text)' : 'var(--text)',
                                                        fontSize: '14px',
                                                        fontWeight: active ? 600 : 500,
                                                        fontVariantNumeric: 'tabular-nums',
                                                        cursor: 'pointer',
                                                        whiteSpace: 'nowrap'
                                                    }}
                                                >
                                                    {slot.start} - {slot.end}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <select
                                        aria-label="Select Time Slot"
                                        value={selectedSlot}
                                        onChange={(e) => setSelectedSlot(e.target.value)}
                                        required
                                        tabIndex={-1}
                                        style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
                                    >
                                        <option value="">Choose a time slot...</option>
                                        {slotsForSelectedDate.map(slot => (
                                            <option key={slot.slot_id} value={slot.slot_id}>
                                                {slot.start} - {slot.end}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {selectedDate && slotsForSelectedDate.length === 0 && (
                                <div style={{ ...notice('warning'), alignItems: 'center' }}>
                                    <AlertCircle style={{ width: '18px', height: '18px', color: 'var(--warning-text)', flexShrink: 0 }} />
                                    <p style={{ fontSize: '14px', color: 'var(--warning-text)', margin: 0, fontWeight: 500 }}>
                                        No available slots for this date. Please select another date.
                                    </p>
                                </div>
                            )}

                            {submitting && (
                                <div style={{ ...notice('accent'), alignItems: 'center' }}>
                                    <div style={{
                                        width: '16px',
                                        height: '16px',
                                        border: '2px solid var(--accent-border)',
                                        borderTop: '2px solid var(--accent)',
                                        borderRadius: '50%',
                                        animation: 'spin 1s linear infinite',
                                        flexShrink: 0
                                    }}></div>
                                    <span style={{ fontSize: '14px', color: 'var(--accent-text)', fontWeight: 500 }}>
                                        Checking slot availability and scheduling interview...
                                    </span>
                                </div>
                            )}

                            <div style={{ borderTop: '1px solid var(--border)', paddingTop: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                                <p style={{ margin: 0, fontSize: '14px', color: selectedSlot ? 'var(--text)' : 'var(--text-muted)', minWidth: 0 }}>
                                    {selectedDate && selectedSlot
                                        ? `${selectedDate}, ${(slotsForSelectedDate.find(s => s.slot_id === selectedSlot) || { start: '' }).start}`
                                        : ''}
                                </p>
                                <button
                                    type="submit"
                                    disabled={!selectedDate || !selectedSlot || submitting}
                                    style={{
                                        flex: '1 1 220px',
                                        maxWidth: '100%',
                                        height: '40px',
                                        background: submitDisabled ? 'var(--surface-4)' : 'var(--primary)',
                                        color: submitDisabled ? 'var(--text-muted)' : 'var(--primary-contrast)',
                                        padding: '0 18px',
                                        borderRadius: '10px',
                                        fontSize: '14px',
                                        fontWeight: 600,
                                        border: 'none',
                                        cursor: submitDisabled ? 'not-allowed' : 'pointer',
                                    }}
                                    onMouseEnter={(e) => { if (!submitDisabled) e.currentTarget.style.background = 'var(--primary-hover)'; }}
                                    onMouseLeave={(e) => { if (!submitDisabled) e.currentTarget.style.background = 'var(--primary)'; }}
                                >
                                    {submitting ? 'Scheduling...' : 'Confirm Interview Time'}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>

            {/* Add animations */}
            <style>{`
                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    );
}
