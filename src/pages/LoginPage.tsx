import React, { useState, useEffect } from 'react';
import { MtmcLogo } from '../components/MtmcLogo';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  Lock,
  Mail,
  Shield,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Cpu,
  Layers,
  Activity,
  KeyRound,
  CheckCircle2,
  X,
  RefreshCw,
  ShieldCheck,
  Check
} from 'lucide-react';

interface LoginPageProps {
  onLoginSuccess: () => void;
  onBackToLanding: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess, onBackToLanding }) => {
  const { loginWithEmail } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // ── Forgot Password Flow States ──
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotStep, setForgotStep] = useState<'REQUEST_OTP' | 'VERIFY_RESET' | 'SUCCESS'>('REQUEST_OTP');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotSuccessMsg, setForgotSuccessMsg] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Countdown timer for OTP resend
  useEffect(() => {
    let timer: any;
    if (resendCooldown > 0) {
      timer = setInterval(() => {
        setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Handle ESC key to dismiss modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showForgotModal) {
        setShowForgotModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showForgotModal]);

  // Open Forgot Password Modal
  const openForgotPasswordModal = () => {
    setForgotEmail(email.trim());
    setForgotOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setForgotError(null);
    setForgotSuccessMsg(null);
    setForgotStep('REQUEST_OTP');
    setShowForgotModal(true);
  };

  // Close Forgot Password Modal
  const closeForgotPasswordModal = () => {
    setShowForgotModal(false);
    setForgotLoading(false);
    setForgotError(null);
  };

  // Step 1: Send OTP to Official Email
  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setForgotError('Please enter a valid official municipal email address.');
      return;
    }

    setForgotLoading(true);
    setForgotError(null);

    try {
      const res = await api.auth.requestPasswordResetOtp(cleanEmail);
      setForgotSuccessMsg(res.message || 'Verification code sent to your email.');
      setForgotStep('VERIFY_RESET');
      setResendCooldown(60); // 60s cooldown for resend
    } catch (err: any) {
      setForgotError(
        err.response?.data?.detail || err.message || 'Failed to dispatch verification code. Please retry.'
      );
    } finally {
      setForgotLoading(false);
    }
  };

  // Step 2: Confirm OTP & Set New Password
  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);

    const cleanOtp = forgotOtp.trim();
    if (cleanOtp.length !== 6) {
      setForgotError('Please enter the complete 6-digit verification code.');
      return;
    }

    if (newPassword.length < 8) {
      setForgotError('New password must be at least 8 characters long.');
      return;
    }

    if (!/[A-Z]/.test(newPassword)) {
      setForgotError('New password must contain at least one uppercase letter (A-Z).');
      return;
    }

    if (!/[a-z]/.test(newPassword)) {
      setForgotError('New password must contain at least one lowercase letter (a-z).');
      return;
    }

    if (!/\d/.test(newPassword)) {
      setForgotError('New password must contain at least one number (0-9).');
      return;
    }

    if (!/[!@#$%^&*(),.?":{}|<>\-_=+/\\\[\]`~]/.test(newPassword)) {
      setForgotError('New password must contain at least one special character (!@#$%^&* etc.).');
      return;
    }

    if (newPassword !== confirmPassword) {
      setForgotError('Passwords do not match. Please re-enter matching passwords.');
      return;
    }

    setForgotLoading(true);

    try {
      const res = await api.auth.confirmPasswordReset({
        email: forgotEmail.trim().toLowerCase(),
        otp: cleanOtp,
        new_password: newPassword
      });
      setForgotSuccessMsg(res.message || 'Password changed successfully.');
      setForgotStep('SUCCESS');
    } catch (err: any) {
      setForgotError(
        err.response?.data?.detail || err.message || 'Failed to reset password. Please check your verification code.'
      );
    } finally {
      setForgotLoading(false);
    }
  };

  // Step 3 Completion: Return to Login Screen with New Credentials
  const handleCompleteAndReturnToLogin = () => {
    setEmail(forgotEmail.trim());
    setPassword('');
    setShowForgotModal(false);
    setSuccessBanner('Password reset successfully! Please sign in with your new credentials.');
  };

  // Password requirements real-time validation checks
  const passChecks = {
    length: newPassword.length >= 8,
    upper: /[A-Z]/.test(newPassword),
    lower: /[a-z]/.test(newPassword),
    number: /\d/.test(newPassword),
    special: /[!@#$%^&*(),.?":{}|<>\-_=+/\\\[\]`~]/.test(newPassword),
    matches: newPassword.length > 0 && newPassword === confirmPassword,
  };

  const isFormValid =
    forgotOtp.trim().length === 6 &&
    passChecks.length &&
    passChecks.upper &&
    passChecks.lower &&
    passChecks.number &&
    passChecks.special &&
    passChecks.matches;

  // Standard Login Submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessBanner(null);
    setIsSubmitting(true);

    try {
      const res = await loginWithEmail(email.trim(), password);
      if (res.error) {
        setErrorMsg(res.error.message || 'Authentication failed. Please verify credentials.');
      } else {
        onLoginSuccess();
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'An unexpected authentication error occurred.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col justify-between relative overflow-hidden selection:bg-sky-500 selection:text-white">
      {/* Background Matrix & Subtle Gradient Matching Landing Page */}
      <div
        className="absolute inset-0 pointer-events-none z-0"
        style={{
          backgroundImage: `radial-gradient(rgba(148, 163, 184, 0.45) 1.2px, transparent 1.2px)`,
          backgroundSize: `26px 26px`,
          backgroundPosition: `0 0`,
        }}
      />
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-sky-200/40 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-blue-200/40 rounded-full blur-3xl pointer-events-none" />

      {/* Top Navbar */}
      <header className="relative z-10 h-16 sm:h-20 px-4 sm:px-8 border-b border-slate-200 bg-white/90 backdrop-blur-md flex items-center justify-between">
        <button
          onClick={onBackToLanding}
          className="flex items-center gap-2 text-slate-600 hover:text-slate-900 text-xs font-bold px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 transition-all cursor-pointer shadow-2xs"
        >
          <ArrowLeft size={14} />
          <span>Back to Civic Portal</span>
        </button>

        <div className="flex items-center gap-3">
          <MtmcLogo size={32} />
          <div className="text-right sm:text-left">
            <h1 className="text-xs sm:text-sm font-black tracking-tight text-slate-900 leading-none">
              MTMC GeoUtilityAI
            </h1>
            <p className="text-[9px] uppercase tracking-wider text-sky-700 font-extrabold mt-0.5 leading-none">
              Government of Andhra Pradesh
            </p>
          </div>
        </div>
      </header>

      {/* Center Authentication Container */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden animate-in fade-in duration-300">
          {/* Header Card */}
          <div className="p-6 border-b border-slate-100 bg-gradient-to-b from-slate-50 to-white">
            <div className="flex items-center justify-center mb-3">
              <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-100 text-sky-600 shadow-2xs">
                <Shield size={26} />
              </div>
            </div>
            <h2 className="text-center text-lg sm:text-xl font-black text-slate-900 tracking-tight">
              Municipal Officer Login
            </h2>
            <p className="text-center text-xs text-slate-500 mt-1">
              Sign in to access 64-ward GIS telemetry & utility decision models
            </p>
          </div>

          {/* Form Area */}
          <div className="p-6">
            {successBanner && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5">
                <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0 mt-0.5" />
                <span className="leading-snug font-medium">{successBanner}</span>
              </div>
            )}

            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
                <AlertCircle size={16} className="text-rose-600 flex-shrink-0 mt-0.5" />
                <span className="leading-snug font-medium">{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Official Email Address
                </label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="officer@mtmc.ap.gov.in"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-sky-600 focus:ring-1 focus:ring-sky-600 transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={openForgotPasswordModal}
                    className="text-[11px] font-bold text-sky-600 hover:text-sky-800 hover:underline transition-colors cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-sky-600 focus:ring-1 focus:ring-sky-600 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 py-2.5 px-4 bg-[#0b132b] hover:bg-slate-900 text-white font-bold text-xs rounded-xl transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Verifying Credentials...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Command Center</span>
                    <ArrowRight size={14} />
                  </>
                )}
              </button>
            </form>

            {/* RBAC Provisioning Notice */}
            <div className="mt-4 p-3 bg-slate-50 border border-slate-200/80 rounded-xl flex items-start gap-2.5 text-slate-600">
              <KeyRound size={15} className="text-sky-600 flex-shrink-0 mt-0.5" />
              <p className="text-[11px] leading-relaxed text-slate-500">
                <span className="font-bold text-slate-700">Self-Service Recovery:</span> Lost credentials can be reset using your verified official email address via the self-service OTP recovery option above.
              </p>
            </div>
          </div>

          {/* Footer Info */}
          <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Encrypted Municipal Directory Authentication
            </span>
            <span className="font-semibold">64 Wards • MTMC MA&UD</span>
          </div>
        </div>
      </main>

      {/* Role Capabilities Reference Drawer */}
      <footer className="relative z-10 px-4 sm:px-8 py-4 border-t border-slate-200 bg-white/80 backdrop-blur-md">
        <div className="max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
          <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs flex items-start gap-2.5">
            <div className="p-1.5 rounded-lg bg-sky-50 text-sky-600 mt-0.5 border border-sky-100">
              <Layers size={14} />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-900 leading-tight">Commissioner</p>
              <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                Executive policy, CapEx approval, 64-ward GIS intelligence, and municipal briefings.
              </p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs flex items-start gap-2.5">
            <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 mt-0.5 border border-emerald-100">
              <Activity size={14} />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-900 leading-tight">Utility Engineer</p>
              <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                CPHEEO hydraulic water supply, sewerage gap metrics, and flood drainage.
              </p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs flex items-start gap-2.5">
            <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 mt-0.5 border border-indigo-100">
              <Cpu size={14} />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-900 leading-tight">Lead Developer</p>
              <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                Automated model updates, telemetry drift monitoring, and system administration.
              </p>
            </div>
          </div>
        </div>
      </footer>

      {/* ========================================================================= */}
      {/* ── FORGOT PASSWORD MODAL (Enterprise OTP Self-Service Flow) ── */}
      {/* ========================================================================= */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4.5 border-b border-slate-100 bg-gradient-to-r from-slate-50 via-white to-sky-50/30 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-sky-50 border border-sky-200 text-sky-600">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 leading-tight">
                    Self-Service Password Recovery
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Mangalagiri–Tadepalli Municipal Corporation Encrypted Directory
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeForgotPasswordModal}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto">
              {/* Progress Indicator */}
              <div className="flex items-center justify-between mb-5 px-2">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      forgotStep === 'REQUEST_OTP'
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'bg-emerald-500 text-white'
                    }`}
                  >
                    {forgotStep === 'REQUEST_OTP' ? '1' : <Check size={14} />}
                  </div>
                  <span
                    className={`text-xs font-bold ${
                      forgotStep === 'REQUEST_OTP' ? 'text-sky-700' : 'text-slate-600'
                    }`}
                  >
                    Request OTP
                  </span>
                </div>

                <div
                  className={`h-0.5 flex-1 mx-3 rounded-full transition-all ${
                    forgotStep !== 'REQUEST_OTP' ? 'bg-emerald-400' : 'bg-slate-200'
                  }`}
                />

                <div className="flex items-center gap-2">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      forgotStep === 'VERIFY_RESET'
                        ? 'bg-sky-600 text-white shadow-xs'
                        : forgotStep === 'SUCCESS'
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {forgotStep === 'SUCCESS' ? <Check size={14} /> : '2'}
                  </div>
                  <span
                    className={`text-xs font-bold ${
                      forgotStep === 'VERIFY_RESET'
                        ? 'text-sky-700'
                        : forgotStep === 'SUCCESS'
                        ? 'text-emerald-700'
                        : 'text-slate-400'
                    }`}
                  >
                    Verify & Reset
                  </span>
                </div>
              </div>

              {/* Error Alert Box */}
              {forgotError && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
                  <AlertCircle size={16} className="text-rose-600 flex-shrink-0 mt-0.5" />
                  <span className="leading-snug font-medium">{forgotError}</span>
                </div>
              )}

              {/* ── STEP 1: REQUEST OTP ── */}
              {forgotStep === 'REQUEST_OTP' && (
                <form onSubmit={handleRequestOtp} className="space-y-4">
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Enter your official MTMC municipal email address. If registered, an encrypted{' '}
                      <span className="font-bold text-slate-800">6-digit verification code</span> will be delivered to
                      your inbox immediately.
                    </p>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      Official Email Address
                    </label>
                    <div className="relative">
                      <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="email"
                        required
                        autoFocus
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="officer@mtmc.ap.gov.in"
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-sky-600 focus:ring-1 focus:ring-sky-600 transition-colors"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={closeForgotPasswordModal}
                      className="flex-1 py-2.5 px-4 border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs rounded-xl transition-all cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={forgotLoading || !forgotEmail.trim()}
                      className="flex-1 py-2.5 px-4 bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs rounded-xl transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {forgotLoading ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>Dispatching OTP...</span>
                        </>
                      ) : (
                        <>
                          <span>Send Verification Code</span>
                          <ArrowRight size={14} />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* ── STEP 2: VERIFY OTP & SET NEW PASSWORD ── */}
              {forgotStep === 'VERIFY_RESET' && (
                <form onSubmit={handleConfirmReset} className="space-y-4">
                  {/* Sent notification banner */}
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0 pr-2">
                      <Mail size={15} className="text-sky-600 flex-shrink-0" />
                      <span className="truncate">
                        Code sent to: <strong className="text-slate-900">{forgotEmail}</strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setForgotStep('REQUEST_OTP')}
                      className="text-[11px] font-bold text-sky-700 hover:text-sky-900 underline flex-shrink-0 cursor-pointer"
                    >
                      Change
                    </button>
                  </div>

                  {/* 6-Digit OTP Input */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                        6-Digit Verification Code
                      </label>
                      <button
                        type="button"
                        disabled={resendCooldown > 0 || forgotLoading}
                        onClick={() => handleRequestOtp()}
                        className="text-[11px] font-bold text-sky-600 hover:text-sky-800 disabled:text-slate-400 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <RefreshCw size={11} className={forgotLoading ? 'animate-spin' : ''} />
                        <span>{resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}</span>
                      </button>
                    </div>
                    <div className="relative">
                      <KeyRound size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        required
                        maxLength={6}
                        autoFocus
                        value={forgotOtp}
                        onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, ''))}
                        placeholder="123456"
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-center text-base tracking-[0.35em] font-mono font-bold text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-sky-600 focus:ring-1 focus:ring-sky-600 transition-colors"
                      />
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">
                      Verification codes expire after 10 minutes. Maximum 3 validation attempts allowed.
                    </p>
                  </div>

                  {/* New Password Input */}
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      New Strong Password
                    </label>
                    <div className="relative">
                      <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-sky-600 focus:ring-1 focus:ring-sky-600 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  {/* Confirm Password Input */}
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-sky-600 focus:ring-1 focus:ring-sky-600 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  {/* Password Strength Checklist */}
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Security Complexity Requirements
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      <div className={`flex items-center gap-1.5 ${passChecks.length ? 'text-emerald-700 font-bold' : 'text-slate-500'}`}>
                        <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] ${passChecks.length ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400'}`}>✓</div>
                        <span>8+ Characters</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${passChecks.upper ? 'text-emerald-700 font-bold' : 'text-slate-500'}`}>
                        <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] ${passChecks.upper ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400'}`}>✓</div>
                        <span>1+ Uppercase (A-Z)</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${passChecks.lower ? 'text-emerald-700 font-bold' : 'text-slate-500'}`}>
                        <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] ${passChecks.lower ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400'}`}>✓</div>
                        <span>1+ Lowercase (a-z)</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${passChecks.number ? 'text-emerald-700 font-bold' : 'text-slate-500'}`}>
                        <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] ${passChecks.number ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400'}`}>✓</div>
                        <span>1+ Number (0-9)</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${passChecks.special ? 'text-emerald-700 font-bold' : 'text-slate-500'}`}>
                        <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] ${passChecks.special ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400'}`}>✓</div>
                        <span>1+ Special Char (!@#$)</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${passChecks.matches ? 'text-emerald-700 font-bold' : 'text-slate-500'}`}>
                        <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] ${passChecks.matches ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400'}`}>✓</div>
                        <span>Passwords Match</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setForgotStep('REQUEST_OTP')}
                      className="py-2.5 px-4 border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs rounded-xl transition-all cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={forgotLoading || !isFormValid}
                      className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {forgotLoading ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>Verifying & Updating...</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck size={15} />
                          <span>Reset Password</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* ── STEP 3: SUCCESS CONFIRMATION ── */}
              {forgotStep === 'SUCCESS' && (
                <div className="text-center py-4 space-y-4">
                  <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 mx-auto flex items-center justify-center shadow-xs">
                    <CheckCircle2 size={32} />
                  </div>
                  <div>
                    <h4 className="text-base font-extrabold text-slate-900">Password Reset Completed</h4>
                    <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto leading-relaxed">
                      Your municipal officer account credentials have been updated successfully with 12-round bcrypt
                      encryption. You can now sign in immediately.
                    </p>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleCompleteAndReturnToLogin}
                      className="w-full py-2.5 px-4 bg-[#0b132b] hover:bg-slate-900 text-white font-bold text-xs rounded-xl transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Continue to Sign In</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

