import React, { useState, useEffect } from 'react';
import {
    Pencil, Save, X, Upload, CheckCircle, MapPin, Mail, Phone,
    Briefcase, Globe, Users, Building2, Calendar, FileText, LogOut, Linkedin, Trash2, CreditCard, Menu, UserCircle, Cloud, Search
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { authenticatedFetch, clearAuthAndRedirect } from '../utils/auth';
import { API_BASE_URL, API_ENDPOINTS, getStorageUrl, parseServerDate } from '../config/api';
import { FEATURES } from '../config/api';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';

// --- Types ---

interface Employee {
    name: string;
    role: string;
    resumeFile?: File | null;
    resumeUrl?: string;
    parsedResumeData?: any; // Store parsed resume data
}

interface OrganizationProfileData {
    // Basic Info
    companyName: string;
    industry: string;
    companySize: string;
    foundedYear: string;
    website: string;
    email: string;
    phone: string;
    location: string;

    // Description
    description: string;

    // Logo
    logo: File | null;
    logoUrl: string;

    // Social Links
    linkedinUrl: string;
    twitterUrl: string;

    // External integrations
    externalWebhookUrl: string;

    // Employees
    employees: Employee[];
}

// --- Initial Data ---

const INITIAL_DATA: OrganizationProfileData = {
    companyName: "",
    industry: "Technology",
    companySize: "1-10",
    foundedYear: new Date().getFullYear().toString(),
    website: "",
    email: "",
    phone: "",
    location: "",
    description: "",
    logo: null,
    logoUrl: "",
    linkedinUrl: "",
    twitterUrl: "",
    externalWebhookUrl: "",
    employees: []
};

// --- Helper Components ---

const SectionCard = ({
    title,
    subtitle,
    action,
    children
}: {
    title?: string;
    subtitle?: string;
    icon?: any;
    action?: React.ReactNode;
    children: React.ReactNode;
}) => {
    return (
        <section
            className="org-section"
            style={{
                background: 'var(--surface)',
                borderRadius: 10,
                border: '1px solid var(--border)',
                marginBottom: 16,
                overflow: 'hidden'
            }}
        >
            {title && (
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 16,
                        padding: '18px 24px',
                        borderBottom: '1px solid var(--border)'
                    }}
                >
                    <div style={{ minWidth: 0 }}>
                        <h2
                            style={{
                                fontSize: 16,
                                fontWeight: 600,
                                letterSpacing: '-0.01em',
                                lineHeight: 1.3,
                                margin: 0,
                                color: 'var(--text)'
                            }}
                        >
                            {title}
                        </h2>
                        {subtitle && (
                            <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '3px 0 0', lineHeight: 1.45 }}>{subtitle}</p>
                        )}
                    </div>
                    {action}
                </div>
            )}
            <div className="org-section-body" style={{ padding: 24 }}>
                {children}
            </div>
        </section>
    );
};

// --- Validation Functions ---

const validateEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

const validatePhone = (phone: string) => {
    return /^[+]?[(]?[0-9]{1,4}[)]?[-\s.]?[(]?[0-9]{1,4}[)]?[-\s.]?[0-9]{1,9}$/.test(phone);
};

const validateUrl = (url: string) => {
    if (!url) return true;
    return /^https?:\/\/.+/.test(url);
};

const validateYear = (year: string) => {
    const yearNum = parseInt(year);
    const currentYear = new Date().getFullYear();
    return yearNum >= 1800 && yearNum <= currentYear;
};

// --- Main Component ---

export function OrganizationProfile() {
    const navigate = useNavigate();
    const [data, setData] = useState<OrganizationProfileData>(INITIAL_DATA);
    const [members, setMembers] = useState<any[]>([]);
    const [inviteForm, setInviteForm] = useState({ name: '', email: '' });
    const [inviteList, setInviteList] = useState<Array<{ name: string; email: string }>>([]);
    const [isOwner, setIsOwner] = useState(true);
    const [credits, setCredits] = useState<number>(0);
    const [aiInterviewCredits, setAiInterviewCredits] = useState<number>(0);
    const [showBuyCreditsModal, setShowBuyCreditsModal] = useState(false);
    const [numCreditsToBuy, setNumCreditsToBuy] = useState<number>(1);
    const [creditPriceUsd, setCreditPriceUsd] = useState<number>(1);
    const [aiInterviewCreditPriceUsd, setAiInterviewCreditPriceUsd] = useState<number>(1);
    const [selectedCreditType, setSelectedCreditType] = useState<'job' | 'ai'>('job');
    const [paymentLoading, setPaymentLoading] = useState(false);
    const [paymentError, setPaymentError] = useState<string | null>(null);
    const [paymentHistory, setPaymentHistory] = useState<Array<{
        id: string;
        amount: number;
        currency: string;
        num_credits: number;
        description: string;
        created_at: string;
        status?: string;
        type?: 'purchase' | 'usage' | 'refund' | string;
        credit_type?: string;
        job_id?: string | null;
    }>>([]);
    const [linkedInConnected, setLinkedInConnected] = useState<boolean | null>(null);
    const [linkedInConnecting, setLinkedInConnecting] = useState(false);
    const [salesforceConnected, setSalesforceConnected] = useState<boolean | null>(null);
    const [salesforceConnecting, setSalesforceConnecting] = useState(false);

    useEffect(() => {
        if (!showBuyCreditsModal) return;
        fetch(API_ENDPOINTS.PAYMENTS_CONFIG)
            .then((res) => res.ok ? res.json() : null)
            .then((data) => {
                if (data && typeof data.credit_price_usd === 'number') {
                    setCreditPriceUsd(data.credit_price_usd);
                }
                if (data && typeof data.ai_interview_credit_price_usd === 'number') {
                    setAiInterviewCreditPriceUsd(data.ai_interview_credit_price_usd);
                }
            })
            .catch(() => {});
    }, [showBuyCreditsModal]);

    useEffect(() => {
        // Check if we're returning from a payment (check URL params or localStorage flag)
        const urlParams = new URLSearchParams(window.location.search);
        const paymentSuccess = urlParams.get('payment_success') === 'true' || localStorage.getItem('payment_success') === 'true';
        if (paymentSuccess) {
            localStorage.removeItem('payment_success');
            // Remove the query param from URL
            window.history.replaceState({}, '', window.location.pathname);
        }
        
        // Check authentication
        const token = localStorage.getItem('access_token');
        const userData = localStorage.getItem('user');

        if (!token) {
            navigate('/auth');
            return;
        }

        // Check if user is actually an organization (not user)
        if (userData) {
            const parsedUser = JSON.parse(userData);
            if (parsedUser.user_type !== 'organization') {
                navigate('/user-profile');
                return;
            }
            setData(prev => ({ ...prev, email: parsedUser.email, companyName: parsedUser.name || prev.companyName }));
            setIsOwner(!parsedUser.is_org_member || parsedUser.role === 'owner');
        }

        // Fetch profile data
        const fetchProfile = async () => {
            try {
                const res = await authenticatedFetch(
                    API_ENDPOINTS.ORGANIZATION_PROFILE,
                    {
                        method: 'GET'
                    },
                    navigate
                );

                if (!res) {
                    // Already redirected by authenticatedFetch
                    return;
                }

                if (res.ok) {
                    const result = await res.json();
                    if (result.profile) {
                        // Map backend fields to frontend fields
                        const mappedData = {
                            companyName: result.profile.name || '',
                            email: result.profile.email || '',
                            logoUrl: result.profile.logo_path || '',
                            industry: result.profile.category || 'Technology',
                            companySize: result.profile.company_size || '1-10',
                            foundedYear: result.profile.founded || new Date().getFullYear().toString(),
                            website: result.profile.website || '',
                            phone: result.profile.number || '',
                            location: result.profile.location || '',
                            description: result.profile.about_company || '',
                            linkedinUrl: result.profile.linkedin_link || '',
                            twitterUrl: result.profile.instagram_link || '',
                            externalWebhookUrl: result.profile.external_webhook_url || '',
                            logo: null,
                            employees: (result.profile.employees_details || []).map((emp: any) => ({
                                name: emp.name || '',
                                role: emp.role || '',
                                resumeUrl: emp.resume_url || '',
                                parsedResumeData: emp.parsed_resume_data || null
                            }))
                        };
                        setData(prev => ({ ...prev, ...mappedData }));
                    }
                } else if (res.status === 401) {
                    // Unauthorized - redirect to auth
                    clearAuthAndRedirect(navigate);
                }
            } catch (err) {
                console.error("Failed to fetch profile:", err);
                clearAuthAndRedirect(navigate);
            }
        };

        fetchProfile();
        
        // Fetch members if owner
        const fetchMembers = async () => {
            try {
                const userData = localStorage.getItem('user');
                if (userData) {
                    const parsedUser = JSON.parse(userData);
                    if (parsedUser.is_org_member && parsedUser.role !== 'owner') {
                        return; // Members can't view members list
                    }
                }
                
                const res = await authenticatedFetch(
                    API_ENDPOINTS.ORGANIZATION_MEMBERS,
                    { method: 'GET' },
                    navigate
                );
                if (res?.ok) {
                    const result = await res.json();
                    setMembers(result.members || []);
                }
            } catch (err) {
                console.error('Failed to fetch members:', err);
            }
        };
        
        fetchMembers();
        
        // Fetch credits and payment history
        const fetchCredits = async () => {
            try {
                const res = await authenticatedFetch(
                    API_ENDPOINTS.ORGANIZATION_CREDITS,
                    { method: 'GET' },
                    navigate
                );
                if (res?.ok) {
                    const result = await res.json();
                    setCredits(result.credits || 0);
                    setAiInterviewCredits(result.ai_interview_credits || 0);
                }
            } catch (err) {
                console.error('Failed to fetch credits:', err);
            }
        };
        
        const fetchPaymentHistory = async () => {
            // Only fetch payment history if user is owner
            const userData = localStorage.getItem('user');
            if (userData) {
                const parsedUser = JSON.parse(userData);
                const userIsOwner = !parsedUser.is_org_member || parsedUser.role === 'owner';
                if (!userIsOwner) {
                    setPaymentHistory([]);
                    return;
                }
            }
            
            try {
                const res = await authenticatedFetch(
                    API_ENDPOINTS.PAYMENT_HISTORY,
                    { method: 'GET' },
                    navigate
                );
                if (res?.ok) {
                    const result = await res.json();
                    console.log('📊 Payment history fetched:', {
                        total: result.total_transactions,
                        transactions: result.transactions?.length || 0,
                        data: result.transactions
                    });
                    setPaymentHistory(result.transactions || []);
                } else {
                    const errorData = await res?.json().catch(() => ({}));
                    console.error('❌ Failed to fetch payment history:', {
                        status: res?.status,
                        error: errorData
                    });
                    // Still set empty array to show "no transactions" message
                    setPaymentHistory([]);
                }
            } catch (err) {
                console.error('❌ Error fetching payment history:', err);
                // Still set empty array to show "no transactions" message
                setPaymentHistory([]);
            }
        };

        const fetchLinkedInStatus = async () => {
            try {
                const res = await authenticatedFetch(
                    API_ENDPOINTS.LINKEDIN_STATUS,
                    { method: 'GET' },
                    navigate
                );
                if (res?.ok) {
                    const result = await res.json();
                    setLinkedInConnected(result.connected === true);
                } else {
                    setLinkedInConnected(false);
                }
            } catch {
                setLinkedInConnected(false);
            }
        };

        const fetchSalesforceStatus = async () => {
            if (!FEATURES.salesforce) return;
            try {
                const res = await authenticatedFetch(
                    API_ENDPOINTS.SALESFORCE_STATUS, // only called when FEATURES.salesforce
                    { method: 'GET' },
                    navigate
                );
                if (res?.ok) {
                    const result = await res.json();
                    setSalesforceConnected(result.connected === true);
                } else {
                    setSalesforceConnected(false);
                }
            } catch {
                setSalesforceConnected(false);
            }
        };
        
        // Fetch credits, payment history, LinkedIn and Salesforce status (org)
        const fetchAll = async () => {
            await Promise.all([
                fetchCredits(),
                fetchPaymentHistory(),
                fetchLinkedInStatus(),
                fetchSalesforceStatus(),
            ]);
        };
        
        fetchAll();
        
        // If returning from payment, LinkedIn connect, or Salesforce connect, refresh immediately
        const salesforceConnectedParam = urlParams.get('salesforce_connected') === '1';
        if (paymentSuccess || urlParams.get('linkedin_connected') === '1' || salesforceConnectedParam) {
            if (urlParams.get('linkedin_connected') === '1') {
                window.history.replaceState({}, '', window.location.pathname);
            }
            if (salesforceConnectedParam) {
                window.history.replaceState({}, '', window.location.pathname);
            }
            setTimeout(() => {
                fetchAll();
            }, 1000);
        }
        
        // Refresh payment history when component becomes visible (e.g., returning from payment page)
        const handleVisibilityChange = () => {
            if (!document.hidden) {
                fetchAll();
            }
        };
        
        document.addEventListener('visibilitychange', handleVisibilityChange);
        
        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [navigate]);

    const [isEditMode, setIsEditMode] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    const validateForm = () => {
        const newErrors: Record<string, string> = {};
        
        if (data.phone && !validatePhone(data.phone)) {
            newErrors.phone = "Please enter a valid phone number";
        }
        if (data.website && !validateUrl(data.website)) {
            newErrors.website = "Please enter a valid URL starting with http:// or https://";
        }
        if (data.linkedinUrl && !validateUrl(data.linkedinUrl)) {
            newErrors.linkedinUrl = "Please enter a valid URL starting with http:// or https://";
        }
        if (data.twitterUrl && !validateUrl(data.twitterUrl)) {
            newErrors.twitterUrl = "Please enter a valid URL starting with http:// or https://";
        }
        if (data.foundedYear && !validateYear(data.foundedYear)) {
            newErrors.foundedYear = "Please enter a valid year";
        }
        
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const saveToBackend = async (dataToSave: OrganizationProfileData) => {
        setLoading(true);
        setMessage(null);
        try {
            // Ensure we store only the relative path (e.g., /static/uploads/...)
            const logoPath = dataToSave.logoUrl || '';

            // Map frontend fields to backend schema
            const employeesForBackend = (dataToSave.employees || []).map(emp => ({
                name: emp.name,
                role: emp.role,
                resume_url: emp.resumeUrl || '',
                parsed_resume_data: emp.parsedResumeData || null
            }));

            const backendData = {
                name: dataToSave.companyName,
                email: dataToSave.email,
                logo_path: logoPath,
                category: dataToSave.industry,
                company_size: dataToSave.companySize,
                website: dataToSave.website,
                number: dataToSave.phone,
                founded: dataToSave.foundedYear,
                location: dataToSave.location,
                about_company: dataToSave.description,
                linkedin_link: dataToSave.linkedinUrl,
                instagram_link: dataToSave.twitterUrl,
                external_webhook_url: dataToSave.externalWebhookUrl,
                employees_details: employeesForBackend
            };

            const res = await authenticatedFetch(
                API_ENDPOINTS.ORGANIZATION_PROFILE,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(backendData)
                },
                navigate
            );

            if (!res) {
                // Already redirected by authenticatedFetch
                return false;
            }

            if (res.ok) {
                setMessage({ type: 'success', text: 'Profile saved successfully!' });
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

        setLoading(true);
        setMessage(null);
        
        let newData = { ...data };

        // Handle logo upload if a new file was selected
        if (data.logo instanceof File) {
            try {
                const formData = new FormData();
                formData.append('file', data.logo);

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
                    return;
                }

                if (uploadRes.ok) {
                    const uploadData = await uploadRes.json();
                    newData.logoUrl = uploadData.url;
                    newData.logo = null; // Clear file object after upload
                } else {
                    console.error("Upload failed");
                    setMessage({ type: 'error', text: 'Failed to upload logo' });
                    setLoading(false);
                    return;
                }
            } catch (err) {
                console.error("Upload error", err);
                setMessage({ type: 'error', text: 'Error uploading logo' });
                setLoading(false);
                return;
            }
        }

        // Handle employee resume uploads and parsing (one by one) - ONLY when saving
        const employeesWithFiles = data.employees.filter((emp, idx) => emp.resumeFile instanceof File);
        
        if (employeesWithFiles.length > 0) {
            setMessage({ type: 'success', text: `Processing ${employeesWithFiles.length} resume(s)...` });
            
            // Process each employee one by one
            for (let i = 0; i < data.employees.length; i++) {
                const employee = data.employees[i];
                
                // If there's a file that hasn't been processed yet, process it now
                if (employee.resumeFile instanceof File) {
                    setMessage({ type: 'success', text: `Processing resume for ${employee.name || `Employee ${i + 1}`} (${i + 1}/${employeesWithFiles.length})...` });
                    
                    const result = await processEmployeeResume(i, employee.resumeFile);
                    
                    if (result) {
                        // Update employee data with URL and parsed data
                        newData.employees[i] = {
                            ...newData.employees[i],
                            resumeUrl: result.resumeUrl,
                            resumeFile: null,
                            parsedResumeData: result.parsedData || newData.employees[i].parsedResumeData || null
                        };
                    } else {
                        // If processing failed, keep the file so user can try again
                        setMessage({ type: 'error', text: `Failed to process resume for ${employee.name || `Employee ${i + 1}`}. Please try again.` });
                        // Don't update this employee, keep the file
                        continue;
                    }
                }
            }
            
            setMessage({ type: 'success', text: 'All resumes processed successfully!' });
        }

        // Create a clean copy for storage - remove File object
        const finalData = { ...newData };
        if (finalData.logo instanceof File) {
            // @ts-ignore
            finalData.logo = null;
        }
        
        // Prepare employees data for backend (remove File objects, keep parsed data)
        const employeesForBackend = finalData.employees.map(emp => ({
            name: emp.name,
            role: emp.role,
            resume_url: emp.resumeUrl || '',
            parsed_resume_data: emp.parsedResumeData || null
        }));

        setData(newData);
        const saved = await saveToBackend(finalData);
        
        if (saved) {
            setIsEditMode(false);
            setMessage({ type: 'success', text: 'Profile saved successfully!' });
            // Auto-hide success message after 3 seconds
            setTimeout(() => setMessage(null), 3000);
        }
        
        setLoading(false);
    };

    const processEmployeeResume = async (index: number, file: File): Promise<{ resumeUrl: string; parsedData: any } | null> => {
        try {
            // Step 1: Upload the file first to get the URL
            const uploadFormData = new FormData();
            uploadFormData.append('file', file);

            const uploadRes = await authenticatedFetch(
                API_ENDPOINTS.UPLOAD,
                {
                    method: 'POST',
                    body: uploadFormData
                },
                navigate
            );

            if (!uploadRes || !uploadRes.ok) {
                console.error("Resume upload failed for employee", index);
                return null;
            }

            const uploadData = await uploadRes.json();
            const resumeUrl = uploadData.url;

            // Step 2: Parse the resume using the uploaded file
            const parseFormData = new FormData();
            parseFormData.append('file', file);

            const parseRes = await authenticatedFetch(
                API_ENDPOINTS.PARSE_RESUME,
                {
                    method: 'POST',
                    body: parseFormData
                },
                navigate
            );

            // Step 3: Return URL and parsed data
            if (parseRes && parseRes.ok) {
                const result = await parseRes.json();
                return {
                    resumeUrl: resumeUrl,
                    parsedData: result.parsed_data
                };
            } else {
                // If parsing fails, still return the URL
                return {
                    resumeUrl: resumeUrl,
                    parsedData: null
                };
            }
        } catch (err) {
            console.error(`Error processing resume for employee ${index}:`, err);
            return null;
        }
    };

    const handleChange = (field: keyof OrganizationProfileData, value: any) => {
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

    const addToInviteList = () => {
        if (!inviteForm.name || !inviteForm.email) {
            setMessage({ type: 'error', text: 'Please fill in both name and email' });
            return;
        }
        
        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(inviteForm.email)) {
            setMessage({ type: 'error', text: 'Please enter a valid email address' });
            return;
        }
        
        // Check if email already in list
        if (inviteList.some(item => item.email === inviteForm.email)) {
            setMessage({ type: 'error', text: 'This email is already in the invite list' });
            return;
        }
        
        setInviteList(prev => [...prev, { name: inviteForm.name, email: inviteForm.email }]);
        setInviteForm({ name: '', email: '' });
        setMessage(null);
    };

    const removeFromInviteList = (index: number) => {
        setInviteList(prev => prev.filter((_, i) => i !== index));
    };

    const handleInviteMembers = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (inviteList.length === 0) {
            setMessage({ type: 'error', text: 'Please add at least one member to invite' });
            return;
        }
        
        setLoading(true);
        setMessage(null);
        
        try {
            const res = await authenticatedFetch(
                API_ENDPOINTS.INVITE_MEMBERS_BULK,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ members: inviteList })
                },
                navigate
            );
            
            if (res?.ok) {
                const result = await res.json();
                const successCount = result.results?.success?.length || 0;
                const failedCount = result.results?.failed?.length || 0;
                
                if (failedCount > 0) {
                    const failedEmails = result.results.failed.map((f: any) => `${f.email} (${f.reason})`).join(', ');
                    setMessage({ 
                        type: 'error', 
                        text: `${successCount} invited, ${failedCount} failed: ${failedEmails}` 
                    });
                } else {
                    setMessage({ type: 'success', text: `Successfully invited ${successCount} member(s)!` });
                }
                
                setTimeout(() => setMessage(null), 5000);
                setInviteList([]);
                
                // Refresh members list
                const membersRes = await authenticatedFetch(
                    API_ENDPOINTS.ORGANIZATION_MEMBERS,
                    { method: 'GET' },
                    navigate
                );
                if (membersRes?.ok) {
                    const membersResult = await membersRes.json();
                    setMembers(membersResult.members || []);
                }
            } else {
                const error = await res?.json();
                setMessage({ type: 'error', text: error.detail || 'Failed to send invitations' });
            }
        } catch (err: any) {
            setMessage({ type: 'error', text: err.message || 'Failed to send invitations' });
        } finally {
            setLoading(false);
        }
    };

    const handleResendInvite = async (memberEmail: string) => {
        setLoading(true);
        setMessage(null);
        
        try {
            const res = await authenticatedFetch(
                API_ENDPOINTS.RESEND_INVITE,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ member_email: memberEmail })
                },
                navigate
            );
            
            if (res?.ok) {
                setMessage({ type: 'success', text: 'Invitation resent successfully!' });
                setTimeout(() => setMessage(null), 3000);
            } else {
                const error = await res?.json();
                setMessage({ type: 'error', text: error.detail || 'Failed to resend invitation' });
            }
        } catch (err: any) {
            setMessage({ type: 'error', text: err.message || 'Failed to resend invitation' });
        } finally {
            setLoading(false);
        }
    };

    const handleBuyCredits = async (paymentMethod: 'paypal' | 'razorpay') => {
        if (numCreditsToBuy < 1) {
            setPaymentError('Please select at least 1 credit');
            return;
        }
        
        setPaymentLoading(true);
        setPaymentError(null);
        setMessage(null);
        try {
            const endpoint = selectedCreditType === 'ai'
                ? API_ENDPOINTS.BUY_AI_CREDITS
                : API_ENDPOINTS.BUY_CREDITS;

            const res = await authenticatedFetch(
                endpoint,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        num_credits: numCreditsToBuy,
                        payment_method: paymentMethod
                    })
                },
                navigate
            );
            
            if (res === null) {
                setPaymentError('Session expired or not authorized. Please log in again.');
                setPaymentLoading(false);
                return;
            }
            
            if (!res.ok) {
                let detail = 'Failed to create payment order';
                try {
                    const error = await res.json();
                    const d = error?.detail;
                    detail = Array.isArray(d) ? (d[0]?.msg || String(d[0])) : (typeof d === 'string' ? d : detail);
                } catch (_) {}
                setPaymentError(detail);
                setPaymentLoading(false);
                return;
            }

            const result = await res.json();
            if (paymentMethod === 'paypal' && result.approval_url) {
                window.location.href = result.approval_url;
                return;
            }

            // Razorpay: accept razorpay_order_id or order_id (backend may return both)
            const razorpayOrderId = result.razorpay_order_id ?? result.order_id;
            const razorpayKeyId = result.razorpay_key_id;
            if (paymentMethod === 'razorpay' && razorpayOrderId && razorpayKeyId) {
                const Razorpay = (window as any).Razorpay;
                if (!Razorpay) {
                    setPaymentError('Razorpay checkout script did not load. Please refresh the page and try again.');
                    setPaymentLoading(false);
                    return;
                }
                const userData = localStorage.getItem('user');
                const parsedUser = userData ? JSON.parse(userData) : {};
                const orgEmail = parsedUser.org_email || parsedUser.email;
                const options = {
                    key: razorpayKeyId,
                    amount: result.amount_paise,
                    currency: result.currency || 'INR',
                    order_id: razorpayOrderId,
                    name: 'Prism ApexNeural',
                    description: `Purchase ${result.num_credits} credit(s)`,
                    handler: async (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
                        try {
                            const captureRes = await authenticatedFetch(
                                API_ENDPOINTS.CAPTURE_ORDER,
                                {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                        order_id: result.order_id,
                                        org_email: orgEmail,
                                        payment_id: response.razorpay_payment_id,
                                        signature: response.razorpay_signature
                                    })
                                },
                                navigate
                            );
                            if (captureRes?.ok) {
                                sessionStorage.setItem('razorpay_order_id', result.order_id);
                                sessionStorage.setItem('payment_success', 'true');
                                navigate(`/payment/success?order_id=${result.order_id}`);
                            } else {
                                const errData = await captureRes?.json();
                                setPaymentError(errData?.detail || 'Payment verification failed');
                                setPaymentLoading(false);
                            }
                        } catch (e) {
                            console.error('Razorpay verify error:', e);
                            setPaymentError('Payment verification failed');
                            setPaymentLoading(false);
                        }
                    },
                    modal: {
                        ondismiss: () => setPaymentLoading(false)
                    }
                };
                try {
                    const rzp = new Razorpay(options);
                    rzp.on('payment.failed', () => {
                        setPaymentError('Payment failed or was cancelled');
                        setPaymentLoading(false);
                    });
                    rzp.open();
                } catch (rzpErr: any) {
                    console.error('Razorpay open error:', rzpErr);
                    setPaymentError(rzpErr?.message || 'Could not open Razorpay checkout');
                }
                setPaymentLoading(false);
                return;
            }

            if (paymentMethod === 'razorpay') {
                if (result.approval_url) {
                    setPaymentError('Server returned PayPal instead of Razorpay. Check backend received payment_method.');
                } else if (!razorpayKeyId) {
                    setPaymentError('Server did not return Razorpay key. Set RAZORPAY_KEY_ID in backend .env and restart.');
                } else {
                    setPaymentError('Server response missing Razorpay order. Check backend logs for errors.');
                }
            } else {
                setPaymentError('Invalid response from payment server');
            }
            setPaymentLoading(false);
        } catch (err: any) {
            console.error('Failed to buy credits:', err);
            setPaymentError(err?.message || 'Failed to initiate payment');
            setPaymentLoading(false);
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

    // --- Render Functions ---

    const renderBasicInfo = () => {

        const labelStyle = {
            display: 'block',
            fontSize: '14px',
            fontWeight: '500',
            color: 'var(--text-2)',
            marginBottom: '8px'
        };

        const inputStyle = {
            width: '100%',
            padding: '10px 16px',
            borderRadius: '8px',
            border: '1px solid var(--border-strong)',
            background: 'var(--surface)',
            fontSize: '14px',
            color: 'var(--text)',
            transition: 'all 0.15s ease'
        };

        const inputDisabledStyle = {
            ...inputStyle,
            background: 'var(--surface-3)',
            color: 'var(--text-muted)',
            cursor: 'not-allowed'
        };

        if (isEditMode) {
            return (
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(1, minmax(0, 1fr))',
                    gap: '20px'
                }}>
                    {/* Logo Section */}
                    <div style={{
                        gridColumn: '1 / -1',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '16px',
                        flexWrap: 'wrap',
                        paddingBottom: '20px',
                        borderBottom: '1px solid var(--border)'
                    }}>
                        <div style={{
                            width: '64px',
                            height: '64px',
                            borderRadius: '12px',
                            border: '1px solid var(--border)',
                            background: 'var(--surface-3)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            overflow: 'hidden',
                            position: 'relative'
                        }}>
                            {data.logoUrl ? (
                                <img 
                                    src={getStorageUrl(data.logoUrl)} 
                                    alt="Logo" 
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                        objectFit: 'cover'
                                    }}
                                />
                            ) : (
                                <Building2 style={{ width: '28px', height: '28px', color: 'var(--text-subtle)' }} />
                            )}
                        </div>
                        <div>
                            <label style={{
                                display: 'block',
                                fontSize: '14px',
                                fontWeight: '500',
                                color: 'var(--text-2)',
                                marginBottom: '8px'
                            }}>Company Logo</label>
                            <input
                                type="file"
                                accept="image/*"
                                style={{
                                    fontSize: '14px',
                                    color: 'var(--text-muted)'
                                }}
                                onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                        const url = URL.createObjectURL(file);
                                        setData(prev => ({ ...prev, logo: file, logoUrl: url }));
                                    }
                                }}
                            />
                        </div>
                    </div>

                    {/* Grid for inputs - 2 columns on larger screens */}
                    <div className="org-form-grid" style={{ gridColumn: '1 / -1' }}>
                        <div>
                            <label style={labelStyle}>Company Name <span style={{ color: 'var(--danger-text)' }}>*</span></label>
                            <input
                                type="text"
                                style={inputDisabledStyle}
                                value={data.companyName}
                                readOnly
                                disabled
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Industry</label>
                            <select
                                style={inputStyle}
                                value={data.industry}
                                onChange={e => handleChange('industry', e.target.value)}
                                onFocus={(e) => e.currentTarget.style.borderColor = 'var(--accent)'}
                                onBlur={(e) => e.currentTarget.style.borderColor = 'var(--border-strong)'}
                            >
                                <option>Technology</option>
                                <option>Healthcare</option>
                                <option>Finance</option>
                                <option>Education</option>
                                <option>Retail</option>
                                <option>Manufacturing</option>
                                <option>Other</option>
                            </select>
                        </div>
                        <div>
                            <label style={labelStyle}>Company Size</label>
                            <select
                                style={inputStyle}
                                value={data.companySize}
                                onChange={e => handleChange('companySize', e.target.value)}
                                onFocus={(e) => e.currentTarget.style.borderColor = 'var(--accent)'}
                                onBlur={(e) => e.currentTarget.style.borderColor = 'var(--border-strong)'}
                            >
                                <option>1-10</option>
                                <option>11-50</option>
                                <option>51-200</option>
                                <option>201-500</option>
                                <option>501-1000</option>
                                <option>1000+</option>
                            </select>
                        </div>
                        <div>
                            <label style={labelStyle}>Founded Year</label>
                            <input
                                type="number"
                                style={{
                                    ...inputStyle,
                                    borderColor: errors.foundedYear ? '#ef4444' : 'var(--border-strong)'
                                }}
                                value={data.foundedYear}
                                onChange={e => {
                                    handleChange('foundedYear', e.target.value);
                                    if (errors.foundedYear) {
                                        setErrors(prev => {
                                            const newErrors = { ...prev };
                                            delete newErrors.foundedYear;
                                            return newErrors;
                                        });
                                    }
                                }}
                                onBlur={(e) => {
                                    if (!validateYear(e.target.value)) {
                                        setErrors(prev => ({ ...prev, foundedYear: 'Please enter a valid year' }));
                                    }
                                    e.currentTarget.style.borderColor = errors.foundedYear ? '#ef4444' : 'var(--border-strong)';
                                }}
                                onFocus={(e) => e.currentTarget.style.borderColor = errors.foundedYear ? '#ef4444' : 'var(--accent)'}
                            />
                            {errors.foundedYear && <p style={{ color: 'var(--danger-text)', fontSize: '12px', marginTop: '4px' }}>{errors.foundedYear}</p>}
                        </div>
                        <div>
                            <label style={labelStyle}>Website</label>
                            <input
                                type="url"
                                style={{
                                    ...inputStyle,
                                    borderColor: errors.website ? '#ef4444' : 'var(--border-strong)'
                                }}
                                value={data.website}
                                onChange={e => {
                                    handleChange('website', e.target.value);
                                    if (errors.website) {
                                        setErrors(prev => {
                                            const newErrors = { ...prev };
                                            delete newErrors.website;
                                            return newErrors;
                                        });
                                    }
                                }}
                                onBlur={(e) => {
                                    if (!validateUrl(e.target.value)) {
                                        setErrors(prev => ({ ...prev, website: 'Please enter a valid URL starting with http:// or https://' }));
                                    }
                                    e.currentTarget.style.borderColor = errors.website ? '#ef4444' : 'var(--border-strong)';
                                }}
                                onFocus={(e) => e.currentTarget.style.borderColor = errors.website ? '#ef4444' : 'var(--accent)'}
                                placeholder="https://example.com"
                            />
                            {errors.website && <p style={{ color: 'var(--danger-text)', fontSize: '12px', marginTop: '4px' }}>{errors.website}</p>}
                        </div>
                        <div>
                            <label style={labelStyle}>Email <span style={{ fontSize: '12px', color: 'var(--text-subtle)', fontWeight: '400' }}>(Read Only)</span></label>
                            <input
                                type="email"
                                style={inputDisabledStyle}
                                value={data.email}
                                readOnly
                                disabled
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Phone</label>
                            <input
                                type="tel"
                                style={{
                                    ...inputStyle,
                                    borderColor: errors.phone ? '#ef4444' : 'var(--border-strong)'
                                }}
                                value={data.phone}
                                onChange={e => {
                                    const value = e.target.value;
                                    if (/^[+\d\s\-()]*$/.test(value)) {
                                        handleChange('phone', value);
                                        if (errors.phone) {
                                            setErrors(prev => {
                                                const newErrors = { ...prev };
                                                delete newErrors.phone;
                                                return newErrors;
                                            });
                                        }
                                    }
                                }}
                                onBlur={(e) => {
                                    if (data.phone && !validatePhone(data.phone)) {
                                        setErrors(prev => ({ ...prev, phone: 'Please enter a valid phone number' }));
                                    }
                                    e.currentTarget.style.borderColor = errors.phone ? '#ef4444' : 'var(--border-strong)';
                                }}
                                onFocus={(e) => e.currentTarget.style.borderColor = errors.phone ? '#ef4444' : 'var(--accent)'}
                                placeholder="+1 234 567 8900"
                            />
                            {errors.phone && <p style={{ color: 'var(--danger-text)', fontSize: '12px', marginTop: '4px' }}>{errors.phone}</p>}
                        </div>
                        <div>
                            <label style={labelStyle}>Location</label>
                            <input
                                type="text"
                                style={inputStyle}
                                value={data.location}
                                onChange={e => handleChange('location', e.target.value)}
                                onFocus={(e) => e.currentTarget.style.borderColor = 'var(--accent)'}
                                onBlur={(e) => e.currentTarget.style.borderColor = 'var(--border-strong)'}
                                placeholder="City, State, Country"
                            />
                        </div>
                    </div>
                </div>
            );
        }

        return (
            <div
                    style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(1, minmax(0, 1fr))',
                    gap: 24
                    }}
                >
                {/* Contact / location */}
                <div
                    className="org-contact-grid"
                    style={{
                        gridColumn: '1 / -1'
                    }}
                >
                    {/* Website */}
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4
                        }}
                    >
                        <span
                            style={{
                                fontSize: 13,
                                fontWeight: 500,
                                color: 'var(--text-muted)'
                            }}
                        >
                            Website
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, marginTop: 2 }}>
                            <Globe style={{ width: 16, height: 16, color: 'var(--text-muted)', flexShrink: 0 }} />
                            {data.website ? (
                                <a
                                    href={data.website}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{
                                        fontSize: 14,
                                        color: 'var(--accent-text)',
                                        textDecoration: 'none',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap'
                                    }}
                                >
                                    {data.website}
                                </a>
                            ) : (
                                <span
                                    style={{
                                        fontSize: 14,
                                        color: 'var(--text-subtle)'
                                    }}
                                >
                                    Not provided
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Email */}
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4
                        }}
                    >
                        <span
                            style={{
                                fontSize: 13,
                                fontWeight: 500,
                                color: 'var(--text-muted)'
                            }}
                        >
                            Email
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, marginTop: 2 }}>
                            <Mail style={{ width: 16, height: 16, color: 'var(--text-muted)', flexShrink: 0 }} />
                            <span
                                style={{
                                    fontSize: 14,
                                    color: 'var(--text)',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap'
                                }}
                            >
                                {data.email}
                            </span>
                        </div>
                    </div>

                    {/* Phone */}
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4
                        }}
                    >
                        <span
                            style={{
                                fontSize: 13,
                                fontWeight: 500,
                                color: 'var(--text-muted)'
                            }}
                        >
                            Phone
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, marginTop: 2 }}>
                            <Phone style={{ width: 16, height: 16, color: 'var(--text-muted)', flexShrink: 0 }} />
                            <span
                                style={{
                                    fontSize: 14,
                                    color: data.phone ? 'var(--text)' : 'var(--text-subtle)',
                                    fontStyle: 'normal'
                                }}
                            >
                                {data.phone || 'Not provided'}
                            </span>
                        </div>
                    </div>

                    {/* Location */}
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4
                        }}
                    >
                        <span
                            style={{
                                fontSize: 13,
                                fontWeight: 500,
                                color: 'var(--text-muted)'
                            }}
                        >
                            Location
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, marginTop: 2 }}>
                            <MapPin style={{ width: 16, height: 16, color: 'var(--text-muted)', flexShrink: 0 }} />
                            <span
                                style={{
                                    fontSize: 14,
                                    color: data.location ? 'var(--text)' : 'var(--text-subtle)',
                                    fontStyle: 'normal'
                                }}
                            >
                                {data.location || 'Not provided'}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const renderDescription = () => {
        if (isEditMode) {
            return (
                <div>
                    <label style={{
                        display: 'block',
                        fontSize: '14px',
                        fontWeight: '500',
                        color: 'var(--text-2)',
                        marginBottom: '8px'
                    }}>Company Description</label>
                    <textarea
                        style={{
                            width: '100%',
                            padding: '12px 16px',
                            borderRadius: '8px',
                            border: '1px solid var(--border-strong)',
                            background: 'var(--surface)',
                            fontSize: '14px',
                            color: 'var(--text)',
                            minHeight: '160px',
                            resize: 'vertical',
                            transition: 'all 0.15s ease'
                        }}
                        value={data.description}
                        onChange={e => handleChange('description', e.target.value)}
                        onFocus={(e) => e.currentTarget.style.borderColor = 'var(--accent)'}
                        onBlur={(e) => e.currentTarget.style.borderColor = 'var(--border-strong)'}
                        placeholder="Tell us about your company..."
                    />
                </div>
            );
        }

        return (
            <div style={{ maxWidth: 760 }}>
                <p style={{
                    color: 'var(--text-2)',
                    lineHeight: 1.7,
                    whiteSpace: 'pre-wrap',
                    fontSize: 14,
                    margin: 0
                }}>
                    {data.description || (
                        <span style={{ color: 'var(--text-muted)' }}>
                            No description provided yet. Share how your team hires, grows, and collaborates.
                        </span>
                    )}
                </p>
            </div>
        );
    };

    const renderLinks = () => {
        const labelStyle = {
            display: 'block',
            fontSize: '14px',
            fontWeight: '500',
            color: 'var(--text-2)',
            marginBottom: '8px'
        };

        const inputStyle = {
            width: '100%',
            padding: '10px 16px',
            borderRadius: '8px',
            border: '1px solid var(--border-strong)',
            background: 'var(--surface)',
            fontSize: '14px',
            color: 'var(--text)',
            transition: 'all 0.15s ease'
        };

        if (isEditMode) {
            return (
                <div className="org-form-grid">
                    <div>
                        <label style={labelStyle}>
                            LinkedIn URL
                        </label>
                        <input
                            type="url"
                            style={{
                                ...inputStyle,
                                borderColor: errors.linkedinUrl ? '#ef4444' : 'var(--border-strong)'
                            }}
                            value={data.linkedinUrl}
                            onChange={e => {
                                handleChange('linkedinUrl', e.target.value);
                                if (errors.linkedinUrl) {
                                    setErrors(prev => {
                                        const newErrors = { ...prev };
                                        delete newErrors.linkedinUrl;
                                        return newErrors;
                                    });
                                }
                            }}
                            onBlur={(e) => {
                                if (!validateUrl(e.target.value)) {
                                    setErrors(prev => ({ ...prev, linkedinUrl: 'Please enter a valid URL starting with http:// or https://' }));
                                }
                                e.currentTarget.style.borderColor = errors.linkedinUrl ? '#ef4444' : 'var(--border-strong)';
                            }}
                            onFocus={(e) => e.currentTarget.style.borderColor = errors.linkedinUrl ? '#ef4444' : 'var(--accent)'}
                            placeholder="https://linkedin.com/company/..."
                        />
                        {errors.linkedinUrl && <p style={{ color: 'var(--danger-text)', fontSize: '12px', marginTop: '4px' }}>{errors.linkedinUrl}</p>}
                    </div>
                    <div>
                        <label style={labelStyle}>
                            Twitter/Instagram URL
                        </label>
                        <input
                            type="url"
                            style={{
                                ...inputStyle,
                                borderColor: errors.twitterUrl ? '#ef4444' : 'var(--border-strong)'
                            }}
                            value={data.twitterUrl}
                            onChange={e => {
                                handleChange('twitterUrl', e.target.value);
                                if (errors.twitterUrl) {
                                    setErrors(prev => {
                                        const newErrors = { ...prev };
                                        delete newErrors.twitterUrl;
                                        return newErrors;
                                    });
                                }
                            }}
                            onBlur={(e) => {
                                if (!validateUrl(e.target.value)) {
                                    setErrors(prev => ({ ...prev, twitterUrl: 'Please enter a valid URL starting with http:// or https://' }));
                                }
                                e.currentTarget.style.borderColor = errors.twitterUrl ? '#ef4444' : 'var(--border-strong)';
                            }}
                            onFocus={(e) => e.currentTarget.style.borderColor = errors.twitterUrl ? '#ef4444' : 'var(--accent)'}
                            placeholder="https://twitter.com/..."
                        />
                        {errors.twitterUrl && <p style={{ color: 'var(--danger-text)', fontSize: '12px', marginTop: '4px' }}>{errors.twitterUrl}</p>}
                    </div>
                </div>
            );
        }

        return (
            <div className="org-links-grid">
                {data.linkedinUrl && (
                    <a 
                        href={data.linkedinUrl} 
                        target="_blank" 
                        rel="noreferrer" 
                        className="org-row-link"
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 12,
                            padding: '12px 14px',
                            background: 'var(--surface)',
                            borderRadius: 10,
                            border: '1px solid var(--border)',
                            color: 'var(--text)',
                            textDecoration: 'none',
                            minWidth: 0,
                            transition: 'background 150ms ease, border-color 150ms ease'
                        }}
                    >
                        <div style={{
                            width: 36,
                            height: 36,
                            flexShrink: 0,
                            background: 'var(--surface-3)',
                            border: '1px solid var(--border)',
                            borderRadius: 10,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}>
                            <Linkedin style={{ width: 18, height: 18, color: 'var(--text)' }} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                            <span style={{ fontWeight: 600, fontSize: 14 }}>LinkedIn</span>
                            <span style={{ fontSize: 13, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {data.linkedinUrl}
                            </span>
                        </div>
                    </a>
                )}
                {data.twitterUrl && (
                    <a 
                        href={data.twitterUrl} 
                        target="_blank" 
                        rel="noreferrer" 
                        className="org-row-link"
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 12,
                            padding: '12px 14px',
                            background: 'var(--surface)',
                            borderRadius: 10,
                            border: '1px solid var(--border)',
                            color: 'var(--text)',
                            textDecoration: 'none',
                            minWidth: 0,
                            transition: 'background 150ms ease, border-color 150ms ease'
                        }}
                    >
                        <div style={{
                            width: 36,
                            height: 36,
                            flexShrink: 0,
                            background: 'var(--surface-3)',
                            border: '1px solid var(--border)',
                            borderRadius: 10,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}>
                            <Globe style={{ width: 18, height: 18, color: 'var(--text)' }} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                            <span style={{ fontWeight: 600, fontSize: 14 }}>Social</span>
                            <span style={{ fontSize: 13, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {data.twitterUrl}
                            </span>
                        </div>
                    </a>
                )}
                {!data.linkedinUrl && !data.twitterUrl && (
                    <p style={{ color: 'var(--text-muted)', fontSize: 14, margin: 0 }}>No links added.</p>
                )}
            </div>
        );
    };

    const renderTeamMembers = () => {
        if (!isOwner) {
            return (
                <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px' }}>
                    Only organization owners can manage team members.
                </p>
            );
        }

        return (
            <div>
                {/* Invite Form */}
                <div style={{ marginBottom: '24px', padding: '20px', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: '10px' }}>
                    <h3 style={{ fontSize: '15px', fontWeight: 600, margin: '0 0 14px', color: 'var(--text)' }}>Invite Team Members</h3>
                    
                    {/* Add Member Form */}
                    <div>
                        <div className="org-invite-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) auto', gap: '12px', alignItems: 'end' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, marginBottom: '6px' }}>
                                    Name
                                </label>
                                <input
                                    type="text"
                                    value={inviteForm.name}
                                    onChange={(e) => setInviteForm(prev => ({ ...prev, name: e.target.value }))}
                                    onKeyPress={(e) => e.key === 'Enter' && addToInviteList()}
                                    placeholder="Member name"
                                    style={{
                                        width: '100%',
                                        padding: '0 12px',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '10px',
                                        fontSize: '14px'
                                    }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, marginBottom: '6px' }}>
                                    Email
                                </label>
                                <input
                                    type="email"
                                    value={inviteForm.email}
                                    onChange={(e) => setInviteForm(prev => ({ ...prev, email: e.target.value }))}
                                    onKeyPress={(e) => e.key === 'Enter' && addToInviteList()}
                                    placeholder="member@example.com"
                                    style={{
                                        width: '100%',
                                        padding: '0 12px',
                                        border: '1px solid var(--border-strong)',
                                        borderRadius: '10px',
                                        fontSize: '14px'
                                    }}
                                />
                            </div>
                            <button
                                type="button"
                                onClick={addToInviteList}
                                className="org-btn org-btn-secondary"
                            >
                                Add to List
                            </button>
                        </div>
                    </div>

                    {/* Invite List */}
                    {inviteList.length > 0 && (
                        <div style={{ margin: '16px 0', padding: '12px 14px', background: 'var(--surface)', borderRadius: '10px', border: '1px solid var(--border)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                                <h4 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-2)', margin: 0 }}>
                                    Invite List ({inviteList.length})
                                </h4>
                                <button
                                    type="button"
                                    onClick={() => setInviteList([])}
                                    className="org-btn org-btn-ghost-danger org-btn-sm"
                                    style={{ height: 32 }}
                                >
                                    Clear All
                                </button>
                            </div>
                            <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                                {inviteList.map((item, index) => (
                                    <div key={index} style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        gap: '12px',
                                        padding: '8px 0',
                                        borderTop: index === 0 ? 'none' : '1px solid var(--border)'
                                    }}>
                                        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                                            <span style={{ fontWeight: 500, fontSize: '14px', color: 'var(--text)' }}>{item.name}</span>
                                            <span style={{ color: 'var(--text-muted)', fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.email}</span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => removeFromInviteList(index)}
                                            className="org-btn org-btn-ghost-danger org-btn-sm"
                                            style={{ height: 32 }}
                                        >
                                            Remove
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Send Invitations Button */}
                    {inviteList.length > 0 && (
                        <form onSubmit={handleInviteMembers}>
                            <button
                                type="submit"
                                disabled={loading}
                                className="org-btn org-btn-primary"
                                style={{
                                    opacity: loading ? 0.6 : 1,
                                    width: '100%'
                                }}
                            >
                                {loading ? 'Sending Invitations...' : `Send Invitations to ${inviteList.length} Member(s)`}
                            </button>
                        </form>
                    )}
                </div>

                {/* Members List */}
                <div>
                    <h3 style={{ fontSize: '15px', fontWeight: 600, margin: '0 0 12px', color: 'var(--text)' }}>Team Members</h3>
                    {members.length === 0 ? (
                        <p style={{ color: 'var(--text-muted)', fontSize: '14px', textAlign: 'center', padding: '24px 16px', margin: 0, border: '1px dashed var(--border-strong)', borderRadius: '10px' }}>
                            No team members yet. Invite someone to get started!
                        </p>
                    ) : (
                        <div style={{ overflowX: 'auto', border: '1px solid var(--border)', borderRadius: '10px' }}>
                            <table className="org-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Email</th>
                                        <th>Role</th>
                                        <th>Status</th>
                                        <th>Invited At</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {members.map((member, index) => (
                                        <tr key={member._id || index}>
                                            <td>{member.member_name}</td>
                                            <td>{member.member_email}</td>
                                            <td>
                                                <span className="org-pill" style={{
                                                    background: 'var(--surface-3)',
                                                    borderColor: 'var(--border)',
                                                    color: 'var(--text-2)',
                                                    textTransform: 'capitalize'
                                                }}>
                                                    {member.role}
                                                </span>
                                            </td>
                                            <td>
                                                <span className="org-pill" style={{
                                                    background: member.status === 'accepted' ? 'var(--success-soft)' : member.status === 'pending' ? 'var(--warning-soft)' : member.status === 'rejected' ? 'var(--danger-soft)' : 'var(--surface-4)',
                                                    color: member.status === 'accepted' ? 'var(--success-text)' : member.status === 'pending' ? 'var(--warning-text)' : member.status === 'rejected' ? 'var(--danger-text)' : 'var(--text-2)',
                                                    textTransform: 'capitalize'
                                                }}>
                                                    {member.status || 'pending'}
                                                </span>
                                            </td>
                                            <td style={{ color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                                                {member.invited_at ? parseServerDate(member.invited_at).toLocaleDateString() : '-'}
                                            </td>
                                            <td style={{ textAlign: 'right' }}>
                                                {member.status === 'pending' && (
                                                    <button
                                                        onClick={() => handleResendInvite(member.member_email)}
                                                        disabled={loading}
                                                        className="org-btn org-btn-secondary org-btn-sm"
                                                        style={{ height: 32, opacity: loading ? 0.6 : 1 }}
                                                    >
                                                        Resend
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    const renderEmployees = () => {
        const labelStyle = {
            display: 'block',
            fontSize: '14px',
            fontWeight: '500',
            color: 'var(--text-2)',
            marginBottom: '8px'
        };

        const inputStyle = {
            width: '100%',
            padding: '10px 16px',
            borderRadius: '8px',
            border: '1px solid var(--border-strong)',
            background: 'var(--surface)',
            fontSize: '14px',
            color: 'var(--text)',
            transition: 'all 0.15s ease'
        };

        const removeEmployee = (index: number) => {
            const updated = data.employees.filter((_, i) => i !== index);
            setData(prev => ({ ...prev, employees: updated }));
        };

        if (isEditMode) {
            return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div className="org-employee-edit-list">
                    {data.employees.map((employee, index) => (
                        <div 
                            key={index} 
                            style={{
                                border: '1px solid var(--border)',
                                borderRadius: '10px',
                                padding: '20px',
                                paddingRight: '68px',
                                background: 'var(--surface-2)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '16px',
                                position: 'relative'
                            }}
                        >
                            {/* Delete Button */}
                            <button
                                onClick={() => removeEmployee(index)}
                                style={{
                                    position: 'absolute',
                                    top: '16px',
                                    right: '16px',
                                    width: '36px',
                                    height: '36px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    background: 'var(--surface-2)',
                                    border: '1px solid var(--border)',
                                    borderRadius: '10px',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.background = 'var(--danger-soft)';
                                    e.currentTarget.style.transform = 'none';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.background = 'var(--surface-2)';
                                    e.currentTarget.style.transform = 'none';
                                }}
                            >
                                <Trash2 style={{ width: '16px', height: '16px', color: 'var(--danger-text)' }} />
                            </button>

                            <div className="org-form-grid" style={{ gap: '16px' }}>
                                <div>
                                    <label style={labelStyle}>Employee Name</label>
                                    <input
                                        type="text"
                                        style={inputStyle}
                                        value={employee.name}
                                        onChange={e => {
                                            const updated = [...data.employees];
                                            updated[index] = { ...updated[index], name: e.target.value };
                                            setData(prev => ({ ...prev, employees: updated }));
                                        }}
                                        onFocus={(e) => e.currentTarget.style.borderColor = 'var(--accent)'}
                                        onBlur={(e) => e.currentTarget.style.borderColor = 'var(--border-strong)'}
                                        placeholder="Enter employee name"
                                    />
                                </div>
                                <div>
                                    <label style={labelStyle}>Role/Designation</label>
                                    <input
                                        type="text"
                                        style={inputStyle}
                                        value={employee.role}
                                        onChange={e => {
                                            const updated = [...data.employees];
                                            updated[index] = { ...updated[index], role: e.target.value };
                                            setData(prev => ({ ...prev, employees: updated }));
                                        }}
                                        onFocus={(e) => e.currentTarget.style.borderColor = 'var(--accent)'}
                                        onBlur={(e) => e.currentTarget.style.borderColor = 'var(--border-strong)'}
                                        placeholder="Enter role/designation"
                                    />
                                </div>
                            </div>
                            <div>
                                <label style={labelStyle}>Resume File (PDF)</label>
                                {employee.resumeUrl && !employee.resumeFile && (
                                    <div style={{
                                        marginBottom: '8px',
                                        padding: '8px 12px',
                                        background: 'var(--success-soft)',
                                        borderRadius: '10px',
                                        fontSize: '13px',
                                        color: 'var(--success-text)',
                                        border: '1px solid var(--success-border)'
                                    }}>
                                        Current file: {employee.resumeUrl.split('/').pop()}
                                        {employee.parsedResumeData ? (
                                            <span style={{ marginLeft: '8px', color: 'var(--success-text)', fontWeight: '600' }}>Parsed</span>
                                        ) : (
                                            <span style={{ marginLeft: '8px', color: 'var(--warning-text)', fontWeight: '600' }}>Not parsed</span>
                                        )}
                                    </div>
                                )}
                                <input
                                    type="file"
                                    accept=".pdf"
                                    style={{
                                        fontSize: '14px',
                                        color: 'var(--text-muted)'
                                    }}
                                    disabled={loading}
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                            const updated = [...data.employees];
                                            updated[index] = { ...updated[index], resumeFile: file };
                                            setData(prev => ({ ...prev, employees: updated }));
                                        }
                                    }}
                                />
                                {employee.resumeFile && (
                                    <p style={{ fontSize: '12px', color: 'var(--accent-text)', marginTop: '4px', fontWeight: '600' }}>
                                        Processing: {employee.resumeFile.name}
                                    </p>
                                )}
                            </div>
                        </div>
                    ))}
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            setData(prev => ({
                                ...prev,
                                employees: [...prev.employees, { name: '', role: '', resumeFile: null }]
                            }));
                        }}
                        disabled={loading}
                        style={{
                            width: '100%',
                            height: '44px',
                            padding: '0 16px',
                            border: '1px dashed var(--border-strong)',
                            borderRadius: '10px',
                            color: 'var(--text-muted)',
                            background: 'transparent',
                            fontSize: '14px',
                            fontWeight: '500',
                            cursor: loading ? 'not-allowed' : 'pointer',
                            opacity: loading ? 0.5 : 1,
                            transition: 'all 0.15s ease'
                        }}
                        onMouseEnter={(e) => {
                            if (!loading) {
                                e.currentTarget.style.borderColor = 'var(--accent)';
                                e.currentTarget.style.color = 'var(--accent-text)';
                            }
                        }}
                        onMouseLeave={(e) => {
                            if (!loading) {
                                e.currentTarget.style.borderColor = 'var(--border-strong)';
                                e.currentTarget.style.color = 'var(--text-muted)';
                            }
                        }}
                    >
                        + Add Employee
                    </button>
                </div>
            );
        }

        if (data.employees.length === 0) {
            return (
                <div style={{ textAlign: 'center', padding: '28px 16px', border: '1px dashed var(--border-strong)', borderRadius: 10 }}>
                    <span style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--surface-3)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
                        <Users style={{ width: 18, height: 18, color: 'var(--text-muted)' }} />
                    </span>
                    <p style={{ color: 'var(--text-2)', fontSize: 14, fontWeight: 500, margin: 0 }}>No employees added yet.</p>
                    {isOwner && (
                        <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: '4px 0 0' }}>Use Edit Profile to add the people on your team.</p>
                    )}
                </div>
            );
        }

        const query = employeeQuery.trim().toLowerCase();
        const visibleEmployees = query
            ? data.employees.filter(emp => `${emp.name || ''} ${emp.role || ''}`.toLowerCase().includes(query))
            : data.employees;

        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ position: 'relative', maxWidth: 360 }}>
                    <Search style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', width: 16, height: 16, color: 'var(--text-subtle)', pointerEvents: 'none' }} />
                    <input
                        type="search"
                        value={employeeQuery}
                        onChange={(e) => setEmployeeQuery(e.target.value)}
                        placeholder="Search by name or role"
                        aria-label="Search employees"
                        style={{
                            width: '100%',
                            padding: '0 12px 0 36px',
                            border: '1px solid var(--border-strong)',
                            borderRadius: 10,
                            fontSize: 14,
                            boxSizing: 'border-box'
                        }}
                    />
                </div>
                {visibleEmployees.length === 0 ? (
                    <p style={{ color: 'var(--text-muted)', fontSize: 14, margin: 0, padding: '16px 0' }}>
                        No employees match "{employeeQuery.trim()}".
                    </p>
                ) : (
                    <div className="org-people-grid" role="list">
                        {visibleEmployees.map((employee, index) => (
                            <div key={`${employee.name}-${index}`} className="org-person" role="listitem">
                                <span className="org-person-avatar" aria-hidden="true">
                                    {(employee.name || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()}
                                </span>
                                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                                    <span className="org-person-name">{employee.name}</span>
                                    {employee.role && <span className="org-person-role">{employee.role}</span>}
                                </span>
                                {employee.parsedResumeData && (
                                    <span title="Resume Parsed" aria-label="Resume Parsed" style={{ display: 'inline-flex', flexShrink: 0 }}>
                                        <CheckCircle style={{ width: 15, height: 15, color: 'var(--success-text)' }} />
                                    </span>
                                )}
                            </div>
                        ))}
                    </div>
                )}
                {query && visibleEmployees.length > 0 && (
                    <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
                        Showing {visibleEmployees.length} of {data.employees.length}
                    </p>
                )}
            </div>
        );
    };

    const [editHovered, setEditHovered] = useState(false);
    const [employeeQuery, setEmployeeQuery] = useState('');
    const [menuHovered, setMenuHovered] = useState(false);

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

    return (
        <>
            <style>{`
                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(4px); }
                    to { opacity: 1; transform: translateY(0); }
                }

                .org-header-inner {
                    max-width: 1200px;
                }

                .org-content {
                    max-width: 1200px;
                }

                .org-bento-grid {
                    display: grid;
                    grid-template-columns: repeat(12, minmax(0, 1fr));
                    gap: 16px;
                    margin-bottom: 16px;
                }

                .org-bento-company {
                    grid-column: span 7;
                }

                .org-bento-credits {
                    grid-column: span 5;
                }

                .org-bento-integrations {
                    grid-column: span 12;
                }

                .org-scope input:not([type="file"]):not([type="checkbox"]):not([type="radio"]),
                .org-scope select {
                    min-height: 40px;
                    border-radius: 10px !important;
                    font-size: 14px !important;
                    color: var(--text);
                    background-color: var(--surface);
                }
                .org-scope input:disabled { background-color: var(--surface-3) !important; color: var(--text-muted) !important; }
                .org-scope textarea { border-radius: 10px !important; line-height: 1.6; }
                .org-scope input:not([type="file"]):focus,
                .org-scope select:focus,
                .org-scope textarea:focus {
                    outline: none;
                    border-color: var(--accent) !important;
                    box-shadow: var(--focus-ring) !important;
                }
                .org-scope input[type="file"] { font-size: 13px !important; color: var(--text-muted) !important; max-width: 100%; }
                .org-scope input[type="file"]::file-selector-button {
                    height: 36px;
                    padding: 0 14px;
                    margin-right: 12px;
                    border-radius: 10px;
                    border: 1px solid var(--border-strong);
                    background: var(--surface);
                    color: var(--text);
                    font: inherit;
                    font-size: 13px;
                    font-weight: 600;
                    cursor: pointer;
                }
                .org-scope label { font-size: 13px !important; font-weight: 500 !important; color: var(--text-2) !important; }
                .org-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 10px; font-size: 14px; font-weight: 600; white-space: nowrap; cursor: pointer; transition: background 150ms ease, border-color 150ms ease, color 150ms ease; }
                .org-btn:disabled { cursor: not-allowed; opacity: 0.6; }
                .org-btn-primary { background: var(--primary); color: var(--primary-contrast); border: 1px solid transparent; }
                .org-btn-primary:hover:not(:disabled) { background: var(--primary-hover); }
                .org-btn-secondary { background: var(--surface); color: var(--text); border: 1px solid var(--border-strong); }
                .org-btn-secondary:hover:not(:disabled) { background: var(--surface-3); }
                .org-btn-ghost-danger { background: transparent; color: var(--danger-text); border: 1px solid transparent; }
                .org-btn-ghost-danger:hover:not(:disabled) { background: var(--danger-soft); }
                .org-btn-sm { height: 36px; padding: 0 14px; font-size: 13px; }
                .org-pill { display: inline-flex; align-items: center; gap: 6px; height: 24px; padding: 0 10px; border-radius: 999px; font-size: 12px; font-weight: 600; white-space: nowrap; border: 1px solid transparent; }
                .org-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
                .org-form-grid > .org-span-2 { grid-column: 1 / -1; }
                .org-facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
                .org-contact-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px; }
                .org-links-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
                .org-integration-row { display: grid; grid-template-columns: 36px minmax(0, 1fr) auto; align-items: center; column-gap: 14px; row-gap: 10px; padding: 18px 24px; }
                .org-row-link:hover { background: var(--surface-2) !important; border-color: var(--border-strong) !important; }
                .org-people-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; max-height: 360px; overflow-y: auto; padding: 2px; margin: -2px; overscroll-behavior: contain; }
                .org-person { display: flex; align-items: center; gap: 10px; height: 46px; padding: 0 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); min-width: 0; }
                .org-person:hover { border-color: var(--border-strong); background: var(--surface-2); }
                .org-person-avatar { width: 28px; height: 28px; flex-shrink: 0; border-radius: 999px; background: var(--surface-3); border: 1px solid var(--border); display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; color: var(--text-2); }
                .org-person-name { font-size: 14px; font-weight: 500; color: var(--text); line-height: 1.3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                .org-person-role { font-size: 13px; color: var(--text-muted); line-height: 1.3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                .org-employee-edit-list { display: flex; flex-direction: column; gap: 16px; max-height: 560px; overflow-y: auto; overscroll-behavior: contain; padding-right: 4px; }
                .org-employee-edit-list:empty { display: none; }
                .org-two-col { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-bottom: 16px; align-items: stretch; }
                .org-two-col > section { margin-bottom: 0 !important; }
                .org-two-col .org-links-grid { grid-template-columns: 1fr; }
                .org-table th { font-size: 13px; font-weight: 500; color: var(--text-muted); text-align: left; padding: 10px 16px; border-bottom: 1px solid var(--border); background: var(--surface-2); white-space: nowrap; }
                .org-table td { font-size: 14px; color: var(--text); padding: 12px 16px; border-bottom: 1px solid var(--border); vertical-align: middle; }
                .org-table tr:last-child td { border-bottom: none; }

                @media (max-width: 1200px) {
                    .org-contact-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                }

                @media (max-width: 1024px) {
                    .org-header-inner {
                        padding: 12px 16px !important;
                        flex-direction: column;
                        align-items: flex-start;
                        gap: 16px;
                    }

                    .org-content {
                        padding: 20px 16px 32px !important;
                    }

                    .org-bento-company,
                    .org-bento-credits,
                    .org-bento-people,
                    .org-bento-integrations {
                        grid-column: span 12;
                    }
                }

                @media (max-width: 768px) {
                    .org-bento-grid {
                        grid-template-columns: 1fr;
                    }

                    .org-bento-company,
                    .org-bento-credits,
                    .org-bento-integrations {
                        grid-column: span 12;
                    }

                    .org-content {
                        padding: 16px 16px 28px !important;
                    }
                    .org-form-grid, .org-links-grid, .org-contact-grid, .org-invite-grid, .org-two-col { grid-template-columns: 1fr !important; }
                    .org-facts { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
                    .org-integration-row { grid-template-columns: 36px minmax(0, 1fr); padding: 16px; }
                    .org-integration-row > .org-integration-actions { grid-column: 1 / -1; justify-content: space-between; }
                    .org-section-body { padding: 16px !important; }
                    .org-section > div:first-child { padding: 16px !important; }
                }
            `}</style>
            <div
                data-app-shell="org"
                className="org-scope"
                style={{
                    minHeight: '100vh',
                    background: 'var(--bg)',
                    color: 'var(--text)'
                }}
            >
                {/* Top shell / hero */}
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
                    <div
                        className="org-header-inner"
                        style={{
                            margin: '0 auto',
                            padding: '16px 32px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 24
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                            <BrandMark size={40} className="page-brand" />
                            <div>
                                <h1
                                    style={{
                                        fontSize: 20,
                                        fontWeight: 600,
                                        letterSpacing: '-0.015em',
                                        margin: 0,
                                        color: 'var(--text)'
                                    }}
                                >
                                    Organization profile
                                </h1>
                                <p className="page-subtitle" style={{ fontSize: 13, color: 'var(--text-muted)', margin: '2px 0 0', lineHeight: 1.4 }}>Company details, credits and integrations</p>
                            </div>
                        </div>

                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 12
                            }}
                        >
                            {!isEditMode && isOwner ? (
                                <button
                                    onClick={() => setIsEditMode(true)}
                                    className="org-btn org-btn-primary"
                                    style={{ transform: editHovered ? 'none' : 'none' }}
                                    onMouseEnter={() => setEditHovered(true)}
                                    onMouseLeave={() => setEditHovered(false)}
                                >
                                    <Pencil style={{ width: 14, height: 14 }} />
                                    Edit Profile
                                </button>
                            ) : isOwner ? (
                                <button
                                    onClick={handleSave}
                                    disabled={loading}
                                    className="org-btn org-btn-primary"
                                    style={{ opacity: loading ? 0.85 : 1 }}
                                >
                                    {loading ? (
                                        <>
                                            <div
                                                style={{
                                                    width: 16,
                                                    height: 16,
                                                    borderRadius: '50%',
                                                    border: '2px solid rgba(255,255,255,0.6)',
                                                    borderTopColor: 'transparent',
                                                    animation: 'spin 800ms linear infinite'
                                                }}
                                            />
                                            Saving
                                        </>
                                    ) : (
                                        <>
                                            <Save style={{ width: 14, height: 14 }} />
                                            Save Changes
                                        </>
                                    )}
                                </button>
                            ) : null}

                            <ThemeToggle />
                            <button
                                data-menu-button
                                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                                onMouseEnter={() => setMenuHovered(true)}
                                onMouseLeave={() => setMenuHovered(false)}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: 40,
                                    height: 40,
                                    borderRadius: 10,
                                    border: '1px solid var(--border)',
                                    background: menuHovered ? 'var(--surface-3)' : 'var(--surface)',
                                    cursor: 'pointer',
                                    transition: 'background 200ms ease-out, border-color 200ms ease-out',
                                    boxShadow: 'var(--shadow-sm)'
                                }}
                            >
                                <Menu style={{ width: 18, height: 18, color: 'var(--text)' }} />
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
                            inset: 0,
                            background: 'rgba(15, 23, 42, 0.40)',
                            zIndex: 30,
                            animation: 'fadeIn 200ms ease-out'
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
                        transition: 'transform 220ms ease-out',
                        display: 'flex',
                        flexDirection: 'column'
                    }}
                >
                    {/* Sidebar Header */}
                    <div
                        style={{
                            padding: '20px 20px 16px',
                            borderBottom: '1px solid var(--border)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between'
                        }}
                    >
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
                                transition: 'background 200ms ease-out, border-color 200ms ease-out'
                            }}
                        >
                            <X style={{ width: 16, height: 16, color: 'var(--text-muted)' }} />
                        </button>
                    </div>

                    {/* Sidebar Navigation */}
                    <div
                        style={{
                            flex: 1,
                            padding: '12px 8px'
                        }}
                    >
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
                    <div
                        style={{
                            borderTop: '1px solid var(--border)',
                            padding: '12px 12px 18px'
                        }}
                    >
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
                                transition: 'background 200ms ease-out'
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
                            animation: 'fadeIn 200ms ease-out'
                        }}
                    >
                        <div
                            style={{
                                maxWidth: 360,
                                padding: '10px 12px',
                                borderRadius: 12,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                boxShadow: 'var(--shadow-lg)',
                                background: message.type === 'success' ? 'var(--success-soft)' : 'var(--surface-2)',
                                color: message.type === 'success' ? 'var(--success-text)' : 'var(--danger-text)',
                                border: `1px solid ${
                                    message.type === 'success' ? 'var(--success-border)' : 'var(--danger-border)'
                                }`
                            }}
                        >
                            {message.type === 'success' ? (
                                <CheckCircle style={{ width: 16, height: 16, flexShrink: 0 }} />
                            ) : (
                                <X style={{ width: 16, height: 16, flexShrink: 0 }} />
                            )}
                            <span
                                style={{
                                    fontWeight: 500,
                                    fontSize: 13,
                                    lineHeight: 1.4
                                }}
                            >
                                {message.text}
                            </span>
                            <button
                                onClick={() => setMessage(null)}
                                style={{
                                    marginLeft: 'auto',
                                    background: 'transparent',
                                    border: 'none',
                                    borderRadius: 999,
                                    padding: 4,
                                    cursor: 'pointer'
                                }}
                            >
                                <X style={{ width: 12, height: 12 }} />
                            </button>
                        </div>
                    </div>
                )}

                {/* Content */}
                <div
                    className="org-content"
                    style={{
                        margin: '0 auto',
                        padding: '24px 32px 40px'
                    }}
                >
                    {/* Summary row: company identity + credits */}
                    <div
                        className="org-bento-grid"
                        style={{ alignItems: 'stretch' }}
                    >
                        {/* Org snapshot */}
                        <div
                            className="org-bento-company"
                            style={{
                                background: 'var(--surface)',
                                borderRadius: 10,
                                padding: 24,
                                border: '1px solid var(--border)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 20,
                                minWidth: 0
                            }}
                        >
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 16,
                                    minWidth: 0
                                }}
                            >
                                <div
                                    style={{
                                        width: 56,
                                        height: 56,
                                        borderRadius: 12,
                                        background: 'var(--surface-3)',
                                        border: '1px solid var(--border)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        overflow: 'hidden',
                                        flexShrink: 0
                                    }}
                                >
                                    {data.logoUrl ? (
                                        <img
                                            src={getStorageUrl(data.logoUrl)}
                                            alt="Logo"
                                            style={{
                                                width: '100%',
                                                height: '100%',
                                                objectFit: 'cover'
                                            }}
                                        />
                                    ) : (
                                        <Building2 style={{ width: 26, height: 26, color: 'var(--text-subtle)' }} />
                                    )}
                                </div>
                                <div style={{ minWidth: 0 }}>
                                    <p
                                        style={{
                                            fontSize: 13,
                                            fontWeight: 500,
                                            color: 'var(--text-muted)',
                                            margin: 0
                                        }}
                                    >
                                        Company
                                    </p>
                                    <h2
                                        style={{
                                            margin: '2px 0 0',
                                            fontSize: 22,
                                            fontWeight: 600,
                                            letterSpacing: '-0.015em',
                                            lineHeight: 1.25,
                                            color: 'var(--text)',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap'
                                        }}
                                    >
                                        {data.companyName || 'Organization'}
                                    </h2>
                                </div>
                            </div>
                            <div
                                className="org-facts"
                                style={{
                                    marginTop: 'auto',
                                    paddingTop: 16,
                                    borderTop: '1px solid var(--border)'
                                }}
                            >
                                {[
                                    { label: 'Industry', value: data.industry },
                                    { label: 'Company size', value: data.companySize },
                                    { label: 'Founded', value: data.foundedYear }
                                ].map((fact) => (
                                    <div key={fact.label} style={{ minWidth: 0 }}>
                                        <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>{fact.label}</p>
                                        <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', margin: '4px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {fact.value || 'Not set'}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Credits summary */}
                        <div
                            className="org-bento-credits"
                            style={{
                                background: 'var(--surface)',
                                borderRadius: 10,
                                padding: 24,
                                border: '1px solid var(--border)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 20,
                                minWidth: 0
                            }}
                        >
                            <div>
                                <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)', margin: 0 }}>Credits</p>
                                <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '2px 0 0' }}>Available credits</p>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                                <div>
                                    <p style={{ fontSize: 36, fontWeight: 600, lineHeight: 1, margin: 0, color: 'var(--text)', fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.03em' }}>
                                        {credits}
                                    </p>
                                    <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '8px 0 0' }}>Job credits</p>
                                </div>
                                <div style={{ borderLeft: '1px solid var(--border)', paddingLeft: 16 }}>
                                    <p style={{ fontSize: 36, fontWeight: 600, lineHeight: 1, margin: 0, color: 'var(--text)', fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.03em' }}>
                                        {aiInterviewCredits}
                                    </p>
                                    <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '8px 0 0' }}>AI Interview Credits</p>
                                </div>
                            </div>
                            {isOwner && (
                                <button
                                    onClick={() => setShowBuyCreditsModal(true)}
                                    className="org-btn org-btn-secondary"
                                    style={{ marginTop: 'auto', width: '100%' }}
                                >
                                    <CreditCard style={{ width: 16, height: 16 }} />
                                    Buy Credits
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Integrations */}
                    <section
                        className="org-section"
                        style={{
                            background: 'var(--surface)',
                            borderRadius: 10,
                            border: '1px solid var(--border)',
                            marginBottom: 16,
                            overflow: 'hidden'
                        }}
                    >
                        <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--border)' }}>
                            <h2 style={{ fontSize: 16, fontWeight: 600, letterSpacing: '-0.01em', color: 'var(--text)', margin: 0 }}>
                                Integrations
                            </h2>
                            <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '3px 0 0' }}>Connect tools PRISM can post jobs to</p>
                        </div>
                        <div className="org-integration-row">
                            <span style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--surface-3)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                                <Linkedin
                                    style={{
                                        width: 18,
                                        height: 18,
                                        color: 'var(--text)'
                                    }}
                                />
                            </span>
                            <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                                <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>LinkedIn</span>
                                <span style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>Share new jobs on your company page</span>
                            </span>
                            <span className="org-integration-actions" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                <span
                                    className="org-pill"
                                    style={{
                                        background:
                                            linkedInConnected === true
                                                ? 'var(--success-soft)'
                                                : 'var(--surface-3)',
                                        color:
                                            linkedInConnected === true
                                                ? 'var(--success-text)'
                                                : 'var(--text-2)',
                                        borderColor:
                                            linkedInConnected === true
                                                ? 'var(--success-border)'
                                                : 'var(--border)'
                                    }}
                                >
                                    <span style={{ width: 6, height: 6, borderRadius: 999, background: 'currentColor', opacity: linkedInConnected === true ? 1 : 0.5 }} />
                                    {linkedInConnected === true
                                        ? 'Connected'
                                        : linkedInConnected === false
                                        ? 'Not connected'
                                        : 'Checking…'}
                                </span>
                                {isOwner && linkedInConnected === false && (
                                    <button
                                        type="button"
                                        disabled={linkedInConnecting}
                                            onClick={async () => {
                                                setLinkedInConnecting(true);
                                                try {
                                                    const res = await authenticatedFetch(
                                                        API_ENDPOINTS.LINKEDIN_CONNECT,
                                                        { method: 'GET' },
                                                        navigate
                                                    );
                                                    if (res?.ok) {
                                                        const data = await res.json();
                                                        if (data.authorization_url) {
                                                            window.location.href = data.authorization_url;
                                                        }
                                                    } else if (res) {
                                                        let detail = 'Could not start the LinkedIn connection.';
                                                        try {
                                                            const err = await res.json();
                                                            if (err?.detail) detail = typeof err.detail === 'string' ? err.detail : JSON.stringify(err.detail);
                                                        } catch (_e) { /* keep default text */ }
                                                        setMessage({ type: 'error', text: detail });
                                                    }
                                                } finally {
                                                    setLinkedInConnecting(false);
                                                }
                                            }}
                                        className="org-btn org-btn-secondary org-btn-sm"
                                        style={{
                                            cursor: linkedInConnecting ? 'not-allowed' : 'pointer'
                                        }}
                                    >
                                        {linkedInConnecting ? 'Connecting…' : 'Connect'}
                                    </button>
                                )}
                            </span>
                        </div>
                                {FEATURES.salesforce && (
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 8,
                                        padding: '14px 24px',
                                        borderTop: '1px solid var(--border)'
                                    }}
                                >
                                    <Cloud
                                        style={{
                                            width: 16,
                                            height: 16,
                                            color: 'var(--accent-text)'
                                        }}
                                    />
                                    <span
                                        style={{
                                            padding: '3px 8px',
                                            borderRadius: 999,
                                            background:
                                                salesforceConnected === true
                                                    ? 'var(--success-soft)'
                                                    : salesforceConnected === false
                                                    ? 'var(--surface-3)'
                                                    : 'var(--surface-2)',
                                            color:
                                                salesforceConnected === true
                                                    ? 'var(--success-text)'
                                                    : 'var(--text-2)',
                                            fontWeight: 500
                                        }}
                                    >
                                        {salesforceConnected === true
                                            ? 'Salesforce Connected'
                                            : 'Salesforce Not Connected'}
                                    </span>
                                </div>
                                )}
                    </section>

                    {/* Main cards */}
                    <SectionCard
                        title={isEditMode ? 'Company details' : 'Contact details'}
                        subtitle={isEditMode ? 'Shown to candidates on your job posts' : undefined}
                    >
                        {renderBasicInfo()}
                    </SectionCard>

                    <SectionCard title="About company" icon={FileText}>
                        {renderDescription()}
                    </SectionCard>

                    <SectionCard title="Social links" icon={Globe}>
                        {renderLinks()}
                    </SectionCard>


                    {/* Salesforce Connect - owner only, hidden unless FEATURES.salesforce. LinkedIn lives in the Integrations card above. */}
                    {isOwner && FEATURES.salesforce && (
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                                gap: 16,
                                marginBottom: 16
                            }}
                        >
                            {FEATURES.salesforce && (
                            <div
                                style={{
                                    padding: '14px 16px',
                                    borderRadius: 10,
                                    border: '1px solid var(--border)',
                                    background: 'var(--surface)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 8
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <Cloud style={{ width: 18, height: 18, color: 'var(--accent-text)' }} />
                                    <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text)' }}>
                                        Salesforce Connect
                                    </span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                    <span
                                        style={{
                                            padding: '3px 10px',
                                            borderRadius: 999,
                                            fontSize: 11,
                                            fontWeight: 600,
                                            background:
                                                salesforceConnected === true
                                                    ? 'var(--success-soft)'
                                                    : salesforceConnected === false
                                                    ? 'var(--surface-3)'
                                                    : 'var(--surface-2)',
                                            color:
                                                salesforceConnected === true
                                                    ? 'var(--success-text)'
                                                    : 'var(--text-2)'
                                        }}
                                    >
                                        {salesforceConnected === true
                                            ? 'Connected'
                                            : salesforceConnected === false
                                            ? 'Not connected'
                                            : 'Checking…'}
                                    </span>
                                    {salesforceConnected === false && (
                                        <button
                                            type="button"
                                            disabled={salesforceConnecting}
                                            onClick={async () => {
                                                setSalesforceConnecting(true);
                                                try {
                                                    const res = await authenticatedFetch(
                                                        API_ENDPOINTS.SALESFORCE_CONNECT,
                                                        { method: 'GET' },
                                                        navigate
                                                    );
                                                    if (res?.ok) {
                                                        const data = await res.json();
                                                        if (data.authorization_url) {
                                                            window.location.href = data.authorization_url;
                                                        }
                                                    }
                                                } finally {
                                                    setSalesforceConnecting(false);
                                                }
                                            }}
                                            style={{
                                                padding: '6px 10px',
                                                borderRadius: 999,
                                                border: '1px solid var(--accent)',
                                                background: 'var(--accent-soft)',
                                                color: 'var(--accent-text)',
                                                fontSize: 11,
                                                fontWeight: 500,
                                                cursor: salesforceConnecting ? 'not-allowed' : 'pointer'
                                            }}
                                        >
                                            {salesforceConnecting ? 'Connecting…' : 'Connect'}
                                        </button>
                                    )}
                                </div>
                            </div>
                            )}
                        </div>
                    )}

                    <SectionCard
                        title={`Our employees (${data.employees.length})`}
                        subtitle={isEditMode ? 'Add people and attach resumes to parse' : undefined}
                        icon={Users}
                    >
                        {renderEmployees()}
                    </SectionCard>

                    {isOwner && (
                        <SectionCard title="Team members" subtitle="Invite colleagues to your hiring workspace" icon={Users}>
                            {renderTeamMembers()}
                        </SectionCard>
                    )}

                    {/* Payment Transaction History - Owner only */}
                    {isOwner && (
                        <SectionCard title="Transaction history" icon={CreditCard}>
                        <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '16px'
                        }}>
                            <span style={{ fontSize: '14px', color: 'var(--text-muted)' }}>
                                {paymentHistory.length} transaction{paymentHistory.length !== 1 ? 's' : ''}
                            </span>
                            <button
                                onClick={async () => {
                                    try {
                                        const res = await authenticatedFetch(
                                            API_ENDPOINTS.PAYMENT_HISTORY,
                                            { method: 'GET' },
                                            navigate
                                        );
                                        if (res?.ok) {
                                            const result = await res.json();
                                            setPaymentHistory(result.transactions || []);
                                            // Also refresh credits
                                            const creditsRes = await authenticatedFetch(
                                                API_ENDPOINTS.ORGANIZATION_CREDITS,
                                                { method: 'GET' },
                                                navigate
                                            );
                                            if (creditsRes?.ok) {
                                            const creditsResult = await creditsRes.json();
                                            setCredits(creditsResult.credits || 0);
                                            setAiInterviewCredits(creditsResult.ai_interview_credits || 0);
                                            }
                                        }
                                    } catch (err) {
                                        console.error('Failed to refresh payment history:', err);
                                    }
                                }}
                                className="org-btn org-btn-secondary org-btn-sm"
                            >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/>
                                </svg>
                                Refresh
                            </button>
                </div>
                                {paymentHistory.length === 0 ? (
                            <p style={{
                                color: 'var(--text-muted)',
                                fontSize: '14px',
                                textAlign: 'center',
                                padding: '24px 16px',
                                margin: 0,
                                border: '1px dashed var(--border-strong)',
                                borderRadius: '10px'
                            }}>
                                No transactions yet. Purchase credits to see your transaction history here.
                            </p>
                        ) : (
                            <div style={{
                                display: 'flex',
                                flexDirection: 'column',
                                border: '1px solid var(--border)',
                                borderRadius: 10,
                                overflow: 'hidden'
                            }}>
                                {paymentHistory.map((transaction, txIndex) => {
                                    const date = parseServerDate(transaction.created_at);
                                    const formattedDate = date.toLocaleDateString('en-US', {
                                        year: 'numeric',
                                        month: 'short',
                                        day: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit'
                                    });
                                    
                                    return (
                                        <div
                                            key={transaction.id}
                                            style={{
                                                padding: '14px 16px',
                                                background: 'var(--surface)',
                                                borderTop: txIndex === 0 ? 'none' : '1px solid var(--border)',
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                gap: 12,
                                                transition: 'background 0.15s ease'
                                            }}
                                            onMouseEnter={(e) => e.currentTarget.style.background = 'var(--surface-2)'}
                                            onMouseLeave={(e) => e.currentTarget.style.background = 'var(--surface)'}
                                        >
                                            <div style={{ flex: 1 }}>
                                                <div style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 10,
                                                    marginBottom: 4
                                                }}>
                                                    {transaction.status === 'completed' ? (
                                                        <CheckCircle style={{
                                                            width: 16,
                                                            height: 16,
                                                            color: 'var(--success-text)',
                                                            flexShrink: 0
                                                        }} />
                                                    ) : (
                                                        <div style={{
                                                            width: 16,
                                                            height: 16,
                                                            borderRadius: '50%',
                                                            background: transaction.status === 'created' ? 'var(--warning-text)' : 'var(--danger-text)',
                                                            flexShrink: 0,
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center'
                                                        }}>
                                                            <div style={{
                                                                width: 6,
                                                                height: 6,
                                                                borderRadius: '50%',
                                                                background: 'var(--surface)'
                                                            }} />
            </div>
                                                    )}
                                                    <div>
                                                        <div style={{
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            flexWrap: 'wrap',
                                                            gap: 8
                                                        }}>
                                                            <p style={{
                                                                fontSize: 14,
                                                                fontWeight: 600,
                                                                color: 'var(--text)',
                                                                margin: 0
                                                            }}>
                                                                {transaction.description || `Purchase ${transaction.num_credits} credit(s)`}
                                                            </p>
                                                            {(transaction.type === 'usage' || transaction.type === 'refund') && (
                                                                <span data-testid="tx-kind" className="org-pill" style={{ height: 22, background: transaction.type === 'refund' ? 'var(--success-soft)' : 'var(--surface-3)', color: transaction.type === 'refund' ? 'var(--success-text)' : 'var(--text-2)' }}>
                                                                    {transaction.type === 'refund' ? 'Credits returned' : 'Credits used'}
                                                                </span>
                                                            )}
                                                            <span className="org-pill" style={{
                                                                height: 22,
                                                                textTransform: 'capitalize',
                                                                background: transaction.status === 'completed' ? 'var(--success-soft)' :
                                                                           transaction.status === 'created' ? 'var(--warning-soft)' : 'var(--danger-soft)',
                                                                color: transaction.status === 'completed' ? 'var(--success-text)' :
                                                                       transaction.status === 'created' ? 'var(--warning-text)' : 'var(--danger-text)'
                                                            }}>
                                                                {transaction.status || 'unknown'}
                                                            </span>
                                                        </div>
                                                        <p style={{
                                                            fontSize: 13,
                                                            color: 'var(--text-muted)',
                                                            margin: '2px 0 0 0'
                                                        }}>
                                                            {formattedDate}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                            <div style={{
                                                textAlign: 'right',
                                                minWidth: 110
                                            }}>
                                                <p style={{
                                                    fontSize: 14,
                                                    fontWeight: 600,
                                                    color: 'var(--text)',
                                                    fontVariantNumeric: 'tabular-nums',
                                                    margin: '0 0 2px 0'
                                                }}>
                                                    {(transaction.type === 'usage' || transaction.type === 'refund')
                                                        ? (transaction.credit_type === 'ai_interview' ? 'AI interview credit' : 'Job credit')
                                                        : `${transaction.currency === 'INR' ? '₹' : '$'}${Number(transaction.amount || 0).toFixed(2)} ${transaction.currency}`}
                                                </p>
                                                <p style={{
                                                    fontSize: 13,
                                                    color: transaction.num_credits < 0 ? 'var(--danger-text)' : 'var(--accent-text)',
                                                    fontWeight: 600,
                                                    margin: 0
                                                }}>
                                                    {transaction.num_credits < 0 ? '−' : '+'}{Math.abs(transaction.num_credits)} credit{Math.abs(transaction.num_credits) !== 1 ? 's' : ''}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </SectionCard>
                    )}

                </div>
            </div>

            {/* Buy Credits Modal */}
            {showBuyCreditsModal && (
                <div className="org-scope" style={{
                    position: 'fixed',
                    inset: 0,
                    background: 'rgba(15, 17, 20, 0.48)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 50,
                    padding: '20px'
                }}
                onClick={() => {
                    if (!paymentLoading) {
                        setShowBuyCreditsModal(false);
                        setNumCreditsToBuy(1);
                        setPaymentError(null);
                    }
                }}
                >
                    <div style={{
                        background: 'var(--surface)',
                        padding: '24px',
                        borderRadius: '12px',
                        border: '1px solid var(--border)',
                        maxWidth: '440px',
                        width: '100%',
                        maxHeight: 'calc(100vh - 40px)',
                        overflowY: 'auto',
                        boxShadow: '0 16px 48px rgba(0, 0, 0, 0.18)'
                    }}
                    onClick={(e) => e.stopPropagation()}
                    >
                        <h2 style={{
                            fontSize: '18px',
                            fontWeight: 600,
                            letterSpacing: '-0.01em',
                            margin: '0 0 4px',
                            color: 'var(--text)'
                        }}>
                            Buy Credits
                        </h2>
                        <p style={{
                            fontSize: '13px',
                            color: 'var(--text-muted)',
                            margin: '0 0 20px'
                        }}>
                            Select which type of credits you want to buy.
                        </p>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 20 }}>
                            <button
                                type="button"
                                onClick={() => setSelectedCreditType('job')}
                                style={{
                                    minHeight: 56,
                                    padding: '10px 12px',
                                    borderRadius: 10,
                                    textAlign: 'left',
                                    lineHeight: 1.35,
                                    border: selectedCreditType === 'job' ? '1px solid var(--accent)' : '1px solid var(--border-strong)',
                                    boxShadow: selectedCreditType === 'job' ? 'var(--focus-ring)' : 'none',
                                    background: selectedCreditType === 'job' ? 'var(--accent-soft)' : 'var(--surface)',
                                    color: selectedCreditType === 'job' ? 'var(--text)' : 'var(--text-2)',
                                    fontSize: 13,
                                    fontWeight: 600,
                                    cursor: 'pointer'
                                }}
                            >
                                Job Post Credits (${creditPriceUsd}/credit)
                            </button>
                            <button
                                type="button"
                                onClick={() => setSelectedCreditType('ai')}
                                style={{
                                    minHeight: 56,
                                    padding: '10px 12px',
                                    borderRadius: 10,
                                    textAlign: 'left',
                                    lineHeight: 1.35,
                                    border: selectedCreditType === 'ai' ? '1px solid var(--accent)' : '1px solid var(--border-strong)',
                                    boxShadow: selectedCreditType === 'ai' ? 'var(--focus-ring)' : 'none',
                                    background: selectedCreditType === 'ai' ? 'var(--accent-soft)' : 'var(--surface)',
                                    color: selectedCreditType === 'ai' ? 'var(--text)' : 'var(--text-2)',
                                    fontSize: 13,
                                    fontWeight: 600,
                                    cursor: 'pointer'
                                }}
                            >
                                AI Interview Credits (${aiInterviewCreditPriceUsd}/credit)
                            </button>
                        </div>
                        
                        <label style={{
                            display: 'block',
                            fontSize: '13px',
                            fontWeight: 500,
                            color: 'var(--text-2)',
                            marginBottom: '6px'
                        }}>
                            Number of Credits:
                        </label>
                        <input
                            type="number"
                            min="1"
                            value={numCreditsToBuy}
                            onChange={(e) => {
                                const value = parseInt(e.target.value) || 1;
                                setNumCreditsToBuy(Math.max(1, value));
                            }}
                            style={{
                                width: '100%',
                                padding: '0 12px',
                                borderRadius: '10px',
                                border: '1px solid var(--border-strong)',
                                fontSize: '14px',
                                marginBottom: '12px'
                            }}
                            disabled={paymentLoading}
                        />
                        
                        <div style={{
                            padding: '12px 14px',
                            background: 'var(--surface-2)',
                            border: '1px solid var(--border)',
                            borderRadius: '10px',
                            marginBottom: '20px'
                        }}>
                            <p style={{
                                fontSize: '15px',
                                fontWeight: 600,
                                color: 'var(--text)',
                                fontVariantNumeric: 'tabular-nums',
                                margin: 0
                            }}>
                                {selectedCreditType === 'ai'
                                    ? `Total: $${(numCreditsToBuy * aiInterviewCreditPriceUsd).toFixed(2)}`
                                    : `Total: $${(numCreditsToBuy * creditPriceUsd).toFixed(2)}`}
                            </p>
                        </div>
                        
                        {paymentError && (
                            <div style={{
                                padding: '10px 12px',
                                background: 'var(--danger-soft)',
                                border: '1px solid var(--danger-border)',
                                borderRadius: '10px',
                                marginBottom: '16px',
                                color: 'var(--danger-text)',
                                fontSize: '14px'
                            }}>
                                {paymentError}
                            </div>
                        )}
                        <p style={{
                            fontSize: '13px',
                            fontWeight: 500,
                            color: 'var(--text-2)',
                            margin: '0 0 8px'
                        }}>
                            Choose payment method:
                        </p>
                        <div style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '10px'
                        }}>
                            <button
                                onClick={() => handleBuyCredits('paypal')}
                                disabled={paymentLoading}
                                className="org-btn org-btn-secondary"
                                style={{ width: '100%' }}
                            >
                                {paymentLoading ? 'Processing...' : 'Pay with PayPal'}
                            </button>
                            <button
                                onClick={() => handleBuyCredits('razorpay')}
                                disabled={paymentLoading}
                                className="org-btn org-btn-primary"
                                style={{ width: '100%' }}
                            >
                                {paymentLoading ? 'Processing...' : 'Pay with Razorpay (INR)'}
                            </button>
                        </div>
                        <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end' }}>
                            <button
                                onClick={() => {
                                    setShowBuyCreditsModal(false);
                                    setNumCreditsToBuy(1);
                                    setPaymentError(null);
                                }}
                                disabled={paymentLoading}
                                className="org-btn org-btn-secondary"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
