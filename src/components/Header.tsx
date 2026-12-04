import React, { useState, useEffect, useRef } from 'react';
import { Bell, User, Landmark, Menu, Database, Settings, LogOut, ChevronDown, Shield, MapPin, Cpu, Lock } from 'lucide-react';
import { DataPipelineIcon, ModelIntelIcon, OfficerAvatar } from './icons/GeoIcons';
import { Alert } from '../types';
import { Municipality } from '../utils/wardFilters';
import { MtmcLogo } from './MtmcLogo';
import { useAuth } from '../context/AuthContext';

interface HeaderProps {
  alerts: Alert[];
  onNavigate: (tab: string) => void;
  onAlertClick?: (alert: Alert) => void;
  simulationMode: boolean;
  onMobileMenuToggle: () => void;
  selectedMunicipality: Municipality;
  onMunicipalitySelect: (muni: Municipality) => void;
  selectedYear?: number;
  availableYears?: number[];
  onYearSelect?: (year: number) => void;
  onSignOut?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  alerts, onNavigate, onAlertClick, simulationMode, onMobileMenuToggle,
  selectedMunicipality, onMunicipalitySelect, selectedYear = 2026,
  availableYears = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026],
  onYearSelect, onSignOut
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const { user, logout, hasPermission } = useAuth();

  const canAccessDataAndModelIntel = Boolean(
    hasPermission('can_manage_users') ||
    hasPermission('can_delete_users') ||
    hasPermission('can_manage_roles') ||
    hasPermission('can_delete_roles') ||
    user?.roleId === 2 ||
    user?.roleId === 3
  );

  const userName = user?.name || 'Municipal User';
  const userEmail = user?.email || 'user@mtmc.ap.gov.in';
  const avatarUrl = user?.avatarUrl;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSignOutClick = async () => {
    setShowProfileMenu(false);
    try {
      await logout();
    } catch (err) {
      console.warn('SignOut warning:', err);
    }
    if (onSignOut) {
      onSignOut();
    }
  };

  return (
    <header className="h-15 border-b border-slate-200 bg-white/95 backdrop-blur-md flex items-center justify-between px-4 sm:px-6 sticky top-0 z-50 text-slate-900 flex-shrink-0 select-none">

      {/* Left — Hamburger (mobile) + Brand */}
      <div className="flex items-center gap-3 min-w-0">
        {/* Mobile hamburger button */}
        <button
          onClick={onMobileMenuToggle}
          className="md:hidden p-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-all cursor-pointer flex-shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu size={18} />
        </button>

        {/* Brand Logo */}
        <div className="w-8 h-8 flex items-center justify-center flex-shrink-0">
          <MtmcLogo size={32} />
        </div>

        {/* Brand Text */}
        <div className="min-w-0">
          <h1 className="font-extrabold text-xs sm:text-sm tracking-tight text-slate-900 flex items-center gap-2 leading-tight">
            <span className="truncate">MTMC GeoUtilityAI</span>
          </h1>
          <p className="text-[10px] text-slate-500 uppercase tracking-wider font-bold hidden sm:block">
            Mangalagiri–Tadepalli Municipal Corporation
          </p>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">

        {/* Municipality Scope Dropdown Switcher */}
        <div className="relative inline-flex items-center">
          <MapPin size={14} className="absolute left-3 text-sky-600 pointer-events-none z-10" />
          <select
            value={selectedMunicipality}
            onChange={(e) => onMunicipalitySelect(e.target.value as Municipality)}
            className="bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl pl-8 pr-8 py-1.5 text-xs font-extrabold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500/20 cursor-pointer shadow-2xs appearance-none transition-all"
            aria-label="Select Municipality Zone"
          >
            <option value="none">All 64 Wards (Entire Corporation)</option>
            <option value="tadepalli">Tadepalli Zone (Wards 1–32)</option>
            <option value="mangalagiri">Mangalagiri Zone (Wards 33–64)</option>
          </select>
          <ChevronDown size={13} className="absolute right-2.5 text-slate-400 pointer-events-none z-10" />
        </div>

        {/* Notifications Icon Button */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(prev => !prev)}
            className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-all cursor-pointer relative"
            aria-label="View notifications"
          >
            <Bell size={16} />
            {alerts.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-600 text-white text-[9px] font-extrabold rounded-full flex items-center justify-center animate-pulse">
                {alerts.length}
              </span>
            )}
          </button>

          {/* Notifications Dropdown */}
          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-extrabold text-slate-900">Active Civic Alerts ({alerts.length})</span>
                <button
                  onClick={() => { setShowNotifications(false); onNavigate('alerts'); }}
                  className="text-[10px] text-sky-600 font-bold hover:underline cursor-pointer"
                >
                  View All Alerts
                </button>
              </div>

              <div className="max-h-60 overflow-y-auto space-y-1.5">
                {alerts.slice(0, 5).map(alert => (
                  <div
                    key={alert.id}
                    onClick={() => {
                      setShowNotifications(false);
                      if (onAlertClick) {
                        onAlertClick(alert);
                      } else {
                        onNavigate('infrastructure-gaps');
                      }
                    }}
                    className="p-2 bg-slate-50 hover:bg-sky-50/80 border border-slate-100 hover:border-sky-200 rounded-lg cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-slate-800">Ward {alert.ward_no} · {alert.type}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] ${alert.severity === 'CRITICAL' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
                        }`}>
                        {alert.severity}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-slate-500 mt-1 line-clamp-1">{alert.recommended_action}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Profile Dropdown (Commented out for streamlined deployment) */}
        {/*
        <div className="relative" ref={profileMenuRef}>
          <button
            onClick={() => setShowProfileMenu(prev => !prev)}
            className="flex items-center gap-2 p-1.5 sm:px-3 sm:py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-all cursor-pointer"
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt={userName} className="w-6 h-6 rounded-full object-cover border border-sky-400" />
            ) : (
              <OfficerAvatar size={26} className="border border-sky-400/80 rounded-full shadow-2xs" />
            )}
            <div className="hidden lg:block text-left">
              <p className="text-xs font-bold text-slate-900 leading-tight truncate max-w-[120px]">{userName}</p>
              <p className="text-[10px] text-sky-700 font-semibold uppercase truncate max-w-[120px]">{user?.role || 'MTMC Officer'}</p>
            </div>
            <ChevronDown size={13} className={`text-slate-400 transition-transform duration-200 hidden lg:block ${showProfileMenu ? 'rotate-180' : ''}`} />
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden text-slate-900 animate-in fade-in duration-150">
              {/* Header *\/}
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-100">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold text-slate-900 truncate">{userName}</p>
                  <span className="text-[9.5px] font-extrabold px-2 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200 uppercase">
                    {user?.role || 'Municipal Executive'}
                  </span>
                </div>
                <p className="text-[10.5px] text-slate-600 font-medium truncate mt-0.5">{user?.roleTitle || user?.role}</p>
                <p className="text-[10px] text-slate-400 font-medium truncate">{userEmail}</p>
              </div>

              {/* Profile Shortcut *\/}
              <div className="py-1 border-b border-slate-100">
                <button
                  onClick={() => {
                    onNavigate('profile');
                    setShowProfileMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                >
                  <User size={14} className="text-slate-500 flex-shrink-0" />
                  <span>Executive Profile</span>
                </button>
              </div>

              {/* SYSTEM & MLOPS SECTION - Strictly for Data Manager & Developer *\/}
              <div className="py-1.5">
                {canAccessDataAndModelIntel && (
                  <>
                    <div className="px-4 pt-1 pb-1">
                      <span className="text-[9.5px] font-extrabold text-slate-400 uppercase tracking-widest">
                        Data &amp; Predictive Engines
                      </span>
                    </div>

                    <button
                      onClick={() => {
                        onNavigate('data-manager');
                        setShowProfileMenu(false);
                      }}
                      className="w-full flex items-center justify-between px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <DataPipelineIcon size={16} className="text-sky-600 flex-shrink-0 group-hover:scale-110 transition-transform" />
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 leading-tight">Data Pipeline &amp; Retraining</p>
                          <p className="text-[10px] text-slate-400 leading-tight">Continuous retraining &amp; versions</p>
                        </div>
                      </div>
                    </button>

                    <button
                      onClick={() => {
                        onNavigate('model-intel');
                        setShowProfileMenu(false);
                      }}
                      className="w-full flex items-center justify-between px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ModelIntelIcon size={16} className="text-indigo-600 flex-shrink-0 group-hover:scale-110 transition-transform" />
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 leading-tight">Model Intel &amp; Drift</p>
                          <p className="text-[10px] text-slate-400 leading-tight">Model accuracy &amp; drift monitoring</p>
                        </div>
                      </div>
                    </button>
                  </>
                )}

                <button
                  onClick={() => {
                    onNavigate('settings');
                    setShowProfileMenu(false);
                  }}
                  className="w-full flex items-center justify-between px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Settings size={14} className="text-slate-600 flex-shrink-0 group-hover:rotate-45 transition-transform" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 leading-tight">System Settings</p>
                      <p className="text-[10px] text-slate-400 leading-tight">Security &amp; officer directory</p>
                    </div>
                  </div>
                </button>
              </div>

              {/* Divider *\/}
              <div className="border-t border-slate-100 my-0.5" />

              {/* Logout Option *\/}
              <div className="py-1">
                <button
                  onClick={handleSignOutClick}
                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer text-left"
                >
                  <LogOut size={14} className="text-red-500" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
        */}

      </div>
    </header>
  );
};
