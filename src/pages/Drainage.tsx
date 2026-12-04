import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { Ward, InfrastructureGap } from '../types';
import { api } from '../services/api';
import * as echarts from 'echarts';
import { Municipality, filterWardsByMunicipality, getMunicipalityLabel, extractWardNoFromId, isSameWard } from '../utils/wardFilters';
import { FocusedInspectionBanner } from '../components/FocusedInspectionBanner';
import {
  Wind, ShieldCheck, ShieldAlert, Compass, AlertTriangle,
  RefreshCw, Activity, Layers, Droplet, CheckCircle2, MapPin, Filter, Zap,
  ArrowLeft, Waves, CloudRain, ArrowUpDown, ChevronRight, BarChart3, TrendingUp,
  Users, Building2, Trees, Maximize2, Sliders, X, Sparkles, Search
} from 'lucide-react';
import {
  FloodRiskIcon,
  DrainageIcon
} from '../components/icons/GeoIcons';
import { hasValidData, setupDynamicAxisLegendSync } from '../utils/dataValidation';
import { GraphInfoCard } from '../components/GraphInfoCard';

export interface HistoricalDrainageTrend {
  year: number;
  avg_annual_rainfall_mm: number;
  total_drainage_length_km: number;
  avg_drainage_density: number;
  avg_builtup_percentage: number;
  avg_vegetation_percentage: number;
}

export interface WardDrainageRecord {
  ward_id: string;
  ward_no: number;
  ward_name: string;
  ward_area_km2: number;
  drainage_length_km: number;
  drainage_density: number;
  drain_count: number;
  open_drain_length_km: number;
  closed_drain_length_km: number;
  average_drainage_depth_m: number;
  builtup_percentage: number;
  vegetation_percentage: number;
  population_density: number;
  water_body_density: number;
  water_body_area_km2: number;
  road_density_km_per_km2: number;
  rainfall_mm: number;
  vulnerability_score: number;
  vulnerability_level: 'High' | 'Moderate' | 'Low';
  explanation: string;
  drainage_deficit_score: number;
  builtup_intensity_score: number;
  population_exposure_score: number;
  vegetation_deficit_score: number;
}

export interface DrainageData {
  year: number;
  total_drainage_length_km: number;
  total_ward_area_km2: number;
  drainage_density: number;
  zero_drainage_wards_count: number;
  high_vulnerability_wards_count: number;
  average_annual_rainfall_mm: number;
  total_drain_count: number;
  total_open_drain_km: number;
  total_closed_drain_km: number;
  historical_trends: HistoricalDrainageTrend[];
  historical_trends_tadepalli?: HistoricalDrainageTrend[];
  historical_trends_mangalagiri?: HistoricalDrainageTrend[];
  wards: WardDrainageRecord[];
}

interface DrainageProps {
  wards?: Ward[];
  selectedWard?: string | null;
  onWardSelect?: (wardId: string | null) => void;
  selectedYear?: number;
  selectedMunicipality?: Municipality;
  focusedGap?: InfrastructureGap | null;
  onClearFocus?: () => void;
}

// ─── KPI Card ────────────────────────────────────────────────────────────────
const KpiCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  accentColor?: string;
  valueColor?: string;
  bgClass?: string;
  isFocused?: boolean;
  focusLabel?: string;
  focusSeverity?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
}> = ({
  icon, label, value, sub, accentColor = 'text-sky-600', valueColor = 'text-slate-900', bgClass = 'bg-sky-50',
  isFocused = false, focusLabel = 'Focus Metric', focusSeverity = 'HIGH'
}) => {
    if (!hasValidData(value)) return null;
    const ringClass = isFocused
      ? focusSeverity === 'CRITICAL'
        ? 'ring-2 ring-red-500 bg-red-50/50 border-red-300 shadow-md'
        : focusSeverity === 'HIGH'
          ? 'ring-2 ring-amber-500 bg-amber-50/50 border-amber-300 shadow-md'
          : 'ring-2 ring-sky-500 bg-sky-50/50 border-sky-300 shadow-md'
      : 'border-slate-200';

    return (
      <div className={`card-glow rounded-xl p-4 flex flex-col justify-between h-full relative transition-all duration-200 ${ringClass} bg-white min-w-0 overflow-visible`}>
        {isFocused && (
          <div className="absolute -top-2.5 right-3 px-2 py-0.5 rounded-full text-[10px] font-extrabold flex items-center gap-1 bg-slate-900 text-white shadow-xs tracking-wider z-10">
            <span>⚡</span>
            <span>{focusLabel}</span>
          </div>
        )}
        <div>
          <div className="flex items-center justify-between gap-1.5 min-w-0 mb-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">{label}</span>
            <div className={`p-1.5 rounded-lg border border-slate-100/80 ${bgClass} ${accentColor} flex-shrink-0`}>
              {icon}
            </div>
          </div>
          <p className={`text-2xl sm:text-[26px] font-extrabold leading-tight tracking-tight my-1 break-words ${valueColor}`}>{value}</p>
        </div>
        <p className="text-xs text-slate-500 leading-snug break-words mt-auto pt-1">{sub}</p>
      </div>
    );
  };

// ─── Historical Trends Chart Panel ───────────────────────────────────────────
const HistoricalTrendsChart: React.FC<{
  historicalTrends: HistoricalDrainageTrend[];
  selectedYear: number;
}> = ({ historicalTrends, selectedYear }) => {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const chartInst = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current || !historicalTrends || historicalTrends.length === 0) return;

    if (chartInst.current) {
      chartInst.current.dispose();
      chartInst.current = null;
    }

    const chart = echarts.init(chartRef.current);
    chartInst.current = chart;

    const years = historicalTrends.map(t => String(t.year));
    const rainfalls = historicalTrends.map(t => parseFloat(t.avg_annual_rainfall_mm.toFixed(1)));

    const option: echarts.EChartsOption = {
      tooltip: {
        trigger: 'axis',
        textStyle: { fontSize: 12, fontFamily: 'Outfit' },
        axisPointer: { type: 'cross' },
        valueFormatter: (val: any) => `${typeof val === 'number' ? val.toFixed(1) : val} mm`
      },
      legend: {
        data: ['Annual Rainfall (mm)'],
        bottom: 0,
        left: 'center',
        textStyle: { fontSize: 11, color: '#475569', fontWeight: 600 },
        itemGap: 16
      },
      grid: { left: 45, right: 30, bottom: 35, top: 35, containLabel: true },
      xAxis: {
        type: 'category',
        data: years,
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: {
          formatter: (val: string) => parseInt(val) === selectedYear ? `{selected|${val}}` : `{normal|${val}}`,
          rich: {
            selected: { color: '#0284c7', fontWeight: 'bold', fontSize: 11 },
            normal: { color: '#64748b', fontWeight: 'normal', fontSize: 11 }
          }
        }
      },
      yAxis: {
        type: 'value',
        name: 'Rainfall (mm)',
        nameTextStyle: { color: '#0284c7', fontSize: 10, fontWeight: 600, padding: [0, 0, 4, 0] },
        axisLabel: { color: '#64748b', fontSize: 10 },
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } }
      },
      series: [
        {
          name: 'Annual Rainfall (mm)',
          type: 'line',
          data: rainfalls,
          smooth: true,
          symbolSize: 7,
          itemStyle: { color: '#0284c7' },
          lineStyle: { width: 3, color: '#0284c7' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(2, 132, 199, 0.20)' },
              { offset: 1, color: 'rgba(2, 132, 199, 0.0)' }
            ])
          }
        }
      ]
    };

    chart.setOption(option);

    setupDynamicAxisLegendSync(chart, [
      { index: 0, name: 'Rainfall (mm)', seriesNames: ['Annual Rainfall (mm)'] }
    ]);

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.dispose();
      chartInst.current = null;
    };
  }, [historicalTrends, selectedYear]);

  return <div ref={chartRef} className="w-full h-full" />;
};

// ─── Priority Leaderboard Chart Panel ─────────────────────────────────────────
const PriorityLeaderboardChart: React.FC<{
  wards: WardDrainageRecord[];
  onWardSelect?: (wardId: string) => void;
}> = ({ wards, onWardSelect }) => {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const chartInst = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current || !wards || wards.length === 0) return;

    if (chartInst.current) {
      chartInst.current.dispose();
      chartInst.current = null;
    }

    const chart = echarts.init(chartRef.current);
    chartInst.current = chart;

    // Top 8 highest vulnerability wards
    const topWards = [...wards]
      .sort((a, b) => b.vulnerability_score - a.vulnerability_score)
      .slice(0, 8);

    const names = topWards.map(w => `Ward ${w.ward_no}: ${w.ward_name.length > 14 ? w.ward_name.slice(0, 13) + '…' : w.ward_name}`);
    const scores = topWards.map(w => w.vulnerability_score);

    const reversedNames = [...names].reverse();
    const reversedScores = [...scores].reverse();

    const option: echarts.EChartsOption = {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          const reversedIndex = topWards.length - 1 - params[0].dataIndex;
          const w = topWards[reversedIndex];
          if (!w) return '';
          return `<b>Ward ${w.ward_no}: ${w.ward_name}</b><br/>
                  Vulnerability Score: <b>${w.vulnerability_score}/100</b> (${w.vulnerability_level})<br/>
                  Drainage Network: <b>${w.drainage_length_km.toFixed(2)} km</b><br/>
                  Built-Up Area: <b>${w.builtup_percentage.toFixed(1)}%</b><br/>
                  Pop Density: <b>${w.population_density.toLocaleString('en-IN')}/km²</b>`;
        }
      },
      grid: { left: 10, right: 45, bottom: 15, top: 15, containLabel: true },
      xAxis: {
        type: 'value',
        max: 100,
        name: 'Score (0–100)',
        nameTextStyle: { color: '#64748b', fontSize: 10 },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
        axisLabel: { color: '#64748b', fontSize: 10 }
      },
      yAxis: {
        type: 'category',
        data: reversedNames,
        axisLabel: { color: '#334155', fontSize: 10.5, fontWeight: 600 }
      },
      series: [
        {
          name: 'Vulnerability Score',
          type: 'bar',
          data: reversedScores,
          barMaxWidth: 16,
          itemStyle: {
            color: (p: any) => {
              const val = p.value;
              if (val >= 75) return '#e11d48'; // Rose/Red
              if (val >= 60) return '#ea580c'; // Orange
              return '#f59e0b'; // Amber
            },
            borderRadius: [0, 4, 4, 0]
          },
          label: {
            show: true,
            position: 'right',
            formatter: '{c}',
            color: '#334155',
            fontWeight: 700,
            fontSize: 10.5
          }
        }
      ]
    };

    chart.setOption(option);

    chart.on('click', (params: any) => {
      const reversedIndex = topWards.length - 1 - params.dataIndex;
      const targetWard = topWards[reversedIndex];
      if (targetWard && onWardSelect) {
        onWardSelect(targetWard.ward_id);
      }
    });

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.dispose();
      chartInst.current = null;
    };
  }, [wards, onWardSelect]);

  return <div ref={chartRef} className="w-full h-full" />;
};

// ─── Main Component ──────────────────────────────────────────────────────────
export const Drainage: React.FC<DrainageProps> = ({
  wards = [],
  selectedWard = null,
  onWardSelect,
  selectedYear = 2025,
  selectedMunicipality = 'none',
  focusedGap = null,
  onClearFocus
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drainageData, setDrainageData] = useState<DrainageData | null>(null);
  const [tableSearch, setTableSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<'all' | 'High' | 'Moderate' | 'Low'>('all');
  const [sortBy, setSortBy] = useState<'vulnerability_score' | 'drainage_density' | 'builtup_percentage' | 'population_density' | 'rainfall_mm'>('vulnerability_score');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  const [scopeMode, setScopeMode] = useState<'corporation' | 'ward'>(selectedWard || focusedGap ? 'ward' : 'corporation');
  const [localSelectedWard, setLocalSelectedWard] = useState<string | null>(selectedWard);

  // Synchronize internal ward state whenever external selectedWard or focusedGap changes
  useEffect(() => {
    if (selectedWard) {
      setLocalSelectedWard(selectedWard);
      setScopeMode('ward');
    }
  }, [selectedWard]);

  useEffect(() => {
    if (focusedGap?.wardId) {
      setLocalSelectedWard(focusedGap.wardId);
      setScopeMode('ward');
    }
  }, [focusedGap]);

  // Load dataset-backed drainage data from backend
  const loadData = useCallback(() => {
    setLoading(true);
    setError(null);
    api.getDrainage(selectedYear)
      .then(data => {
        setDrainageData(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load drainage data:', err);
        setError('Failed to retrieve stormwater dataset records.');
        setLoading(false);
      });
  }, [selectedYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Wards filtered by municipality
  const validWards = useMemo(() => {
    if (!drainageData) return [];
    return filterWardsByMunicipality(drainageData.wards, selectedMunicipality);
  }, [drainageData, selectedMunicipality]);

  // Active historical trends based on selected municipality
  const activeHistoricalTrends = useMemo(() => {
    if (!drainageData) return [];
    if (selectedMunicipality === 'tadepalli' && drainageData.historical_trends_tadepalli?.length) {
      return drainageData.historical_trends_tadepalli;
    }
    if (selectedMunicipality === 'mangalagiri' && drainageData.historical_trends_mangalagiri?.length) {
      return drainageData.historical_trends_mangalagiri;
    }
    return drainageData.historical_trends || [];
  }, [drainageData, selectedMunicipality]);

  // Selected ward record matching selectedWard, localSelectedWard or focusedGap
  const targetWardQuery = localSelectedWard || selectedWard || focusedGap?.wardId;
  const activeWardRecord = useMemo(() => {
    if (!drainageData || !drainageData.wards || drainageData.wards.length === 0) return null;
    if (targetWardQuery) {
      const match = validWards.find(w => isSameWard(w.ward_id || w.ward_no, targetWardQuery));
      if (match) return match;
    }
    return (scopeMode === 'ward' && validWards.length > 0) ? validWards[0] : null;
  }, [drainageData, targetWardQuery, validWards, scopeMode]);

  // In ward mode, it is a ward drilldown as long as a ward is available
  const isWardDrilldown = scopeMode === 'ward' && Boolean(activeWardRecord);

  const handleScopeChange = (newMode: 'corporation' | 'ward') => {
    setScopeMode(newMode);
    if (newMode === 'corporation') {
      setLocalSelectedWard(null);
      onWardSelect?.(null);
      onClearFocus?.();
    } else {
      const defaultWard = validWards.length > 0 ? validWards[0].ward_id : null;
      const wardToSelect = localSelectedWard || selectedWard || defaultWard;
      if (wardToSelect) {
        setLocalSelectedWard(wardToSelect);
        onWardSelect?.(wardToSelect);
      }
    }
  };

  const handleWardSelect = (wardId: string) => {
    setLocalSelectedWard(wardId);
    setScopeMode('ward');
    onWardSelect?.(wardId);
  };

  // Exact dataset aggregations for active municipality scope
  const activeMetrics = useMemo(() => {
    if (validWards.length === 0) {
      return {
        totalDrainageKm: 0,
        totalAreaKm2: 0,
        density: 0,
        zeroDrainWards: 0,
        highVulnWards: 0,
        avgRainfall: 0
      };
    }
    const totalDrainageKm = validWards.reduce((sum, w) => sum + (w.drainage_length_km || 0), 0);
    const totalAreaKm2 = validWards.reduce((sum, w) => sum + (w.ward_area_km2 || 0), 0);
    const density = totalAreaKm2 > 0 ? totalDrainageKm / totalAreaKm2 : 0;
    const zeroDrainWards = validWards.filter(w => (w.drainage_length_km || 0) === 0).length;
    const highVulnWards = validWards.filter(w => w.vulnerability_level === 'High').length;
    const avgRainfall = validWards.reduce((sum, w) => sum + (w.rainfall_mm || 0), 0) / validWards.length;

    return {
      totalDrainageKm,
      totalAreaKm2,
      density,
      zeroDrainWards,
      highVulnWards,
      avgRainfall
    };
  }, [validWards]);

  // Vulnerability Level Counts for quick filters & dropdown
  const levelCounts = useMemo(() => {
    return {
      all: validWards.length,
      high: validWards.filter(w => w.vulnerability_level === 'High').length,
      moderate: validWards.filter(w => w.vulnerability_level === 'Moderate').length,
      low: validWards.filter(w => w.vulnerability_level === 'Low').length,
    };
  }, [validWards]);

  // Filtered & Sorted Table Wards
  const filteredTableWards = useMemo(() => {
    let list = [...validWards];

    if (levelFilter !== 'all') {
      list = list.filter(w => w.vulnerability_level === levelFilter);
    }

    if (tableSearch.trim()) {
      const q = tableSearch.toLowerCase().trim();
      list = list.filter(w =>
        String(w.ward_no).includes(q) ||
        w.ward_name.toLowerCase().includes(q) ||
        w.ward_id.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      const valA = a[sortBy] ?? 0;
      const valB = b[sortBy] ?? 0;
      return sortOrder === 'desc' ? (valB - valA) : (valA - valB);
    });

    return list;
  }, [validWards, levelFilter, tableSearch, sortBy, sortOrder]);

  const toggleSort = (col: 'vulnerability_score' | 'drainage_density' | 'builtup_percentage' | 'population_density' | 'rainfall_mm') => {
    if (sortBy === col) {
      setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc');
    } else {
      setSortBy(col);
      setSortOrder('desc');
    }
  };

  return (
    <div className="space-y-4 max-w-full">

      {/* ── 1. Page Header ─────────────────────────────────────────────────── */}
      <div className="py-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 tracking-tight leading-tight flex items-center gap-2">
            <FloodRiskIcon size={26} className="text-sky-600 flex-shrink-0" />
            <span>Flood Risk &amp; Stormwater Management</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Stormwater infrastructure assessment, historical precipitation trends &amp; vulnerability screening
          </p>
        </div>

        {scopeMode === 'ward' && (
          <button
            onClick={() => handleScopeChange('corporation')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors cursor-pointer self-start sm:self-auto shrink-0"
          >
            <ArrowLeft size={14} />
            <span>Return to All Wards View</span>
          </button>
        )}
      </div>

      {/* ── 2. Focused Inspection Banner ───────────────────────────────────── */}
      {focusedGap && (
        <FocusedInspectionBanner
          gap={focusedGap}
          onClearFocus={onClearFocus || (() => { })}
        />
      )}

      {/* ── 3. Scope Controls (Aligned exactly with UtilityBalance & UrbanGrowth) ── */}
      <div className="card-glow rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs bg-white border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
            <Filter size={13} className="text-sky-600" />
            <span>Analysis Scope:</span>
          </span>

          {/* Scope Mode Dropdown */}
          <select
            value={scopeMode}
            onChange={(e) => handleScopeChange(e.target.value as 'corporation' | 'ward')}
            className="bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1 text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
          >
            <option value="corporation">All Wards Overview</option>
            <option value="ward">Specific Ward</option>
          </select>

          {/* Ward Selector (When in ward drilldown mode) */}
          {scopeMode === 'ward' && (
            <select
              value={activeWardRecord?.ward_id || (validWards.length > 0 ? validWards[0].ward_id : '')}
              onChange={(e) => {
                handleWardSelect(e.target.value);
              }}
              className="bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1 text-xs font-bold text-slate-800 focus:outline-none cursor-pointer animate-fadeIn"
            >
              {validWards.map(w => (
                <option key={w.ward_id} value={w.ward_id}>
                  Ward {String(w.ward_no).padStart(2, '0')}: {w.ward_name} ({w.ward_no <= 32 ? 'Tadepalli' : 'Mangalagiri'})
                </option>
              ))}
            </select>
          )}
        </div>

        {scopeMode === 'corporation' && (
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium shrink-0">
            <MapPin size={12} className="text-sky-600" />
            <span>Zone: <strong className="text-slate-800 font-bold">{getMunicipalityLabel(selectedMunicipality)}</strong></span>
          </div>
        )}
      </div>

      {/* ── 4. Main Body Content ───────────────────────────────────────────── */}
      {loading ? (
        <div className="card-glow rounded-xl flex flex-col items-center justify-center gap-4 py-20 text-center bg-white border border-slate-200">
          <div className="w-12 h-12 rounded-full bg-sky-50 flex items-center justify-center">
            <Compass size={24} className="text-sky-600 animate-spin" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-800">Loading Stormwater &amp; Rainfall Data</p>
            <p className="text-xs text-slate-500 mt-1">Retrieving verified dataset metrics from SQLite database...</p>
          </div>
        </div>
      ) : error || !drainageData ? (
        <div className="card-glow rounded-xl flex flex-col items-center justify-center gap-4 py-20 text-center bg-white border border-slate-200">
          <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center">
            <AlertTriangle size={22} className="text-red-500" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-800">Unable to Load Drainage Records</p>
            <p className="text-xs text-slate-500 mt-1">{error || 'No database records found.'}</p>
          </div>
          <button
            onClick={loadData}
            className="flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-sm"
          >
            <RefreshCw size={13} />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <>
          {/* ── SECTION 1: Stormwater Situation (KPIs) ────────────────────── */}
          {isWardDrilldown && activeWardRecord ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <KpiCard
                icon={<CloudRain size={15} className="text-sky-600" />}
                label="Annual Ward Rainfall"
                value={`${(activeWardRecord.rainfall_mm ?? 1050).toFixed(1)} mm`}
                sub="vs 1,050 mm avg"
                accentColor="text-sky-600"
                valueColor="text-sky-700"
                bgClass="bg-sky-50"
              />
              <KpiCard
                icon={<Wind size={15} className="text-indigo-600" />}
                label="Ward Drainage Length"
                value={`${(activeWardRecord.drainage_length_km ?? 0).toFixed(2)} km`}
                sub={`${activeWardRecord.drain_count ?? 1} drain units`}
                accentColor="text-indigo-600"
                valueColor="text-indigo-700"
                bgClass="bg-indigo-50"
              />
              <KpiCard
                icon={<Waves size={15} className="text-emerald-600" />}
                label="Drainage Density"
                value={`${(activeWardRecord.drainage_density ?? 0).toFixed(2)} km/km²`}
                sub="Target ≥ 2.0 km/km²"
                accentColor="text-emerald-600"
                valueColor="text-emerald-700"
                bgClass="bg-emerald-50"
              />
              <KpiCard
                icon={<ShieldAlert size={15} className={activeWardRecord.vulnerability_level === 'High' ? "text-rose-500" : (activeWardRecord.vulnerability_level === 'Moderate' ? "text-amber-500" : "text-emerald-600")} />}
                label="Vulnerability Index"
                value={`${activeWardRecord.vulnerability_score ?? 0}/100`}
                sub={`${activeWardRecord.vulnerability_level || 'Moderate'} risk`}
                accentColor={activeWardRecord.vulnerability_level === 'High' ? "text-rose-500" : "text-amber-500"}
                valueColor={activeWardRecord.vulnerability_level === 'High' ? "text-rose-600" : (activeWardRecord.vulnerability_level === 'Moderate' ? "text-amber-600" : "text-emerald-700")}
                bgClass={activeWardRecord.vulnerability_level === 'High' ? "bg-rose-50" : (activeWardRecord.vulnerability_level === 'Moderate' ? "bg-amber-50" : "bg-emerald-50")}
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <KpiCard
                icon={<CloudRain size={15} className="text-sky-600" />}
                label={selectedMunicipality === 'none' ? "Annual Rainfall" : `${getMunicipalityLabel(selectedMunicipality)} Annual Rainfall`}
                value={`${activeMetrics.avgRainfall.toFixed(1)} mm`}
                sub="Corporation avg"
                accentColor="text-sky-600"
                valueColor="text-sky-700"
                bgClass="bg-sky-50"
              />
              <KpiCard
                icon={<Wind size={15} className="text-emerald-600" />}
                label="Total Drainage Network"
                value={`${activeMetrics.totalDrainageKm.toFixed(2)} km`}
                sub="Stormwater channels"
                accentColor="text-emerald-600"
                valueColor="text-emerald-700"
                bgClass="bg-emerald-50"
              />
              <KpiCard
                icon={<Waves size={15} className="text-indigo-600" />}
                label="Drainage Density"
                value={`${activeMetrics.density.toFixed(2)} km/km²`}
                sub="Catchment density"
                accentColor="text-indigo-600"
                valueColor="text-indigo-700"
                bgClass="bg-indigo-50"
              />
              <KpiCard
                icon={<ShieldAlert size={15} className={activeMetrics.zeroDrainWards > 0 ? "text-rose-500" : "text-slate-600"} />}
                label="Wards Without Recorded Drainage"
                value={`${activeMetrics.zeroDrainWards} Wards`}
                sub="No recorded drains"
                accentColor={activeMetrics.zeroDrainWards > 0 ? "text-rose-500" : "text-slate-600"}
                valueColor={activeMetrics.zeroDrainWards > 0 ? "text-rose-600" : "text-slate-900"}
                bgClass={activeMetrics.zeroDrainWards > 0 ? "bg-rose-50" : "bg-slate-100"}
              />
            </div>
          )}

          {/* ── MAIN CONTENT: Overview vs. Ward Drilldown ─────────────────── */}
          {!isWardDrilldown ? (
            /* State A — All Wards Overview: Historical Trends + Priority Leaderboard + Methodology + Matrix Table */
            <div className="space-y-4">
              {/* SECTION 2 & 3: Historical Trends & Vulnerability Screening */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Historical Conditions Chart */}
                <div className="card-glow rounded-xl overflow-hidden bg-white border border-slate-200 shadow-2xs flex flex-col">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-1.5">
                      <TrendingUp size={15} className="text-sky-600 shrink-0" />
                      <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Historical Ground Truth (2017–2025)</span>
                    </div>
                    <span className="text-[10px] text-slate-500 font-semibold bg-slate-50 border border-slate-200/60 px-2 py-0.5 rounded-md">
                      {selectedMunicipality === 'tadepalli' ? 'Tadepalli Zone' : (selectedMunicipality === 'mangalagiri' ? 'Mangalagiri Zone' : 'All Wards')}
                    </span>
                  </div>
                  <div className="p-3 h-[290px]">
                    <HistoricalTrendsChart
                      historicalTrends={activeHistoricalTrends}
                      selectedYear={selectedYear}
                    />
                  </div>
                </div>

                {/* Top Priority Wards Leaderboard */}
                <div className="card-glow rounded-xl overflow-hidden bg-white border border-slate-200 shadow-2xs flex flex-col">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-1.5">
                      <BarChart3 size={15} className="text-rose-500 shrink-0" />
                      <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Priority Screening Leaderboard</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-semibold">Click bar to inspect</span>
                  </div>
                  <div className="p-3 h-[290px]">
                    <PriorityLeaderboardChart
                      wards={validWards}
                      onWardSelect={(wId) => {
                        handleWardSelect(wId);
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 5: Ward Stormwater Matrix Table */}
              <div className="card-glow rounded-xl overflow-hidden bg-white border border-slate-200 shadow-2xs">
                <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Ward-Level Stormwater Vulnerability Matrix</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Ordered by priority screening index • Click any ward row to inspect detailed metrics
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 flex-wrap">
                    {/* Vulnerability Level Filter Dropdown */}
                    <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs shadow-2xs">
                      <Filter size={13} className="text-sky-600 shrink-0" />
                      <span className="text-slate-500 font-medium text-xs whitespace-nowrap">Risk Level:</span>
                      <select
                        value={levelFilter}
                        onChange={(e) => setLevelFilter(e.target.value as 'all' | 'High' | 'Moderate' | 'Low')}
                        className="bg-transparent font-bold text-slate-800 outline-none cursor-pointer text-xs pr-1"
                      >
                        <option value="all">All Vulnerabilities ({levelCounts.all})</option>
                        <option value="High">High Vulnerability ({levelCounts.high})</option>
                        <option value="Moderate">Moderate Vulnerability ({levelCounts.moderate})</option>
                        <option value="Low">Low Vulnerability ({levelCounts.low})</option>
                      </select>
                    </div>

                    {/* Search input with icon */}
                    <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs w-44 sm:w-52 shrink-0 shadow-2xs">
                      <Search size={13} className="text-slate-400 shrink-0" />
                      <input
                        type="text"
                        placeholder="Filter ward name / no..."
                        value={tableSearch}
                        onChange={(e) => setTableSearch(e.target.value)}
                        className="bg-transparent w-full font-medium text-slate-800 placeholder-slate-400 outline-none text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[900px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase font-semibold text-[11px] tracking-wider select-none bg-slate-50/50">
                        <th className="py-2.5 pl-4 pr-2 whitespace-nowrap min-w-[180px]">Ward</th>
                        {(!selectedMunicipality || selectedMunicipality === 'none') && (
                          <th className="py-2.5 px-3 whitespace-nowrap">Zone</th>
                        )}
                        <th className="py-2.5 px-3 whitespace-nowrap cursor-pointer hover:text-slate-800" onClick={() => toggleSort('rainfall_mm')}>
                          <div className="flex items-center gap-1">
                            <span>Rainfall (mm)</span>
                            <ArrowUpDown size={11} className="shrink-0" />
                          </div>
                        </th>
                        <th className="py-2.5 px-3 whitespace-nowrap cursor-pointer hover:text-slate-800" onClick={() => toggleSort('drainage_density')}>
                          <div className="flex items-center gap-1">
                            <span>Drainage Length (km)</span>
                            <ArrowUpDown size={11} className="shrink-0" />
                          </div>
                        </th>
                        <th className="py-2.5 px-3 whitespace-nowrap cursor-pointer hover:text-slate-800" onClick={() => toggleSort('drainage_density')}>
                          <div className="flex items-center gap-1">
                            <span>Drainage Density (km/km²)</span>
                            <ArrowUpDown size={11} className="shrink-0" />
                          </div>
                        </th>
                        <th className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap cursor-pointer hover:text-slate-800" onClick={() => toggleSort('vulnerability_score')}>
                          <div className="flex items-center justify-end gap-1">
                            <span>Vulnerability Rating</span>
                            <ArrowUpDown size={11} className="shrink-0" />
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {filteredTableWards.map(ward => {
                        const isSelected = isSameWard(ward.ward_id || ward.ward_no, targetWardQuery);
                        const isGapRow = Boolean(focusedGap?.wardId && isSameWard(ward.ward_id || ward.ward_no, focusedGap.wardId));

                        return (
                          <tr
                            key={ward.ward_id}
                            onClick={() => {
                              handleWardSelect(ward.ward_id);
                            }}
                            className={`hover:bg-slate-50 cursor-pointer transition-colors ${isGapRow
                              ? 'bg-indigo-50/80 border-l-4 border-l-indigo-500 font-bold'
                              : isSelected
                                ? 'bg-sky-50/60 font-bold'
                                : ''
                              }`}
                          >
                            <td className="py-2.5 pl-4 pr-2 text-slate-800 whitespace-nowrap">
                              <span className="font-bold">Ward {ward.ward_no}: {ward.ward_name}</span>
                              {isGapRow && (
                                <span className="ml-1.5 text-[10px] bg-indigo-600 text-white px-1.5 py-0.2 rounded font-extrabold whitespace-nowrap">
                                  ⚡ Gap Focus
                                </span>
                              )}
                              {!isGapRow && isSelected && (
                                <span className="ml-1.5 text-[10px] bg-sky-600 text-white px-1.5 py-0.2 rounded font-extrabold whitespace-nowrap">
                                  Selected
                                </span>
                              )}
                            </td>
                            {(!selectedMunicipality || selectedMunicipality === 'none') && (
                              <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                                {ward.ward_no <= 32 ? 'Tadepalli' : 'Mangalagiri'}
                              </td>
                            )}
                            <td className="py-2.5 px-3 font-bold text-sky-700 whitespace-nowrap">
                              {ward.rainfall_mm.toFixed(1)}
                            </td>
                            <td className="py-2.5 px-3 font-bold text-slate-700 whitespace-nowrap">
                              {ward.drainage_length_km.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 font-bold text-indigo-700 whitespace-nowrap">
                              {ward.drainage_density.toFixed(2)}
                            </td>
                            <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                              <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${ward.vulnerability_level === 'High'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : ward.vulnerability_level === 'Moderate'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                }`}>
                                {ward.vulnerability_level === 'High' ? (ward.vulnerability_score > 75 ? 'Critical' : 'High') : ward.vulnerability_level === 'Moderate' ? 'Medium' : 'Low'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            /* State B — Ward Selected: Dedicated Ward Deep-Dive Drilldown */
            activeWardRecord ? (
              <div className="card-glow rounded-2xl p-5 bg-white border border-slate-200/90 shadow-sm space-y-4">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <div className="w-7 h-7 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700 font-black text-xs">
                        W{activeWardRecord.ward_no}
                      </div>
                      <h3 className="text-lg font-extrabold text-slate-900 tracking-tight">
                        Ward {activeWardRecord.ward_no}: {activeWardRecord.ward_name}
                      </h3>
                      <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border shadow-2xs ${activeWardRecord.vulnerability_level === 'High'
                        ? 'bg-rose-50 text-rose-700 border-rose-200 ring-1 ring-rose-200/50'
                        : activeWardRecord.vulnerability_level === 'Moderate'
                          ? 'bg-amber-50 text-amber-700 border-amber-200 ring-1 ring-amber-200/50'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-1 ring-emerald-200/50'
                        }`}>
                        <span className={`w-2 h-2 rounded-full ${activeWardRecord.vulnerability_level === 'High'
                          ? 'bg-rose-500 animate-pulse'
                          : activeWardRecord.vulnerability_level === 'Moderate'
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                          }`} />
                        {activeWardRecord.vulnerability_level} Vulnerability ({activeWardRecord.vulnerability_score}/100)
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleScopeChange('corporation')}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 hover:text-slate-900 rounded-lg transition-colors self-start sm:self-center cursor-pointer shrink-0"
                  >
                    <X size={13} />
                    <span>Clear Selection</span>
                  </button>
                </div>

                {/* Ward Detailed Metric Grid (6 Elevated Cards) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div className="p-3 rounded-xl bg-white border border-slate-200 flex flex-col justify-between hover:border-slate-300 hover:shadow-xs transition-all">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Catchment Area</span>
                      <div className="p-1 rounded-md bg-slate-50 border border-slate-200/60 shadow-2xs">
                        <Maximize2 size={12} className="text-sky-600" />
                      </div>
                    </div>
                    <p className="text-base font-black text-slate-900 tracking-tight">{(activeWardRecord.ward_area_km2 ?? 0).toFixed(2)} <span className="text-xs font-semibold text-slate-500">km²</span></p>
                  </div>

                  <div className="p-3 rounded-xl bg-white border border-slate-200 flex flex-col justify-between hover:border-slate-300 hover:shadow-xs transition-all">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Built-Up Coverage</span>
                      <div className="p-1 rounded-md bg-slate-50 border border-slate-200/60 shadow-2xs">
                        <Building2 size={12} className="text-orange-500" />
                      </div>
                    </div>
                    <p className="text-base font-black text-slate-900 tracking-tight">{(activeWardRecord.builtup_percentage ?? 0).toFixed(1)}%</p>
                  </div>

                  <div className="p-3 rounded-xl bg-white border border-slate-200 flex flex-col justify-between hover:border-slate-300 hover:shadow-xs transition-all">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Vegetation Area</span>
                      <div className="p-1 rounded-md bg-slate-50 border border-slate-200/60 shadow-2xs">
                        <Trees size={12} className="text-emerald-600" />
                      </div>
                    </div>
                    <p className="text-base font-black text-slate-900 tracking-tight">{(activeWardRecord.vegetation_percentage ?? 0).toFixed(1)}%</p>
                  </div>

                  <div className="p-3 rounded-xl bg-white border border-slate-200 flex flex-col justify-between hover:border-slate-300 hover:shadow-xs transition-all">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Population Density</span>
                      <div className="p-1 rounded-md bg-slate-50 border border-slate-200/60 shadow-2xs">
                        <Users size={12} className="text-indigo-600" />
                      </div>
                    </div>
                    <p className="text-base font-black text-slate-900 tracking-tight">
                      {Math.round(activeWardRecord.population_density ?? 0).toLocaleString('en-IN')} <span className="text-[11px] font-semibold text-slate-500">/km²</span>
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-white border border-slate-200 flex flex-col justify-between hover:border-slate-300 hover:shadow-xs transition-all">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Water Body Density</span>
                      <div className="p-1 rounded-md bg-slate-50 border border-slate-200/60 shadow-2xs">
                        <Waves size={12} className="text-cyan-600" />
                      </div>
                    </div>
                    <p className="text-base font-black text-slate-900 tracking-tight">{(activeWardRecord.water_body_density ?? 0).toFixed(2)}</p>
                  </div>

                  <div className="p-3 rounded-xl bg-white border border-slate-200 flex flex-col justify-between hover:border-slate-300 hover:shadow-xs transition-all">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Avg Drain Depth</span>
                      <div className="p-1 rounded-md bg-slate-50 border border-slate-200/60 shadow-2xs">
                        <Droplet size={12} className="text-blue-600" />
                      </div>
                    </div>
                    <p className="text-base font-black text-slate-900 tracking-tight">
                      {(activeWardRecord.average_drainage_depth_m ?? 0) > 0 ? (
                        <>{(activeWardRecord.average_drainage_depth_m ?? 0).toFixed(2)} <span className="text-xs font-semibold text-slate-500">m</span></>
                      ) : (
                        <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">No Drains</span>
                      )}
                    </p>
                  </div>
                </div>

                {/* ── Component Factor Breakdown & Weighted Attribution ── */}
                <div className="p-4 sm:p-5 bg-gradient-to-br from-slate-50/90 via-sky-50/20 to-indigo-50/20 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4">

                  {/* Header & Score Summary */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/70">
                    <div>
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-sky-100 text-sky-700">
                          <Sliders size={14} />
                        </div>
                        <h4 className="text-xs sm:text-sm font-extrabold text-slate-800 tracking-tight">
                          Vulnerability Factor Contribution Breakdown
                        </h4>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs">
                      <span className="text-[11px] font-bold text-slate-500">Composite Score:</span>
                      <span className={`text-sm font-black ${(activeWardRecord.vulnerability_score ?? 0) >= 70 ? 'text-rose-600' :
                        (activeWardRecord.vulnerability_score ?? 0) >= 50 ? 'text-amber-600' : 'text-emerald-600'
                        }`}>
                        {activeWardRecord.vulnerability_score ?? 0}
                      </span>
                      <span className="text-[10px] text-slate-400 font-semibold">/ 100</span>
                    </div>
                  </div>

                  {/* 4 Factor Interactive Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">

                    {/* Card 1: Drainage Deficit */}
                    <div className="bg-white rounded-xl p-3.5 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-sm hover:border-rose-300 transition-all">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-1.5">
                            <div className="p-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-100">
                              <Wind size={14} />
                            </div>
                            <span className="text-xs font-bold text-slate-800">Drainage Deficit</span>
                          </div>
                          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
                            40% Wt
                          </span>
                        </div>

                        <div className="flex items-baseline justify-between mt-2 mb-1.5">
                          <div>
                            <span className="text-xl font-black text-slate-900">{activeWardRecord.drainage_deficit_score ?? 0}%</span>
                            <span className="text-[10px] text-slate-400 font-medium ml-1">deficit</span>
                          </div>
                          <span className="text-[11px] font-black text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                            +{((Number(activeWardRecord.drainage_deficit_score ?? 0)) * 0.40).toFixed(1)} pts
                          </span>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-2">
                          <div
                            className="h-full bg-gradient-to-r from-rose-500 to-red-600 rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(100, Math.max(0, activeWardRecord.drainage_deficit_score ?? 0))}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px]">
                        <span className="text-slate-500 font-medium truncate">
                          {(activeWardRecord.drainage_length_km ?? 0) > 0 ? `${(activeWardRecord.drainage_length_km ?? 0).toFixed(2)} km length` : 'Zero drains'}
                        </span>
                        <span className={`font-bold ${(activeWardRecord.drainage_deficit_score ?? 0) >= 80 ? 'text-rose-600' : 'text-slate-600'}`}>
                          {(activeWardRecord.drainage_deficit_score ?? 0) >= 80 ? 'Critical' : 'Moderate'}
                        </span>
                      </div>
                    </div>

                    {/* Card 2: Built-Up Intensity */}
                    <div className="bg-white rounded-xl p-3.5 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-sm hover:border-orange-300 transition-all">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-1.5">
                            <div className="p-1.5 rounded-lg bg-orange-50 text-orange-600 border border-orange-100">
                              <Building2 size={14} />
                            </div>
                            <span className="text-xs font-bold text-slate-800">Built-Up Impervious</span>
                          </div>
                          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-orange-100 text-orange-700">
                            25% Wt
                          </span>
                        </div>

                        <div className="flex items-baseline justify-between mt-2 mb-1.5">
                          <div>
                            <span className="text-xl font-black text-slate-900">{activeWardRecord.builtup_intensity_score ?? 0}%</span>
                            <span className="text-[10px] text-slate-400 font-medium ml-1">intensity</span>
                          </div>
                          <span className="text-[11px] font-black text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full border border-orange-200">
                            +{((Number(activeWardRecord.builtup_intensity_score ?? 0)) * 0.25).toFixed(1)} pts
                          </span>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-2">
                          <div
                            className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(100, Math.max(0, activeWardRecord.builtup_intensity_score ?? 0))}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px]">
                        <span className="text-slate-500 font-medium truncate">
                          {(activeWardRecord.builtup_percentage ?? 0).toFixed(1)}% footprint
                        </span>
                        <span className="font-bold text-slate-600">
                          {(activeWardRecord.builtup_intensity_score ?? 0) >= 50 ? 'High Runoff' : 'Low Runoff'}
                        </span>
                      </div>
                    </div>

                    {/* Card 3: Pop Exposure */}
                    <div className="bg-white rounded-xl p-3.5 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-sm hover:border-amber-300 transition-all">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-1.5">
                            <div className="p-1.5 rounded-lg bg-amber-50 text-amber-600 border border-amber-100">
                              <Users size={14} />
                            </div>
                            <span className="text-xs font-bold text-slate-800">Population Exposure</span>
                          </div>
                          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-100 text-amber-700">
                            20% Wt
                          </span>
                        </div>

                        <div className="flex items-baseline justify-between mt-2 mb-1.5">
                          <div>
                            <span className="text-xl font-black text-slate-900">{activeWardRecord.population_exposure_score ?? 0}%</span>
                            <span className="text-[10px] text-slate-400 font-medium ml-1">exposure</span>
                          </div>
                          <span className="text-[11px] font-black text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                            +{((Number(activeWardRecord.population_exposure_score ?? 0)) * 0.20).toFixed(1)} pts
                          </span>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-2">
                          <div
                            className="h-full bg-gradient-to-r from-yellow-400 to-amber-500 rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(100, Math.max(0, activeWardRecord.population_exposure_score ?? 0))}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px]">
                        <span className="text-slate-500 font-medium truncate">
                          {Math.round(activeWardRecord.population_density ?? 0).toLocaleString('en-IN')}/km²
                        </span>
                        <span className="font-bold text-slate-600">
                          Exposure Index
                        </span>
                      </div>
                    </div>

                    {/* Card 4: Vegetation Deficit */}
                    <div className="bg-white rounded-xl p-3.5 border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:shadow-sm hover:border-indigo-300 transition-all">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-1.5">
                            <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-100">
                              <Trees size={14} />
                            </div>
                            <span className="text-xs font-bold text-slate-800">Vegetation Deficit</span>
                          </div>
                          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">
                            15% Wt
                          </span>
                        </div>

                        <div className="flex items-baseline justify-between mt-2 mb-1.5">
                          <div>
                            <span className="text-xl font-black text-slate-900">{activeWardRecord.vegetation_deficit_score ?? 0}%</span>
                            <span className="text-[10px] text-slate-400 font-medium ml-1">deficit</span>
                          </div>
                          <span className="text-[11px] font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                            +{((Number(activeWardRecord.vegetation_deficit_score ?? 0)) * 0.15).toFixed(1)} pts
                          </span>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-2">
                          <div
                            className="h-full bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(100, Math.max(0, activeWardRecord.vegetation_deficit_score ?? 0))}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px]">
                        <span className="text-slate-500 font-medium truncate">
                          {(activeWardRecord.vegetation_percentage ?? 0).toFixed(1)}% green cover
                        </span>
                        <span className="font-bold text-slate-600">
                          {(activeWardRecord.vegetation_percentage ?? 0) < 20 ? 'Low Canopy' : 'Good Canopy'}
                        </span>
                      </div>
                    </div>

                  </div>
                </div>
              </div>
            ) : (
              <div className="card-glow rounded-xl p-6 text-center text-xs font-bold text-slate-500 bg-white border border-slate-200">
                Please select a ward from the dropdown to inspect its stormwater metrics.
              </div>
            )
          )}
        </>
      )}

    </div>
  );
};
