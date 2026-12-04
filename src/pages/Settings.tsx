import React, { useState, useEffect } from 'react';
import { Settings as SettingsIcon, ShieldCheck, CheckCircle2, Eye, EyeOff, Copy, Check, Bell, Lock, Key, AlertTriangle, RefreshCw, XCircle, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { UserPermissions } from '../types/auth';

interface SettingsProps {
  simulationMode: boolean;
  onSimulationToggle: (val: boolean) => void;
}

const PERMISSION_CONFIG: Array<{ key: keyof UserPermissions; label: string; desc: string }> = [
  { key: 'can_view_all', label: 'View 64-Ward GIS Telemetry', desc: 'Read access across all municipal GIS and telemetry layers' },
  { key: 'can_edit_settings', label: 'System Configuration & Parameters', desc: 'Edit system preferences, thresholds, and simulation parameters' },
  { key: 'can_retrain_models', label: 'Continuous Learning & Model Updates', desc: 'Ingest civic telemetry and execute automated continuous model updates' },
  { key: 'can_export_reports', label: 'Data & Telemetry Export', desc: 'Export civic telemetry and spatial datasets' },
  { key: 'can_trigger_shocks', label: 'Policy Stress Simulations', desc: 'Trigger municipal policy shocks and demand stress simulations' },
  { key: 'can_manage_users', label: 'Provision Officer Accounts', desc: 'Create verified municipal officer credentials in the secure directory' },
  { key: 'can_delete_users', label: 'Revoke Officer Accounts', desc: 'Revoke and remove officer access permissions securely' },
  { key: 'can_manage_roles', label: 'Role & Policy Management', desc: 'Create and modify role definitions and permission mappings' },
];

export const Settings: React.FC<SettingsProps> = ({ simulationMode, onSimulationToggle }) => {
  const { user, hasPermission } = useAuth();
  const isCommissioner = user?.roleId === 1 || user?.role?.toLowerCase().includes('commissioner');
  const [showToken, setShowToken] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);

  // Notification & Security preferences state from backend
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Notification toggles
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(true);
  const [pushNotifications, setPushNotifications] = useState(true);
  const [criticalAlerts, setCriticalAlerts] = useState(true);
  const [maintenanceReminders, setMaintenanceReminders] = useState(true);

  // Security preferences
  const [sessionTimeoutHours, setSessionTimeoutHours] = useState(8);
  const [maxLoginAttempts, setMaxLoginAttempts] = useState(5);
  const [apiKeyExpiryDays, setApiKeyExpiryDays] = useState(90);
  const [twoFactorAuth, setTwoFactorAuth] = useState(false);

  // Officer Account & RBAC Creation State
  const [newOfficerUsername, setNewOfficerUsername] = useState('');
  const [newOfficerEmail, setNewOfficerEmail] = useState('');
  const [newOfficerPassword, setNewOfficerPassword] = useState('');
  const [newOfficerRoleId, setNewOfficerRoleId] = useState<number>(1);
  const [officerActionLoading, setOfficerActionLoading] = useState(false);
  const [officerToast, setOfficerToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Officer Directory & Revocation State
  interface OfficerUser {
    user_id: string;
    username: string;
    email: string;
    role_id: number;
    role: string;
    created_at: string;
  }

  const [officerList, setOfficerList] = useState<OfficerUser[]>([]);
  const [loadingOfficers, setLoadingOfficers] = useState(false);
  const [revokingUserId, setRevokingUserId] = useState<string | null>(null);
  const [userToRevoke, setUserToRevoke] = useState<OfficerUser | null>(null);

  const fetchOfficerList = async () => {
    if (!hasPermission('can_delete_users') && !hasPermission('can_manage_users')) return;
    setLoadingOfficers(true);
    try {
      const res = await api.auth.getUsers();
      if (res?.users && Array.isArray(res.users)) {
        setOfficerList(res.users);
      }
    } catch (err) {
      console.warn('Could not load dynamic officer list:', err);
      setOfficerList(prev => prev.length > 0 ? prev : [
        { user_id: 'DEV-1', username: 'lead.architect', email: 'architect@mtmc.ap.gov.in', role_id: 3, role: 'Platform Developer', created_at: '2026-01-15 09:00' },
        { user_id: 'SUDF-1', username: 'commissioner.admin', email: 'commissioner@mtmc.ap.gov.in', role_id: 1, role: 'Municipal Commissioner', created_at: '2026-01-15 09:00' },
        { user_id: 'SUDF-2', username: 'utility.engineer', email: 'engineer@mtmc.ap.gov.in', role_id: 2, role: 'Executive Engineer', created_at: '2026-02-01 10:30' },
      ]);
    } finally {
      setLoadingOfficers(false);
    }
  };

  const [bearerToken, setBearerToken] = useState<string>(() => localStorage.getItem('mtmc_auth_token') || '');

  // Load existing settings from API on mount
  useEffect(() => {
    let isMounted = true;
    setBearerToken(localStorage.getItem('mtmc_auth_token') || '');

    const handleTokenRefreshed = (e: Event) => {
      const customEvent = e as CustomEvent<{ access_token?: string }>;
      if (customEvent.detail?.access_token && isMounted) {
        setBearerToken(customEvent.detail.access_token);
      }
    };
    window.addEventListener('mtmc:token_refreshed', handleTokenRefreshed);

    fetchOfficerList();
    api.getSettings('commissioner')
      .then(data => {
        if (!isMounted || !data) return;
        setEmailNotifications(data.email_notifications ?? true);
        setSmsAlerts(data.sms_alerts ?? true);
        setPushNotifications(data.push_notifications ?? true);
        setCriticalAlerts(data.critical_alerts ?? true);
        setMaintenanceReminders(data.maintenance_reminders ?? true);
        setSessionTimeoutHours(data.session_timeout_hours ?? 8);
        setMaxLoginAttempts(data.max_login_attempts ?? 5);
        setApiKeyExpiryDays(data.api_key_expiry_days ?? 90);
        setTwoFactorAuth(data.two_factor_auth ?? false);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to fetch user settings:', err);
        setLoading(false);
      });
    return () => { 
      isMounted = false; 
      window.removeEventListener('mtmc:token_refreshed', handleTokenRefreshed);
    };
  }, []);

  const handleCopyToken = () => {
    navigator.clipboard.writeText(bearerToken);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  };

  const handleSavePreferences = async () => {
    setSaving(true);
    setToast(null);
    try {
      const payload = {
        user_id: 'commissioner',
        email_notifications: emailNotifications,
        sms_alerts: smsAlerts,
        push_notifications: pushNotifications,
        critical_alerts: criticalAlerts,
        maintenance_reminders: maintenanceReminders,
        session_timeout_hours: sessionTimeoutHours,
        max_login_attempts: maxLoginAttempts,
        api_key_expiry_days: apiKeyExpiryDays,
        two_factor_auth: twoFactorAuth
      };
      await api.updateSettings('commissioner', payload);
      setToast({ type: 'success', message: 'System preferences and notification settings saved successfully to server.' });
      setTimeout(() => setToast(null), 4000);
    } catch (err: any) {
      console.error('Failed to update settings:', err);
      setToast({ type: 'error', message: err?.response?.data?.detail || 'Failed to save preferences to server.' });
      setTimeout(() => setToast(null), 4000);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateOfficerAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setOfficerToast(null);

    if (!newOfficerUsername || !newOfficerEmail || !newOfficerPassword) {
      setOfficerToast({ type: 'error', message: 'Please provide username, email, and password.' });
      return;
    }

    setOfficerActionLoading(true);
    try {
      const res = await api.auth.createAccount({
        username: newOfficerUsername.trim(),
        role_id: Number(newOfficerRoleId),
        email: newOfficerEmail.trim().toLowerCase(),
        password: newOfficerPassword
      });
      setOfficerToast({ type: 'success', message: res.message || 'Officer account created successfully.' });
      setNewOfficerUsername('');
      setNewOfficerEmail('');
      setNewOfficerPassword('');
      await fetchOfficerList();
      setTimeout(() => setOfficerToast(null), 4000);
    } catch (err: any) {
      console.error('Account creation error:', err);
      setOfficerToast({
        type: 'error',
        message: err?.response?.data?.detail || 'Account creation requires authorized administrative privileges.'
      });
    } finally {
      setOfficerActionLoading(false);
    }
  };

  const handleRevokeUser = async (targetUser: OfficerUser) => {
    if (targetUser.username === user?.name || targetUser.email === user?.email) {
      setOfficerToast({ type: 'error', message: 'You cannot revoke your own active account.' });
      return;
    }

    setRevokingUserId(targetUser.user_id);
    setOfficerToast(null);
    try {
      const res = await api.auth.deleteUsers([targetUser.user_id]);
      setOfficerToast({ type: 'success', message: res.message || `Access for ${targetUser.username} revoked successfully.` });
      setUserToRevoke(null);
      await fetchOfficerList();
      setTimeout(() => setOfficerToast(null), 4000);
    } catch (err: any) {
      console.error('Account deletion error:', err);
      setOfficerToast({
        type: 'error',
        message: err?.response?.data?.detail || 'Account revocation requires authorized administrative privileges.'
      });
    } finally {
      setRevokingUserId(null);
    }
  };

  return (
    <div className="space-y-4 max-w-full">
      {/* 1. Page Title Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 py-1">
        <div>
          <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 tracking-tight leading-tight flex items-center gap-2">
            <SettingsIcon size={22} className="text-sky-600 flex-shrink-0" />
            <span>System Settings &amp; Governance</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Configure role access permissions, API authentication tokens, and notification preferences
          </p>
        </div>

        <button
          onClick={handleSavePreferences}
          disabled={saving || loading || !hasPermission('can_edit_settings')}
          className="px-3.5 py-1.5 bg-sky-700 hover:bg-sky-800 text-white rounded-md text-xs font-bold transition-all cursor-pointer shadow-xs flex items-center gap-1.5 disabled:opacity-50"
          title={!hasPermission('can_edit_settings') ? "Read-Only: Requires 'can_edit_settings' permission" : "Save Preferences"}
        >
          {saving ? <RefreshCw size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
          <span>{saving ? 'Saving...' : hasPermission('can_edit_settings') ? 'Save Preferences' : 'Read-Only Mode'}</span>
        </button>
      </div>

      {toast && (
        <div className={`card-glow rounded-xl p-3 flex items-center gap-2 text-xs font-semibold ${
          toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {toast.type === 'success' ? <CheckCircle2 size={15} className="text-emerald-600 flex-shrink-0" /> : <AlertTriangle size={15} className="text-red-500 flex-shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* 2. Top Settings Grid: Access Control + UI & Simulation */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

        {/* Role Access Panel */}
        <div className="card-glow rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <div className="flex items-center gap-2">
              <ShieldCheck size={15} className="text-sky-600 flex-shrink-0" />
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">Role-Based Access Control (RBAC)</span>
            </div>
            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded text-[10px] font-extrabold uppercase flex items-center gap-1">
              <ShieldCheck size={11} /> Authenticated Session
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-400">Authenticated Role</label>
                  <p className="text-xs font-extrabold text-slate-900 mt-0.5">{user.role}</p>
                  <p className="text-[10.5px] text-slate-500 font-medium">{user.roleTitle}</p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Identity</span>
                  <span className="text-xs font-bold text-slate-800">{user.name}</span>
                </div>
              </div>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500">Active Access Permissions</span>
              <div className="space-y-1 mt-1.5 max-h-48 overflow-y-auto pr-1">
                {PERMISSION_CONFIG.map((p) => {
                  const isGranted = hasPermission(p.key);
                  return (
                    <div
                      key={p.key}
                      className={`flex items-center justify-between px-2.5 py-1.5 rounded-md border text-xs transition-colors ${
                        isGranted
                          ? 'bg-emerald-50/60 border-emerald-200/80 text-emerald-950'
                          : 'bg-slate-50/70 border-slate-200/70 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {isGranted ? (
                          <CheckCircle2 size={13} className="text-emerald-600 flex-shrink-0" />
                        ) : (
                          <Lock size={13} className="text-slate-400 flex-shrink-0" />
                        )}
                        <span className={`text-[11px] truncate ${isGranted ? 'font-bold text-slate-800' : 'font-medium text-slate-400'}`}>
                          {p.label}
                        </span>
                      </div>
                      <span className={`text-[9.5px] font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                        isGranted
                          ? 'bg-emerald-100/70 text-emerald-800 border border-emerald-300/60'
                          : 'bg-slate-200/70 text-slate-500 border border-slate-300/60'
                      }`}>
                        {isGranted ? 'Granted' : 'Restricted'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Simulation & UI Preferences Panel */}
        <div className="card-glow rounded-xl p-4 sm:p-5 space-y-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2 mb-3">
              <SettingsIcon size={15} className="text-sky-600 flex-shrink-0" />
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">Simulation &amp; UI Preferences</span>
            </div>

            <div className="space-y-3 text-xs">
              {/* Simulation Mode Toggle */}
              <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-200/80">
                <div>
                  <h4 className="font-bold text-slate-900">Simulated Forecast Mode</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">Toggle ML model scenario simulation on projections</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={simulationMode}
                    onChange={(e) => onSimulationToggle(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-sky-600"></div>
                </label>
              </div>

              {/* General UI params */}
              <div className="space-y-2.5">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Portal Language</label>
                  <select className="w-full bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-slate-800 font-semibold focus:border-sky-500 focus:outline-none transition-colors cursor-pointer">
                    <option>English (India)</option>
                    <option>Telugu (తెలుగు)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Measurement Standard</label>
                  <select className="w-full bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-slate-800 font-semibold focus:border-sky-500 focus:outline-none transition-colors cursor-pointer">
                    <option>Metric System (MLD, km, km²)</option>
                    <option>Imperial System (GPM, Miles, Acres)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-2 text-right">
            <button
              onClick={handleSavePreferences}
              disabled={saving}
              className="px-3.5 py-1.5 bg-sky-700 hover:bg-sky-800 text-white rounded-md text-xs font-bold transition-all cursor-pointer shadow-xs flex items-center gap-1.5 ml-auto"
            >
              {saving ? <RefreshCw size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
              <span>Save UI Preferences</span>
            </button>
          </div>
        </div>

      </div>

      {/* 3. Notification Preferences Panel */}
      <div className="card-glow rounded-xl p-4 sm:p-5 space-y-3 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2 mb-3">
            <Bell size={15} className="text-sky-600 flex-shrink-0" />
            <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">Notification Channels &amp; Digest Preferences</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {/* Email Notifications */}
            <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-lg border border-slate-200/80">
              <div>
                <h4 className="font-bold text-slate-900">Email Notifications</h4>
                <p className="text-[11px] text-slate-500">Receive daily executive summaries &amp; digest emails</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailNotifications}
                  onChange={(e) => setEmailNotifications(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-8 h-4.5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-sky-600"></div>
              </label>
            </div>

            {/* SMS Alerts */}
            <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-lg border border-slate-200/80">
              <div>
                <h4 className="font-bold text-slate-900">SMS Emergency Alerts</h4>
                <p className="text-[11px] text-slate-500">Receive SMS notifications for high-severity breaches</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={smsAlerts}
                  onChange={(e) => setSmsAlerts(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-8 h-4.5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-sky-600"></div>
              </label>
            </div>

            {/* Push Notifications */}
            <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-lg border border-slate-200/80">
              <div>
                <h4 className="font-bold text-slate-900">Browser Push Notifications</h4>
                <p className="text-[11px] text-slate-500">Desktop popups for live monitoring updates</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={pushNotifications}
                  onChange={(e) => setPushNotifications(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-8 h-4.5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-sky-600"></div>
              </label>
            </div>

            {/* Critical Alerts */}
            <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-lg border border-slate-200/80">
              <div>
                <h4 className="font-bold text-slate-900">Critical Deficit Warnings</h4>
                <p className="text-[11px] text-slate-500">Instant notifications for severe water supply shortfalls</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={criticalAlerts}
                  onChange={(e) => setCriticalAlerts(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-8 h-4.5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-sky-600"></div>
              </label>
            </div>
          </div>
        </div>

        <div className="pt-2 text-right">
          <button
            onClick={handleSavePreferences}
            disabled={saving}
            className="px-3.5 py-1.5 bg-sky-700 hover:bg-sky-800 text-white rounded-md text-xs font-bold transition-all cursor-pointer shadow-xs flex items-center gap-1.5 ml-auto"
          >
            {saving ? <RefreshCw size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
            <span>Save Channels</span>
          </button>
        </div>
      </div>

      {/* 4. Municipal Accounts & RBAC Governance (Strictly Developer / Lead Admin API) */}
      {!isCommissioner && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-indigo-50 text-indigo-700 rounded-lg border border-indigo-100">
                <ShieldCheck size={18} />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Municipal Officer Accounts &amp; RBAC Access Governance
                </h3>
                <p className="text-xs text-slate-500">
                  Manage MTMC officer credentials and role permissions in accordance with civic administration policies.
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-full text-[10px] font-extrabold uppercase tracking-wider">
              RBAC Protected
            </span>
          </div>

          {officerToast && (
            <div className={`p-3 rounded-lg text-xs font-semibold flex items-center justify-between border ${
              officerToast.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}>
              <span>{officerToast.message}</span>
              <button onClick={() => setOfficerToast(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Create Officer Account Form */}
            {hasPermission('can_manage_users') ? (
              <form onSubmit={handleCreateOfficerAccount} className="p-4 bg-slate-50/70 border border-slate-200 rounded-xl space-y-3 text-xs">
                <h4 className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
                  <Key size={14} className="text-sky-600" />
                  <span>Create New Officer Account</span>
                </h4>
                <p className="text-[11px] text-slate-500">
                  Creates a verified municipal officer account with encrypted credentials.
                </p>

                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Username</label>
                    <input
                      type="text"
                      value={newOfficerUsername}
                      onChange={(e) => setNewOfficerUsername(e.target.value)}
                      placeholder="e.g. suresh.planner"
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-medium focus:border-sky-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Official Email</label>
                    <input
                      type="email"
                      value={newOfficerEmail}
                      onChange={(e) => setNewOfficerEmail(e.target.value)}
                      placeholder="officer@mtmc.ap.gov.in"
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-medium focus:border-sky-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Municipal Role</label>
                      <select
                        value={newOfficerRoleId}
                        onChange={(e) => setNewOfficerRoleId(Number(e.target.value))}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-bold focus:border-sky-500 focus:outline-none cursor-pointer"
                      >
                        <option value={1}>Municipal Commissioner</option>
                        <option value={2}>Executive Engineer</option>
                        <option value={3}>Platform Developer</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Initial Password</label>
                      <input
                        type="password"
                        value={newOfficerPassword}
                        onChange={(e) => setNewOfficerPassword(e.target.value)}
                        placeholder="Min 8 chars, 1 digit, 1 special"
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-medium focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={officerActionLoading}
                  className="w-full py-2 bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white font-bold text-xs rounded-lg transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {officerActionLoading ? <RefreshCw size={12} className="animate-spin" /> : <CheckCircle2 size={13} />}
                  <span>{officerActionLoading ? 'Creating Account...' : 'Create Officer Account'}</span>
                </button>
              </form>
            ) : (
              <div className="p-6 bg-slate-50/70 border border-slate-200 rounded-xl space-y-2 text-xs flex flex-col justify-center items-center text-center">
                <div className="w-10 h-10 rounded-full bg-slate-200/80 flex items-center justify-center text-slate-500 mb-1">
                  <Lock size={18} />
                </div>
                <h4 className="font-bold text-slate-800 text-xs">Account Provisioning Restricted</h4>
                <p className="text-[11px] text-slate-500 max-w-xs leading-relaxed">
                  Your active role (<span className="font-bold text-slate-700">{user.role}</span>) is not authorized to create officer accounts. Access requires user management authorization in administrative security policies.
                </p>
              </div>
            )}

            {/* Revoke Officer Account Access - User Directory Table */}
            {hasPermission('can_delete_users') ? (
              <div className="p-4 bg-slate-50/70 border border-slate-200 rounded-xl space-y-3 text-xs flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between pb-1">
                    <h4 className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5 text-rose-700">
                      <AlertTriangle size={14} className="text-rose-600" />
                      <span>Revoke Officer Account Access</span>
                    </h4>
                    <span className="text-[10px] font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                      {officerList.length} Accounts
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Municipal officer accounts directory. Click revoke to remove credentials.
                  </p>

                  <div className="overflow-x-auto border border-slate-200 rounded-lg bg-white mt-1 max-h-[260px] overflow-y-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px] sticky top-0 z-10">
                        <tr>
                          <th className="py-2 px-2.5 w-12 text-center">S.No</th>
                          <th className="py-2 px-2.5">Username</th>
                          <th className="py-2 px-2.5">Email</th>
                          <th className="py-2 px-2.5">Created At</th>
                          <th className="py-2 px-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-800 text-[11px]">
                        {loadingOfficers ? (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-slate-400">
                              <RefreshCw size={14} className="animate-spin inline-block mr-1 text-sky-600" />
                              <span>Loading officer directory...</span>
                            </td>
                          </tr>
                        ) : officerList.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-slate-400">
                              No officer accounts found.
                            </td>
                          </tr>
                        ) : (
                          officerList.map((u, idx) => {
                            const isSelf = u.username === user?.name || u.email === user?.email;
                            const isRevoking = revokingUserId === u.user_id;

                            return (
                              <tr key={u.user_id || idx} className="hover:bg-slate-50/80 transition-colors">
                                <td className="py-2 px-2.5 text-center font-bold text-slate-400">{idx + 1}</td>
                                <td className="py-2 px-2.5 font-bold text-slate-900">
                                  <div className="flex flex-col">
                                    <span>{u.username}</span>
                                    <span className="text-[9px] font-semibold text-sky-700">{u.role}</span>
                                  </div>
                                </td>
                                <td className="py-2 px-2.5 text-slate-600 font-medium">{u.email}</td>
                                <td className="py-2 px-2.5 text-slate-500 whitespace-nowrap">{u.created_at || 'N/A'}</td>
                                <td className="py-2 px-2.5 text-right">
                                  {isSelf ? (
                                    <span className="text-[9.5px] font-bold text-slate-400 px-2 py-0.5 bg-slate-100 rounded-md border border-slate-200">
                                      Current
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={officerActionLoading || revokingUserId !== null}
                                      onClick={() => setUserToRevoke(u)}
                                      className="px-2 py-1 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 hover:border-rose-600 rounded text-[10.5px] font-bold transition-all cursor-pointer inline-flex items-center gap-1 shadow-2xs disabled:opacity-50"
                                      title={`Revoke access for ${u.username}`}
                                    >
                                      {isRevoking ? (
                                        <RefreshCw size={10} className="animate-spin" />
                                      ) : (
                                        <Trash2 size={11} />
                                      )}
                                      <span>Revoke</span>
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="pt-1 flex items-center justify-between text-[10px] text-slate-400">
                  <span>Self-revocation and primary administrator deletion are blocked.</span>
                  <button
                    type="button"
                    onClick={fetchOfficerList}
                    disabled={loadingOfficers}
                    className="text-slate-500 hover:text-slate-700 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw size={10} className={loadingOfficers ? 'animate-spin' : ''} />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-6 bg-slate-50/70 border border-slate-200 rounded-xl space-y-2 text-xs flex flex-col justify-center items-center text-center">
                <div className="w-10 h-10 rounded-full bg-slate-200/80 flex items-center justify-center text-slate-500 mb-1">
                  <Lock size={18} />
                </div>
                <h4 className="font-bold text-slate-800 text-xs">Account Revocation Restricted</h4>
                <p className="text-[11px] text-slate-500 max-w-xs leading-relaxed">
                  Your active role (<span className="font-bold text-slate-700">{user.role}</span>) is not authorized to delete officer accounts. Access requires account revocation authorization in administrative security policies.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Modal for Revoking Access */}
      {userToRevoke && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-sm w-full p-5 space-y-4 animate-scaleUp">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex-shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Revoke Officer Account?
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Are you sure you want to permanently revoke credentials for <strong>{userToRevoke.username}</strong> ({userToRevoke.email})?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setUserToRevoke(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={revokingUserId !== null}
                onClick={() => handleRevokeUser(userToRevoke)}
                className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-all shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {revokingUserId ? <RefreshCw size={12} className="animate-spin" /> : <Trash2 size={12} />}
                <span>{revokingUserId ? 'Revoking...' : 'Confirm Revoke'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
