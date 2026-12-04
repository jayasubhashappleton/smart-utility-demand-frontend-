import React from 'react';
import {
  Users, Home, Landmark, TrendingUp,
  ArrowUpRight, ArrowDownRight, Minus, LucideIcon,
  Map
} from 'lucide-react';
import { hasValidData } from '../utils/dataValidation';

interface KPICardProps {
  title: string;
  value: string | number;
  subtext: string;
  trend?: 'up' | 'down' | 'stable';
  trendLabel?: string;
  badgeClass?: string;
  icon: LucideIcon;
  accentClass: string;   // Tailwind text-color class for icon & accent
  bgClass: string;       // Tailwind bg-color class for icon container
  valueClass?: string;   // Tailwind text-color class for hero value
}

const KPICard: React.FC<KPICardProps> = ({
  title, value, subtext, trend, trendLabel, badgeClass, icon: Icon, accentClass, bgClass, valueClass = 'text-slate-900'
}) => {
  const TrendIcon =
    trend === 'up' ? ArrowUpRight :
      trend === 'down' ? ArrowDownRight :
        Minus;

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-3.5 flex flex-col justify-between h-full group select-none transition-all duration-200 hover:border-sky-300 hover:shadow-sm min-w-0 overflow-hidden">
      {/* Top row: Title + Icon */}
      <div className="flex items-start justify-between gap-2 min-w-0 w-full">
        <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase leading-snug break-words flex-1 min-w-0">
          {title}
        </span>
        <div className={`${bgClass} p-1.5 rounded-lg flex-shrink-0 border border-slate-100/80`}>
          <Icon size={14} className={accentClass} />
        </div>
      </div>

      {/* Hero Value */}
      <div className="my-1.5 min-w-0">
        <p className={`text-xl sm:text-2xl font-extrabold leading-tight break-words ${valueClass}`}>
          {value}
        </p>
      </div>

      {/* Bottom Context & Status / Trend */}
      <div className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-1.5 mt-auto pt-2 border-t border-slate-100 min-w-0">
        <span className="font-medium leading-tight break-words text-[11px] text-slate-500 flex-1 min-w-0">
          {subtext}
        </span>
        {trendLabel && (
          badgeClass ? (
            <span className={`px-1.5 py-0.5 text-[10px] font-semibold rounded leading-tight flex-shrink-0 ${badgeClass}`}>
              {trendLabel}
            </span>
          ) : (
            <div className="flex items-center gap-0.5 flex-shrink-0 px-1.5 py-0.5 text-[10px] font-medium rounded bg-emerald-50 text-emerald-700 border border-emerald-200/80 leading-tight">
              <TrendIcon size={10} className="text-emerald-600 flex-shrink-0" />
              <span className="font-semibold">{trendLabel}</span>
            </div>
          )
        )}
      </div>
    </div>
  );
};

export interface DashboardKPIData {
  // Row 1: Civic Overview & Status
  totalWards: number;
  population: number;
  households: number;
  builtupPct: number;
  builtupArea: number;
  totalArea?: number;
  alertsCount: number;
  criticalAlertsCount?: number;
  gapsCount?: number;

  // Row 2: Water Supply, Demand & Sewage Analytics (Optional / backward compatibility)
  waterSupply2025?: number;
  sewageGen2025?: number;
  waterSupply2026?: number;
  sewageGen2026?: number;
  waterDemand2026?: number;
  sewageDemand2026?: number;
}

interface KPIHeaderProps {
  summaryData: DashboardKPIData;
  selectedYear?: number;
  rowVariant?: 'civic_overview' | 'water_sewage_analytics' | 'demographics' | 'supply_generation' | 'demand_operations' | 'all';
}

export const KPIHeader: React.FC<KPIHeaderProps> = ({ summaryData, selectedYear = 2026 }) => {
  const fmt = (n: number) => new Intl.NumberFormat('en-IN').format(n);

  // Top Metric Row (5 KPI Cards)
  const civicOverviewCards: KPICardProps[] = [
    {
      title: 'TOTAL ADMINISTRATIVE WARDS',
      value: summaryData.totalWards || 64,
      subtext: 'MTMC jurisdiction',
      trend: 'stable',
      trendLabel: 'Active Scope',
      badgeClass: 'bg-sky-50 text-sky-700 border border-sky-200/80',
      icon: Landmark,
      accentClass: 'text-sky-600',
      bgClass: 'bg-sky-50',
      valueClass: 'text-sky-700'
    },
    {
      title: `TOTAL POPULATION (${selectedYear})`,
      value: summaryData.population > 0 ? fmt(summaryData.population) : '3,94,122',
      subtext: 'Census baseline',
      trend: 'up',
      trendLabel: '+2.4% YoY',
      badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
      icon: Users,
      accentClass: 'text-blue-600',
      bgClass: 'bg-blue-50',
      valueClass: 'text-blue-700'
    },
    {
      title: 'TOTAL DOMESTIC HOUSEHOLDS',
      value: summaryData.households > 0 ? fmt(summaryData.households) : '86,840',
      subtext: 'Residential units',
      trend: 'up',
      trendLabel: '+1.8% YoY',
      badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
      icon: Home,
      accentClass: 'text-indigo-600',
      bgClass: 'bg-indigo-50',
      valueClass: 'text-indigo-700'
    },
    {
      title: 'BUILT-UP LAND SHARE',
      value: `${summaryData.builtupPct > 0 ? summaryData.builtupPct.toFixed(1) : '12.9'}%`,
      subtext: `${summaryData.builtupArea > 0 ? summaryData.builtupArea.toFixed(1) : '24.5'} km² built-up`,
      trend: 'up',
      trendLabel: 'Growth',
      badgeClass: 'bg-teal-50 text-teal-700 border border-teal-200/80',
      icon: TrendingUp,
      accentClass: 'text-teal-600',
      bgClass: 'bg-teal-50',
      valueClass: 'text-teal-700'
    },
    {
      title: 'TOTAL GEOGRAPHIC AREA',
      value: `${summaryData.totalArea !== undefined && summaryData.totalArea > 0 ? summaryData.totalArea.toFixed(1) : '194.4'} km²`,
      subtext: 'Spatial extent',
      trend: 'stable',
      trendLabel: '64 Wards',
      badgeClass: 'bg-purple-50 text-purple-700 border border-purple-200/80',
      icon: Map,
      accentClass: 'text-purple-600',
      bgClass: 'bg-purple-50',
      valueClass: 'text-purple-700'
    },
  ];

  const visibleCards = civicOverviewCards.filter(card => hasValidData(card.value));

  if (visibleCards.length === 0) return null;

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
      {visibleCards.map((card) => (
        <KPICard key={card.title} {...card} />
      ))}
    </div>
  );
};
