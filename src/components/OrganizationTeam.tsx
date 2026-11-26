import React, { useState, useEffect } from 'react';
import {
    Users, Plus, X, Edit, Trash2, CheckCircle, AlertCircle,
    UserPlus, UserMinus, Save, LogOut, Menu, UserCircle, Briefcase, FileText
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { authenticatedFetch, clearAuthAndRedirect } from '../utils/auth';
import { API_ENDPOINTS } from '../config/api';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';

// --- Types ---

interface TeamMember {
    name: string;
    email: string;
    calendar_link: string;
}

interface Team {
    team_id: string;
    team_name: string;
    members: TeamMember[];
}

interface OrganizationData {
    company_name: string;
    organization_email: string;
    teams: Team[];
}

// --- Helper Components ---

const TeamCard = ({
    team,
    onEdit,
    onDelete
}: {
    team: Team;
    onEdit: (team: Team) => void;
    onDelete: (teamId: string) => void;
}) => {
    return (
        <div className="tm-card" style={{
            background: 'var(--surface)',
            borderRadius: '10px',
            border: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            minWidth: 0,
            overflow: 'hidden'
        }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                    <div style={{
                        width: 36,
                        height: 36,
                        flexShrink: 0,
                        background: 'var(--surface-3)',
                        border: '1px solid var(--border)',
                        borderRadius: '10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                    }}>
                        <Users style={{ width: '18px', height: '18px', color: 'var(--text-2)' }} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                        <h3 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{team.team_name}</h3>
                        <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '1px 0 0' }}>{team.members.length} member{team.members.length !== 1 ? 's' : ''}</p>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                    <button
                        onClick={() => onEdit(team)}
                        className="tm-icon-btn"
                        title="Edit team"
                        aria-label="Edit team"
                    >
                        <Edit style={{ width: '16px', height: '16px' }} />
                    </button>
                    <button
                        onClick={() => onDelete(team.team_id)}
                        className="tm-icon-btn tm-icon-btn-danger"
                        title="Delete team"
                        aria-label="Delete team"
                    >
                        <Trash2 style={{ width: '16px', height: '16px' }} />
                    </button>
                </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column' }}>
                {team.members.map((member, index) => (
                    <div
                        key={index}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            padding: '12px 20px',
                            borderTop: index === 0 ? 'none' : '1px solid var(--border)'
                        }}
                    >
                        <span className="tm-avatar" aria-hidden="true">
                            {String(member.name || member.email || '?').trim().split(/[\s@._-]+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <p style={{ fontWeight: 500, fontSize: '14px', color: 'var(--text)', margin: 0 }}>{member.name}</p>
                            <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '1px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{member.email}</p>
                        </div>
                    </div>
                ))}
                {team.members.length === 0 && (
                    <p style={{ color: 'var(--text-muted)', fontSize: '14px', textAlign: 'center', padding: '24px 20px', margin: 0 }}>No members added yet</p>
                )}
            </div>
        </div>
    );
};

const TeamFormModal = ({
    isOpen,
    onClose,
    onSave,
    editingTeam,
    loading
}: {
    isOpen: boolean;
    onClose: () => void;
    onSave: (team: Team) => void;
    editingTeam?: Team | null;
    loading: boolean;
}) => {
    const [teamName, setTeamName] = useState('');
    const [members, setMembers] = useState<TeamMember[]>([]);

    useEffect(() => {
        if (editingTeam) {
            setTeamName(editingTeam.team_name);
            setMembers([...editingTeam.members]);
        } else {
            setTeamName('');
            setMembers([]);
        }
    }, [editingTeam, isOpen]);

    const addMember = () => {
        setMembers([...members, { name: '', email: '', calendar_link: '' }]);
    };

    const removeMember = (index: number) => {
        setMembers(members.filter((_, i) => i !== index));
    };

    const updateMember = (index: number, field: keyof TeamMember, value: string) => {
        const updatedMembers = [...members];
        updatedMembers[index][field] = value;
        setMembers(updatedMembers);
    };

    const handleSave = () => {
        if (!teamName.trim()) {
            alert('Team name is required');
            return;
        }

        // Filter out empty members
        const validMembers = members.filter(member =>
            member.name.trim() || member.email.trim() || member.calendar_link.trim()
        );

        const team: Team = {
            team_id: editingTeam?.team_id || `team_${Date.now()}`,
            team_name: teamName.trim(),
            members: validMembers
        };

        onSave(team);
    };

    if (!isOpen) return null;

    return (
        <div style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 17, 20, 0.48)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 50
        }}>
            <div className="tm-scope" style={{
                background: 'var(--surface)',
                borderRadius: '12px',
                border: '1px solid var(--border)',
                boxShadow: '0 16px 48px rgba(0, 0, 0, 0.18)',
                maxWidth: '720px',
                width: '100%',
                maxHeight: '90vh',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                animation: 'slideIn 0.2s ease-out'
            }}>
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    padding: '18px 24px',
                    borderBottom: '1px solid var(--border)'
                }}>
                    <h2 style={{ fontSize: 17, fontWeight: 600, letterSpacing: '-0.01em', color: 'var(--text)', margin: 0 }}>
                        {editingTeam ? 'Edit Team' : 'Create New Team'}
                    </h2>
                    <button
                        onClick={onClose}
                        aria-label="Close"
                        className="tm-icon-btn"
                    >
                        <X style={{ width: 18, height: 18 }} />
                    </button>
                </div>

                <div className="tm-modal-body" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px', overflowY: 'auto', flex: 1, minHeight: 0 }}>
                    {/* Team Name */}
                    <div>
                        <label className="tm-label">
                            Team Name *
                        </label>
                        <input
                            type="text"
                            value={teamName}
                            onChange={(e) => setTeamName(e.target.value)}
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
                            placeholder="Enter team name"
                        />
                    </div>

                    {/* Team Members */}
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '12px' }}>
                            <label className="tm-label" style={{ marginBottom: 0 }}>
                                Team Members
                            </label>
                            <button
                                onClick={addMember}
                                className="tm-btn tm-btn-secondary tm-btn-sm"
                            >
                                <UserPlus style={{ width: '16px', height: '16px' }} />
                                Add Member
                            </button>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            {members.map((member, index) => (
                                <div key={index} style={{
                                    border: '1px solid var(--border)',
                                    borderRadius: '10px',
                                    padding: '16px',
                                    position: 'relative',
                                    background: 'var(--surface-2)'
                                }}>
                                    <button
                                        onClick={() => removeMember(index)}
                                        className="tm-icon-btn tm-icon-btn-danger"
                                        style={{ position: 'absolute', top: '12px', right: '12px', width: 32, height: 32 }}
                                        title="Remove member"
                                        aria-label="Remove member"
                                    >
                                        <UserMinus style={{ width: '16px', height: '16px' }} />
                                    </button>

                                    <div className="tm-member-grid">
                                        <div>
                                            <label className="tm-label">
                                                Name
                                            </label>
                                            <input
                                                type="text"
                                                value={member.name}
                                                onChange={(e) => updateMember(index, 'name', e.target.value)}
                                                style={{
                                                    width: '100%',
                                                    padding: '0 12px',
                                                    fontSize: '14px',
                                                    border: '1px solid var(--border-strong)',
                                                    borderRadius: '10px',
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
                                                placeholder="Employee name"
                                            />
                                        </div>
                                        <div>
                                            <label className="tm-label">
                                                Email
                                            </label>
                                            <input
                                                type="email"
                                                value={member.email}
                                                onChange={(e) => updateMember(index, 'email', e.target.value)}
                                                style={{
                                                    width: '100%',
                                                    padding: '0 12px',
                                                    fontSize: '14px',
                                                    border: '1px solid var(--border-strong)',
                                                    borderRadius: '10px',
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
                                                placeholder="employee@email.com"
                                            />
                                        </div>
                                        <div>
                                            <label className="tm-label">
                                                Calendar Link
                                            </label>
                                            <input
                                                type="url"
                                                value={member.calendar_link}
                                                onChange={(e) => updateMember(index, 'calendar_link', e.target.value)}
                                                style={{
                                                    width: '100%',
                                                    padding: '0 12px',
                                                    fontSize: '14px',
                                                    border: '1px solid var(--border-strong)',
                                                    borderRadius: '10px',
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
                                                placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
                                            />
                                            <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: '6px 0 0', lineHeight: 1.5 }}>
                                                The calendar's iCal (.ics) address, used to find free interview slots. See the steps below.
                                            </p>
                                            {member.calendar_link.trim() !== '' && !/\.ics(\?|$)/i.test(member.calendar_link.trim()) && (
                                                <p style={{ fontSize: '12.5px', color: 'var(--warning-text)', margin: '4px 0 0', lineHeight: 1.5 }}>
                                                    This doesn't look like an iCal address. It should end with ".ics".
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}

                            {members.length === 0 && (
                                <div style={{ textAlign: 'center', padding: '28px 20px', color: 'var(--text-muted)', border: '1px dashed var(--border-strong)', borderRadius: '10px' }}>
                                    <Users style={{ width: '24px', height: '24px', margin: '0 auto 8px', color: 'var(--text-subtle)' }} />
                                    <p style={{ margin: '0 0 2px 0', fontSize: '14px', fontWeight: 500, color: 'var(--text-2)' }}>No team members added yet</p>
                                    <p style={{ fontSize: '13px', margin: 0 }}>Click "Add Member" to get started</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Instructions */}
                    <div style={{
                        background: 'var(--surface-2)',
                        border: '1px solid var(--border)',
                        borderRadius: '10px',
                        padding: '14px 16px'
                    }}>
                        <h4 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text)', margin: '0 0 6px 0' }}>How to get a member's calendar link (iCal)</h4>
                        <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '0 0 8px 0', lineHeight: 1.6 }}>
                            Interviews are shared between team members round robin, only in slots where their calendar is free.
                            Each member needs their Google Calendar iCal address:
                        </p>
                        <ol style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0, paddingLeft: '20px', lineHeight: '1.7', listStyle: 'decimal' }}>
                            <li>Open Google Calendar and click the gear icon, then <strong style={{ color: 'var(--text-2)', fontWeight: 600 }}>Settings</strong>.</li>
                            <li>On the left, under <strong style={{ color: 'var(--text-2)', fontWeight: 600 }}>Settings for my calendars</strong>, choose the member's calendar.</li>
                            <li>Scroll down to <strong style={{ color: 'var(--text-2)', fontWeight: 600 }}>Integrate calendar</strong>.</li>
                            <li>Copy the <strong style={{ color: 'var(--text-2)', fontWeight: 600 }}>Public address in iCal format</strong> (it ends with .ics) and paste it in Calendar link.</li>
                        </ol>
                        <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: '8px 0 0 0', lineHeight: 1.6 }}>
                            If the calendar is not public, use the <strong style={{ color: 'var(--text-2)', fontWeight: 600 }}>Secret address in iCal format</strong> from the same section instead.
                            PRISM uses this link only to read when the member is busy.
                        </p>
                    </div>
                </div>

                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    gap: '12px',
                    padding: '16px 24px',
                    borderTop: '1px solid var(--border)'
                }}>
                    <button
                        onClick={onClose}
                        disabled={loading}
                        className="tm-btn tm-btn-secondary"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={loading}
                        className="tm-btn tm-btn-primary"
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
                                Saving...
                            </>
                        ) : (
                            <>
                                <Save style={{ width: '16px', height: '16px' }} />
                                {editingTeam ? 'Update Team' : 'Create Team'}
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- Main Component ---

export function OrganizationTeam() {
    const navigate = useNavigate();
    const [teams, setTeams] = useState<Team[]>([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingTeam, setEditingTeam] = useState<Team | null>(null);
    const [userData, setUserData] = useState<any>(null);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [menuHovered, setMenuHovered] = useState(false);
    const [addTeamHovered, setAddTeamHovered] = useState(false);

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

        // Fetch teams data
        fetchTeams();
    }, [navigate]);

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
                setMessage(null); // Clear any error messages on successful fetch
            } else if (res.status === 401) {
                clearAuthAndRedirect(navigate);
            } else {
                setMessage({ type: 'error', text: 'Failed to load teams data' });
            }
        } catch (err) {
            console.error('Failed to fetch teams:', err);
            setMessage({ type: 'error', text: 'Error loading teams data' });
        } finally {
            setLoading(false);
        }
    };

    const saveTeamsToBackend = async (updatedTeams: Team[]) => {
        setLoading(true);
        setMessage(null);

        try {
            const organizationData: OrganizationData = {
                company_name: userData?.name || '',
                organization_email: userData?.email || '',
                teams: updatedTeams
            };

            const res = await authenticatedFetch(
                API_ENDPOINTS.ORGANIZATION_TEAMS,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(organizationData)
                },
                navigate
            );

            if (!res) return false;

            if (res.ok) {
                setMessage({ type: 'success', text: 'Teams updated successfully!' });
                return true;
            } else {
                setMessage({ type: 'error', text: 'Failed to save teams data' });
                return false;
            }
        } catch (err) {
            setMessage({ type: 'error', text: 'Error saving teams data' });
            return false;
        } finally {
            setLoading(false);
        }
    };

    const handleCreateTeam = () => {
        setEditingTeam(null);
        setModalOpen(true);
    };

    const handleEditTeam = (team: Team) => {
        setEditingTeam(team);
        setModalOpen(true);
    };

    const handleDeleteTeam = async (teamId: string) => {
        if (!confirm('Are you sure you want to delete this team? This action cannot be undone.')) {
            return;
        }

        const updatedTeams = teams.filter(team => team.team_id !== teamId);
        const success = await saveTeamsToBackend(updatedTeams);

        if (success) {
            setTeams(updatedTeams);
        }
    };

    const handleSaveTeam = async (team: Team) => {
        let updatedTeams: Team[];

        if (editingTeam) {
            // Update existing team
            updatedTeams = teams.map(t => t.team_id === team.team_id ? team : t);
        } else {
            // Add new team
            updatedTeams = [...teams, team];
        }

        const success = await saveTeamsToBackend(updatedTeams);

        if (success) {
            setTeams(updatedTeams);
            setModalOpen(false);
            setEditingTeam(null);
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
        navigate("/");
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

    if (loading && teams.length === 0) {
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
                        Loading teams...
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

                .tm-scope input:not([type="checkbox"]):not([type="radio"]):not([type="file"]) { min-height: 40px; border-radius: 10px !important; color: var(--text); background-color: var(--surface); }
                .tm-scope input:focus { outline: none; border-color: var(--accent) !important; box-shadow: var(--focus-ring) !important; }
                .tm-label { display: block; font-size: 13px; font-weight: 500; color: var(--text-2); margin-bottom: 6px; }
                .tm-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 10px; font-size: 14px; font-weight: 600; white-space: nowrap; cursor: pointer; transition: background 150ms ease, border-color 150ms ease; }
                .tm-btn:disabled { cursor: not-allowed; opacity: 0.6; }
                .tm-btn-primary { background: var(--primary); color: var(--primary-contrast); border: 1px solid transparent; }
                .tm-btn-primary:hover:not(:disabled) { background: var(--primary-hover); }
                .tm-btn-secondary { background: var(--surface); color: var(--text); border: 1px solid var(--border-strong); }
                .tm-btn-secondary:hover:not(:disabled) { background: var(--surface-3); }
                .tm-btn-sm { height: 34px; padding: 0 12px; font-size: 13px; }
                .tm-icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; flex-shrink: 0; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text-muted); cursor: pointer; transition: background 150ms ease, color 150ms ease, border-color 150ms ease; }
                .tm-icon-btn:hover { background: var(--surface-3); color: var(--text); }
                .tm-icon-btn-danger:hover { background: var(--danger-soft); color: var(--danger-text); border-color: var(--danger-border); }
                .tm-avatar { width: 32px; height: 32px; flex-shrink: 0; border-radius: 999px; background: var(--surface-3); border: 1px solid var(--border); display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; color: var(--text-2); }
                .tm-card:hover { border-color: var(--border-strong) !important; }
                .tm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 16px; }
                .tm-member-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; padding-right: 44px; }
                .tm-main { max-width: 1200px; margin: 0 auto; padding: 24px 32px 40px; }
                .tm-header-inner { max-width: 1200px; margin: 0 auto; padding: 16px 32px; display: flex; justify-content: space-between; align-items: center; gap: 24px; }
                @media (max-width: 768px) {
                    .tm-main { padding: 16px 16px 32px; }
                    .tm-header-inner { padding: 12px 16px; gap: 12px; flex-wrap: wrap; }
                    .tm-header-inner > div:last-child { gap: 8px; flex-wrap: wrap; }
                    .tm-header-inner .tm-btn { height: 36px; padding: 0 12px; font-size: 13px; }
                    .tm-member-grid { grid-template-columns: 1fr; }
                    .tm-modal-body { padding: 16px !important; }
                }
            `}</style>
            <div data-app-shell="org" style={{ minHeight: '100vh', background: 'var(--bg)', paddingBottom: '80px' }}>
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
                    <div className="tm-header-inner">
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
                                    Organization teams
                                </h1>
                                <p className="page-subtitle" style={{ fontSize: 13, color: 'var(--text-muted)', margin: '2px 0 0', lineHeight: 1.4 }}>People who can access your hiring workspace</p>
                            </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <button
                                onClick={handleCreateTeam}
                                className="tm-btn tm-btn-primary"
                            >
                                <Plus style={{ width: 16, height: 16 }} />
                                Add Team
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

            {/* Content */}
            <div className="tm-main">
                {teams.length === 0 ? (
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
                            <Users style={{ width: '24px', height: '24px', color: 'var(--text-muted)' }} />
                        </div>
                        <h3 style={{ fontSize: '17px', fontWeight: 600, color: 'var(--text)', margin: '0 0 6px 0' }}>No teams created yet</h3>
                        <p style={{ color: 'var(--text-muted)', margin: '0 0 24px 0', fontSize: '14px' }}>Create your first team to get started with team management</p>
                        <button
                            onClick={handleCreateTeam}
                            className="tm-btn tm-btn-primary"
                        >
                            <Plus style={{ width: '16px', height: '16px' }} />
                            Create Your First Team
                        </button>
                    </div>
                ) : (
                    <div className="tm-grid">
                        {teams.map((team) => (
                            <TeamCard
                                key={team.team_id}
                                team={team}
                                onEdit={handleEditTeam}
                                onDelete={handleDeleteTeam}
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* Team Form Modal */}
            <TeamFormModal
                isOpen={modalOpen}
                onClose={() => setModalOpen(false)}
                onSave={handleSaveTeam}
                editingTeam={editingTeam}
                loading={loading}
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
