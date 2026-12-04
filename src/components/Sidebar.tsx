import React from 'react';
import { X, Lock } from 'lucide-react';
import {
  DashboardNavIcon,
  WardRegistryNavIcon,
  ForecastNavIcon,
  PipelineNavIcon,
  ScenariosNavIcon,
  UtilityBalanceNavIcon,
  UrbanGrowthIcon,
  FloodRiskIcon,
  InfrastructureGapsNavIcon,
  CivicAlertsNavIcon,
  DataPipelineIcon,
  ModelIntelIcon
} from './icons/GeoIcons';
import { useAuth } from '../context/AuthContext';
import { UserPermissions } from '../types/auth';

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

interface NavItem {
  id: string;
  name: string;
  icon: React.ComponentType<{ className?: string; size?: number | string; color?: string }>;
  permission?: keyof UserPermissions;
}

interface NavGroup {
  section: string;
  items: NavItem[];
  requiresDataAccess?: boolean;
}

// Consolidated Navigation Structure with GeoUtilityAI Branded Icons
const navGroups: NavGroup[] = [
  {
    section: 'MONITORING',
    items: [
      { id: 'dashboard', name: 'Dashboard', icon: DashboardNavIcon },
      { id: 'ward-intel', name: 'Ward Registry', icon: WardRegistryNavIcon },
    ]
  },
  {
    section: 'ANALYTICS & SECTORS',
    items: [
      { id: 'forecasting', name: 'Demand Forecasts', icon: ForecastNavIcon },
      { id: 'pipeline-forecast', name: 'Pipeline Forecasts', icon: PipelineNavIcon },
      { id: 'scenarios', name: 'Planning Scenarios', icon: ScenariosNavIcon },
      { id: 'utility-balance', name: 'Utility Balance', icon: UtilityBalanceNavIcon },
      { id: 'urban-growth', name: 'Urban Growth', icon: UrbanGrowthIcon },
      { id: 'drainage', name: 'Flood Risk & Drainage', icon: FloodRiskIcon }
    ]
  },
  {
    section: 'DECISION SUPPORT',
    items: [
      { id: 'infrastructure-gaps', name: 'Infrastructure Gaps', icon: InfrastructureGapsNavIcon },
      { id: 'alerts', name: 'Civic Alerts', icon: CivicAlertsNavIcon },
    ]
  },
  {
    section: 'DATA & PREDICTIVE',
    requiresDataAccess: true,
    items: [
      { id: 'data-manager', name: 'Data Pipeline & Retraining', icon: DataPipelineIcon, permission: 'can_retrain_models' },
      { id: 'model-intel', name: 'Model Intel & Drift', icon: ModelIntelIcon, permission: 'can_retrain_models' },
    ]
  }
];

const SidebarContent: React.FC<{
  activeTab: string;
  onTabChange: (tab: string) => void;
  onClose?: () => void;
}> = ({ activeTab, onTabChange, onClose }) => {
  const { user, hasPermission } = useAuth();

  const canAccessDataAndModelIntel = Boolean(
    hasPermission('can_manage_users') ||
    hasPermission('can_delete_users') ||
    hasPermission('can_manage_roles') ||
    hasPermission('can_delete_roles') ||
    user?.roleId === 2 ||
    user?.roleId === 3
  );

  return (
    <aside className="w-60 border-r border-slate-200 bg-white flex flex-col h-full flex-shrink-0 select-none">
      {/* Mobile close header */}
      {onClose && (
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 md:hidden bg-slate-50">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Navigation Menu</span>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-200/60 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
            aria-label="Close navigation"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Scrollable Navigation Menu with Clean Enterprise Sections */}
      <nav className="flex-1 overflow-y-auto py-2.5 px-2.5 space-y-3.5">
        {navGroups.map((group) => {
          if (group.items.length === 0) return null;
          if (group.requiresDataAccess && !canAccessDataAndModelIntel) return null;
          return (
            <div key={group.section} className="space-y-0.5">
              {/* Section Heading */}
              <h3 className="px-2.5 pt-1.5 pb-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                {group.section}
              </h3>

              {/* Group Items */}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  const isPermitted = !item.permission || hasPermission(item.permission);

                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        onTabChange(item.id);
                        onClose?.();
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs tracking-wide transition-all cursor-pointer text-left ${
                        isActive
                          ? 'bg-slate-100 text-slate-900 font-bold border-l-[3px] border-sky-600 shadow-2xs'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
                      }`}
                    >
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <Icon
                          size={15}
                          className={isActive ? 'text-sky-600 flex-shrink-0' : 'text-slate-400 flex-shrink-0'}
                        />
                        <span className="truncate">{item.name}</span>
                      </div>
                      {!isPermitted && (
                        <span title="Restricted by Role Policy" className="flex items-center">
                          <Lock size={12} className="text-slate-400 flex-shrink-0 ml-1.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Bottom Officer Status Badge (Commented out) */}
      {/*
      <div className="p-3 border-t border-slate-200 bg-slate-50/80">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-slate-900 text-white font-extrabold text-[10px] flex items-center justify-center flex-shrink-0">
            {(user.name || 'MT').substring(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-extrabold text-slate-900 truncate leading-tight">{user.role}</p>
            <p className="text-[9.5px] text-slate-500 truncate leading-tight font-medium mt-0.5">{user.name}</p>
          </div>
        </div>
      </div>
      */}
    </aside>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab, onTabChange, mobileOpen, onMobileClose
}) => {
  return (
    <>
      {/* Desktop Sidebar — always visible at md+ */}
      <div className="hidden md:flex flex-shrink-0 h-full">
        <SidebarContent activeTab={activeTab} onTabChange={onTabChange} />
      </div>

      {/* Mobile Overlay + Drawer */}
      {mobileOpen && (
        <>
          {/* Backdrop */}
          <div
            className="sidebar-overlay md:hidden"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          {/* Drawer */}
          <div className="fixed top-0 left-0 h-full z-50 md:hidden shadow-2xl">
            <SidebarContent
              activeTab={activeTab}
              onTabChange={onTabChange}
              onClose={onMobileClose}
            />
          </div>
        </>
      )}
    </>
  );
};
