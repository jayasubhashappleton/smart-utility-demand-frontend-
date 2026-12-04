import React, { useState } from 'react';
import { MtmcLogo } from '../components/MtmcLogo';
import { ArrowRight, Menu, X, Shield, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface LandingPageProps {
  onGoToLogin?: () => void;
  onSignInClick?: () => void;
  onGoToDashboard: () => void;
  onInspectSystem?: (systemTab: string) => void;
  isAuthenticated?: boolean;
  userRole?: string;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onGoToLogin,
  onGoToDashboard,
  isAuthenticated: propIsAuthenticated,
  userRole = 'Commissioner Office'
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { user, isAuthenticated, loginWithEmail } = useAuth();

  const isUserAuthenticated = propIsAuthenticated || isAuthenticated;
  const displayName = user ? (user.name || 'Municipal Officer') : userRole;

  const handleActionClick = () => {
    if (isUserAuthenticated) {
      onGoToDashboard();
    } else if (onGoToLogin) {
      onGoToLogin();
    } else {
      setAuthModalOpen(true);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsSubmitting(true);

    try {
      const res = await loginWithEmail(email.trim(), password);
      if (res.error) {
        setAuthError(res.error.message || 'Authentication failed. Please verify credentials.');
      } else {
        setAuthModalOpen(false);
        onGoToDashboard();
      }
    } catch (err: any) {
      setAuthError(err.message || 'An error occurred during authentication.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans selection:bg-sky-500 selection:text-white flex flex-col relative overflow-hidden">
      {/* Background Dot Grid Matrix Pattern */}
      <div
        className="absolute inset-0 pointer-events-none z-0"
        style={{
          backgroundImage: `radial-gradient(rgba(148, 163, 184, 0.45) 1.2px, transparent 1.2px)`,
          backgroundSize: `26px 26px`,
          backgroundPosition: `0 0`,
        }}
      />

      {/* Top Navigation Bar */}
      <header className="relative z-50 h-20 px-6 sm:px-12 lg:px-16 flex items-center justify-between">
        {/* Left Branding */}
        <div className="flex items-center gap-3">
          <div className="flex-shrink-0 cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <MtmcLogo size={36} />
          </div>
          <div>
            <h1 className="text-[15px] font-black text-slate-900 tracking-tight leading-none">
              MTMC GeoUtilityAI
            </h1>
            <p className="text-[9.5px] uppercase font-bold text-slate-500 tracking-wider mt-0.5 leading-none">
              MANGALAGIRI–TADEPALLI MUNICIPAL CORPORATION
            </p>
          </div>
        </div>

        {/* Right Auth / Action Button */}
        <div className="hidden sm:flex items-center gap-3">
          {isUserAuthenticated ? (
            <div className="flex items-center gap-2.5">
              <button
                onClick={onGoToDashboard}
                className="bg-[#0b132b] hover:bg-slate-900 text-white font-bold px-4 py-2 rounded-lg text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
              >
                <span>Go to Command Center</span>
                <ArrowRight size={13} />
              </button>
              <div
                className="h-8 w-8 rounded-full bg-slate-900 text-white text-[11px] font-extrabold flex items-center justify-center border border-slate-700 shadow-2xs"
                title={`Logged in as ${displayName}`}
              >
                {displayName.substring(0, 2).toUpperCase()}
              </div>
            </div>
          ) : (
            <button
              onClick={handleActionClick}
              className="bg-[#0b132b] hover:bg-slate-900 text-white font-bold px-4 py-2 rounded-lg text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
            >
              <span>Sign In / Get Started</span>
              <ArrowRight size={13} />
            </button>
          )}
        </div>

        {/* Mobile Hamburger Toggle */}
        <button
          onClick={() => setMobileMenuOpen(prev => !prev)}
          className="sm:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          aria-label="Toggle menu"
        >
          {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="sm:hidden fixed inset-x-0 top-20 bg-white/95 backdrop-blur-lg border-b border-slate-200 z-40 p-4 space-y-3 shadow-xl">
          <div className="flex flex-col gap-2">
            {isUserAuthenticated ? (
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onGoToDashboard();
                }}
                className="w-full bg-[#0b132b] text-white font-bold py-2.5 rounded-lg text-xs flex items-center justify-center gap-1.5 shadow-xs"
              >
                <span>Go to Command Center</span>
                <ArrowRight size={13} />
              </button>
            ) : (
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleActionClick();
                }}
                className="w-full bg-[#0b132b] text-white font-bold py-2.5 rounded-lg text-xs flex items-center justify-center gap-1.5 shadow-xs"
              >
                <span>Sign In / Get Started</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Hero Center Content */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 lg:px-8 text-center relative z-10 py-12">
        <div className="max-w-4xl mx-auto flex flex-col items-center">
          {/* Main Title */}
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-slate-900 tracking-tight leading-tight mb-1">
            MTMC GeoUtilityAI
          </h1>
          <h2 className="text-4xl sm:text-5xl md:text-6xl font-black text-[#1d4ed8] tracking-tight leading-tight mb-6 sm:mb-8">
            AI–Enabled Geospatial Decision <br className="hidden sm:inline" />
            Support System
          </h2>

          {/* Subtitle / Paragraph */}
          <p className="max-w-2xl mx-auto text-xs sm:text-sm text-slate-600 leading-relaxed font-normal mb-8 sm:mb-10">
            Empowering MTMC with 64-ward spatial GIS intelligence, CPHEEO utility benchmarks, multi-model ML demand forecasting, and 7-stock system dynamics policy scenario planning.
          </p>

          {/* Centered CTA Button */}
          {isUserAuthenticated ? (
            <button
              onClick={onGoToDashboard}
              className="bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold px-6 py-2.5 rounded-lg text-xs sm:text-sm flex items-center gap-1.5 shadow-sm hover:shadow transition-all cursor-pointer transform hover:scale-102"
            >
              <span>Enter Command Center</span>
              <ArrowRight size={14} />
            </button>
          ) : (
            <button
              onClick={handleActionClick}
              className="bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold px-6 py-2.5 rounded-lg text-xs sm:text-sm flex items-center gap-1.5 shadow-sm hover:shadow transition-all cursor-pointer transform hover:scale-102"
            >
              <span>Get Started & Sign In</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </main>

      {/* Authentication Dialog Modal */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <MtmcLogo size={28} />
                <div>
                  <h3 className="text-sm font-bold tracking-tight">MTMC Officer Authentication</h3>
                  <p className="text-[10px] text-sky-400 font-medium">GeoUtilityAI Backend Identity</p>
                </div>
              </div>
              <button
                onClick={() => setAuthModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              {authError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs font-medium">
                  {authError}
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleAuthSubmit} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Official Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="officer@mtmc.ap.gov.in"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold py-2.5 rounded-lg text-xs transition-all cursor-pointer shadow-xs mt-2 disabled:opacity-60"
                >
                  {isSubmitting ? 'Authenticating...' : 'Sign In to GeoUtilityAI'}
                </button>
              </form>

              {/* RBAC Notice */}
              <div className="pt-2 border-t border-slate-100 text-center">
                <p className="text-[10px] text-slate-400">
                  Officer user management & provisioning is centrally governed by authorized Developers and Executive Engineers.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
