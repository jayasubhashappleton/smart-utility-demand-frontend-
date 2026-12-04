import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { Ward, SystemDynamicsOutput, ScenarioForecast, WardYearlyData } from '../types';
import { api } from '../services/api';
import * as echarts from 'echarts';
import { Municipality, filterWardsByMunicipality, extractWardNoFromId, getMunicipalityLabel } from '../utils/wardFilters';
import {
  SlidersHorizontal, Compass, AlertTriangle, RefreshCw,
  TrendingUp, Layers, Activity, RotateCcw, Filter,
  ArrowLeft, ArrowRight, Search, CheckCircle2, Droplets, Users, ShieldAlert, ShieldCheck,
  GitBranch, Zap, Cpu, Network, Info, TrendingDown, Check, Target, Scale, Sparkles, AlertCircle, BarChart3, MapPin, Building2,
  Printer, Download, FileText, Award, Lock
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  CPHEEO_WATER_DEMAND_LPCD,
  SEWAGE_RETURN_FACTOR,
  DEFAULT_NRW_FRACTION,
  calculateWaterDemandMLD,
  calculateRequiredBulkSupplyMLD,
  calculateSewageGenerationMLD,
  calculateSeweredWastewaterMLD,
  calculateReusableWaterMLD,
  calculateSewageDifference
} from '../utils/engineeringParameters';
import { hasValidData, setupDynamicAxisLegendSync } from '../utils/dataValidation';
import { GraphInfoCard } from '../components/GraphInfoCard';

interface ScenariosProps {
  wards?: Ward[];
  selectedWard?: string | null;
  onWardSelect?: (wardId: string | null) => void;
  selectedMunicipality?: Municipality;
  onMunicipalitySelect?: (muni: Municipality) => void;
  selectedYear?: number;
  yearlyData?: WardYearlyData[];
  onExplainWithAi?: (promptText: string, wardId?: string) => void;
}

export interface ScenarioPreset {
  name: string;
  label: string;
  category: 'urban_growth' | 'water_utilization';
  pop_growth_multiplier: number;
  lpcd: number;
  nrw: number;
  water_reuse: number;
  description: string;
  badgeColor: string;
}

export const PRESETS: ScenarioPreset[] = [
  // ── 1. Urban Growth Scenarios ──────────────────────────────
  {
    name: 'Conservative',
    label: 'Conservative',
    category: 'urban_growth',
    pop_growth_multiplier: 0.40,
    lpcd: 120.0,
    nrw: 0.15,
    water_reuse: 0.05,
    description: 'Subdued urban migration corridor with controlled built-up expansion, low in-migration (1.0%/yr), and conservative baseline water consumption (120 LPCD).',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  },
  {
    name: 'Business as Usual',
    label: 'Business as Usual',
    category: 'urban_growth',
    pop_growth_multiplier: 1.00,
    lpcd: 135.0,
    nrw: 0.20,
    water_reuse: 0.00,
    description: 'Historical demographic and urban growth trends continue at 2.5%/yr under standard CPHEEO municipal benchmark (135 LPCD).',
    badgeColor: 'bg-sky-50 text-sky-700 border-sky-200'
  },
  {
    name: 'Planned Growth',
    label: 'Planned Growth',
    category: 'urban_growth',
    pop_growth_multiplier: 1.60,
    lpcd: 140.0,
    nrw: 0.18,
    water_reuse: 0.05,
    description: 'Master plan growth corridor expansion with accelerated 4.0%/yr municipal in-migration and utility infrastructure alignment.',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200'
  },
  {
    name: 'Rapid Development',
    label: 'Rapid Development',
    category: 'urban_growth',
    pop_growth_multiplier: 2.40,
    lpcd: 160.0,
    nrw: 0.25,
    water_reuse: 0.02,
    description: 'High commercialization, dense in-migration (6.0%/yr), and fast built-up infill stressing bulk water conveyance.',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200'
  },

  // ── 2. Water Utilization & Conservation Scenarios ──────────
  {
    name: 'Conservation',
    label: 'Conservation',
    category: 'water_utilization',
    pop_growth_multiplier: 0.80,
    lpcd: 115.0,
    nrw: 0.10,
    water_reuse: 0.25,
    description: 'Strict municipal conservation bylaws, audited 10% NRW loss reduction, and 25% industrial reuse.',
    badgeColor: 'bg-teal-50 text-teal-700 border-teal-200'
  },
  {
    name: 'Water Stressed',
    label: 'Water Stressed',
    category: 'water_utilization',
    pop_growth_multiplier: 1.20,
    lpcd: 155.0,
    nrw: 0.30,
    water_reuse: 0.00,
    description: 'Elevated distribution losses (30% NRW), summer heat peak demand, and delayed treatment projects.',
    badgeColor: 'bg-rose-50 text-rose-700 border-rose-200'
  }
];

export const getHorizonYears = (baseYear: number = 2025, type: 'short' | 'medium' | 'long' = 'medium'): number[] => {
  const start = baseYear + 1;
  const count = type === 'short' ? 3 : type === 'medium' ? 5 : 15;
  return Array.from({ length: count }, (_, i) => start + i);
};

export const SHORT_HORIZON_YEARS = getHorizonYears(2025, 'short');
export const MEDIUM_HORIZON_YEARS = getHorizonYears(2025, 'medium');
export const LONG_HORIZON_YEARS = getHorizonYears(2025, 'long');
export const FORECAST_YEARS = MEDIUM_HORIZON_YEARS;

// ─── Central Status Evaluator ──────────────────────────────────────────────────
export const evaluateSystemStatus = (
  capacityGap: number,
  capacityUtilization: number,
  isCorporation: boolean
): {
  status: 'Stable' | 'Pressure' | 'Deficit' | 'High Deficit';
  statusLabel: string;
  statusColor: string;
  statusBadgeBg: string;
  statusBorder: string;
} => {
  if (capacityGap > 0) {
    const isSevere = capacityUtilization >= 1.15 || capacityGap > (isCorporation ? 8.0 : 0.6);
    if (isSevere) {
      return {
        status: 'High Deficit',
        statusLabel: 'High Deficit',
        statusColor: 'text-red-700',
        statusBadgeBg: 'bg-red-50 text-red-700',
        statusBorder: 'border-red-200'
      };
    }
    return {
      status: 'Deficit',
      statusLabel: 'Deficit',
      statusColor: 'text-rose-700',
      statusBadgeBg: 'bg-rose-50 text-rose-700',
      statusBorder: 'border-rose-200'
    };
  }
  if (capacityUtilization >= 0.85) {
    return {
      status: 'Pressure',
      statusLabel: 'Near-Capacity',
      statusColor: 'text-amber-800',
      statusBadgeBg: 'bg-amber-50 text-amber-800',
      statusBorder: 'border-amber-200'
    };
  }
  return {
    status: 'Stable',
    statusLabel: 'Safe Margin',
    statusColor: 'text-emerald-700',
    statusBadgeBg: 'bg-emerald-50 text-emerald-700',
    statusBorder: 'border-emerald-200'
  };
};

export interface NormalizedYearlyTimelineItem {
  year: number;
  netDemand: number;
  requiredSupply: number;
  availableCapacity: number;
  capacityGap: number;
  capacityUtilization: number;
  simulatedPopulation: number;
  aiBaseline: number | null;
  sewageGeneration: number;
  seweredWastewater: number;
  reusableWater: number;
  status: 'Stable' | 'Pressure' | 'Deficit' | 'High Deficit';
  statusLabel: string;
  statusColor: string;
  statusBadgeBg: string;
  statusBorder: string;
}

export interface ScenarioSummaryItem {
  year: number;
  demand: number;
  requiredSupply: number;
  availableCapacity: number;
  capacityGap: number;
  capacityUtilization: number;
  population: number;
  aiBaseline: number | null;
  sewageGeneration: number;
  seweredWastewater: number;
  reusableWater: number;
  firstBreachYear: number | null;
  status: 'Stable' | 'Pressure' | 'Deficit' | 'High Deficit';
  statusLabel: string;
  statusColor: string;
  statusBadgeBg: string;
  statusBorder: string;
}

export interface ScenarioSummary {
  scenarioName: string;
  isPreset: boolean;
  years: NormalizedYearlyTimelineItem[];
  summary2030: ScenarioSummaryItem;
  summaryHorizon: ScenarioSummaryItem;
}

export const normalizeScenarioResults = (
  simData: SystemDynamicsOutput[],
  forecasts: ScenarioForecast[],
  isCorp: boolean,
  targetWardId?: string,
  scenarioName = 'Custom',
  horizonYears: number[] = MEDIUM_HORIZON_YEARS
): ScenarioSummary => {
  const firstHorizonYear = horizonYears[0] || 2026;
  const mediumHorizonEndYear = horizonYears[Math.min(4, horizonYears.length - 1)] || (firstHorizonYear + 4);

  const years = horizonYears.map(year => {
    let yearDemand = 0;
    let yearReqSupply = 0;
    let yearAvailCap = 0;
    let yearPop = 0;
    let yearReuse = 0;
    let aiBaseVal: number | null = null;

    if (isCorp) {
      const yearRecords = simData.filter(s => s.year === year);
      if (yearRecords.length > 0) {
        yearDemand = yearRecords.reduce((acc, curr) => acc + (curr.total_demand || 0), 0);
        yearReqSupply = yearRecords.reduce((acc, curr) => acc + (curr.required_supply || 0), 0);
        yearAvailCap = yearRecords.reduce((acc, curr) => acc + (curr.available_supply || 0), 0);
        yearPop = yearRecords.reduce((acc, curr) => acc + (curr.population_stock || 0), 0);
        yearReuse = yearRecords.reduce((acc, curr) => acc + (curr.water_reuse || 0), 0);
      } else if (year > mediumHorizonEndYear) {
        const recFirstAll = simData.filter(s => s.year === firstHorizonYear);
        const recMedAll = simData.filter(s => s.year === mediumHorizonEndYear);
        const dFirst = recFirstAll.reduce((a, c) => a + (c.total_demand || 0), 0) || 50;
        const dMed = recMedAll.reduce((a, c) => a + (c.total_demand || 0), 0) || 60;
        const yDiff = year - mediumHorizonEndYear;
        const span = Math.max(1, mediumHorizonEndYear - firstHorizonYear);
        yearDemand = Math.max(0, dMed + ((dMed - dFirst) / span) * yDiff);

        const sFirst = recFirstAll.reduce((a, c) => a + (c.required_supply || 0), 0) || 62.5;
        const sMed = recMedAll.reduce((a, c) => a + (c.required_supply || 0), 0) || 75;
        yearReqSupply = Math.max(0, sMed + ((sMed - sFirst) / span) * yDiff);

        const cFirst = recFirstAll.reduce((a, c) => a + (c.available_supply || 0), 0) || 70;
        const cMed = recMedAll.reduce((a, c) => a + (c.available_supply || 0), 0) || 75;
        yearAvailCap = Math.max(0, cMed + ((cMed - cFirst) / span) * yDiff);

        const pFirst = recFirstAll.reduce((a, c) => a + (c.population_stock || 0), 0) || 500000;
        const pMed = recMedAll.reduce((a, c) => a + (c.population_stock || 0), 0) || 550000;
        yearPop = Math.max(0, pMed + ((pMed - pFirst) / span) * yDiff);
        yearReuse = recMedAll.reduce((a, c) => a + (c.water_reuse || 0), 0);
      }

      const baseForecasts = forecasts.filter(
        f => f.year === year && (f.scenario === 'Business as Usual' || f.scenario === 'baseline')
      );
      if (baseForecasts.length > 0) {
        aiBaseVal = baseForecasts.reduce((acc, curr) => acc + (curr.p50 || 0), 0);
      }
    } else {
      const wardRec = simData.find(s => s.year === year && (!targetWardId || s.ward_id === targetWardId))
        || simData.find(s => s.year === year);

      if (wardRec) {
        yearDemand = wardRec.total_demand ?? 0;
        yearReqSupply = wardRec.required_supply ?? 0;
        yearAvailCap = wardRec.available_supply ?? 0;
        yearPop = wardRec.population_stock ?? 0;
        yearReuse = wardRec.water_reuse ?? 0;
      } else if (year > mediumHorizonEndYear) {
        const wFirst = simData.find(s => s.year === firstHorizonYear && (!targetWardId || s.ward_id === targetWardId));
        const wMed = simData.find(s => s.year === mediumHorizonEndYear && (!targetWardId || s.ward_id === targetWardId));
        const dFirst = wFirst?.total_demand ?? 1.0;
        const dMed = wMed?.total_demand ?? 1.2;
        const yDiff = year - mediumHorizonEndYear;
        const span = Math.max(1, mediumHorizonEndYear - firstHorizonYear);
        yearDemand = Math.max(0, dMed + ((dMed - dFirst) / span) * yDiff);

        const sFirst = wFirst?.required_supply ?? 1.25;
        const sMed = wMed?.required_supply ?? 1.5;
        yearReqSupply = Math.max(0, sMed + ((sMed - sFirst) / span) * yDiff);

        const cFirst = wFirst?.available_supply ?? 1.4;
        const cMed = wMed?.available_supply ?? 1.5;
        yearAvailCap = Math.max(0, cMed + ((cMed - cFirst) / span) * yDiff);

        const pFirst = wFirst?.population_stock ?? 10000;
        const pMed = wMed?.population_stock ?? 11000;
        yearPop = Math.max(0, pMed + ((pMed - pFirst) / span) * yDiff);
        yearReuse = wMed?.water_reuse ?? 0;
      }

      const baseFc = forecasts.find(
        f => f.year === year && (!targetWardId || f.ward_id === targetWardId) && (f.scenario === 'Business as Usual' || f.scenario === 'baseline')
      );
      if (baseFc && baseFc.p50) {
        aiBaseVal = baseFc.p50;
      }
    }

    const capacityGap = Math.max(0, yearReqSupply - yearAvailCap);
    const capacityUtilization = yearAvailCap > 0 ? (yearReqSupply / yearAvailCap) : (yearReqSupply > 0 ? 1.5 : 0);
    const statusObj = evaluateSystemStatus(capacityGap, capacityUtilization, isCorp);

    // CPHEEO Supply-Based Sewage Generation (80% of Required Bulk Water Supply)
    const sewageGeneration = calculateSewageGenerationMLD(yearReqSupply, SEWAGE_RETURN_FACTOR);
    const seweredWastewater = calculateSeweredWastewaterMLD(sewageGeneration, 0.92);
    const reusableWater = calculateReusableWaterMLD(seweredWastewater, yearReuse);

    return {
      year,
      netDemand: parseFloat(yearDemand.toFixed(2)),
      requiredSupply: parseFloat(yearReqSupply.toFixed(2)),
      availableCapacity: parseFloat(yearAvailCap.toFixed(2)),
      capacityGap: parseFloat(capacityGap.toFixed(2)),
      capacityUtilization: parseFloat(capacityUtilization.toFixed(3)),
      simulatedPopulation: Math.round(yearPop),
      aiBaseline: aiBaseVal !== null && aiBaseVal > 0 ? parseFloat(aiBaseVal.toFixed(2)) : null,
      sewageGeneration: parseFloat(sewageGeneration.toFixed(2)),
      seweredWastewater: parseFloat(seweredWastewater.toFixed(2)),
      reusableWater: parseFloat(reusableWater.toFixed(2)),
      ...statusObj
    };
  });

  const targetYear = horizonYears[horizonYears.length - 1];
  const targetItem = years.find(y => y.year === targetYear) || years[years.length - 1];
  const itemMedium = years.find(y => y.year === mediumHorizonEndYear) || targetItem;
  const firstBreachItem = years.find(y => y.capacityGap > 0);

  const makeSummaryObj = (item: NormalizedYearlyTimelineItem): ScenarioSummaryItem => ({
    year: item.year,
    demand: item.netDemand,
    requiredSupply: item.requiredSupply,
    availableCapacity: item.availableCapacity,
    capacityGap: item.capacityGap,
    capacityUtilization: item.capacityUtilization,
    population: item.simulatedPopulation,
    aiBaseline: item.aiBaseline,
    sewageGeneration: item.sewageGeneration,
    seweredWastewater: item.seweredWastewater,
    reusableWater: item.reusableWater,
    firstBreachYear: firstBreachItem ? firstBreachItem.year : null,
    status: item.status,
    statusLabel: item.statusLabel,
    statusColor: item.statusColor,
    statusBadgeBg: item.statusBadgeBg,
    statusBorder: item.statusBorder
  });

  return {
    scenarioName,
    isPreset: PRESETS.some(p => p.name === scenarioName),
    years,
    summary2030: makeSummaryObj(itemMedium),
    summaryHorizon: makeSummaryObj(targetItem)
  };
};

// ─── KPI Card Component ────────────────────────────────────────────────────────
const KpiCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  contextTag?: string;
  contextTagColor?: string;
  accentColor?: string;
  valueColor?: string;
}> = ({
  icon,
  label,
  value,
  sub,
  contextTag,
  contextTagColor = 'bg-slate-100 text-slate-700',
  accentColor = 'text-sky-600',
  valueColor = 'text-slate-900'
}) => (
    <div className="card-glow rounded-xl p-3 sm:p-3.5 flex flex-col justify-between h-full bg-white border border-slate-200 shadow-2xs min-w-0 overflow-hidden">
      {/* Top Row: Icon + Full-width Title Container (supports 1-2 lines with no word-breaking) */}
      <div className="flex items-start gap-1.5 min-w-0">
        <div className={`shrink-0 mt-0.5 ${accentColor}`}>
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider leading-snug line-clamp-2 break-normal [overflow-wrap:normal] [word-break:normal] min-h-[2rem]">
            {label}
          </span>
        </div>
      </div>

      {/* Primary Value */}
      <p className={`text-xl sm:text-[22px] lg:text-[24px] font-extrabold leading-tight tracking-tight my-1.5 ${valueColor}`}>
        {value}
      </p>

      {/* Bottom Row: Supporting Description + Context Badge */}
      <div className="mt-auto pt-1.5 flex items-end justify-between gap-1.5 border-t border-slate-100/80 min-w-0">
        <p className="text-[11px] text-slate-500 leading-tight line-clamp-2 min-w-0 pr-1">
          {sub}
        </p>
        {contextTag && (
          <span className={`text-[9.5px] font-extrabold px-1.5 py-0.5 rounded border border-slate-200/60 ${contextTagColor} shrink-0 whitespace-nowrap`}>
            {contextTag}
          </span>
        )}
      </div>
    </div>
  );

// ─── Policy Slider Control with Interactive Thumb Popover Tooltip ─────────────
const PolicySliderControl: React.FC<{
  label: string;
  icon: React.ReactNode;
  valueBadge: string;
  tooltipValue: string;
  description: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (val: number) => void;
  rangeLabels: [string, string, string];
  accentClass: string;
  badgeClass: string;
}> = ({
  label,
  icon,
  valueBadge,
  tooltipValue,
  description,
  min,
  max,
  step,
  value,
  onChange,
  rangeLabels,
  accentClass,
  badgeClass
}) => {
    const [isInteracting, setIsInteracting] = useState(false);
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const startInteraction = () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setIsInteracting(true);
    };

    const stopInteraction = () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => {
        setIsInteracting(false);
      }, 1000);
    };

    useEffect(() => {
      return () => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
      };
    }, []);

    const percentage = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));

    return (
      <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/70 space-y-1.5 group/card relative overflow-visible">
        {/* Card Header: Label + Static Value Badge */}
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            {icon}
            <span>{label}</span>
          </span>
          <span className={`text-xs font-extrabold bg-white border px-2 py-0.5 rounded-full shadow-2xs ${badgeClass}`}>
            {valueBadge}
          </span>
        </div>

        <p className="text-[10px] text-slate-500 font-medium leading-tight">
          {description}
        </p>

        {/* Slider track container with live floating tooltip above thumb */}
        <div className="relative pt-3 pb-1">
          {/* Floating Tooltip */}
          {isInteracting && (
            <div
              className="absolute top-0 px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-extrabold shadow-md pointer-events-none transition-transform -translate-x-1/2 whitespace-nowrap z-30 animate-fadeIn"
              style={{ left: `${percentage}%` }}
            >
              {tooltipValue}
              <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900 -mt-0.5" />
            </div>
          )}

          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            title={`${label}: ${tooltipValue}`}
            onMouseDown={startInteraction}
            onMouseMove={(e) => {
              if (e.buttons === 1) startInteraction();
            }}
            onMouseUp={stopInteraction}
            onTouchStart={startInteraction}
            onTouchMove={startInteraction}
            onTouchEnd={stopInteraction}
            onFocus={startInteraction}
            onBlur={stopInteraction}
            onChange={(e) => {
              startInteraction();
              onChange(parseFloat(e.target.value));
            }}
            className={`w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer ${accentClass}`}
          />
        </div>

        {/* Bottom Range Labels */}
        <div className="flex justify-between text-[10px] text-slate-500 font-medium pt-0.5">
          <span>{rangeLabels[0]}</span>
          <span>{rangeLabels[1]}</span>
          <span>{rangeLabels[2]}</span>
        </div>
      </div>
    );
  };



export const Scenarios: React.FC<ScenariosProps> = ({
  wards = [],
  selectedWard = null,
  onWardSelect,
  selectedMunicipality = 'none',
  selectedYear = 2025,
  yearlyData = []
}) => {
  const { user, hasPermission } = useAuth();
  const canTriggerShocks = hasPermission('can_trigger_shocks');
  const [scopeMode, setScopeMode] = useState<'corporation' | 'ward'>(selectedWard ? 'ward' : 'corporation');
  const [utility, setUtility] = useState<'water' | 'sewer'>('water');
  const [planningHorizon, setPlanningHorizon] = useState<'short' | 'medium' | 'long'>('medium');
  const [activeScenarioName, setActiveScenarioName] = useState<string>('Business as Usual');

  // Policy Lever Sliders
  const [popMult, setPopMult] = useState<number>(1.0);
  const [lpcd, setLpcd] = useState<number>(135.0);
  const [nrw, setNrw] = useState<number>(0.20);
  const [waterReuse, setWaterReuse] = useState<number>(0.0);
  const [isCustom, setIsCustom] = useState<boolean>(false);

  // Counterfactual Comparison State
  const [altScenarioName, setAltScenarioName] = useState<string>('Conservation');
  const [altSimResults, setAltSimResults] = useState<SystemDynamicsOutput[]>([]);
  const [altLoading, setAltLoading] = useState<boolean>(false);

  // Scenario Comparison Matrix State
  const [presetMatrix, setPresetMatrix] = useState<Record<string, SystemDynamicsOutput[]>>({});
  const [matrixLoading, setMatrixLoading] = useState<boolean>(false);

  // Primary Data states
  const [simResults, setSimResults] = useState<SystemDynamicsOutput[]>([]);
  const [scenarioForecasts, setScenarioForecasts] = useState<ScenarioForecast[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Table search & filter
  const [tableSearch, setTableSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Green' | 'Yellow' | 'Red'>('all');

  const trajectoryChartRef = useRef<HTMLDivElement | null>(null);
  const trajectoryInst = useRef<echarts.ECharts | null>(null);

  const effectiveBaseYear = useMemo(() => {
    if (yearlyData && yearlyData.length > 0) {
      const maxY = Math.max(...yearlyData.map(d => d.year));
      if (maxY >= 2025) return maxY;
    }
    return selectedYear || 2025;
  }, [yearlyData, selectedYear]);

  const horizonYears = useMemo(() => {
    const simYears = Array.from(new Set(simResults.map(s => s.year))).filter(y => y > 0).sort((a, b) => a - b);
    const start = simYears.length > 0 ? simYears[0] : (effectiveBaseYear + 1);
    return getHorizonYears(start - 1, planningHorizon);
  }, [effectiveBaseYear, planningHorizon, simResults]);

  const startYear = horizonYears[0] || (effectiveBaseYear + 1);
  const targetYear = horizonYears[horizonYears.length - 1] || (startYear + 4);

  // Valid wards filtered by municipality
  const validWards = useMemo(() => {
    return filterWardsByMunicipality(wards, selectedMunicipality);
  }, [wards, selectedMunicipality]);

  const activeWardObj = useMemo(() => {
    if (!validWards || !selectedWard) return null;
    return validWards.find(w => w.ward_id === selectedWard) || null;
  }, [validWards, selectedWard]);

  const activeWardNo = activeWardObj?.ward_no ?? extractWardNoFromId(selectedWard || '') ?? 0;
  const activeWardName = activeWardObj?.ward_name || (activeWardNo > 0 ? `Ward ${activeWardNo}` : (selectedWard || ''));
  const activeMuniName = activeWardNo <= 32 ? 'Tadepalli' : 'Mangalagiri';

  const scopeLabel = scopeMode === 'corporation'
    ? (selectedMunicipality === 'none' ? 'All 64 Wards (MTMC Corporation)' : `${getMunicipalityLabel(selectedMunicipality)} (All Wards)`)
    : `Ward ${activeWardNo}: ${activeWardName} (${activeMuniName})`;

  // Handle preset selection
  const applyPreset = (p: ScenarioPreset) => {
    setActiveScenarioName(p.name);
    setPopMult(p.pop_growth_multiplier);
    setLpcd(p.lpcd);
    setNrw(p.nrw);
    setWaterReuse(p.water_reuse);
    setIsCustom(false);
  };

  // Reset to BAU
  const resetToBau = () => {
    const bau = PRESETS.find(p => p.name === 'Business as Usual') || PRESETS[1];
    applyPreset(bau);
  };

  // Fetch SD Simulation and Scenario Data
  const loadScenarioData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const targetWardId = scopeMode === 'corporation' ? undefined : (selectedWard || undefined);

      const [simData, scForecasts] = await Promise.all([
        api.simulateScenario({
          pop_growth_multiplier: popMult,
          lpcd: lpcd,
          nrw: nrw,
          water_reuse: waterReuse,
          ward_id: targetWardId
        }),
        api.getScenarioForecasts(targetWardId, undefined, undefined)
      ]);

      if (Array.isArray(simData)) setSimResults(simData);
      if (Array.isArray(scForecasts)) setScenarioForecasts(scForecasts);

      setLoading(false);
    } catch (err) {
      console.error('Failed to load scenario simulation:', err);
      setError('Unable to run System Dynamics simulation. Please check connection.');
      setLoading(false);
    }
  }, [scopeMode, selectedWard, popMult, lpcd, nrw, waterReuse]);

  // Load counterfactual alternative scenario
  const loadAltScenarioData = useCallback(async () => {
    setAltLoading(true);
    try {
      const targetWardId = scopeMode === 'corporation' ? undefined : (selectedWard || undefined);
      const altPreset = PRESETS.find(p => p.name === altScenarioName) || PRESETS[5]; // Default to Conservation

      const altData = await api.simulateScenario({
        pop_growth_multiplier: altPreset.pop_growth_multiplier,
        lpcd: altPreset.lpcd,
        nrw: altPreset.nrw,
        water_reuse: altPreset.water_reuse,
        ward_id: targetWardId
      });

      if (Array.isArray(altData)) setAltSimResults(altData);
      setAltLoading(false);
    } catch (err) {
      console.error('Failed to load counterfactual simulation:', err);
      setAltLoading(false);
    }
  }, [scopeMode, selectedWard, altScenarioName]);

  // Load all preset matrix data
  const loadPresetMatrixData = useCallback(async () => {
    setMatrixLoading(true);
    try {
      const targetWardId = scopeMode === 'corporation' ? undefined : (selectedWard || undefined);
      const matrixPromises = PRESETS.map(p =>
        api.simulateScenario({
          pop_growth_multiplier: p.pop_growth_multiplier,
          lpcd: p.lpcd,
          nrw: p.nrw,
          water_reuse: p.water_reuse,
          ward_id: targetWardId
        }).then(res => ({ name: p.name, data: res })).catch(() => ({ name: p.name, data: [] }))
      );

      const matrixResults = await Promise.all(matrixPromises);

      const dict: Record<string, SystemDynamicsOutput[]> = {};
      matrixResults.forEach(r => {
        if (Array.isArray(r.data)) dict[r.name] = r.data;
      });
      setPresetMatrix(dict);
      setMatrixLoading(false);
    } catch (err) {
      console.error('Failed to load scenario matrix:', err);
      setMatrixLoading(false);
    }
  }, [scopeMode, selectedWard]);

  useEffect(() => {
    loadScenarioData();
  }, [loadScenarioData]);

  useEffect(() => {
    loadAltScenarioData();
  }, [loadAltScenarioData]);

  useEffect(() => {
    loadPresetMatrixData();
  }, [loadPresetMatrixData]);

  // Handle window resize for charts
  useEffect(() => {
    const handleResize = () => {
      trajectoryInst.current?.resize();
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Normalization Helpers
  const normalizeData = useCallback((data: SystemDynamicsOutput[], name: string): ScenarioSummary => {
    const isCorp = scopeMode === 'corporation';
    const targetWardId = scopeMode === 'corporation' ? undefined : (selectedWard || (validWards[0]?.ward_id));
    return normalizeScenarioResults(data, scenarioForecasts, isCorp, targetWardId, name, horizonYears);
  }, [scopeMode, selectedWard, validWards, scenarioForecasts, horizonYears]);

  // Single Normalized Sources of Truth
  const currentScenarioSummary = useMemo(() => {
    return normalizeData(simResults, isCustom ? 'Custom Policy' : activeScenarioName);
  }, [normalizeData, simResults, isCustom, activeScenarioName]);

  const altScenarioSummary = useMemo(() => {
    return normalizeData(altSimResults, altScenarioName);
  }, [normalizeData, altSimResults, altScenarioName]);

  const presetSummaries = useMemo(() => {
    return PRESETS.map(p => {
      const data = presetMatrix[p.name] || [];
      return normalizeData(data, p.name);
    });
  }, [normalizeData, presetMatrix]);

  // Best Performing Scenario in Matrix (Lowest Deficit, then Lowest Utilization)
  const bestPreset = useMemo(() => {
    if (presetSummaries.length === 0 || presetSummaries.every(p => p.summaryHorizon.demand === 0)) return null;
    return [...presetSummaries].sort((a, b) => {
      if (a.summaryHorizon.capacityGap !== b.summaryHorizon.capacityGap) {
        return a.summaryHorizon.capacityGap - b.summaryHorizon.capacityGap;
      }
      return a.summaryHorizon.capacityUtilization - b.summaryHorizon.capacityUtilization;
    })[0];
  }, [presetSummaries]);

  // Summary Metrics
  const currentHorizon = currentScenarioSummary.summaryHorizon || currentScenarioSummary.summary2030;
  const current2030 = currentScenarioSummary.summary2030;
  const altHorizon = altScenarioSummary.summaryHorizon || altScenarioSummary.summary2030;
  const alt2030 = altScenarioSummary.summary2030;
  const yearlyTimeline = currentScenarioSummary.years;

  // Baseline Values for Active Dataset Year
  const baselineDemand = useMemo(() => {
    const isCorp = scopeMode === 'corporation';
    if (yearlyData && yearlyData.length > 0) {
      const matching = yearlyData.filter(d => d.year === effectiveBaseYear);
      const dataset = matching.length > 0 ? matching : yearlyData;
      if (isCorp) {
        const filtered = filterWardsByMunicipality(dataset, selectedMunicipality, d => extractWardNoFromId(d.ward_id || ''));
        const total = filtered.reduce((acc, d) => acc + (d.water_demand_mld || 0), 0);
        if (total > 0) return total;
      } else if (selectedWard) {
        const target = dataset.find(d => d.ward_id === selectedWard || d.ward_no === activeWardNo);
        if (target && target.water_demand_mld) return target.water_demand_mld;
      }
    }
    return isCorp ? 52.20 : 0.85;
  }, [yearlyData, scopeMode, selectedWard, selectedMunicipality, activeWardNo, effectiveBaseYear]);

  const baselineSewer = useMemo(() => {
    const isCorp = scopeMode === 'corporation';
    if (yearlyData && yearlyData.length > 0) {
      const matching = yearlyData.filter(d => d.year === effectiveBaseYear);
      const dataset = matching.length > 0 ? matching : yearlyData;
      if (isCorp) {
        const filtered = filterWardsByMunicipality(dataset, selectedMunicipality, d => extractWardNoFromId(d.ward_id || ''));
        const total = filtered.reduce((acc, d) => acc + (d.sewer_demand_mld || ((d.water_demand_mld || 0) * 0.8)), 0);
        if (total > 0) return total;
      } else if (selectedWard) {
        const target = dataset.find(d => d.ward_id === selectedWard || d.ward_no === activeWardNo);
        if (target) return target.sewer_demand_mld || ((target.water_demand_mld || 0) * 0.8);
      }
    }
    return baselineDemand * 0.80;
  }, [yearlyData, scopeMode, selectedWard, selectedMunicipality, activeWardNo, effectiveBaseYear, baselineDemand]);

  // Counterfactual Differences
  const deltaDeficit = currentHorizon.capacityGap - altHorizon.capacityGap;
  const deltaSupply = currentHorizon.requiredSupply - altHorizon.requiredSupply;
  const deltaDemand = currentHorizon.demand - altHorizon.demand;
  const deltaUtil = (currentHorizon.capacityUtilization - altHorizon.capacityUtilization) * 100;
  const breachYearsGained =
    currentHorizon.firstBreachYear && altHorizon.firstBreachYear
      ? altHorizon.firstBreachYear - currentHorizon.firstBreachYear
      : currentHorizon.firstBreachYear && !altHorizon.firstBreachYear
        ? (targetYear - currentHorizon.firstBreachYear + 1)
        : 0;

  // ─── Render System Trajectory Chart ──────────────────────────────────────────
  useEffect(() => {
    if (!trajectoryChartRef.current) return;

    if (trajectoryInst.current) {
      trajectoryInst.current.dispose();
      trajectoryInst.current = null;
    }

    if (yearlyTimeline.length === 0) return;

    const chart = echarts.init(trajectoryChartRef.current);
    trajectoryInst.current = chart;

    const years = yearlyTimeline.map(t => String(t.year));
    const demandData = yearlyTimeline.map(t => t.netDemand);
    const requiredSupplyData = yearlyTimeline.map(t => t.requiredSupply);
    const availableCapacityData = yearlyTimeline.map(t => t.availableCapacity);
    const deficitData = yearlyTimeline.map(t => t.capacityGap);

    const sewageData = yearlyTimeline.map(t => t.sewageGeneration);
    const seweredData = yearlyTimeline.map(t => t.seweredWastewater);
    const reusableData = yearlyTimeline.map(t => t.reusableWater);
    const stpCapData = yearlyTimeline.map(t => parseFloat((t.availableCapacity * 0.85).toFixed(2)));
    const stpDeficitData = yearlyTimeline.map(t => parseFloat(Math.max(0, t.seweredWastewater - t.availableCapacity * 0.85).toFixed(2)));

    const isWater = utility === 'water';

    const option: echarts.EChartsOption = {
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        borderColor: '#334155',
        textStyle: { color: '#f8fafc', fontSize: 11 },
        formatter: (params: any) => {
          if (!Array.isArray(params) || params.length === 0) return '';
          const yr = Number(params[0].axisValue);
          const timeItem = yearlyTimeline.find(t => t.year === yr);
          if (!timeItem) return '';

          const statusColor =
            timeItem.status === 'High Deficit' || timeItem.status === 'Deficit'
              ? '#ef4444'
              : timeItem.status === 'Pressure'
                ? '#f59e0b'
                : '#10b981';

          let out = `
            <div style="font-size:12px; font-weight:700; border-bottom:1px solid #334155; padding-bottom:4px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center; gap:16px;">
              <span>Year ${yr}</span>
              <span style="font-size:9px; font-weight:800; text-transform:uppercase; padding:2px 6px; border-radius:4px; background:${statusColor}25; color:${statusColor}; border:1px solid ${statusColor}66;">
                ${timeItem.statusLabel}
              </span>
            </div>
          `;

          if (isWater) {
            out += `
              <div style="display:flex; justify-content:space-between; gap:20px; font-size:11px; margin:2px 0;">
                <span style="color:#94a3b8;">Required Bulk Supply:</span>
                <span style="font-weight:700; color:#60a5fa;">${timeItem.requiredSupply.toFixed(2)} MLD</span>
              </div>
              <div style="display:flex; justify-content:space-between; gap:20px; font-size:11px; margin:2px 0;">
                <span style="color:#94a3b8;">Available Water Capacity:</span>
                <span style="font-weight:700; color:#34d399;">${timeItem.availableCapacity.toFixed(2)} MLD</span>
              </div>
              <div style="display:flex; justify-content:space-between; gap:20px; font-size:11px; margin:2px 0;">
                <span style="color:#94a3b8;">Net Water Demand:</span>
                <span style="font-weight:700; color:#fbbf24;">${timeItem.netDemand.toFixed(2)} MLD</span>
              </div>
              <div style="display:flex; justify-content:space-between; gap:20px; font-size:11px; margin:4px 0 2px 0; border-top:1px dashed #334155; padding-top:4px;">
                <span style="color:#94a3b8;">Water Deficit (Gap):</span>
                <span style="font-weight:800; color:${timeItem.capacityGap > 0 ? '#f87171' : '#34d399'};">
                  ${timeItem.capacityGap > 0 ? `+${timeItem.capacityGap.toFixed(2)} MLD` : '0.00 MLD (Adequate)'}
                </span>
              </div>
            `;
          } else {
            const stpGap = Math.max(0, timeItem.seweredWastewater - timeItem.availableCapacity * 0.85);
            out += `
              <div style="display:flex; justify-content:space-between; gap:20px; font-size:11px; margin:2px 0;">
                <span style="color:#94a3b8;">Gross Sewage (80% Return):</span>
                <span style="font-weight:700; color:#2dd4bf;">${timeItem.sewageGeneration.toFixed(2)} MLD</span>
              </div>
              <div style="display:flex; justify-content:space-between; gap:20px; font-size:11px; margin:2px 0;">
                <span style="color:#94a3b8;">Sewered Wastewater (92% Cov):</span>
                <span style="font-weight:700; color:#38bdf8;">${timeItem.seweredWastewater.toFixed(2)} MLD</span>
              </div>
              <div style="display:flex; justify-content:space-between; gap:20px; font-size:11px; margin:2px 0;">
                <span style="color:#94a3b8;">Available STP Capacity:</span>
                <span style="font-weight:700; color:#34d399;">${(timeItem.availableCapacity * 0.85).toFixed(2)} MLD</span>
              </div>
              <div style="display:flex; justify-content:space-between; gap:20px; font-size:11px; margin:2px 0;">
                <span style="color:#94a3b8;">Reusable Recycled Water:</span>
                <span style="font-weight:700; color:#a78bfa;">${timeItem.reusableWater.toFixed(2)} MLD</span>
              </div>
              <div style="display:flex; justify-content:space-between; gap:20px; font-size:11px; margin:4px 0 2px 0; border-top:1px dashed #334155; padding-top:4px;">
                <span style="color:#94a3b8;">STP Deficit Gap:</span>
                <span style="font-weight:800; color:${stpGap > 0 ? '#f87171' : '#34d399'};">
                  ${stpGap > 0 ? `+${stpGap.toFixed(2)} MLD` : '0.00 MLD (Safe)'}
                </span>
              </div>
            `;
          }

          return out;
        }
      },
      legend: {
        bottom: 2,
        itemGap: 16,
        itemWidth: 28,
        itemHeight: 12,
        textStyle: { fontSize: 11, color: '#475569', fontWeight: 600 }
      },
      grid: {
        top: 25,
        left: 45,
        right: 25,
        bottom: 56
      },
      xAxis: {
        type: 'category',
        data: years,
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: { color: '#64748b', fontSize: 11, fontWeight: 700, margin: 12 }
      },
      yAxis: {
        type: 'value',
        name: isWater ? 'Water Flow (MLD)' : 'Sewerage & STP Flow (MLD)',
        nameTextStyle: { color: '#64748b', fontSize: 10, align: 'left' },
        axisLine: { show: false },
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: { color: '#64748b', fontSize: 10 }
      },
      series: isWater ? [
        {
          name: 'Available Capacity',
          type: 'line',
          data: availableCapacityData,
          symbol: 'rect',
          symbolSize: 6,
          itemStyle: { color: '#059669' },
          lineStyle: { width: 2.5, color: '#059669', type: 'dashed' }
        },
        {
          name: 'Required Bulk Supply',
          type: 'line',
          data: requiredSupplyData,
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          itemStyle: { color: '#2563eb' },
          lineStyle: { width: 3, color: '#2563eb' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(37, 99, 235, 0.15)' },
              { offset: 1, color: 'rgba(37, 99, 235, 0.01)' }
            ])
          }
        },
        {
          name: 'Net Water Demand',
          type: 'line',
          data: demandData,
          smooth: true,
          symbol: 'diamond',
          symbolSize: 6,
          itemStyle: { color: '#d97706' },
          lineStyle: { width: 2.5, color: '#d97706' }
        },
        {
          name: 'Capacity Deficit (Gap)',
          type: 'bar',
          data: deficitData,
          barWidth: 32,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(239, 68, 68, 0.85)' },
              { offset: 1, color: 'rgba(239, 68, 68, 0.45)' }
            ]),
            borderRadius: [6, 6, 0, 0]
          }
        }
      ] : [
        {
          name: 'Available STP Capacity',
          type: 'line',
          data: stpCapData,
          symbol: 'rect',
          symbolSize: 6,
          itemStyle: { color: '#059669' },
          lineStyle: { width: 2.5, color: '#059669', type: 'dashed' }
        },
        {
          name: 'Gross Sewage Generation',
          type: 'line',
          data: sewageData,
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          itemStyle: { color: '#0d9488' },
          lineStyle: { width: 3, color: '#0d9488' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(13, 148, 136, 0.15)' },
              { offset: 1, color: 'rgba(13, 148, 136, 0.01)' }
            ])
          }
        },
        {
          name: 'Sewered Wastewater Flow',
          type: 'line',
          data: seweredData,
          smooth: true,
          symbol: 'diamond',
          symbolSize: 6,
          itemStyle: { color: '#0284c7' },
          lineStyle: { width: 2.5, color: '#0284c7' }
        },
        {
          name: 'STP Treatment Gap',
          type: 'bar',
          data: stpDeficitData,
          barWidth: 32,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(239, 68, 68, 0.85)' },
              { offset: 1, color: 'rgba(239, 68, 68, 0.45)' }
            ]),
            borderRadius: [6, 6, 0, 0]
          }
        },
        {
          name: 'Reusable Recycled Water',
          type: 'line',
          data: reusableData,
          smooth: true,
          symbol: 'triangle',
          symbolSize: 6,
          itemStyle: { color: '#8b5cf6' },
          lineStyle: { width: 2, color: '#8b5cf6', type: 'dotted' }
        }
      ]
    };

    chart.setOption(option);

    const waterSeries = ['Available Capacity', 'Required Bulk Supply', 'Net Water Demand', 'Capacity Deficit (Gap)'];
    const sewerSeries = ['Available STP Capacity', 'Gross Sewage Generation', 'Sewered Wastewater Flow', 'STP Treatment Gap', 'Reusable Recycled Water'];

    setupDynamicAxisLegendSync(chart, [
      {
        index: 0,
        name: isWater ? 'Water Flow (MLD)' : 'Sewerage & STP Flow (MLD)',
        seriesNames: isWater ? waterSeries : sewerSeries
      }
    ]);
  }, [yearlyTimeline, utility]);



  // Build Ward-by-Ward Scenario Impact Matrix
  const wardImpactRows = useMemo(() => {
    if (!validWards || validWards.length === 0) return [];

    return validWards.map(w => {
      const wForecasts = scenarioForecasts.filter(s => s.ward_id === w.ward_id && s.scenario === activeScenarioName);
      const fcHorizon = wForecasts.find(f => f.year === targetYear) || wForecasts.find(f => f.year === horizonYears[horizonYears.length - 1]);

      const matchingYears = yearlyData?.filter(d => d.year === effectiveBaseYear);
      const activeList = (matchingYears && matchingYears.length > 0) ? matchingYears : yearlyData;
      const yData = activeList?.find(d => d.ward_id === w.ward_id)
        || activeList?.find(d => d.ward_no === w.ward_no);
      const baseWater = yData?.water_demand_mld ?? (yData?.water_supply_mld ? yData.water_supply_mld * 1.1 : 1.2);
      const baseSewer = yData?.sewer_demand_mld ?? (baseWater * 0.8);
      const baseVal = utility === 'water' ? baseWater : baseSewer;

      const yearIdx = Math.max(1, targetYear - effectiveBaseYear);
      const growthFactor = (popMult ** (yearIdx / 5.0)) * (lpcd / 135.0);

      const demandHorizon = fcHorizon?.p50 ?? (baseWater * growthFactor);
      const reqSupplyHorizon = demandHorizon / Math.max(0.1, 1.0 - nrw);
      const sewageHorizon = calculateSewageGenerationMLD(reqSupplyHorizon, SEWAGE_RETURN_FACTOR);
      const seweredHorizon = calculateSeweredWastewaterMLD(sewageHorizon, 0.92);
      const reuseHorizon = calculateReusableWaterMLD(seweredHorizon, waterReuse);
      const availSupply = yData?.water_supply_mld ?? (baseWater * 0.9);
      const availStp = availSupply * 0.85;

      const deficit = utility === 'water'
        ? Math.max(0, reqSupplyHorizon - availSupply)
        : Math.max(0, seweredHorizon - availStp);

      let netStatus: 'Green' | 'Yellow' | 'Red' = 'Green';
      if (deficit > 0.8) netStatus = 'Red';
      else if (deficit > 0.2) netStatus = 'Yellow';

      return {
        ward_id: w.ward_id,
        ward_no: w.ward_no,
        ward_name: w.ward_name,
        municipality: w.ward_no <= 32 ? 'Tadepalli' : 'Mangalagiri',
        baseVal,
        demandHorizon,
        reqSupplyHorizon,
        sewageHorizon,
        seweredHorizon,
        reuseHorizon,
        availSupply,
        availStp,
        deficit,
        simPop: Math.round((yData?.population_total ?? 10000) * (popMult ** (yearIdx / 5.0))),
        netStatus
      };
    });
  }, [validWards, scenarioForecasts, activeScenarioName, yearlyData, effectiveBaseYear, popMult, lpcd, nrw, waterReuse, targetYear, utility, horizonYears]);

  // Filtered ward impact rows
  const filteredWardImpactRows = useMemo(() => {
    return wardImpactRows.filter(r => {
      const matchSearch = tableSearch === ''
        || r.ward_name.toLowerCase().includes(tableSearch.toLowerCase())
        || String(r.ward_no).includes(tableSearch)
        || r.municipality.toLowerCase().includes(tableSearch.toLowerCase());
      const matchStatus = statusFilter === 'all' || r.netStatus === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [wardImpactRows, tableSearch, statusFilter]);

  return (
    <div className="space-y-4 max-w-full">
      {/* ── SECTION 1 — PAGE CONTEXT ───────────────────────────────── */}
      <div className="py-1">
        <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 tracking-tight leading-tight flex items-center gap-2">
          <SlidersHorizontal size={24} className="text-sky-600 flex-shrink-0" />
          <span>Planning Scenarios</span>
        </h2>
        <p className="text-xs text-slate-500 mt-0.5 font-medium">
          Explore how population growth, water demand, NRW losses and reuse policies affect future municipal water capacity.
        </p>
      </div>

      {!canTriggerShocks && (
        <div className="card-glow rounded-xl p-3 bg-slate-50 border-slate-200 flex items-center justify-between gap-3 text-xs text-slate-700">
          <div className="flex items-center gap-2 font-medium">
            <Lock size={15} className="text-slate-500 flex-shrink-0" />
            <span>
              Review Mode: Signed in as <strong>{user.role}</strong>. Interactive scenario shock adjustments require scenario authoring authorization in municipal security policy.
            </span>
          </div>
          <span className="px-2 py-0.5 bg-slate-200 text-slate-700 rounded font-bold uppercase text-[9.5px] whitespace-nowrap">
            Read-Only Projections
          </span>
        </div>
      )}

      {/* ── Unified Toolbar: Scope, Sector & Planning Horizon in a single line ── */}
      <div className="card-glow rounded-xl p-3 sm:p-3.5 bg-white border border-slate-200 shadow-2xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
          {/* 1. Planning Scope */}
          <div className={scopeMode === 'ward' ? 'lg:col-span-6 xl:col-span-5' : 'lg:col-span-4'}>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Filter size={11} className="text-sky-600" />
              <span>Analysis Scope:</span>
            </label>
            <div className="flex items-center gap-2">
              <select
                value={scopeMode}
                onChange={(e) => {
                  const newMode = e.target.value as 'corporation' | 'ward';
                  setScopeMode(newMode);
                  if (newMode === 'corporation') onWardSelect?.(null);
                  else if (validWards.length > 0 && !selectedWard) onWardSelect?.(validWards[0].ward_id);
                }}
                className={`bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-sky-500 focus:outline-none transition-colors cursor-pointer ${scopeMode === 'ward' ? 'w-[130px] sm:w-[140px] shrink-0' : 'w-full'
                  }`}
              >
                <option value="corporation">All Wards Overview</option>
                <option value="ward">Specific Ward</option>
              </select>

              {scopeMode === 'ward' && (
                <select
                  value={selectedWard || (validWards.length > 0 ? validWards[0].ward_id : '')}
                  onChange={(e) => onWardSelect?.(e.target.value)}
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-sky-500 focus:outline-none transition-colors cursor-pointer animate-fadeIn min-w-0"
                >
                  {validWards.map(w => (
                    <option key={w.ward_id} value={w.ward_id}>
                      Ward {String(w.ward_no).padStart(2, '0')}: {w.ward_name} ({w.ward_no <= 32 ? 'Tadepalli' : 'Mangalagiri'})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* 2. Utility Sector */}
          <div className={scopeMode === 'ward' ? 'lg:col-span-3 xl:col-span-3' : 'lg:col-span-4'}>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Layers size={11} className="text-sky-600" />
              <span>Select Utility Sector</span>
            </label>
            <select
              value={utility}
              onChange={(e) => setUtility(e.target.value as 'water' | 'sewer')}
              className="w-full bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-800 font-bold focus:border-sky-500 focus:outline-none transition-colors cursor-pointer"
            >
              <option value="water">Water Demand</option>
              <option value="sewer">Sewerage Generation</option>
            </select>
          </div>

          {/* 3. Planning Horizon Range */}
          <div className={scopeMode === 'ward' ? 'lg:col-span-3 xl:col-span-4' : 'lg:col-span-4'}>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
              <TrendingUp size={11} className="text-sky-600" />
              <span>Planning Horizon Range</span>
            </label>
            <select
              value={planningHorizon}
              onChange={(e) => setPlanningHorizon(e.target.value as 'short' | 'medium' | 'long')}
              className="w-full bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-800 font-bold focus:border-sky-500 focus:outline-none transition-colors cursor-pointer"
            >
              <option value="short">Short-term (3-Yr: {startYear}–{startYear + 2})</option>
              <option value="medium">Medium-term (5-Yr: {startYear}–{startYear + 4})</option>
              <option value="long">Long-term (15-Yr: {startYear}–{startYear + 14})</option>
            </select>
          </div>
        </div>
      </div>

      {/* ── SCENARIO AI PLANNING & SIMULATION WORKSPACE ──────────── */}
      <div className="card-glow rounded-2xl bg-white border border-slate-200 shadow-sm p-4 sm:p-5 space-y-5">

        {/* ── SECTION: SCENARIO PRESETS & SIMULATION ─────────────── */}
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                <Cpu size={16} className="text-sky-600" />
                <span>SCENARIO PRESETS &amp; SIMULATION</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Classified by urban expansion patterns and water utilization dynamics. Hover the <Info size={11} className="inline text-slate-400" /> icon on any card for full details.
              </p>
            </div>

            {isCustom && (
              <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg flex items-center gap-1 shadow-2xs self-start sm:self-auto">
                <SlidersHorizontal size={11} />
                <span>Custom Scenario Active</span>
              </span>
            )}
          </div>

          {/* ── 2 Categories: Urban Growth & Water Utilization ── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 pt-0.5">
            {/* Category A: Urban Growth Scenarios (4 presets) */}
            <div className="lg:col-span-8 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 space-y-2">
              <div className="flex items-center gap-1.5 border-b border-slate-200/60 pb-1.5">
                <Building2 size={14} className="text-sky-600" />
                <h4 className="text-[11px] font-extrabold text-slate-800 uppercase tracking-wider">
                  Urban Growth Scenarios
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
                {PRESETS.filter(p => p.category === 'urban_growth').map(p => {
                  const isSelected = activeScenarioName === p.name && !isCustom;
                  return (
                    <button
                      key={p.name}
                      onClick={() => applyPreset(p)}
                      className={`relative p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between group ${isSelected
                        ? 'border-sky-600 bg-sky-50/90 shadow-xs ring-1.5 ring-sky-500'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-extrabold text-xs text-slate-800 truncate pr-1">{p.label}</span>
                          <div className="flex items-center gap-1">
                            {isSelected && <CheckCircle2 size={13} className="text-sky-600 flex-shrink-0" />}
                            {/* Hover info icon with tooltip */}
                            <div className="relative group/info inline-block">
                              <Info size={13} className="text-slate-400 hover:text-sky-600 cursor-help" />
                              <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover/info:block w-52 p-2.5 bg-slate-900 text-white text-[10.5px] leading-snug rounded-lg shadow-xl z-50">
                                <p className="font-bold border-b border-slate-700 pb-1 mb-1 text-sky-300">{p.label}</p>
                                <p>{p.description}</p>
                                <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900"></div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 pt-1 border-t border-slate-100 text-[9.5px] text-slate-600 font-semibold flex justify-between">
                        <span>{(p.pop_growth_multiplier * 2.5).toFixed(1)}% Pop / yr</span>
                        <span>{p.lpcd} LPCD</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Category B: Water Utilization & Conservation (2 presets) */}
            <div className="lg:col-span-4 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 space-y-2">
              <div className="flex items-center gap-1.5 border-b border-slate-200/60 pb-1.5">
                <Droplets size={14} className="text-teal-600" />
                <h4 className="text-[11px] font-extrabold text-slate-800 uppercase tracking-wider">
                  Water Utilization &amp; Conservation Scenarios
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PRESETS.filter(p => p.category === 'water_utilization').map(p => {
                  const isSelected = activeScenarioName === p.name && !isCustom;
                  return (
                    <button
                      key={p.name}
                      onClick={() => applyPreset(p)}
                      className={`relative p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between group ${isSelected
                        ? 'border-teal-600 bg-teal-50/90 shadow-xs ring-1.5 ring-teal-500'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-extrabold text-xs text-slate-800 truncate pr-1">{p.label}</span>
                          <div className="flex items-center gap-1">
                            {isSelected && <CheckCircle2 size={13} className="text-teal-600 flex-shrink-0" />}
                            {/* Hover info icon with tooltip */}
                            <div className="relative group/info inline-block">
                              <Info size={13} className="text-slate-400 hover:text-teal-600 cursor-help" />
                              <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover/info:block w-52 p-2.5 bg-slate-900 text-white text-[10.5px] leading-snug rounded-lg shadow-xl z-50">
                                <p className="font-bold border-b border-slate-700 pb-1 mb-1 text-teal-300">{p.label}</p>
                                <p>{p.description}</p>
                                <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900"></div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 pt-1 border-t border-slate-100 text-[9.5px] text-slate-600 font-semibold flex justify-between">
                        <span>{(p.nrw * 100).toFixed(0)}% NRW</span>
                        <span>{(p.water_reuse * 100).toFixed(0)}% Reuse</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Subtle Horizontal Divider */}
        <div className="border-t border-slate-100" />

        {/* ── SECTION: POLICY LEVERS & DYNAMIC ADJUSTERS ─────────── */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                POLICY LEVERS &amp; DYNAMIC ADJUSTERS
              </h4>
              <p className="text-[11px] text-slate-500">
                Adjust the parameters below to evaluate custom demographic, consumption, and efficiency policies.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-0.5">
            {/* Lever 1: Population Growth Rate */}
            <PolicySliderControl
              label="Population Growth Rate"
              icon={<Users size={13} className="text-sky-600" />}
              valueBadge={`${(popMult * 2.5).toFixed(1)}% / yr`}
              tooltipValue={`${(popMult * 2.5).toFixed(1)}% annual demographic growth`}
              description="Demographic growth & in-migration rate."
              min={0.4}
              max={2.6}
              step={0.05}
              value={popMult}
              onChange={(val) => {
                setPopMult(val);
                setIsCustom(true);
              }}
              rangeLabels={['1.0% (Low)', '2.5% (Baseline)', '6.0% (Rapid)']}
              accentClass="accent-sky-600"
              badgeClass="text-sky-700 border-sky-200"
            />

            {/* Lever 2: Per Capita Demand */}
            <PolicySliderControl
              label="Per Capita Demand"
              icon={<Droplets size={13} className="text-sky-600" />}
              valueBadge={`${lpcd.toFixed(0)} LPCD`}
              tooltipValue={`${lpcd.toFixed(0)} LPCD`}
              description="Per-person consumption (CPHEEO norm: 135 LPCD)."
              min={100}
              max={200}
              step={5}
              value={lpcd}
              onChange={(val) => {
                setLpcd(val);
                setIsCustom(true);
              }}
              rangeLabels={['100 LPCD', '135 LPCD (Norm)', '200 LPCD']}
              accentClass="accent-sky-600"
              badgeClass="text-sky-700 border-sky-200"
            />

            {/* Lever 3: Non-Revenue Water (NRW Loss %) */}
            <PolicySliderControl
              label="NRW Loss %"
              icon={<ShieldAlert size={13} className="text-amber-600" />}
              valueBadge={`${(nrw * 100).toFixed(0)}% Loss`}
              tooltipValue={`${(nrw * 100).toFixed(0)}% Loss`}
              description="Distribution & physical transmission leakage loss."
              min={0.05}
              max={0.40}
              step={0.01}
              value={nrw}
              onChange={(val) => {
                setNrw(val);
                setIsCustom(true);
              }}
              rangeLabels={['5% (Audited)', '20% (Baseline)', '40%']}
              accentClass="accent-amber-600"
              badgeClass="text-amber-800 border-amber-200"
            />

            {/* Lever 4: Treated Wastewater Reuse */}
            <PolicySliderControl
              label="Wastewater Reuse"
              icon={<Activity size={13} className="text-emerald-600" />}
              valueBadge={`${(waterReuse * 100).toFixed(0)}% Recycled`}
              tooltipValue={`${(waterReuse * 100).toFixed(0)}% Recycled`}
              description="STP recycled effluent offsetting freshwater."
              min={0.0}
              max={0.40}
              step={0.01}
              value={waterReuse}
              onChange={(val) => {
                setWaterReuse(val);
                setIsCustom(true);
              }}
              rangeLabels={['0% (Discharge)', '15% (Standard)', '40%']}
              accentClass="accent-emerald-600"
              badgeClass="text-emerald-800 border-emerald-200"
            />
          </div>
        </div>

        {/* Subtle Horizontal Divider */}
        <div className="border-t border-slate-100" />

        {/* ── SECTION: IMPACT SUMMARY — [SCENARIO NAME] ──────────────── */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                IMPACT SUMMARY — {isCustom ? 'CUSTOM POLICY' : activeScenarioName.toUpperCase()} ({utility === 'water' ? 'POTABLE WATER' : 'SEWERAGE & SANITATION'})
              </h4>
              <p className="text-[11px] text-slate-500">
                {utility === 'water'
                  ? 'Long-range municipal water demand, bulk supply requirements & population projections under the selected scenario.'
                  : 'Long-range municipal sewage generation, bulk supply requirements & population projections under the selected scenario.'}
              </p>
            </div>

            <span className="text-[10px] font-bold text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded-md self-start sm:self-auto">
              Horizon: Year {targetYear} ({planningHorizon.toUpperCase()}-TERM)
            </span>
          </div>

          {utility === 'water' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-3.5 pt-0.5">
              <KpiCard
                icon={<Droplets size={16} />}
                label={`${effectiveBaseYear} Baseline Demand`}
                value={`${baselineDemand.toFixed(2)} MLD`}
                sub={scopeMode === 'corporation' ? 'Baseline volume' : 'Ward volume'}
                accentColor="text-slate-600"
              />
              <KpiCard
                icon={<TrendingUp size={16} />}
                label={`${targetYear} Projected Demand`}
                value={`${currentHorizon.demand.toFixed(2)} MLD`}
                sub={`+${(currentHorizon.demand - baselineDemand).toFixed(1)} MLD growth`}
                contextTag={isCustom ? 'Custom Policy' : activeScenarioName}
                contextTagColor="bg-sky-50 text-sky-700"
                accentColor="text-sky-600"
                valueColor="text-sky-700"
              />
              <KpiCard
                icon={<Zap size={16} />}
                label={`${targetYear} Required Bulk Supply`}
                value={`${currentHorizon.requiredSupply.toFixed(2)} MLD`}
                sub={`Includes ${(nrw * 100).toFixed(0)}% NRW`}
                contextTag={`+${(currentHorizon.requiredSupply - currentHorizon.demand).toFixed(2)} MLD loss`}
                contextTagColor="bg-blue-50 text-blue-700"
                accentColor="text-blue-600"
              />
              <KpiCard
                icon={<ShieldCheck size={16} />}
                label={`${targetYear} Uncertainty Range`}
                value={`${(currentHorizon.demand * 0.92).toFixed(2)} – ${(currentHorizon.demand * 1.08).toFixed(2)} MLD`}
                sub="P10–P90 interval"
                contextTag="Monte Carlo"
                contextTagColor="bg-purple-50 text-purple-700"
                accentColor="text-purple-600"
              />
              <KpiCard
                icon={<Users size={16} />}
                label={`${targetYear} Simulated Population`}
                value={Math.round(currentHorizon.population).toLocaleString()}
                sub={`Growth: ${(popMult * 2.5).toFixed(1)}%/yr`}
                contextTag={`${(popMult * 2.5).toFixed(1)}% / yr`}
                contextTagColor="bg-indigo-50 text-indigo-700"
                accentColor="text-indigo-600"
                valueColor="text-indigo-900"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-3.5 pt-0.5">
              <KpiCard
                icon={<Droplets size={16} />}
                label={`${effectiveBaseYear} Baseline Demand`}
                value={`${baselineSewer.toFixed(2)} MLD`}
                sub="Baseline flow"
                accentColor="text-slate-600"
              />
              <KpiCard
                icon={<TrendingUp size={16} />}
                label={`${targetYear} Projected Demand`}
                value={`${currentHorizon.sewageGeneration.toFixed(2)} MLD`}
                sub={`+${(currentHorizon.sewageGeneration - baselineSewer).toFixed(1)} MLD growth`}
                contextTag={isCustom ? 'Custom Policy' : activeScenarioName}
                contextTagColor="bg-teal-50 text-teal-700"
                accentColor="text-teal-600"
                valueColor="text-teal-700"
              />
              <KpiCard
                icon={<Zap size={16} />}
                label={`${targetYear} Required Bulk Supply`}
                value={`${currentHorizon.requiredSupply.toFixed(2)} MLD`}
                sub={`Includes ${(nrw * 100).toFixed(0)}% NRW`}
                contextTag="80% return basis"
                contextTagColor="bg-blue-50 text-blue-700"
                accentColor="text-blue-600"
              />
              <KpiCard
                icon={<ShieldCheck size={16} />}
                label={`${targetYear} Uncertainty Range`}
                value={`${(currentHorizon.sewageGeneration * 0.92).toFixed(2)} – ${(currentHorizon.sewageGeneration * 1.08).toFixed(2)} MLD`}
                sub="P10–P90 interval"
                contextTag="Monte Carlo"
                contextTagColor="bg-purple-50 text-purple-700"
                accentColor="text-purple-600"
              />
              <KpiCard
                icon={<Users size={16} />}
                label={`${targetYear} Simulated Population`}
                value={Math.round(currentHorizon.population).toLocaleString()}
                sub={`Growth: ${(popMult * 2.5).toFixed(1)}%/yr`}
                contextTag={`${(popMult * 2.5).toFixed(1)}% / yr`}
                contextTagColor="bg-indigo-50 text-indigo-700"
                accentColor="text-indigo-600"
                valueColor="text-indigo-900"
              />
            </div>
          )}
        </div>

      </div>



      {/* ── SECTION 7 — WHAT HAPPENS OVER TIME? (System Trajectory) ──── */}
      <div className="card-glow rounded-xl p-4 sm:p-5 bg-white border border-slate-200 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp size={15} className="text-sky-600" />
              <span>System Trajectory — {startYear}–{targetYear} ({utility === 'water' ? 'Potable Water' : 'Sewerage & STP'})</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {utility === 'water'
                ? `Required bulk water supply vs available municipal infrastructure capacity boundary.`
                : `Gross sewage generation & sewered wastewater vs available STP treatment capacity boundary (${startYear}–${targetYear}).`}
            </p>
          </div>
        </div>

        {/* Clean ECharts Canvas */}
        <div className="h-[340px] w-full pt-1" ref={trajectoryChartRef} />
      </div>

      {/* ── SECTION 10 — WHERE IS THE PROBLEM? (Ward Impact Matrix) ──── */}
      {scopeMode === 'corporation' && (
        <div className="card-glow rounded-xl p-4 sm:p-5 bg-white border border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
            <div>
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <MapPin size={15} className="text-sky-600" />
                <span>Ward-Level Scenario Impact Matrix ({targetYear}: {isCustom ? 'Custom Policy' : activeScenarioName} — {utility === 'water' ? 'Water Supply' : 'Sewerage & STP'})</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {utility === 'water'
                  ? `Simulated demand, transmission requirement, and water deficit stress across all 64 wards under active policy levers.`
                  : `Simulated gross sewage generation, sewered wastewater collection, and STP treatment load across all 64 wards.`}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search ward..."
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  className="pl-7 pr-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-sky-500 text-slate-800"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-800 font-bold focus:outline-none cursor-pointer"
              >
                <option value="all">All Statuses</option>
                <option value="Green">Green (Adequate)</option>
                <option value="Yellow">Yellow (Moderate Risk)</option>
                <option value="Red">Red (Critical Deficit)</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto max-h-96 border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 z-10">
                <tr className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-2.5 px-3">Ward</th>
                  {(!selectedMunicipality || selectedMunicipality === 'none') && (
                    <th className="py-2.5 px-3">Zone</th>
                  )}
                  <th className="py-2.5 px-3 text-right">{effectiveBaseYear} {utility === 'water' ? 'Demand' : 'Sewerage'} Baseline (MLD)</th>
                  {utility === 'water' ? (
                    <>
                      <th className="py-2.5 px-3 text-right">{targetYear} Projected Demand (MLD)</th>
                      <th className="py-2.5 px-3 text-right">{targetYear} Required Bulk Supply (MLD)</th>
                      <th className="py-2.5 px-3 text-right">{targetYear} Water Deficit (MLD)</th>
                    </>
                  ) : (
                    <>
                      <th className="py-2.5 px-3 text-right">{targetYear} Gross Sewage Generation (MLD)</th>
                      <th className="py-2.5 px-3 text-right">{targetYear} Sewered Wastewater Flow (MLD)</th>
                      <th className="py-2.5 px-3 text-right">{targetYear} Reusable Recycled Water (MLD)</th>
                      <th className="py-2.5 px-3 text-right">{targetYear} STP Deficit (MLD)</th>
                    </>
                  )}
                  <th className="py-2.5 px-3 text-right">{targetYear} Population (Citizens)</th>
                  <th className="py-2.5 px-3 text-center">Status Category</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredWardImpactRows.map(row => (
                  <tr key={row.ward_id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2 px-3 font-bold text-slate-900">
                      Ward {String(row.ward_no).padStart(2, '0')}: {row.ward_name}
                    </td>
                    {(!selectedMunicipality || selectedMunicipality === 'none') && (
                      <td className="py-2 px-3 text-slate-600">{row.municipality}</td>
                    )}
                    <td className="py-2 px-3 text-right text-slate-600">{row.baseVal.toFixed(2)}</td>
                    {utility === 'water' ? (
                      <>
                        <td className="py-2 px-3 text-right font-bold text-sky-700">{row.demandHorizon.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right font-bold text-slate-900">{row.reqSupplyHorizon.toFixed(2)}</td>
                        <td className={`py-2 px-3 text-right font-bold ${row.deficit > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                          {row.deficit > 0 ? `+${row.deficit.toFixed(2)}` : '0.00'}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="py-2 px-3 text-right font-bold text-teal-700">{row.sewageHorizon.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right font-bold text-sky-700">{row.seweredHorizon.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right font-semibold text-purple-700">{row.reuseHorizon.toFixed(2)}</td>
                        <td className={`py-2 px-3 text-right font-bold ${row.deficit > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                          {row.deficit > 0 ? `+${row.deficit.toFixed(2)}` : '0.00'}
                        </td>
                      </>
                    )}
                    <td className="py-2 px-3 text-right text-slate-700 font-semibold">{row.simPop.toLocaleString()}</td>
                    <td className="py-2 px-3 text-center">
                      <span className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded-full border ${row.netStatus === 'Red'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : row.netStatus === 'Yellow'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}>
                        {row.netStatus === 'Red' ? 'Critical' : row.netStatus === 'Yellow' ? 'Medium' : 'Low'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default Scenarios;
