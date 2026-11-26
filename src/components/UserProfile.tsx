import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Pencil, Plus, Trash2, X, Save,
    Upload, CheckCircle, MapPin, Mail, Phone,
    Briefcase, GraduationCap, Award, Globe, Github, Linkedin, FileText, LogOut, User, Menu, UserCircle
} from 'lucide-react';
import { authenticatedFetch, clearAuthAndRedirect } from '../utils/auth';
import { API_BASE_URL, API_ENDPOINTS, getStorageUrl } from '../config/api';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';

// --- Types ---

interface Education {
    id: string;
    institute: string;
    degree: string;
    specialization: string;
    startDate: string;
    endDate: string;
    gradeType: 'Percentage' | 'CGPA';
    gradeValue: string;
}

interface Experience {
    id: string;
    company: string;
    role: string;
    location: string;
    startDate: string;
    endDate: string;
    isCurrent: boolean;
    description: string;
}

interface Certification {
    id: string;
    name: string;
    organization: string;
    url: string;
    expiryDate: string;
    doesNotExpire: boolean;
}

interface UserProfileData {
    fullName: string;
    gender: string;
    dob: string;
    location: string;
    phone: string;
    email: string;
    profilePhoto: File | null;
    profilePhotoUrl: string;
    summary: string;
    education: Education[];
    skills: string[];
    experience: Experience[];
    certifications: Certification[];
    resume: File | null;
    resumeName: string;
    resumeUrl: string;
    githubUrl: string;
    linkedinUrl: string;
}

// --- Initial Data ---

const EMPTY_DATA: UserProfileData = {
    fullName: "",
    gender: "",
    dob: "",
    location: "",
    phone: "",
    email: "",
    profilePhoto: null,
    profilePhotoUrl: "",
    summary: "",
    education: [],
    skills: [],
    experience: [],
    certifications: [],
    resume: null,
    resumeName: "",
    resumeUrl: "",
    githubUrl: "",
    linkedinUrl: ""
};

// --- Helper Components ---

const SectionCard = ({
    title,
    icon: Icon,
    children
}: {
    title: string;
    icon?: any;
    children: React.ReactNode;
}) => {
    return (
        <section
            style={{
                background: 'var(--surface)',
                borderRadius: 12,
                border: '1px solid var(--border)',
                boxShadow: 'var(--shadow-xs)',
                marginBottom: 16,
                overflow: 'hidden',
            }}
        >
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '16px clamp(16px, 4vw, 24px) 0',
                }}
            >
                {Icon && <Icon style={{ width: 16, height: 16, color: 'var(--text-muted)' }} />}
                <h2 style={{ fontSize: 16, fontWeight: 650, color: 'var(--text)', margin: 0, letterSpacing: '-0.005em' }}>
                    {title}
                </h2>
            </div>
            <div style={{ padding: '14px clamp(16px, 4vw, 24px) 20px' }}>
                {children}
            </div>
        </section>
    );
};

// --- Validation Functions ---
const validatePhone = (phone: string) => {
    if (!phone) return true; // Allow empty
    return /^[+]?[(]?[0-9]{1,4}[)]?[-\s.]?[(]?[0-9]{1,4}[)]?[-\s.]?[0-9]{1,9}$/.test(phone);
};

const validateUrl = (url: string) => {
    if (!url) return true;
    return /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_+.~#?&//=]*)$/.test(url);
};

const validateGrade = (value: string, type: 'Percentage' | 'CGPA') => {
    if (!value) return true;
    const num = parseFloat(value);
    if (isNaN(num)) return false;
    if (type === 'Percentage') {
        return num >= 0 && num <= 100;
    } else {
        return num >= 0 && num <= 10;
    }
};

const isValidNumber = (value: string) => {
    return /^\d*\.?\d*$/.test(value);
};

const isValidPhoneChar = (value: string) => {
    return /^[+\d\s\-()]*$/.test(value);
};

// --- Main Component ---

export function UserProfile() {
    const navigate = useNavigate();
    const [data, setData] = useState<UserProfileData>(EMPTY_DATA);
    const [isLoading, setIsLoading] = useState(true);
    const [isEditMode, setIsEditMode] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [menuHovered, setMenuHovered] = useState(false);
    const [editHovered, setEditHovered] = useState(false);

    useEffect(() => {
        // Clear data on mount to prevent showing stale data
        setData(EMPTY_DATA);
        setIsLoading(true);

        // Check authentication
        const token = localStorage.getItem('access_token');
        const userData = localStorage.getItem('user');

        if (!token) {
            navigate('/auth');
            return;
        }

        // Check if user is actually a user (not organization)
        if (userData) {
            const parsedUser = JSON.parse(userData);
            if (parsedUser.user_type === 'organization') {
                navigate('/organization-profile');
                return;
            }
            // Only set email and name from localStorage, keep rest empty
            setData(prev => ({ 
                ...prev, 
                email: parsedUser.email || "", 
                fullName: parsedUser.name || "" 
            }));
        }

        // Fetch profile data
        const fetchProfile = async () => {
            try {
                const res = await authenticatedFetch(
                    API_ENDPOINTS.USER_PROFILE,
                    {
                        method: 'GET'
                    },
                    navigate
                );

                if (!res) {
                    setIsLoading(false);
                    return;
                }

                if (res.ok) {
                    const result = await res.json();
                    if (result.profile) {
                        // Merge fetched data with empty structure
                        setData(prev => ({ ...prev, ...result.profile }));
                    }
                } else if (res.status === 401) {
                    // Unauthorized - redirect to auth
                    clearAuthAndRedirect(navigate);
                }
            } catch (err) {
                console.error("Failed to fetch profile:", err);
                clearAuthAndRedirect(navigate);
            } finally {
                setIsLoading(false); // Set loading to false after fetch completes
            }
        };

        fetchProfile();
    }, [navigate]);

    const validateForm = () => {
        const newErrors: Record<string, string> = {};

        // Phone validation
        if (data.phone && !validatePhone(data.phone)) {
            newErrors.phone = "Please enter a valid phone number (numbers, +, -, (), spaces only)";
        }

        // GitHub URL validation
        if (data.githubUrl && !validateUrl(data.githubUrl)) {
            newErrors.githubUrl = "Please enter a valid URL (e.g., https://github.com/username)";
        }

        // LinkedIn URL validation
        if (data.linkedinUrl && !validateUrl(data.linkedinUrl)) {
            newErrors.linkedinUrl = "Please enter a valid URL (e.g., https://linkedin.com/in/username)";
        }

        // Education validation
        data.education.forEach((edu, idx) => {
            if (edu.gradeValue && !validateGrade(edu.gradeValue, edu.gradeType)) {
                newErrors[`education_${idx}_grade`] = `${edu.gradeType} must be between 0-${edu.gradeType === 'Percentage' ? '100' : '10'}`;
            }
        });

        // Certification URL validation
        data.certifications.forEach((cert, idx) => {
            if (cert.url && !validateUrl(cert.url)) {
                newErrors[`cert_${idx}_url`] = "Please enter a valid URL";
            }
        });

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const saveToBackend = async (dataToSave: UserProfileData) => {
        setLoading(true);
        setMessage(null);
        try {
            // Handle profile photo upload
            if (dataToSave.profilePhoto instanceof File) {
                const formData = new FormData();
                formData.append('file', dataToSave.profilePhoto);

                const uploadRes = await authenticatedFetch(
                    API_ENDPOINTS.UPLOAD,
                    {
                        method: 'POST',
                        body: formData
                    },
                    navigate
                );

                if (!uploadRes) {
                    setLoading(false);
                    return false;
                }

                if (uploadRes.ok) {
                    const uploadData = await uploadRes.json();
                    dataToSave.profilePhotoUrl = uploadData.url;
                    dataToSave.profilePhoto = null;
                } else {
                    setMessage({ type: 'error', text: 'Failed to upload profile photo' });
                    setLoading(false);
                    return false;
                }
            }

            // Handle resume upload
            if (dataToSave.resume instanceof File) {
                const formData = new FormData();
                formData.append('file', dataToSave.resume);

                const uploadRes = await authenticatedFetch(
                    API_ENDPOINTS.UPLOAD,
                    {
                        method: 'POST',
                        body: formData
                    },
                    navigate
                );

                if (!uploadRes) {
                    setLoading(false);
                    return false;
                }

                if (uploadRes.ok) {
                    const uploadData = await uploadRes.json();
                    dataToSave.resumeUrl = uploadData.url;
                    dataToSave.resumeName = uploadData.filename;
                    dataToSave.resume = null;
                } else {
                    setMessage({ type: 'error', text: 'Failed to upload resume' });
                    setLoading(false);
                    return false;
                }
            }

            // Create clean copy for storage - remove File objects
            const finalData = { ...dataToSave };
            if (finalData.resume instanceof File) {
                // @ts-ignore
                finalData.resume = null;
            }
            if (finalData.profilePhoto instanceof File) {
                // @ts-ignore
                finalData.profilePhoto = null;
            }

            // Filter out empty strings from skills array
            finalData.skills = finalData.skills.filter(skill => skill && skill.trim() !== '');

            const res = await authenticatedFetch(
                API_ENDPOINTS.USER_PROFILE,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(finalData)
                },
                navigate
            );

            if (!res) {
                setLoading(false);
                return false;
            }

            if (res.ok) {
                setMessage({ type: 'success', text: 'Profile saved successfully!' });
                setIsEditMode(false);
                // Auto-hide success message after 3 seconds
                setTimeout(() => setMessage(null), 3000);
                return true;
            } else {
                setMessage({ type: 'error', text: 'Failed to save profile' });
                return false;
            }
        } catch (err) {
            setMessage({ type: 'error', text: 'Error saving profile' });
            return false;
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        if (!validateForm()) {
            setMessage({ type: 'error', text: 'Please fix validation errors before saving' });
            return;
        }

        await saveToBackend(data);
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
                console.error("Logout error", error); 
            }
        }
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        localStorage.removeItem("user");
        navigate("/auth");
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

    const handleChange = (field: keyof UserProfileData, value: any) => {
        setData(prev => ({ ...prev, [field]: value }));
        // Clear error for this field when user starts typing
        if (errors[field]) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors[field];
                return newErrors;
            });
        }
    };

    // --- Render Functions ---

    const renderBasicInfo = () => {
        if (!isEditMode) {
            return (
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 24
                    }}
                >
                    {/* Avatar and primary text */}
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 20,
                            flexWrap: 'wrap'
                        }}
                    >
                        <div
                            style={{
                                width: 64,
                                height: 64,
                                borderRadius: '50%',
                                background: 'var(--surface-3)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                                overflow: 'hidden',
                                border: '1px solid var(--border)',
                                position: 'relative'
                            }}
                        >
                            {data.profilePhotoUrl ? (
                                <img
                                    src={getStorageUrl(data.profilePhotoUrl)}
                                    alt="Profile"
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                        objectFit: 'cover',
                                        position: 'absolute'
                                    }}
                                />
                            ) : (
                                <User style={{ width: 28, height: 28, color: 'var(--text-muted)' }} />
                            )}
                        </div>
                        <div>
                            <h2
                                style={{
                                    fontSize: 20,
                                    fontWeight: 650,
                                    letterSpacing: '-0.01em',
                                    color: 'var(--text)',
                                    margin: 0
                                }}
                            >
                                {data.fullName || 'Candidate name'}
                            </h2>
                            <p
                                style={{
                                    fontSize: 14,
                                    color: 'var(--text-muted)',
                                    margin: '2px 0 0',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 4
                                }}
                            >
                                <MapPin style={{ width: 14, height: 14 }} />
                                {data.location || 'Location not specified'}
                            </p>
                        </div>
                    </div>

                    {/* Detail grid */}
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                            gap: 1,
                            background: 'var(--border)',
                            border: '1px solid var(--border)',
                            borderRadius: 10,
                            overflow: 'hidden'
                        }}
                    >
                        {/* Email */}
                        <div
                            style={{
                                padding: '12px 14px',
                                background: 'var(--surface)',
                                minWidth: 0
                            }}
                        >
                            <p
                                style={{
                                    fontSize: 13,
                                    color: 'var(--text-muted)',
                                    margin: '0 0 2px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 6,
                                    fontWeight: 500
                                }}
                            >
                                <Mail style={{ width: 14, height: 14 }} /> Email
                            </p>
                            <p
                                style={{
                                    fontSize: 15,
                                    fontWeight: 500,
                                    color: 'var(--text)',
                                    margin: 0,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap'
                                }}
                            >
                                {data.email}
                            </p>
                        </div>

                        {/* Phone */}
                        <div
                            style={{
                                padding: '12px 14px',
                                background: 'var(--surface)',
                                minWidth: 0
                            }}
                        >
                            <p
                                style={{
                                    fontSize: 13,
                                    color: 'var(--text-muted)',
                                    margin: '0 0 2px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 6,
                                    fontWeight: 500
                                }}
                            >
                                <Phone style={{ width: 14, height: 14 }} /> Phone
                            </p>
                            <p
                                style={{
                                    fontSize: 15,
                                    fontWeight: 500,
                                    color: data.phone ? 'var(--text)' : 'var(--text-subtle)',
                                    margin: 0
                                }}
                            >
                                {data.phone || 'Info not given'}
                            </p>
                        </div>

                        {/* Gender */}
                        <div
                            style={{
                                padding: '12px 14px',
                                background: 'var(--surface)',
                                minWidth: 0
                            }}
                        >
                            <p
                                style={{
                                    fontSize: 13,
                                    color: 'var(--text-muted)',
                                    margin: '0 0 2px',
                                    fontWeight: 500
                                }}
                            >
                                Gender
                            </p>
                            <p
                                style={{
                                    fontSize: 15,
                                    fontWeight: 500,
                                    color: data.gender ? 'var(--text)' : 'var(--text-subtle)',
                                    margin: 0
                                }}
                            >
                                {data.gender || 'Info not given'}
                            </p>
                        </div>

                        {/* Date of Birth */}
                        <div
                            style={{
                                padding: '12px 14px',
                                background: 'var(--surface)',
                                minWidth: 0
                            }}
                        >
                            <p
                                style={{
                                    fontSize: 13,
                                    color: 'var(--text-muted)',
                                    margin: '0 0 2px',
                                    fontWeight: 500
                                }}
                            >
                                Date of Birth
                            </p>
                            <p
                                style={{
                                    fontSize: 15,
                                    fontWeight: 500,
                                    color: data.dob ? 'var(--text)' : 'var(--text-subtle)',
                                    margin: 0
                                }}
                            >
                                {data.dob || 'Info not given'}
                            </p>
                        </div>
                    </div>
                </div>
            );
        }

        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                    <div style={{
                        width: 72,
                        height: 72,
                        borderRadius: '50%',
                        background: 'var(--surface-3)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                        flexShrink: 0,
                        border: '1px solid var(--border)'
                    }}>
                        {data.profilePhotoUrl ? (
                            <img 
                                src={getStorageUrl(data.profilePhotoUrl)} 
                                alt="Profile" 
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                        ) : (
                            <User style={{ width: 30, height: 30, color: 'var(--text-muted)' }} />
                        )}
                    </div>
                    <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                        <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Profile Photo</label>
                        <input
                            type="file"
                            accept="image/*"
                            style={{
                                display: 'block',
                                width: '100%',
                                fontSize: '14px',
                                color: 'var(--text-2)',
                                padding: '10px',
                                border: '2px dashed var(--border-strong)',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                background: 'var(--surface-2)'
                            }}
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                    const url = URL.createObjectURL(file);
                                    handleChange('profilePhoto', file);
                                    handleChange('profilePhotoUrl', url);
                                }
                            }}
                        />
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', gap: '18px' }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>
                            Full Name <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>(Read Only)</span>
                        </label>
                        <input
                            type="text"
                            value={data.fullName}
                            readOnly
                            disabled
                            style={{
                                width: '100%',
                                padding: '10px 14px',
                                background: 'var(--surface-3)',
                                border: '1px solid var(--border)',
                                borderRadius: '8px',
                                color: 'var(--text-muted)',
                                fontSize: '14px',
                                cursor: 'not-allowed'
                            }}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Gender</label>
                        <select
                            value={data.gender}
                            onChange={e => handleChange('gender', e.target.value)}
                            style={{
                                width: '100%',
                                padding: '10px 14px',
                                background: 'var(--surface)',
                                border: '1px solid var(--border-strong)',
                                borderRadius: '8px',
                                fontSize: '14px',
                                color: 'var(--text)',
                                cursor: 'pointer',
                                outline: 'none'
                            }}
                        >
                            <option value="">Select Gender</option>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                            <option value="Other">Other</option>
                        </select>
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Date of Birth</label>
                        <input
                            type="date"
                            value={data.dob}
                            onChange={e => handleChange('dob', e.target.value)}
                            style={{
                                width: '100%',
                                padding: '10px 14px',
                                background: 'var(--surface)',
                                border: '1px solid var(--border-strong)',
                                borderRadius: '8px',
                                fontSize: '14px',
                                color: 'var(--text)',
                                outline: 'none'
                            }}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Location</label>
                        <input
                            type="text"
                            placeholder="City, State, Country"
                            value={data.location}
                            onChange={e => handleChange('location', e.target.value)}
                            style={{
                                width: '100%',
                                padding: '10px 14px',
                                background: 'var(--surface)',
                                border: '1px solid var(--border-strong)',
                                borderRadius: '8px',
                                fontSize: '14px',
                                color: 'var(--text)',
                                outline: 'none'
                            }}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>
                            Phone Number <span style={{ color: 'var(--text-subtle)', fontSize: '12px' }}>(Numbers only)</span>
                        </label>
                        <input
                            type="tel"
                            placeholder="+1 234 567 8900"
                            value={data.phone}
                            onChange={e => {
                                const value = e.target.value;
                                // Only allow valid phone characters
                                if (isValidPhoneChar(value)) {
                                    handleChange('phone', value);
                                }
                            }}
                            onBlur={() => {
                                // Validate on blur
                                if (data.phone && !validatePhone(data.phone)) {
                                    setErrors(prev => ({ ...prev, phone: "Please enter a valid phone number" }));
                                } else {
                                    setErrors(prev => {
                                        const newErrors = { ...prev };
                                        delete newErrors.phone;
                                        return newErrors;
                                    });
                                }
                            }}
                            style={{
                                width: '100%',
                                padding: '10px 14px',
                                background: 'var(--surface)',
                                border: errors.phone ? '2px solid #ef4444' : '1px solid var(--border-strong)',
                                borderRadius: '8px',
                                fontSize: '14px',
                                color: 'var(--text)',
                                outline: 'none'
                            }}
                        />
                        {errors.phone && <p style={{ color: 'var(--danger-text)', fontSize: '12px', marginTop: '4px', fontWeight: '500' }}>{errors.phone}</p>}
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>
                            Email Address <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>(Read Only)</span>
                        </label>
                        <input
                            type="email"
                            value={data.email}
                            readOnly
                            disabled
                            style={{
                                width: '100%',
                                padding: '10px 14px',
                                background: 'var(--surface-3)',
                                border: '1px solid var(--border)',
                                borderRadius: '8px',
                                color: 'var(--text-muted)',
                                fontSize: '14px',
                                cursor: 'not-allowed'
                            }}
                        />
                    </div>
                </div>
            </div>
        );
    };

    const renderSummary = () => {
        if (!isEditMode) {
            return (
                <p style={{
                    color: data.summary ? 'var(--text-2)' : 'var(--text-muted)',
                    lineHeight: 1.65,
                    fontSize: 15,
                    margin: 0,
                    whiteSpace: 'pre-wrap'
                }}>
                    {data.summary || "No summary added yet."}
                </p>
            );
        }
        return (
            <div>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Profile Summary</label>
                <textarea
                    value={data.summary}
                    onChange={e => handleChange('summary', e.target.value)}
                    placeholder="Write a short professional summary about yourself..."
                    rows={5}
                    style={{
                        width: '100%',
                        padding: '12px 14px',
                        background: 'var(--surface)',
                        border: '1px solid var(--border-strong)',
                        borderRadius: '8px',
                        fontSize: '14px',
                        color: 'var(--text)',
                        outline: 'none',
                        resize: 'vertical',
                        fontFamily: 'inherit',
                        lineHeight: '1.6'
                    }}
                />
            </div>
        );
    };

    const renderSkills = () => {
        const predefinedSkills = ['React', 'Angular', 'Vue', 'Python', 'Java', 'SQL', 'MongoDB', 'Node.js', 'Machine Learning', 'AWS', 'Docker', 'Kubernetes'];

        if (!isEditMode) {
            return (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {data.skills.map(skill => (
                        <span key={skill} style={{
                            background: 'var(--surface-3)',
                            color: 'var(--text)',
                            padding: '0 12px',
                            height: 30,
                            display: 'inline-flex',
                            alignItems: 'center',
                            borderRadius: 999,
                            fontSize: 14,
                            fontWeight: 500,
                            border: '1px solid var(--border)'
                        }}>
                            {skill}
                        </span>
                    ))}
                    {data.skills.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: 14, margin: '14px 0 0' }}>No skills added yet.</p>}
                </div>
            );
        }

        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {data.skills.map(skill => (
                        <span key={skill} style={{
                            background: 'var(--surface-3)',
                            color: 'var(--text)',
                            padding: '0 6px 0 12px',
                            height: 30,
                            borderRadius: 999,
                            fontSize: 14,
                            fontWeight: 500,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            border: '1px solid var(--border)'
                        }}>
                            {skill}
                            <button
                                onClick={() => handleChange('skills', data.skills.filter(s => s !== skill))}
                                aria-label={`Remove ${skill}`}
                                style={{
                                    background: 'transparent',
                                    width: 20,
                                    height: 20,
                                    border: 'none',
                                    borderRadius: '50%',
                                    padding: '2px',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                }}
                            >
                                <X style={{ width: 14, height: 14, color: 'var(--text-muted)' }} />
                            </button>
                        </span>
                    ))}
                </div>

                <div>
                    <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Add Skills</label>
                    <select
                        value=""
                        onChange={e => {
                            const selectedValue = e.target.value.trim();
                            if (selectedValue && !data.skills.includes(selectedValue)) {
                                handleChange('skills', [...data.skills, selectedValue]);
                            }
                        }}
                        style={{
                            width: '100%',
                            padding: '10px 14px',
                            background: 'var(--surface)',
                            border: '1px solid var(--border-strong)',
                            borderRadius: '8px',
                            fontSize: '14px',
                            color: 'var(--text)',
                            marginBottom: '12px',
                            cursor: 'pointer',
                            outline: 'none'
                        }}
                    >
                        <option value="">Select a skill...</option>
                        {predefinedSkills.filter(s => !data.skills.includes(s)).map(s => (
                            <option key={s} value={s}>{s}</option>
                        ))}
                    </select>
                    
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <input
                            id="custom-skill"
                            type="text"
                            placeholder="Or type custom skill and click Add"
                            style={{
                                flex: 1,
                                padding: '10px 14px',
                                background: 'var(--surface)',
                                border: '1px solid var(--border-strong)',
                                borderRadius: '8px',
                                fontSize: '14px',
                                color: 'var(--text)',
                                outline: 'none'
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    const input = e.currentTarget;
                                    const value = input.value.trim();
                                    if (value && !data.skills.includes(value)) {
                                        handleChange('skills', [...data.skills, value]);
                                        input.value = "";
                                    }
                                }
                            }}
                        />
                        <button
                            onClick={() => {
                                const input = document.getElementById('custom-skill') as HTMLInputElement;
                                const value = input.value.trim();
                                if (value && !data.skills.includes(value)) {
                                    handleChange('skills', [...data.skills, value]);
                                    input.value = "";
                                }
                            }}
                            style={{
                                background: 'var(--surface)',
                                color: 'var(--text)',
                                height: 40,
                                padding: '0 18px',
                                borderRadius: 10,
                                fontSize: 14,
                                fontWeight: 600,
                                border: '1px solid var(--border-strong)',
                                cursor: 'pointer'
                            }}
                        >
                            Add
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    const renderEducation = () => {
        const addEdu = () => {
            const newEdu: Education = {
                id: Date.now().toString(),
                institute: '', degree: '', specialization: '', startDate: '', endDate: '', gradeType: 'Percentage', gradeValue: ''
            };
            handleChange('education', [...data.education, newEdu]);
        };

        const updateEdu = (index: number, field: keyof Education, val: string) => {
            const newEdus = [...data.education];
            newEdus[index] = { ...newEdus[index], [field]: val };
            handleChange('education', newEdus);
        };

        const removeEdu = (index: number) => {
            const newEdus = data.education.filter((_, i) => i !== index);
            handleChange('education', newEdus);
        };

        if (!isEditMode) {
            return (
                <div style={{ display: 'flex', flexDirection: 'column', marginTop: -6 }}>
                    {data.education.map(edu => (
                        <div key={edu.id} className="up-row" style={{
                            display: 'flex',
                            gap: 14,
                            alignItems: 'flex-start',
                            padding: '12px 0'
                        }}>
                            <div style={{
                                width: 36,
                                height: 36,
                                background: 'var(--surface-3)',
                                border: '1px solid var(--border)',
                                borderRadius: 10,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                            }}>
                                <GraduationCap style={{ width: 18, height: 18, color: 'var(--text-2)' }} />
                            </div>
                            <div style={{ flex: 1 }}>
                                <h3 style={{ fontWeight: 600, color: 'var(--text)', fontSize: 15, margin: 0 }}>{edu.degree} {edu.specialization ? `in ${edu.specialization}` : ''}</h3>
                                <p style={{ color: 'var(--text-2)', fontWeight: 500, margin: '2px 0 0', fontSize: 14 }}>{edu.institute}</p>
                                <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '4px 0 0', display: 'flex', flexWrap: 'wrap', gap: '2px 14px' }}><span>{edu.startDate} - {edu.endDate}</span>{edu.gradeValue && <span>{[edu.gradeType, edu.gradeValue].filter(Boolean).join(': ')}</span>}</p>
                            </div>
                        </div>
                    ))}
                    {data.education.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: 14, margin: '14px 0 0' }}>No education details added yet.</p>}
                </div>
            );
        }

        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {data.education.map((edu, idx) => (
                    <div key={edu.id} style={{
                        padding: '16px',
                        paddingRight: '60px',
                        background: 'var(--surface-2)',
                        borderRadius: 10,
                        position: 'relative',
                        border: '1px solid var(--border)'
                    }}>
                        <button
                            onClick={() => removeEdu(idx)}
                            style={{
                                position: 'absolute',
                                top: 14,
                                right: 14,
                                color: 'var(--danger-text)',
                                background: 'var(--surface)',
                                width: 32,
                                height: 32,
                                padding: 0,
                                borderRadius: 8,
                                border: '1px solid var(--danger-border)',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: 'var(--shadow-xs)',
                                transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.background = 'var(--danger-soft)';
                                e.currentTarget.style.transform = 'none';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.background = 'var(--surface)';
                                e.currentTarget.style.transform = 'none';
                            }}
                        >
                            <Trash2 style={{ width: 16, height: 16 }} />
                        </button>
                        <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))',
                            gap: '14px'
                        }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Institute / College</label>
                                <input
                                    type="text"
                                    value={edu.institute}
                                    onChange={e => updateEdu(idx, 'institute', e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        background: 'var(--surface)',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '8px',
                                        fontSize: '14px',
                                        color: 'var(--text)',
                                        outline: 'none'
                                    }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Degree / Course</label>
                                <input
                                    type="text"
                                    value={edu.degree}
                                    onChange={e => updateEdu(idx, 'degree', e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        background: 'var(--surface)',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '8px',
                                        fontSize: '14px',
                                        color: 'var(--text)',
                                        outline: 'none'
                                    }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Specialization / Stream</label>
                                <input
                                    type="text"
                                    value={edu.specialization}
                                    onChange={e => updateEdu(idx, 'specialization', e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        background: 'var(--surface)',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '8px',
                                        fontSize: '14px',
                                        color: 'var(--text)',
                                        outline: 'none'
                                    }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Start Date</label>
                                <input
                                    type="month"
                                    value={edu.startDate}
                                    onChange={e => updateEdu(idx, 'startDate', e.target.value)}
                                    max={edu.endDate || undefined}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        background: 'var(--surface)',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '8px',
                                        fontSize: '14px',
                                        color: 'var(--text)',
                                        outline: 'none'
                                    }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>End Date</label>
                                <input
                                    type="month"
                                    value={edu.endDate}
                                    onChange={e => updateEdu(idx, 'endDate', e.target.value)}
                                    min={edu.startDate || undefined}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        background: 'var(--surface)',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '8px',
                                        fontSize: '14px',
                                        color: 'var(--text)',
                                        outline: 'none'
                                    }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>
                                    Grade Value <span style={{ color: 'var(--text-subtle)', fontSize: '11px' }}>(Numbers only)</span>
                                </label>
                                <input
                                    type="text"
                                    placeholder={edu.gradeType === 'Percentage' ? '0-100' : '0-10'}
                                    value={edu.gradeValue}
                                    onChange={e => {
                                        const value = e.target.value;
                                        // Only allow numbers and decimal
                                        if (isValidNumber(value)) {
                                            updateEdu(idx, 'gradeValue', value);
                                        }
                                    }}
                                    onBlur={() => {
                                        // Validate on blur
                                        const errorKey = `education_${idx}_grade`;
                                        if (edu.gradeValue && !validateGrade(edu.gradeValue, edu.gradeType)) {
                                            setErrors(prev => ({ 
                                                ...prev, 
                                                [errorKey]: `${edu.gradeType} must be 0-${edu.gradeType === 'Percentage' ? '100' : '10'}` 
                                            }));
                                        } else {
                                            setErrors(prev => {
                                                const newErrors = { ...prev };
                                                delete newErrors[errorKey];
                                                return newErrors;
                                            });
                                        }
                                    }}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        background: 'var(--surface)',
                                        border: errors[`education_${idx}_grade`] ? '2px solid #ef4444' : '1px solid var(--border-strong)',
                                        borderRadius: '8px',
                                        fontSize: '14px',
                                        color: 'var(--text)',
                                        outline: 'none'
                                    }}
                                />
                                {errors[`education_${idx}_grade`] && (
                                    <p style={{ color: 'var(--danger-text)', fontSize: '11px', marginTop: '4px', fontWeight: '500' }}>
                                        {errors[`education_${idx}_grade`]}
                                    </p>
                                )}
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Grade Type</label>
                                <select
                                    value={edu.gradeType}
                                    onChange={e => updateEdu(idx, 'gradeType', e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        background: 'var(--surface)',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '8px',
                                        fontSize: '14px',
                                        color: 'var(--text)',
                                        outline: 'none',
                                        cursor: 'pointer'
                                    }}
                                >
                                    <option>Percentage</option>
                                    <option>CGPA</option>
                                </select>
                            </div>
                        </div>
                    </div>
                ))}
                <button
                    onClick={addEdu}
                    style={{
                        color: 'var(--text)',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        background: 'var(--surface)',
                        height: 40,
                        padding: '0 16px',
                        borderRadius: 10,
                        fontSize: 14,
                        border: '1px dashed var(--border-strong)',
                        cursor: 'pointer'
                    }}
                >
                    <Plus style={{ width: '18px', height: '18px' }} /> Add Education
                </button>
            </div>
        );
    };

    const renderExperience = () => {
        const addExp = () => {
            handleChange('experience', [...data.experience, {
                id: Date.now().toString(),
                company: '', role: '', location: '', startDate: '', endDate: '', isCurrent: false, description: ''
            }]);
        };

        const updateExp = (index: number, field: keyof Experience, val: any) => {
            const newExps = [...data.experience];
            newExps[index] = { ...newExps[index], [field]: val };
            handleChange('experience', newExps);
        };

        const removeExp = (index: number) => {
            handleChange('experience', data.experience.filter((_, i) => i !== index));
        };

        if (!isEditMode) {
            return (
                <div style={{ display: 'flex', flexDirection: 'column', marginTop: -6 }}>
                    {data.experience.map(exp => (
                        <div key={exp.id} className="up-row" style={{
                            display: 'flex',
                            gap: 14,
                            alignItems: 'flex-start',
                            padding: '12px 0'
                        }}>
                            <div style={{
                                width: 36,
                                height: 36,
                                background: 'var(--surface-3)',
                                border: '1px solid var(--border)',
                                borderRadius: 10,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                            }}>
                                <Briefcase style={{ width: 18, height: 18, color: 'var(--text-2)' }} />
                            </div>
                            <div style={{ flex: 1 }}>
                                <h3 style={{ fontWeight: 600, color: 'var(--text)', fontSize: 15, margin: 0 }}>{exp.role}</h3>
                                <p style={{ fontWeight: 500, color: 'var(--text-2)', margin: '2px 0 0', fontSize: 14 }}>{exp.company}</p>
                                <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '4px 0 0', display: 'flex', flexWrap: 'wrap', gap: '2px 14px' }}><span>{exp.startDate} - {exp.isCurrent ? 'Present' : exp.endDate}</span>{exp.location && <span>{exp.location}</span>}</p>
                                {exp.description && <p style={{ fontSize: 14, color: 'var(--text-2)', margin: '8px 0 0', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{exp.description}</p>}
                            </div>
                        </div>
                    ))}
                    {data.experience.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: 14, margin: '14px 0 0' }}>No experience added yet.</p>}
                </div>
            );
        }

        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {data.experience.map((exp, idx) => (
                    <div key={exp.id} style={{
                        padding: '16px',
                        paddingRight: '60px',
                        background: 'var(--surface-2)',
                        borderRadius: 10,
                        position: 'relative',
                        border: '1px solid var(--border)'
                    }}>
                        <button
                            onClick={() => removeExp(idx)}
                            style={{
                                position: 'absolute',
                                top: 14,
                                right: 14,
                                color: 'var(--danger-text)',
                                background: 'var(--surface)',
                                width: 32,
                                height: 32,
                                padding: 0,
                                borderRadius: 8,
                                border: '1px solid var(--danger-border)',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: 'var(--shadow-xs)',
                                transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.background = 'var(--danger-soft)';
                                e.currentTarget.style.transform = 'none';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.background = 'var(--surface)';
                                e.currentTarget.style.transform = 'none';
                            }}
                        >
                            <Trash2 style={{ width: 16, height: 16 }} />
                        </button>
                        <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))',
                            gap: '14px'
                        }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Company Name</label>
                                <input
                                    type="text"
                                    value={exp.company}
                                    onChange={e => updateExp(idx, 'company', e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        background: 'var(--surface)',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '8px',
                                        fontSize: '14px',
                                        color: 'var(--text)',
                                        outline: 'none'
                                    }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Role / Position</label>
                                <input
                                    type="text"
                                    value={exp.role}
                                    onChange={e => updateExp(idx, 'role', e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        background: 'var(--surface)',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '8px',
                                        fontSize: '14px',
                                        color: 'var(--text)',
                                        outline: 'none'
                                    }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Location</label>
                                <input
                                    type="text"
                                    value={exp.location}
                                    onChange={e => updateExp(idx, 'location', e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        background: 'var(--surface)',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '8px',
                                        fontSize: '14px',
                                        color: 'var(--text)',
                                        outline: 'none'
                                    }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Start Date</label>
                                <input
                                    type="month"
                                    value={exp.startDate}
                                    onChange={e => updateExp(idx, 'startDate', e.target.value)}
                                    max={exp.endDate || undefined}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        background: 'var(--surface)',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '8px',
                                        fontSize: '14px',
                                        color: 'var(--text)',
                                        outline: 'none'
                                    }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>End Date</label>
                                <input
                                    type="month"
                                    value={exp.endDate}
                                    disabled={exp.isCurrent}
                                    onChange={e => updateExp(idx, 'endDate', e.target.value)}
                                    min={exp.startDate || undefined}
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        background: exp.isCurrent ? 'var(--surface-3)' : 'var(--surface)',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '8px',
                                        fontSize: '14px',
                                        color: exp.isCurrent ? 'var(--text-subtle)' : 'var(--text)',
                                        outline: 'none',
                                        cursor: exp.isCurrent ? 'not-allowed' : 'auto'
                                    }}
                                />
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', paddingTop: '24px' }}>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                                    <input
                                        type="checkbox"
                                        checked={exp.isCurrent}
                                        onChange={e => updateExp(idx, 'isCurrent', e.target.checked)}
                                        style={{
                                            width: '18px',
                                            height: '18px',
                                            cursor: 'pointer',
                                            accentColor: 'var(--primary)'
                                        }}
                                    />
                                    <span style={{ fontSize: '13px', fontWeight: '500', color: 'var(--text-2)' }}>Currently Working Here</span>
                                </label>
                            </div>
                            <div style={{ gridColumn: '1 / -1' }}>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Description</label>
                                <textarea
                                    value={exp.description}
                                    onChange={e => updateExp(idx, 'description', e.target.value)}
                                    rows={3}
                                    placeholder="Describe your role and responsibilities..."
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        background: 'var(--surface)',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '8px',
                                        fontSize: '14px',
                                        color: 'var(--text)',
                                        outline: 'none',
                                        resize: 'vertical',
                                        fontFamily: 'inherit',
                                        lineHeight: '1.5'
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                ))}
                <button
                    onClick={addExp}
                    style={{
                        color: 'var(--text)',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        background: 'var(--surface)',
                        height: 40,
                        padding: '0 16px',
                        borderRadius: 10,
                        fontSize: 14,
                        border: '1px dashed var(--border-strong)',
                        cursor: 'pointer'
                    }}
                >
                    <Plus style={{ width: '18px', height: '18px' }} /> Add Experience
                </button>
            </div>
        );
    };

    const renderCertifications = () => {
        const addCert = () => {
            handleChange('certifications', [...data.certifications, {
                id: Date.now().toString(), name: '', organization: '', url: '', expiryDate: '', doesNotExpire: false
            }]);
        };

        const updateCert = (index: number, field: keyof Certification, val: any) => {
            const newCerts = [...data.certifications];
            newCerts[index] = { ...newCerts[index], [field]: val };
            handleChange('certifications', newCerts);
        };

        const removeCert = (index: number) => {
            handleChange('certifications', data.certifications.filter((_, i) => i !== index));
        };

        if (!isEditMode) {
            return (
                <div style={{ display: 'flex', flexDirection: 'column', marginTop: -6 }}>
                    {data.certifications.map(cert => (
                        <div key={cert.id} className="up-row" style={{
                            display: 'flex',
                            gap: 14,
                            alignItems: 'flex-start',
                            padding: '12px 0'
                        }}>
                            <div style={{
                                width: 36,
                                height: 36,
                                background: 'var(--surface-3)',
                                border: '1px solid var(--border)',
                                borderRadius: 10,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                            }}>
                                <Award style={{ width: 18, height: 18, color: 'var(--text-2)' }} />
                            </div>
                            <div style={{ flex: 1 }}>
                                <p style={{ fontWeight: 600, color: 'var(--text)', fontSize: 15, margin: 0 }}>{cert.name}</p>
                                <p style={{ fontSize: 14, color: 'var(--text-2)', margin: '2px 0 0' }}>{cert.organization}</p>
                                {cert.expiryDate && !cert.doesNotExpire && (
                                    <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '4px 0 0' }}>Expires: {cert.expiryDate}</p>
                                )}
                            </div>
                        </div>
                    ))}
                    {data.certifications.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: 14, margin: '14px 0 0' }}>No certifications added yet.</p>}
                </div>
            );
        }

        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {data.certifications.map((cert, idx) => (
                    <div key={cert.id} style={{
                        padding: '16px',
                        paddingRight: '60px',
                        background: 'var(--surface-2)',
                        borderRadius: 10,
                        position: 'relative',
                        border: '1px solid var(--border)'
                    }}>
                        <button
                            onClick={() => removeCert(idx)}
                            style={{
                                position: 'absolute',
                                top: 14,
                                right: 14,
                                color: 'var(--danger-text)',
                                background: 'var(--surface)',
                                width: 32,
                                height: 32,
                                padding: 0,
                                borderRadius: 8,
                                border: '1px solid var(--danger-border)',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: 'var(--shadow-xs)',
                                transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.background = 'var(--danger-soft)';
                                e.currentTarget.style.transform = 'none';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.background = 'var(--surface)';
                                e.currentTarget.style.transform = 'none';
                            }}
                        >
                            <Trash2 style={{ width: 16, height: 16 }} />
                        </button>
                        <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))',
                            gap: '14px'
                        }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Certificate Name</label>
                                <input
                                    type="text"
                                    value={cert.name}
                                    onChange={e => updateCert(idx, 'name', e.target.value)}
                                    placeholder="e.g., AWS Certified Developer"
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        background: 'var(--surface)',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '8px',
                                        fontSize: '14px',
                                        color: 'var(--text)',
                                        outline: 'none'
                                    }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '6px' }}>Organization</label>
                                <input
                                    type="text"
                                    value={cert.organization}
                                    onChange={e => updateCert(idx, 'organization', e.target.value)}
                                    placeholder="e.g., Amazon Web Services"
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        background: 'var(--surface)',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '8px',
                                        fontSize: '14px',
                                        color: 'var(--text)',
                                        outline: 'none'
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                ))}
                <button
                    onClick={addCert}
                    style={{
                        color: 'var(--text)',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        background: 'var(--surface)',
                        height: 40,
                        padding: '0 16px',
                        borderRadius: 10,
                        fontSize: 14,
                        border: '1px dashed var(--border-strong)',
                        cursor: 'pointer'
                    }}
                >
                    <Plus style={{ width: '18px', height: '18px' }} /> Add Certification
                </button>
            </div>
        );
    };

    const renderResume = () => {
        if (!isEditMode) {
            return (
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', border: '1px solid var(--border)', borderRadius: 10, background: 'var(--surface-2)' }}>
                    <div style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <FileText style={{ width: 20, height: 20, color: 'var(--text-2)' }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ margin: 0, fontWeight: 600, color: 'var(--text)', fontSize: 15, overflowWrap: 'anywhere' }}>{data.resumeName || "No Resume Uploaded"}</p>
                        {data.resumeUrl && (
                            <a
                                href={getStorageUrl(data.resumeUrl)}
                                target="_blank"
                                rel="noreferrer"
                                style={{ display: 'inline-block', marginTop: 2, fontSize: 14, fontWeight: 600, color: 'var(--accent-text)', textDecoration: 'none' }}
                            >
                                Download Resume
                            </a>
                        )}
                    </div>
                </div>
            );
        }

        return (
            <div style={{ border: '1px dashed var(--border-strong)', borderRadius: 10, padding: 24, textAlign: 'center', background: 'var(--surface-2)', cursor: 'pointer' }}>
                <input
                    type="file"
                    accept=".pdf"
                    className="hidden"
                    id="resume-upload"
                    style={{ display: 'none' }}
                    onChange={e => {
                        const file = e.target.files?.[0];
                        if (file) {
                            // Validate file type
                            if (!file.name.toLowerCase().endsWith('.pdf')) {
                                alert('Please upload only PDF files');
                                return;
                            }
                            handleChange('resume', file);
                            handleChange('resumeName', file.name);
                        }
                    }}
                />
                <label htmlFor="resume-upload" style={{ cursor: 'pointer', display: 'block' }}>
                    <span style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px' }}>
                        <Upload style={{ width: 18, height: 18, color: 'var(--text-2)' }} />
                    </span>
                    <p style={{ margin: '0 0 2px', color: 'var(--text)', fontWeight: 600, fontSize: 15 }}>Click to upload resume</p>
                    <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>PDF only (Max 5MB)</p>
                    {data.resumeName && (
                        <p style={{ margin: '12px 0 0', color: 'var(--success-text)', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 14, overflowWrap: 'anywhere' }}>
                            <CheckCircle style={{ width: 16, height: 16, flexShrink: 0 }} /> {data.resumeName}
                        </p>
                    )}
                </label>
            </div>
        );
    };

    const renderLinks = () => {
        if (!isEditMode) {
            const linkRow: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', border: '1px solid var(--border)', borderRadius: 10, textDecoration: 'none', minWidth: 0 };
            return (
                <div style={{ display: 'grid', gap: 10 }}>
                    {data.githubUrl && (
                        <a
                            href={data.githubUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={linkRow}
                        >
                            <Github style={{ width: 18, height: 18, color: 'var(--text-2)', flexShrink: 0 }} />
                            <span style={{ color: 'var(--accent-text)', fontWeight: 500, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{data.githubUrl}</span>
                        </a>
                    )}
                    {data.linkedinUrl && (
                        <a
                            href={data.linkedinUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={linkRow}
                        >
                            <Linkedin style={{ width: 18, height: 18, color: 'var(--text-2)', flexShrink: 0 }} />
                            <span style={{ color: 'var(--accent-text)', fontWeight: 500, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{data.linkedinUrl}</span>
                        </a>
                    )}
                    {!data.githubUrl && !data.linkedinUrl && <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14 }}>No links added yet.</p>}
                </div>
            );
        }

        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                    <label style={{ display: 'flex', fontSize: '14px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '8px', alignItems: 'center', gap: '6px' }}>
                        <Github style={{ width: '16px', height: '16px' }} /> GitHub URL
                        <span style={{ color: 'var(--text-subtle)', fontSize: '12px', fontWeight: 'normal' }}>(Must start with https://)</span>
                    </label>
                    <input
                        type="url"
                        placeholder="https://github.com/username"
                        value={data.githubUrl}
                        onChange={e => handleChange('githubUrl', e.target.value)}
                        onBlur={() => {
                            if (data.githubUrl && !validateUrl(data.githubUrl)) {
                                setErrors(prev => ({ ...prev, githubUrl: "Please enter a valid URL starting with http:// or https://" }));
                            } else {
                                setErrors(prev => {
                                    const newErrors = { ...prev };
                                    delete newErrors.githubUrl;
                                    return newErrors;
                                });
                            }
                        }}
                        style={{
                            width: '100%',
                            padding: '10px 14px',
                            background: 'var(--surface)',
                            border: errors.githubUrl ? '2px solid #ef4444' : '1px solid var(--border-strong)',
                            borderRadius: '8px',
                            fontSize: '14px',
                            color: 'var(--text)',
                            outline: 'none'
                        }}
                    />
                    {errors.githubUrl && <p style={{ color: 'var(--danger-text)', fontSize: '12px', marginTop: '4px', fontWeight: '500' }}>{errors.githubUrl}</p>}
                </div>
                <div>
                    <label style={{ display: 'flex', fontSize: '14px', fontWeight: '500', color: 'var(--text-2)', marginBottom: '8px', alignItems: 'center', gap: '6px' }}>
                        <Linkedin style={{ width: '16px', height: '16px' }} /> LinkedIn URL
                        <span style={{ color: 'var(--text-subtle)', fontSize: '12px', fontWeight: 'normal' }}>(Must start with https://)</span>
                    </label>
                    <input
                        type="url"
                        placeholder="https://linkedin.com/in/username"
                        value={data.linkedinUrl}
                        onChange={e => handleChange('linkedinUrl', e.target.value)}
                        onBlur={() => {
                            if (data.linkedinUrl && !validateUrl(data.linkedinUrl)) {
                                setErrors(prev => ({ ...prev, linkedinUrl: "Please enter a valid URL starting with http:// or https://" }));
                            } else {
                                setErrors(prev => {
                                    const newErrors = { ...prev };
                                    delete newErrors.linkedinUrl;
                                    return newErrors;
                                });
                            }
                        }}
                        style={{
                            width: '100%',
                            padding: '10px 14px',
                            background: 'var(--surface)',
                            border: errors.linkedinUrl ? '2px solid #ef4444' : '1px solid var(--border-strong)',
                            borderRadius: '8px',
                            fontSize: '14px',
                            color: 'var(--text)',
                            outline: 'none'
                        }}
                    />
                    {errors.linkedinUrl && <p style={{ color: 'var(--danger-text)', fontSize: '12px', marginTop: '4px', fontWeight: '500' }}>{errors.linkedinUrl}</p>}
                </div>
            </div>
        );
    };

    return (
        <div data-app-shell="candidate" className="up-scope" style={{
            minHeight: '100vh',
            background: 'var(--bg)',
            color: 'var(--text)'
        }}>
            <style>{`
                .up-scope main input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="range"]),
                .up-scope main select {
                    height: 40px !important;
                    padding-top: 0 !important;
                    padding-bottom: 0 !important;
                    border-radius: 10px !important;
                    border: 1px solid var(--border-strong) !important;
                    font-size: 15px !important;
                    box-sizing: border-box !important;
                }
                .up-scope main input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="range"]):not(:disabled),
                .up-scope main select,
                .up-scope main textarea { background: var(--surface) !important; color: var(--text) !important; }
                .up-scope main textarea {
                    border-radius: 10px !important;
                    border: 1px solid var(--border-strong) !important;
                    font-size: 15px !important;
                    box-sizing: border-box !important;
                }
                .up-scope main input[type="file"] {
                    border-radius: 10px !important;
                    border: 1px dashed var(--border-strong) !important;
                    padding: 8px 10px !important;
                    font-size: 14px !important;
                }
                .up-scope .up-row + .up-row { border-top: 1px solid var(--border); }
                .up-scope main label { font-size: 13px !important; font-weight: 500 !important; color: var(--text-2) !important; }
                .up-scope main input::placeholder, .up-scope main textarea::placeholder { color: var(--text-subtle); }
                @media (max-width: 640px) {
                    .up-scope main input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="range"]),
                    .up-scope main select, .up-scope main textarea { font-size: 16px !important; }
                    .up-scope .up-edit-label { display: none; }
                }
                @media (max-width: 480px) {
                    .up-scope .up-title { display: none; }
                }
            `}</style>
            {/* Header */}
            <div style={{
                position: 'sticky',
                top: 0,
                zIndex: 10,
                background: 'var(--surface-glass)',
                backdropFilter: 'blur(16px)',
                borderBottom: '1px solid var(--border)'
            }}>
                <div style={{
                    maxWidth: 928,
                    margin: '0 auto',
                    height: 64,
                    padding: '0 clamp(16px, 4vw, 24px)',
                    boxSizing: 'border-box',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                        <BrandMark size={32} radius={8} className="page-brand" />
                        <h1 className="up-title" style={{ fontSize: 17, fontWeight: 650, color: 'var(--text)', margin: 0, lineHeight: 1.2, letterSpacing: '-0.01em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            Candidate profile
                        </h1>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {!isEditMode ? (
                            <button
                                onClick={() => setIsEditMode(true)}
                                aria-label="Edit Profile"
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    height: 40,
                                    padding: '0 14px',
                                    borderRadius: 10,
                                    fontWeight: 600,
                                    fontSize: 14,
                                    color: 'var(--text)',
                                    background: editHovered ? 'var(--surface-3)' : 'var(--surface)',
                                    border: '1px solid var(--border-strong)',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap'
                                }}
                                onMouseEnter={() => setEditHovered(true)}
                                onMouseLeave={() => setEditHovered(false)}
                            >
                                <Pencil style={{ width: 14, height: 14 }} />
                                <span className="up-edit-label">Edit Profile</span>
                            </button>
                        ) : (
                            <button
                                onClick={handleSave}
                                disabled={loading}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    height: 40,
                                    padding: '0 14px',
                                    borderRadius: 10,
                                    fontWeight: 600,
                                    fontSize: 14,
                                    color: '#ffffff',
                                    background: 'var(--cta)',
                                    border: 'none',
                                    cursor: loading ? 'not-allowed' : 'pointer',
                                    opacity: loading ? 0.6 : 1,
                                    whiteSpace: 'nowrap'
                                }}
                                onMouseEnter={() => { if (!loading) setEditHovered(true); }}
                                onMouseLeave={() => setEditHovered(false)}
                            >
                                {loading ? (
                                    <>
                                        <div style={{
                                            width: 16,
                                            height: 16,
                                            border: '2px solid white',
                                            borderTop: '2px solid transparent',
                                            borderRadius: '50%',
                                            animation: 'spin 1s linear infinite'
                                        }}></div>
                                        Saving...
                                    </>
                                ) : (
                                    <>
                                        <Save style={{ width: 14, height: 14 }} />
                                        Save Changes
                                    </>
                                )}
                            </button>
                        )}
                        <ThemeToggle />
                        <button
                            data-menu-button
                            aria-label="Open menu"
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
                        onMouseEnter={(e) => e.currentTarget.style.background = 'var(--surface-4)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'var(--surface-3)'}
                    >
                        <X style={{ width: '18px', height: '18px', color: 'var(--text-muted)' }} />
                    </button>
                </div>

                {/* Sidebar Navigation */}
                <div style={{
                    flex: 1,
                    padding: '16px 0'
                }}>
                    <button
                        aria-current="page"
                        onClick={() => {
                            navigate('/user-profile');
                            setIsSidebarOpen(false);
                        }}
                        style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            padding: '14px 20px',
                            border: 'none',
                            background: 'transparent',
                            cursor: 'pointer',
                            fontSize: '15px',
                            fontWeight: '500',
                            color: 'var(--text)',
                            transition: 'all 0.15s ease',
                            textAlign: 'left',
                            borderLeft: '3px solid transparent'
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'var(--surface-3)';
                            e.currentTarget.style.borderLeftColor = 'var(--accent)';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent';
                            e.currentTarget.style.borderLeftColor = 'transparent';
                        }}
                    >
                        <UserCircle style={{ width: '20px', height: '20px', color: 'var(--accent-text)' }} />
                        Profile
                    </button>
                    <button
                        onClick={() => {
                            navigate('/jobs');
                            setIsSidebarOpen(false);
                        }}
                        style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            padding: '14px 20px',
                            border: 'none',
                            background: 'transparent',
                            cursor: 'pointer',
                            fontSize: '15px',
                            fontWeight: '500',
                            color: 'var(--text)',
                            transition: 'all 0.15s ease',
                            textAlign: 'left',
                            borderLeft: '3px solid transparent'
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'var(--surface-3)';
                            e.currentTarget.style.borderLeftColor = 'var(--accent)';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent';
                            e.currentTarget.style.borderLeftColor = 'transparent';
                        }}
                    >
                        <Briefcase style={{ width: '20px', height: '20px', color: 'var(--accent-text)' }} />
                        Jobs
                    </button>
                </div>

                {/* Sidebar Footer with Logout */}
                <div style={{
                    padding: '16px 0',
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
                            gap: '12px',
                            padding: '14px 20px',
                            border: 'none',
                            background: 'transparent',
                            cursor: 'pointer',
                            fontSize: '15px',
                            fontWeight: '500',
                            color: 'var(--danger-text)',
                            transition: 'all 0.15s ease',
                            textAlign: 'left',
                            borderLeft: '3px solid transparent'
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'var(--surface-2)';
                            e.currentTarget.style.borderLeftColor = '#dc2626';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent';
                            e.currentTarget.style.borderLeftColor = 'transparent';
                        }}
                    >
                        <LogOut style={{ width: 20, height: 20, color: 'var(--danger-text)' }} />
                        Logout
                    </button>
                </div>
            </div>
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
                        boxShadow: 'var(--shadow-lg)',
                        background: message.type === 'success' ? 'var(--success-soft)' : 'var(--danger-soft)',
                        color: message.type === 'success' ? 'var(--success-text)' : 'var(--danger-text)',
                        border: `1px solid ${
                            message.type === 'success' ? 'var(--success-border)' : 'var(--danger-border)'
                        }`
                    }}>
                        {message.type === 'success' ? (
                            <CheckCircle style={{ width: 16, height: 16, flexShrink: 0 }} />
                        ) : (
                            <X style={{ width: 16, height: 16, flexShrink: 0 }} />
                        )}
                        <span style={{ fontWeight: 500, fontSize: 13, flex: 1 }}>{message.text}</span>
                        <button
                            onClick={() => setMessage(null)}
                            style={{
                                marginLeft: 'auto',
                                background: 'transparent',
                                borderRadius: 999,
                                padding: 4,
                                border: 'none',
                                cursor: 'pointer'
                            }}
                        >
                            <X style={{ width: 12, height: 12 }} />
                        </button>
                    </div>
                </div>
            )}

            {/* Loading State */}
            {isLoading ? (
                <div style={{ maxWidth: 928, margin: '0 auto', padding: '64px 24px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                        <div style={{
                            width: 32,
                            height: 32,
                            border: '3px solid var(--border-strong)',
                            borderTop: '3px solid var(--accent)',
                            borderRadius: '50%',
                            animation: 'spin 1s linear infinite',
                            marginBottom: 16
                        }}></div>
                        <p style={{ color: 'var(--text-muted)', fontSize: 15, fontWeight: 500 }}>Loading your profile...</p>
                    </div>
                </div>
            ) : (
                /* Content */
                <main style={{ maxWidth: 928, margin: '0 auto', padding: '28px clamp(16px, 4vw, 24px) 56px', boxSizing: 'border-box' }}>
                    <div style={{ marginBottom: 20 }}>
                        <h2 style={{ fontSize: 22, fontWeight: 650, letterSpacing: '-0.015em', margin: 0, color: 'var(--text)' }}>
                            {isEditMode ? 'Edit your profile' : 'Your profile'}
                        </h2>
                        <p style={{ margin: '4px 0 0', fontSize: 15, color: 'var(--text-muted)' }}>The details employers see when you apply</p>
                    </div>

                    <SectionCard title="Basic Information">
                        {renderBasicInfo()}
                    </SectionCard>

                    <SectionCard title="Profile Summary" icon={FileText}>
                        {renderSummary()}
                    </SectionCard>

                    <SectionCard title="Key Skills" icon={Award}>
                        {renderSkills()}
                    </SectionCard>

                    <SectionCard title="Education" icon={GraduationCap}>
                        {renderEducation()}
                    </SectionCard>

                    <SectionCard title="Work Experience" icon={Briefcase}>
                        {renderExperience()}
                    </SectionCard>

                    <SectionCard title="Certifications" icon={Award}>
                        {renderCertifications()}
                    </SectionCard>

                    <SectionCard title="Resume" icon={FileText}>
                        {renderResume()}
                    </SectionCard>

                    <SectionCard title="Social Links" icon={Globe}>
                        {renderLinks()}
                    </SectionCard>

                </main>
            )}
        </div>
    );
}
