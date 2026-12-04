import React from 'react';
import { 
  User, Shield, Mail, MapPin, Building, Settings, 
  Database, Cpu, SlidersHorizontal, LineChart
} from 'lucide-react';
import { OfficerAvatar } from '../components/icons/GeoIcons';
import { useAuth } from '../context/AuthContext';

interface ProfileProps {
  onNavigate: (tab: string) => void;
}

export const Profile: React.FC<ProfileProps> = ({ onNavigate }) => {
  const { user, hasPermission } = useAuth();

  const canAccessDataAndModelIntel = Boolean(
    hasPermission('can_manage_users') ||
    hasPermission('can_delete_users') ||
    hasPermission('can_manage_roles') ||
    hasPermission('can_delete_roles') ||
    user?.roleId === 2 ||
    user?.roleId === 3
  );

  const userName = user?.name || 'Municipal Officer';
  const userEmail = user?.email || 'officer@mtmc.ap.gov.in';
  const avatarUrl = user?.avatarUrl;
  const roleName = user?.role || 'Commissioner';

  return (
    <div className="space-y-4 max-w-4xl mx-auto font-sans">
      {/* Header Banner - Clean Executive Light Theme */}
      <div className="card-glow rounded-2xl p-5 sm:p-6 bg-white border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <img 
                src={avatarUrl} 
                alt={userName} 
                className="w-16 h-16 rounded-2xl border-2 border-sky-500 object-cover shadow-xs" 
              />
            ) : (
              <OfficerAvatar size={64} className="rounded-2xl border-2 border-sky-400 shadow-xs" />
            )}
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">{userName}</h2>
                <span className="px-2.5 py-0.5 text-[11px] bg-slate-100 text-black border border-slate-300 rounded-full font-black uppercase tracking-wider">
                  {roleName}
                </span>
              </div>
              <p className="text-xs text-sky-800 mt-1 font-bold flex items-center gap-1.5">
                <Building size={14} className="text-sky-600 flex-shrink-0" />
                <span>{user?.department || 'Mangalagiri–Tadepalli Municipal Corporation (MTMC)'}</span>
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 font-medium">
                <Shield size={13} className="text-slate-400 flex-shrink-0" />
                <span>{user?.roleTitle || 'Executive Spatial Decision Platform User'}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onNavigate('settings')}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition-all border border-slate-200 cursor-pointer shadow-2xs"
            >
              <Settings size={14} />
              <span>Account Settings</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Body: Profile Details & Management Shortcuts */}
      <div className="space-y-4">
        {/* Executive Profile Details Card */}
        <div className="card-glow rounded-2xl p-5 space-y-4 bg-white border border-slate-200">
          <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2 flex items-center gap-2">
            <User size={16} className="text-sky-600" />
            <span>Executive Profile Details</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl">
              <span className="text-slate-500 font-semibold uppercase tracking-wider text-[10px]">User Name</span>
              <p className="font-bold text-slate-900 mt-0.5 text-xs">{userName}</p>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl">
              <span className="text-slate-500 font-semibold uppercase tracking-wider text-[10px]">Designated Municipal Role</span>
              <p className="font-black text-black mt-0.5 flex items-center gap-1.5 text-xs">
                <Shield size={13} className="text-sky-600 flex-shrink-0" />
                <span className="text-black font-black uppercase tracking-wide">{roleName}</span>
              </p>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl">
              <span className="text-slate-500 font-semibold uppercase tracking-wider text-[10px]">Official Email</span>
              <p className="font-bold text-slate-900 mt-0.5 flex items-center gap-1.5 text-xs">
                <Mail size={13} className="text-sky-600 flex-shrink-0" />
                <span>{userEmail}</span>
              </p>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl">
              <span className="text-slate-500 font-semibold uppercase tracking-wider text-[10px]">Department</span>
              <p className="font-bold text-slate-900 mt-0.5 text-xs">{user?.department || 'Urban Civic Utilities & Town Planning'}</p>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl sm:col-span-2">
              <span className="text-slate-500 font-semibold uppercase tracking-wider text-[10px]">Administrative Jurisdiction</span>
              <p className="font-bold text-slate-900 mt-0.5 flex items-center gap-1.5 text-xs">
                <MapPin size={13} className="text-sky-600 flex-shrink-0" />
                <span>64 Wards (Tadepalli Zone: Wards 1–32 | Mangalagiri Zone: Wards 33–64)</span>
              </p>
            </div>
          </div>
        </div>

        {/* Management Shortcuts */}
        <div className="card-glow rounded-2xl p-5 space-y-4 bg-white border border-slate-200">
          <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2">
            Management Shortcuts
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {canAccessDataAndModelIntel ? (
              <>
                <button
                  onClick={() => onNavigate('data-manager')}
                  className="p-3.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-left transition-all group cursor-pointer shadow-2xs"
                >
                  <Database size={18} className="text-sky-600 mb-2 group-hover:scale-105 transition-transform" />
                  <h4 className="text-xs font-bold text-slate-900">Data Pipeline &amp; Retraining</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">Ingest telemetry &amp; continuous retraining</p>
                </button>

                <button
                  onClick={() => onNavigate('model-intel')}
                  className="p-3.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-left transition-all group cursor-pointer shadow-2xs"
                >
                  <Cpu size={18} className="text-indigo-600 mb-2 group-hover:scale-105 transition-transform" />
                  <h4 className="text-xs font-bold text-slate-900">Model Intel &amp; Drift</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">Model drift benchmarks &amp; accuracy</p>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => onNavigate('scenarios')}
                  className="p-3.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-left transition-all group cursor-pointer shadow-2xs"
                >
                  <SlidersHorizontal size={18} className="text-sky-600 mb-2 group-hover:scale-105 transition-transform" />
                  <h4 className="text-xs font-bold text-slate-900">Planning Scenarios</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">Policy stress simulations &amp; CapEx</p>
                </button>

                <button
                  onClick={() => onNavigate('forecasting')}
                  className="p-3.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-left transition-all group cursor-pointer shadow-2xs"
                >
                  <LineChart size={18} className="text-indigo-600 mb-2 group-hover:scale-105 transition-transform" />
                  <h4 className="text-xs font-bold text-slate-900">Demand Forecasts</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">Multi-ward demand &amp; deficit horizons</p>
                </button>
              </>
            )}

            <button
              onClick={() => onNavigate('settings')}
              className="p-3.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-left transition-all group cursor-pointer shadow-2xs"
            >
              <Settings size={18} className="text-slate-600 mb-2 group-hover:rotate-45 transition-transform" />
              <h4 className="text-xs font-bold text-slate-900">System Settings</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">Officer directory, RBAC &amp; security</p>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
