import { useState, useEffect, type CSSProperties } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Mail, Lock, User, Key, Loader2, Check, X, Building2, Eye, EyeOff } from "lucide-react";
import { API_ENDPOINTS } from "../config/api";
import { BrandMark } from "./BrandMark";
import { ThemeToggle } from "./ThemeToggle";

type AuthState = "signin" | "signup" | "otp" | "forgot" | "reset";

interface PasswordValidation {
    minLength: boolean;
    hasUpperCase: boolean;
    hasLowerCase: boolean;
    hasNumber: boolean;
    hasSpecialChar: boolean;
}

const labelStyle: CSSProperties = {
    display: "block",
    fontSize: "14px",
    fontWeight: 500,
    color: "var(--text)",
    marginBottom: "6px"
};

const iconWrap: CSSProperties = {
    position: "absolute",
    top: "50%",
    left: "12px",
    transform: "translateY(-50%)",
    pointerEvents: "none",
    display: "flex"
};

const iconStyle: CSSProperties = { height: "16px", width: "16px", color: "var(--text-subtle)" };

const inputStyle: CSSProperties = {
    width: "100%",
    paddingLeft: "38px",
    paddingRight: "12px",
    height: "40px",
    fontSize: "14px",
    color: "var(--text)",
    background: "var(--surface)",
    border: "1px solid var(--border-strong)",
    borderRadius: "10px",
    outline: "none",
    transition: "border-color 150ms ease, box-shadow 150ms ease",
    boxSizing: "border-box"
};

const eyeBtn: CSSProperties = {
    position: "absolute",
    top: "50%",
    right: "6px",
    transform: "translateY(-50%)",
    width: "30px",
    height: "30px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "none",
    border: "none",
    borderRadius: "7px",
    cursor: "pointer",
    color: "var(--text-subtle)"
};

const authCss = `
.auth-eye:hover { background: var(--surface-3); color: var(--text) !important; }
.auth-eye:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.auth-label-row { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.auth-small-link { font: inherit; font-size: 13px; font-weight: 500; color: var(--accent-text); background: none; border: none; padding: 0; cursor: pointer; margin-bottom: 6px; }
.auth-small-link:hover { text-decoration: underline; text-underline-offset: 3px; }
.auth-page { min-height: 100vh; display: grid; grid-template-columns: minmax(420px, 1fr) 1.15fr; background: var(--bg); }
.auth-aside { position: relative; overflow: hidden; background: #1c1f24; color: #ffffff; border-right: 1px solid var(--border); }
.auth-aside-grid { position: absolute; inset: 0; pointer-events: none;
  background-image: linear-gradient(rgba(255,255,255,.055) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.055) 1px, transparent 1px);
  background-size: 44px 44px; -webkit-mask-image: radial-gradient(ellipse 80% 60% at 30% 40%, #000, transparent 80%); mask-image: radial-gradient(ellipse 80% 60% at 30% 40%, #000, transparent 80%); }
.auth-aside-inner { position: relative; height: 100%; min-height: 100vh; display: flex; flex-direction: column; justify-content: space-between; padding: 40px 48px; }
.auth-aside-title { font-size: 32px; line-height: 1.15; font-weight: 600; letter-spacing: -0.025em; color: #ffffff; margin: 0 0 28px; max-width: 440px; }
.auth-aside-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
.auth-aside-list li { display: flex; align-items: center; gap: 12px; font-size: 15px; color: #c9ccd1; }
.auth-aside-list svg { width: 16px; height: 16px; color: #2bb3a3; flex-shrink: 0; }
.auth-main { display: flex; align-items: center; justify-content: center; padding: 72px 24px; }
.auth-col { width: 100%; max-width: 400px; }
.auth-brand { display: flex; align-items: center; gap: 12px; margin-bottom: 40px; }
.auth-title { font-size: 28px; line-height: 1.2; font-weight: 600; letter-spacing: -0.025em; color: var(--text); margin: 0 0 8px; }
.auth-sub { font-size: 15px; color: var(--text-muted); margin: 0 0 28px; }
.auth-link { font: inherit; font-weight: 600; color: var(--accent-text); background: none; border: none; padding: 0; cursor: pointer; }
.auth-link:hover { text-decoration: underline; text-underline-offset: 3px; }
.auth-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; margin-bottom: 24px; background: var(--surface-3); border: 1px solid var(--border); border-radius: 10px; }
.auth-seg button { height: 34px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; border: 1px solid transparent; border-radius: 7px; background: transparent; color: var(--text-muted); font-size: 14px; font-weight: 500; cursor: pointer; }
.auth-seg button svg { width: 15px; height: 15px; }
.auth-seg button:hover { color: var(--text); }
.auth-seg button.on { background: var(--surface); color: var(--text); border-color: var(--border); box-shadow: var(--shadow-xs); }
.auth-ghost { width: 100%; margin-top: 12px; height: 40px; font-size: 14px; color: var(--text-muted); background: none; border: none; border-radius: 10px; cursor: pointer; }
.auth-ghost:hover { background: var(--surface-3); color: var(--text); }
.auth-foot { margin: 28px 0 0; padding-top: 20px; border-top: 1px solid var(--border); font-size: 13px; line-height: 1.5; color: var(--text-muted); }
@media (max-width: 960px) {
  .auth-page { grid-template-columns: 1fr; }
  .auth-aside { display: none; }
  .auth-main { align-items: flex-start; padding: 72px 16px 48px; }
  .auth-brand { margin-bottom: 28px; }
}
@media (max-width: 480px) {
  .auth-title { font-size: 24px !important; }
  .auth-page input { font-size: 16px !important; }
}
`;

export function Auth() {
    const navigate = useNavigate();
    const location = useLocation();
    const redirectMessage = (location.state as { message?: string } | null)?.message;
    // /auth?mode=signup (e.g. "Get Started") opens the sign-up form directly
    const [authState, setAuthState] = useState<AuthState>(
        new URLSearchParams(location.search).get("mode") === "signup" ? "signup" : "signin"
    );
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [successMsg, setSuccessMsg] = useState("");

    const [userType, setUserType] = useState<"user" | "organization">("user");

    const [formData, setFormData] = useState({
        email: "",
        password: "",
        name: "",
        otp: "",
        confirmPassword: ""
    });
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    const [passwordValidation, setPasswordValidation] = useState<PasswordValidation>({
        minLength: false,
        hasUpperCase: false,
        hasLowerCase: false,
        hasNumber: false,
        hasSpecialChar: false
    });

    useEffect(() => {
        const token = localStorage.getItem("access_token");
        const user = localStorage.getItem("user");
        if (token && user) {
            const userData = JSON.parse(user);
            console.log("User logged in:", userData);
            // Redirect logged-in users to appropriate profile
            if (userData.user_type === "organization") {
                navigate("/organization-profile");
            } else {
                navigate((() => { try { const r = sessionStorage.getItem('post_login_redirect'); if (r && r.startsWith('/jobs/')) { sessionStorage.removeItem('post_login_redirect'); return r; } } catch (_e) { /* ignore */ } return "/user-profile"; })());
            }
        }
    }, [navigate]);

    const validatePassword = (password: string): PasswordValidation => {
        return {
            minLength: password.length >= 8,
            hasUpperCase: /[A-Z]/.test(password),
            hasLowerCase: /[a-z]/.test(password),
            hasNumber: /\d/.test(password),
            hasSpecialChar: /[@$!%*?&]/.test(password)
        };
    };

    const isPasswordValid = (validation: PasswordValidation): boolean => {
        return Object.values(validation).every(v => v === true);
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
        setError("");

        // Validate password in real-time (signup and setting a new password)
        if (name === "password" && (authState === "signup" || authState === "reset")) {
            const validation = validatePassword(value);
            setPasswordValidation(validation);
        }
    };

    const parseError = (data: any) => {
        if (typeof data.detail === "string") return data.detail;
        if (Array.isArray(data.detail)) {
            return data.detail.map((err: any) => err.msg).join(", ");
        }
        return "Something went wrong";
    };

    const handleSignup = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        // Validate password before submitting
        const validation = validatePassword(formData.password);
        if (!isPasswordValid(validation)) {
            setError("Please ensure your password meets all requirements");
            setLoading(false);
            return;
        }

        try {
            const res = await fetch(API_ENDPOINTS.AUTH.SIGNUP, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: formData.email,
                    password: formData.password,
                    name: formData.name,
                    user_type: userType
                })
            });

            // Check if response has content before parsing
            const text = await res.text();
            let data;
            
            if (text) {
                try {
                    data = JSON.parse(text);
                } catch (parseError) {
                    // If parsing fails, use the text as error message
                    throw new Error(text || "Invalid response from server");
                }
            } else {
                // Empty response
                if (!res.ok) {
                    throw new Error(`Server error: ${res.status} ${res.statusText}`);
                }
                data = {};
            }

            if (!res.ok) {
                throw new Error(parseError(data));
            }

            setAuthState("otp");
            setSuccessMsg(`OTP sent to ${formData.email}. Please verify.`);
            // Reset password validation when moving to OTP
            setPasswordValidation({
                minLength: false,
                hasUpperCase: false,
                hasLowerCase: false,
                hasNumber: false,
                hasSpecialChar: false
            });
        } catch (err: any) {
            setError(err.message || "An error occurred during signup");
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyOTP = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        try {
            const res = await fetch(API_ENDPOINTS.AUTH.VERIFY_OTP, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: formData.email,
                    password: formData.password,
                    name: formData.name,
                    user_type: userType,
                    otp: formData.otp
                })
            });

            // Check if response has content before parsing
            const text = await res.text();
            let data;
            
            if (text) {
                try {
                    data = JSON.parse(text);
                } catch (parseError) {
                    throw new Error(text || "Invalid response from server");
                }
            } else {
                if (!res.ok) {
                    throw new Error(`Server error: ${res.status} ${res.statusText}`);
                }
                data = {};
            }

            if (!res.ok) throw new Error(parseError(data));

            // Store tokens and user data
            localStorage.setItem("access_token", data.access_token);
            localStorage.setItem("refresh_token", data.refresh_token);
            localStorage.setItem("user", JSON.stringify(data.user));

            console.log("OTP verified, user:", data.user);

            // Show success message
            setSuccessMsg("Account created successfully! Redirecting...");
            setError("");

            // Redirect based on user type after a short delay
            setTimeout(() => {
                if (data.user.user_type === "organization") {
                    navigate("/organization-profile");
                } else {
                    navigate((() => { try { const r = sessionStorage.getItem('post_login_redirect'); if (r && r.startsWith('/jobs/')) { sessionStorage.removeItem('post_login_redirect'); return r; } } catch (_e) { /* ignore */ } return "/user-profile"; })());
                }
            }, 1500);
        } catch (err: any) {
            setError(err.message || "An error occurred during OTP verification");
            setSuccessMsg("");
        } finally {
            setLoading(false);
        }
    };

    const handleSignin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        try {
            const res = await fetch(API_ENDPOINTS.AUTH.LOGIN, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: formData.email,
                    password: formData.password,
                    user_type: userType
                })
            });

            // Check if response has content before parsing
            const text = await res.text();
            let data;
            
            if (text) {
                try {
                    data = JSON.parse(text);
                } catch (parseError) {
                    throw new Error(text || "Invalid response from server");
                }
            } else {
                if (!res.ok) {
                    throw new Error(`Server error: ${res.status} ${res.statusText}`);
                }
                data = {};
            }

            if (!res.ok) throw new Error(parseError(data));

            // Store tokens and user data
            localStorage.setItem("access_token", data.access_token);
            localStorage.setItem("refresh_token", data.refresh_token);
            localStorage.setItem("user", JSON.stringify(data.user));

            console.log("Signed in, user:", data.user);

            // Redirect based on user type
            if (data.user.user_type === "organization") {
                navigate("/organization-profile");
            } else {
                navigate((() => { try { const r = sessionStorage.getItem('post_login_redirect'); if (r && r.startsWith('/jobs/')) { sessionStorage.removeItem('post_login_redirect'); return r; } } catch (_e) { /* ignore */ } return "/user-profile"; })());
            }
        } catch (err: any) {
            setError(err.message || "An error occurred during sign in");
        } finally {
            setLoading(false);
        }
    };

    const goTo = (state: AuthState) => {
        setAuthState(state);
        setError("");
        setSuccessMsg("");
        setShowPassword(false);
        setShowConfirm(false);
        setPasswordValidation({ minLength: false, hasUpperCase: false, hasLowerCase: false, hasNumber: false, hasSpecialChar: false });
    };

    const readJson = async (res: Response) => {
        const text = await res.text();
        try { return text ? JSON.parse(text) : {}; } catch { throw new Error(text || "Invalid response from server"); }
    };

    const handleForgot = async (e?: React.FormEvent) => {
        e?.preventDefault();
        const email = formData.email.trim();
        if (!email) { setError("Enter the email address of your account"); return; }
        setLoading(true);
        setError("");
        try {
            const res = await fetch(API_ENDPOINTS.AUTH.FORGOT_PASSWORD, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email })
            });
            const data = await readJson(res);
            if (!res.ok) throw new Error(parseError(data));
            setFormData({ ...formData, email, otp: "", password: "", confirmPassword: "" });
            setAuthState("reset");
            setPasswordValidation({ minLength: false, hasUpperCase: false, hasLowerCase: false, hasNumber: false, hasSpecialChar: false });
            setSuccessMsg(`If an account exists for ${email}, a 6-digit code is on its way. It expires in 10 minutes.`);
        } catch (err: any) {
            setError(err.message || "Could not send the code. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const handleReset = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        if (!/^\d{6}$/.test(formData.otp.trim())) { setError("Enter the 6-digit code from the email"); return; }
        if (!isPasswordValid(validatePassword(formData.password))) { setError("Please make sure the new password meets all requirements"); return; }
        if (formData.password !== formData.confirmPassword) { setError("The two passwords do not match"); return; }
        setLoading(true);
        try {
            const res = await fetch(API_ENDPOINTS.AUTH.RESET_PASSWORD, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: formData.email.trim(), otp: formData.otp.trim(), new_password: formData.password })
            });
            const data = await readJson(res);
            if (!res.ok) throw new Error(parseError(data));
            setFormData({ ...formData, otp: "", password: "", confirmPassword: "" });
            goTo("signin");
            setSuccessMsg("Password changed. Sign in with your new password.");
        } catch (err: any) {
            setError(err.message || "Could not change the password. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const resetValidation = {
        minLength: false,
        hasUpperCase: false,
        hasLowerCase: false,
        hasNumber: false,
        hasSpecialChar: false
    };

    const requirementRows: [boolean, string][] = [
        [passwordValidation.minLength, "At least 8 characters"],
        [passwordValidation.hasUpperCase, "At least one uppercase letter (A-Z)"],
        [passwordValidation.hasLowerCase, "At least one lowercase letter (a-z)"],
        [passwordValidation.hasNumber, "At least one number (0-9)"],
        [passwordValidation.hasSpecialChar, "At least one special character (@$!%*?&)"],
    ];

    const needsStrongPassword = authState === "signup" || authState === "reset";
    const submitBlocked = (needsStrongPassword && formData.password && !isPasswordValid(passwordValidation)) || loading;
    const onSubmit = authState === "signin" ? handleSignin
        : authState === "signup" ? handleSignup
        : authState === "forgot" ? handleForgot
        : authState === "reset" ? handleReset
        : handleVerifyOTP;

    return (
        <div className="auth-page">
            <style>{authCss}</style>
            <div style={{ position: 'fixed', top: 16, right: 16, zIndex: 20 }}><ThemeToggle /></div>

            <aside className="auth-aside" aria-hidden="true">
                <div className="auth-aside-grid" />
                <div className="auth-aside-inner">
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <BrandMark size={32} radius={8} />
                        <span style={{ fontSize: 15, fontWeight: 600, color: "#ffffff" }}>PRISM</span>
                    </div>

                    <div>
                        <p className="auth-aside-title">Hire with clarity, from the first resume to the final offer.</p>
                        <ul className="auth-aside-list">
                            <li><Check />AI resume screening against your best people</li>
                            <li><Check />Voice interviews with structured scoring</li>
                            <li><Check />Scheduling, feedback and offers in one place</li>
                        </ul>
                    </div>

                    <p style={{ margin: 0, fontSize: 13, color: "#8d949e" }}>Precision Recruitment Intelligence & Selection Mechanism</p>
                </div>
            </aside>

            <main className="auth-main">
                <div className="auth-col">
                    {redirectMessage && (
                        <div style={{
                            marginBottom: "24px",
                            padding: "12px 14px",
                            borderRadius: "10px",
                            background: "var(--accent-soft)",
                            border: "1px solid var(--accent-border)",
                            color: "var(--accent-text)",
                            fontSize: "14px",
                            lineHeight: 1.5
                        }}>
                            {redirectMessage}
                        </div>
                    )}

                    <div className="auth-brand">
                        <BrandMark size={36} radius={9} />
                        <div>
                            <h2 style={{ fontSize: "16px", fontWeight: 600, color: "var(--text)", margin: 0, lineHeight: 1.2 }}>PRISM</h2>
                            <p style={{ fontSize: "13px", color: "var(--text-muted)", margin: 0, lineHeight: 1.3 }}>Authentication</p>
                        </div>
                    </div>

                    <h2 className="auth-title">
                        {authState === "signin" && "Sign in to your account"}
                        {authState === "signup" && "Create your account"}
                        {authState === "otp" && "Verify your email"}
                        {authState === "forgot" && "Reset your password"}
                        {authState === "reset" && "Set a new password"}
                    </h2>

                    <p className="auth-sub">
                        {authState === "signin" && (
                            <>
                                New here?{' '}
                                <button className="auth-link" onClick={() => {
                                    setAuthState("signup");
                                    setPasswordValidation(resetValidation);
                                }}>
                                    Create an account
                                </button>
                            </>
                        )}
                        {authState === "signup" && (
                            <>
                                Already have an account?{' '}
                                <button className="auth-link" onClick={() => {
                                    setAuthState("signin");
                                    setPasswordValidation(resetValidation);
                                }}>
                                    Sign in
                                </button>
                            </>
                        )}
                        {authState === "otp" && (
                            <span>We sent a code to {formData.email}</span>
                        )}
                        {authState === "forgot" && (
                            <>Enter the email address of your account and we will email you a 6-digit code.</>
                        )}
                        {authState === "reset" && (
                            <>Enter the code we sent to <b style={{ color: "var(--text)", fontWeight: 600 }}>{formData.email}</b> and choose a new password.</>
                        )}
                    </p>

                    {(authState === "signin" || authState === "signup") && (
                        <div className="auth-seg" role="group" aria-label="Account type">
                            <button
                                onClick={() => setUserType("user")}
                                aria-pressed={userType === "user"}
                                className={userType === "user" ? "on" : ""}
                            >
                                <User />
                                Candidate
                            </button>
                            <button
                                onClick={() => setUserType("organization")}
                                aria-pressed={userType === "organization"}
                                className={userType === "organization" ? "on" : ""}
                            >
                                <Building2 />
                                Organization
                            </button>
                        </div>
                    )}

                    {error && (
                        <div role="alert" style={{
                            marginBottom: "20px",
                            display: "flex",
                            gap: "10px",
                            alignItems: "flex-start",
                            background: "var(--danger-soft)",
                            border: "1px solid var(--danger-border)",
                            padding: "12px 14px",
                            borderRadius: "10px"
                        }}>
                            <svg style={{ height: "18px", width: "18px", color: "var(--danger-text)", flexShrink: 0, marginTop: 1 }} viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                            </svg>
                            <p style={{ fontSize: "14px", color: "var(--danger-text)", margin: 0, lineHeight: 1.5 }}>{error}</p>
                        </div>
                    )}

                    {successMsg && (
                        <div style={{
                            marginBottom: "20px",
                            background: "var(--success-soft)",
                            border: "1px solid var(--success-border)",
                            padding: "12px 14px",
                            borderRadius: "10px"
                        }}>
                            <p style={{ fontSize: "14px", color: "var(--success-text)", margin: 0, lineHeight: 1.5 }}>{successMsg}</p>
                        </div>
                    )}

                    <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>

                        {authState === "signup" && (
                            <div>
                                <label htmlFor="name" style={labelStyle}>
                                    Full name
                                </label>
                                <div style={{ position: "relative" }}>
                                    <div style={iconWrap}>
                                        <User style={iconStyle} />
                                    </div>
                                    <input
                                        id="name"
                                        name="name"
                                        type="text"
                                        required
                                        style={inputStyle}
                                        placeholder="John Doe"
                                        value={formData.name}
                                        onChange={handleInputChange}
                                        onFocus={(e) => {
                                            e.target.style.borderColor = "var(--accent)";
                                            e.target.style.boxShadow = "var(--focus-ring)";
                                        }}
                                        onBlur={(e) => {
                                            e.target.style.borderColor = "var(--border-strong)";
                                            e.target.style.boxShadow = "none";
                                        }}
                                    />
                                </div>
                            </div>
                        )}

                        {(authState === "signin" || authState === "signup" || authState === "forgot") && (
                                <div>
                                    <label htmlFor="email" style={labelStyle}>
                                        Email address
                                    </label>
                                    <div style={{ position: "relative" }}>
                                        <div style={iconWrap}>
                                            <Mail style={iconStyle} />
                                        </div>
                                        <input
                                            id="email"
                                            name="email"
                                            type="email"
                                            required
                                            style={inputStyle}
                                            placeholder="you@example.com"
                                            value={formData.email}
                                            onChange={handleInputChange}
                                            onFocus={(e) => {
                                                e.target.style.borderColor = "var(--accent)";
                                                e.target.style.boxShadow = "var(--focus-ring)";
                                            }}
                                            onBlur={(e) => {
                                                e.target.style.borderColor = "var(--border-strong)";
                                                e.target.style.boxShadow = "none";
                                            }}
                                        />
                                    </div>
                                </div>
                        )}

                        {authState === "reset" && (
                            <div>
                                <label htmlFor="reset-otp" style={labelStyle}>
                                    6-digit code from the email
                                </label>
                                <div style={{ position: "relative" }}>
                                    <div style={iconWrap}>
                                        <Key style={iconStyle} />
                                    </div>
                                    <input
                                        id="reset-otp"
                                        name="otp"
                                        type="text"
                                        inputMode="numeric"
                                        autoComplete="one-time-code"
                                        required
                                        maxLength={6}
                                        style={{ ...inputStyle, fontSize: "18px", letterSpacing: "0.25em", fontVariantNumeric: "tabular-nums" }}
                                        placeholder="123456"
                                        value={formData.otp}
                                        onChange={handleInputChange}
                                    />
                                </div>
                            </div>
                        )}

                        {(authState === "signin" || authState === "signup" || authState === "reset") && (
                            <>
                                <div>
                                    <div className="auth-label-row">
                                        <label htmlFor="password" style={labelStyle}>
                                            {authState === "reset" ? "New password" : "Password"}
                                        </label>
                                        {authState === "signin" && (
                                            <button type="button" className="auth-small-link" onClick={() => goTo("forgot")}>
                                                Forgot password?
                                            </button>
                                        )}
                                    </div>
                                    <div style={{ position: "relative" }}>
                                        <div style={iconWrap}>
                                            <Lock style={iconStyle} />
                                        </div>
                                        <input
                                            id="password"
                                            name="password"
                                            type={showPassword ? "text" : "password"}
                                            autoComplete={authState === "signin" ? "current-password" : "new-password"}
                                            required
                                            style={{
                                                ...inputStyle,
                                                paddingRight: "42px",
                                                border: formData.password && needsStrongPassword && !isPasswordValid(passwordValidation)
                                                    ? "1px solid var(--danger-border)"
                                                    : "1px solid var(--border-strong)",
                                            }}
                                            placeholder="••••••••"
                                            value={formData.password}
                                            onChange={handleInputChange}
                                            onFocus={(e) => {
                                                e.target.style.borderColor = "var(--accent)";
                                                e.target.style.boxShadow = "var(--focus-ring)";
                                            }}
                                            onBlur={(e) => {
                                                if (needsStrongPassword && !isPasswordValid(passwordValidation)) {
                                                    e.target.style.borderColor = "var(--danger-border)";
                                                } else {
                                                    e.target.style.borderColor = "var(--border-strong)";
                                                }
                                                e.target.style.boxShadow = "none";
                                            }}
                                        />
                                        <button
                                            type="button"
                                            className="auth-eye"
                                            style={eyeBtn}
                                            onClick={() => setShowPassword((v) => !v)}
                                            aria-label={showPassword ? "Hide password" : "Show password"}
                                            aria-pressed={showPassword}
                                            title={showPassword ? "Hide password" : "Show password"}
                                        >
                                            {showPassword ? <EyeOff style={{ width: 16, height: 16 }} /> : <Eye style={{ width: 16, height: 16 }} />}
                                        </button>
                                    </div>
                                    {needsStrongPassword && formData.password && (
                                        <div style={{
                                            marginTop: "10px",
                                            padding: "12px 14px",
                                            background: "var(--surface-2)",
                                            borderRadius: "10px",
                                            border: "1px solid var(--border)"
                                        }}>
                                            <p style={{ fontSize: "13px", fontWeight: 500, color: "var(--text-2)", margin: "0 0 8px 0" }}>
                                                Password requirements:
                                            </p>
                                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                                {requirementRows.map(([ok, text]) => (
                                                    <div key={text} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                                        {ok ? (
                                                            <Check style={{ height: "14px", width: "14px", color: "var(--success-text)", flexShrink: 0 }} />
                                                        ) : (
                                                            <X style={{ height: "14px", width: "14px", color: "var(--text-subtle)", flexShrink: 0 }} />
                                                        )}
                                                        <span style={{ fontSize: "13px", color: ok ? "var(--success-text)" : "var(--text-muted)" }}>
                                                            {text}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {authState === "reset" && (
                                    <div>
                                        <label htmlFor="confirmPassword" style={labelStyle}>
                                            Confirm new password
                                        </label>
                                        <div style={{ position: "relative" }}>
                                            <div style={iconWrap}>
                                                <Lock style={iconStyle} />
                                            </div>
                                            <input
                                                id="confirmPassword"
                                                name="confirmPassword"
                                                type={showConfirm ? "text" : "password"}
                                                autoComplete="new-password"
                                                required
                                                style={{
                                                    ...inputStyle,
                                                    paddingRight: "42px",
                                                    border: formData.confirmPassword && formData.confirmPassword !== formData.password
                                                        ? "1px solid var(--danger-border)"
                                                        : "1px solid var(--border-strong)",
                                                }}
                                                placeholder="••••••••"
                                                value={formData.confirmPassword}
                                                onChange={handleInputChange}
                                            />
                                            <button
                                                type="button"
                                                className="auth-eye"
                                                style={eyeBtn}
                                                onClick={() => setShowConfirm((v) => !v)}
                                                aria-label={showConfirm ? "Hide password" : "Show password"}
                                                aria-pressed={showConfirm}
                                                title={showConfirm ? "Hide password" : "Show password"}
                                            >
                                                {showConfirm ? <EyeOff style={{ width: 16, height: 16 }} /> : <Eye style={{ width: 16, height: 16 }} />}
                                            </button>
                                        </div>
                                        {formData.confirmPassword && formData.confirmPassword !== formData.password && (
                                            <p style={{ fontSize: "13px", color: "var(--danger-text)", margin: "6px 0 0" }}>The passwords do not match yet.</p>
                                        )}
                                    </div>
                                )}
                            </>
                        )}

                        {authState === "otp" && (
                            <div>
                                <label htmlFor="otp" style={labelStyle}>
                                    Enter 6-digit OTP
                                </label>
                                <div style={{ position: "relative" }}>
                                    <div style={iconWrap}>
                                        <Key style={iconStyle} />
                                    </div>
                                    <input
                                        id="otp"
                                        name="otp"
                                        type="text"
                                        required
                                        maxLength={6}
                                        style={{ ...inputStyle, fontSize: "18px", letterSpacing: "0.25em", fontVariantNumeric: "tabular-nums" }}
                                        placeholder="123456"
                                        value={formData.otp}
                                        onChange={handleInputChange}
                                        onFocus={(e) => {
                                            e.target.style.borderColor = "var(--accent)";
                                            e.target.style.boxShadow = "var(--focus-ring)";
                                        }}
                                        onBlur={(e) => {
                                            e.target.style.borderColor = "var(--border-strong)";
                                            e.target.style.boxShadow = "none";
                                        }}
                                    />
                                </div>
                                <p style={{ fontSize: "13px", color: "var(--text-muted)", margin: "8px 0 0 0", lineHeight: 1.5 }}>
                                    Please check your email {formData.email} for the code.
                                </p>
                            </div>
                        )}

                        <button
                            type="submit"
                            style={{
                                width: "100%",
                                height: "40px",
                                marginTop: "6px",
                                display: "flex",
                                justifyContent: "center",
                                alignItems: "center",
                                gap: "8px",
                                padding: "0 16px",
                                border: "none",
                                borderRadius: "10px",
                                fontSize: "14px",
                                fontWeight: 600,
                                color: submitBlocked && !loading ? "var(--text-muted)" : "var(--primary-contrast)",
                                background: submitBlocked && !loading ? "var(--surface-4)" : "var(--primary)",
                                cursor: submitBlocked ? "not-allowed" : "pointer",
                                opacity: loading ? 0.8 : 1,
                            }}
                            disabled={loading || (needsStrongPassword && !!formData.password && !isPasswordValid(passwordValidation))}
                            onMouseEnter={(e) => {
                                if (!submitBlocked) e.currentTarget.style.background = "var(--primary-hover)";
                            }}
                            onMouseLeave={(e) => {
                                if (!submitBlocked) e.currentTarget.style.background = "var(--primary)";
                            }}
                        >
                            {loading ? (
                                <Loader2 style={{ height: "18px", width: "18px" }} className="animate-spin" />
                            ) : (
                                <>
                                    {authState === "signin" && "Sign in"}
                                    {authState === "signup" && "Create account"}
                                    {authState === "otp" && "Verify & Continue"}
                                    {authState === "forgot" && "Send code"}
                                    {authState === "reset" && "Change password"}
                                </>
                            )}
                        </button>
                    </form>

                    {authState === "reset" && (
                        <button type="button" onClick={() => handleForgot()} className="auth-ghost" disabled={loading}>
                            Didn't get the code? Send a new one
                        </button>
                    )}

                    {(authState === "forgot" || authState === "reset") && (
                        <button type="button" onClick={() => goTo("signin")} className="auth-ghost" style={{ marginTop: 4 }}>
                            Back to sign in
                        </button>
                    )}

                    {authState === "otp" && (
                        <button
                            onClick={() => {
                                setAuthState("signup");
                                setPasswordValidation(resetValidation);
                            }}
                            className="auth-ghost"
                        >
                            Change email or try again
                        </button>
                    )}

                    {(authState === "signin" || authState === "signup") && (
                        <p className="auth-foot">
                            {userType === "user"
                                ? "Candidates can browse jobs, apply and track every interview round."
                                : "Organizations post jobs, screen applicants and run interviews with PRISM."}
                        </p>
                    )}
                </div>
            </main>
        </div>
    );
}