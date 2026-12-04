import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Ward, WardYearlyData, InfrastructureGap } from '../types';
import { api } from '../services/api';
import * as echarts from 'echarts';
import { FocusedInspectionBanner } from '../components/FocusedInspectionBanner';
import {
  Users, Droplet, Layers, TrendingUp, MapPin,
  ChevronDown, AlertTriangle, RefreshCw,
  Compass, BarChart3, Sparkles
} from 'lucide-react';
import { hasValidData, setupDynamicAxisLegendSync } from '../utils/dataValidation';
import { isSameWard } from '../utils/wardFilters';

interface WardIntelProps {
  wards: Ward[];
  selectedWard: string | null;
  onWardSelect: (wardId: string | null) => void;
  selectedYear: number;
  onExplainWithAi?: (promptText: string, wardId?: string) => void;
  focusedGap?: InfrastructureGap | null;
  onClearFocus?: () => void;
}

type ChartTab = 'utilities' | 'sewerage';

// ─── Chart tab definitions ────────────────────────────────────────────────────
const CHART_TABS: { id: ChartTab; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  { id: 'utilities', label: 'Water Supply & Deficit', shortLabel: 'Water', icon: <Droplet size={13} /> },
  { id: 'sewerage', label: 'Sewer & Wastewater Load', shortLabel: 'Sewer', icon: <TrendingUp size={13} /> },
];

// ─── Native Searchable Ward Select Dropdown ───────────────────────────────────
const WardCombobox: React.FC<{
  wards: Ward[];
  selectedWard: string | null;
  onWardSelect: (wardId: string) => void;
}> = ({ wards, selectedWard, onWardSelect }) => {
  const activeWard = wards.find(w => isSameWard(w.ward_id || w.ward_no, selectedWard)) || wards[0] || null;

  return (
    <div className="relative w-full">
      <MapPin size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sky-600 pointer-events-none z-10" />
      <select
        value={activeWard?.ward_id || selectedWard || ''}
        onChange={(e) => onWardSelect(e.target.value)}
        className="w-full bg-white hover:bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-9 py-2 text-xs font-extrabold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/20 cursor-pointer shadow-2xs appearance-none transition-all"
        aria-label="Select Ward"
      >
        {wards.length === 0 ? (
          <option value="">No Wards Available</option>
        ) : (
          wards.map(w => (
            <option key={w.ward_id} value={w.ward_id}>
              Ward {w.ward_no}: {w.ward_name} ({w.ward_no <= 32 ? 'Tadepalli' : 'Mangalagiri'} Zone)
            </option>
          ))
        )}
      </select>
      <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none z-10" />
    </div>
  );
};

// ─── Stat Card ────────────────────────────────────────────────────────────────
const StatCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  valueColor?: string;
}> = ({ icon, label, value, sub, valueColor = 'text-slate-900' }) => {
  if (!hasValidData(value)) return null;
  return (
    <div className="card-glow rounded-xl p-3.5 sm:p-4 flex flex-col justify-between h-full min-w-0 bg-white shadow-xs border border-slate-200">
      <div className="flex items-start gap-1.5 min-w-0">
        <div className="flex-shrink-0 mt-0.5">{icon}</div>
        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider leading-snug break-words min-w-0 flex-1">
          {label}
        </span>
      </div>
      <p className={`text-xl sm:text-[22px] font-extrabold leading-tight my-1.5 break-words ${valueColor}`}>
        {value}
      </p>
      <p className="text-xs text-slate-500 leading-tight break-words mt-auto">
        {sub}
      </p>
    </div>
  );
};

// ─── Loading State ────────────────────────────────────────────────────────────
const LoadingState: React.FC<{ wardName?: string }> = ({ wardName }) => (
  <div className="card-glow rounded-xl flex flex-col items-center justify-center gap-4 py-20 text-center">
    <div className="w-12 h-12 rounded-full bg-brand-teal/10 flex items-center justify-center">
      <Compass size={24} className="text-brand-teal animate-spin" />
    </div>
    <div>
      <p className="text-sm font-bold text-brand-text">Loading Historical Data</p>
      {wardName && (
        <p className="text-xs text-brand-muted mt-1">
          Retrieving historical records for <span className="font-semibold">{wardName}</span>…
        </p>
      )}
    </div>
  </div>
);

// ─── Error State ──────────────────────────────────────────────────────────────
const ErrorState: React.FC<{ onRetry: () => void }> = ({ onRetry }) => (
  <div className="card-glow rounded-xl flex flex-col items-center justify-center gap-4 py-20 text-center">
    <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center">
      <AlertTriangle size={22} className="text-red-500" />
    </div>
    <div>
      <p className="text-sm font-bold text-brand-text">Unable to Load Historical Data</p>
      <p className="text-xs text-brand-muted mt-1 max-w-xs mx-auto">
        The ward history could not be retrieved. This may be a temporary connectivity issue.
      </p>
    </div>
    <button
      onClick={onRetry}
      className="flex items-center gap-2 px-4 py-2 bg-brand-teal hover:bg-brand-teallight text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-sm"
    >
      <RefreshCw size={13} />
      <span>Retry</span>
    </button>
  </div>
);

// ─── Empty State ──────────────────────────────────────────────────────────────
const EmptyState: React.FC = () => (
  <div className="card-glow rounded-xl flex flex-col items-center justify-center gap-4 py-20 text-center">
    <div className="w-12 h-12 rounded-full bg-slate-50 border border-brand-border flex items-center justify-center">
      <BarChart3 size={22} className="text-brand-muted" />
    </div>
    <div>
      <p className="text-sm font-bold text-brand-text">No Historical Data Available</p>
      <p className="text-xs text-brand-muted mt-1 max-w-xs mx-auto">
        No multi-year records were found for this ward. Data may not yet be ingested for this boundary.
      </p>
    </div>
  </div>
);

// ─── No Ward Selected State ───────────────────────────────────────────────────
const NoWardSelectedState: React.FC = () => (
  <div className="card-glow rounded-xl flex flex-col items-center justify-center gap-4 py-20 text-center bg-white border border-slate-200 shadow-xs">
    <div className="w-12 h-12 rounded-full bg-sky-50 border border-sky-200 flex items-center justify-center">
      <MapPin size={22} className="text-sky-600" />
    </div>
    <div>
      <p className="text-sm font-bold text-slate-900">No Ward Selected</p>
      <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto font-medium">
        Please select a ward from the dropdown above to inspect historical demand, supply, and infrastructure trends.
      </p>
    </div>
  </div>
);


//// ─── Water Supply & Deficit Chart Panel ────────────────────────────────────────
const WaterChartPanel: React.FC<{ historyData: WardYearlyData[] }> = ({ historyData }) => {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const myChart = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (historyData.length === 0 || !chartRef.current) return;

    if (myChart.current) {
      myChart.current.dispose();
    }

    const chartInstance = echarts.init(chartRef.current);
    myChart.current = chartInstance;

    const sortedData = [...historyData].sort((a, b) => a.year - b.year);
    const dataset = sortedData;
    const years = dataset.map(d => d.year.toString());

    const option: echarts.EChartsOption = {
      title: {
        text: 'Potable Water Supply vs. Demand & Deficit Trajectory',
        textStyle: { color: '#0f172a', fontSize: 12, fontFamily: 'Outfit', fontWeight: 'bold' },
        left: 'center',
        top: 4
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross', lineStyle: { color: '#94a3b8', type: 'dashed' } },
        textStyle: { fontSize: 12, fontFamily: 'Outfit' },
        valueFormatter: (val: any) => `${typeof val === 'number' ? val.toFixed(2) : val} MLD`
      },
      legend: {
        data: ['Daily Water Demand', 'Daily Water Supply', 'Water Supply Deficit'],
        textStyle: { color: '#475569', fontSize: 11 },
        bottom: 0,
        itemGap: 12
      },
      grid: { top: 38, bottom: 40, left: 45, right: 20 },
      xAxis: {
        type: 'category',
        data: years,
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: {
          color: '#475569',
          fontSize: 11,
          formatter: (val: string, index: number) => (index === 0 ? val : `'${val.slice(2)}`)
        }
      },
      yAxis: {
        type: 'value',
        name: 'Volume (MLD)',
        nameTextStyle: { color: '#64748b', fontSize: 10 },
        min: 0,
        axisLabel: {
          color: '#475569',
          fontSize: 11,
          formatter: (val: number) => val.toFixed(1)
        },
        splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } }
      },
      series: [
        {
          name: 'Daily Water Demand',
          type: 'line',
          smooth: 0.25,
          data: dataset.map(d => d.water_demand_mld),
          itemStyle: { color: '#ef4444' },
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: { width: 2.5, color: '#ef4444' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(239, 68, 68, 0.18)' },
              { offset: 1, color: 'rgba(239, 68, 68, 0.02)' }
            ])
          }
        },
        {
          name: 'Daily Water Supply',
          type: 'line',
          smooth: 0.25,
          data: dataset.map(d => d.water_supply_mld),
          itemStyle: { color: '#10b981' },
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: { width: 2.5, color: '#10b981' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(16, 185, 129, 0.16)' },
              { offset: 1, color: 'rgba(16, 185, 129, 0.02)' }
            ])
          }
        },
        {
          name: 'Water Supply Deficit',
          type: 'line',
          smooth: 0.25,
          data: dataset.map(d => Number(Math.max(0, d.water_demand_mld - d.water_supply_mld).toFixed(2))),
          itemStyle: { color: '#8b5cf6' },
          symbol: 'circle',
          symbolSize: 5,
          lineStyle: { width: 2, type: 'dashed', color: '#8b5cf6' }
        }
      ]
    };

    chartInstance.setOption(option);
    setupDynamicAxisLegendSync(chartInstance, [
      { index: 0, name: 'Volume (MLD)', seriesNames: ['Daily Water Demand', 'Daily Water Supply', 'Water Supply Deficit'] }
    ]);

    const handleResize = () => chartInstance.resize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      chartInstance.dispose();
    };
  }, [historyData]);

  return <div ref={chartRef} className="w-full h-full" />;
};

// ─── Sewer & Wastewater Load Chart Panel ──────────────────────────────────────
const SewerChartPanel: React.FC<{ historyData: WardYearlyData[] }> = ({ historyData }) => {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const myChart = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (historyData.length === 0 || !chartRef.current) return;

    if (myChart.current) {
      myChart.current.dispose();
    }

    const chartInstance = echarts.init(chartRef.current);
    myChart.current = chartInstance;

    const sortedData = [...historyData].sort((a, b) => a.year - b.year);
    const dataset = sortedData;
    const years = dataset.map(d => d.year.toString());

    const option: echarts.EChartsOption = {
      title: {
        text: 'Sewer Inflow (80% of Supply) vs. Demand & Coverage %',
        textStyle: { color: '#0f172a', fontSize: 12, fontFamily: 'Outfit', fontWeight: 'bold' },
        left: 'center',
        top: 4
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross', lineStyle: { color: '#94a3b8', type: 'dashed' } },
        textStyle: { fontSize: 12, fontFamily: 'Outfit' },
        formatter: (params: any) => {
          if (!Array.isArray(params) || params.length === 0) return '';
          let html = `<div style="font-weight:700;margin-bottom:4px;">Year ${params[0].axisValue}</div>`;
          params.forEach(item => {
            const valStr = item.seriesName === 'Sewer Network Coverage'
              ? `${Number(item.value).toFixed(1)}%`
              : `${Number(item.value).toFixed(2)} MLD`;
            html += `<div style="display:flex;align-items:center;gap:6px;margin:2px 0;">
              <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background-color:${item.color};"></span>
              <span style="color:#64748b;font-size:11px;">${item.seriesName}:</span>
              <span style="font-weight:700;margin-left:auto;">${valStr}</span>
            </div>`;
          });
          return html;
        }
      },
      legend: {
        data: ['Sewage Inflow (80% Supply)', 'Sewer Demand Capacity', 'Sewer Network Coverage'],
        textStyle: { color: '#475569', fontSize: 11 },
        bottom: 0,
        itemGap: 12
      },
      grid: { top: 38, bottom: 40, left: 45, right: 45 },
      xAxis: {
        type: 'category',
        data: years,
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: {
          color: '#475569',
          fontSize: 11,
          formatter: (val: string, index: number) => (index === 0 ? val : `'${val.slice(2)}`)
        }
      },
      yAxis: [
        {
          type: 'value',
          name: 'Volume (MLD)',
          nameTextStyle: { color: '#64748b', fontSize: 10 },
          min: 0,
          axisLabel: {
            color: '#475569',
            fontSize: 11,
            formatter: (val: number) => val.toFixed(1)
          },
          splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } }
        },
        {
          type: 'value',
          name: 'Coverage %',
          nameTextStyle: { color: '#64748b', fontSize: 10 },
          min: 0,
          max: 100,
          axisLabel: {
            color: '#475569',
            fontSize: 11,
            formatter: (val: number) => `${val}%`
          },
          splitLine: { show: false }
        }
      ],
      series: [
        {
          name: 'Sewage Inflow (80% Supply)',
          type: 'line',
          smooth: 0.25,
          data: dataset.map(d => Number((d.water_supply_mld * 0.80).toFixed(2))),
          itemStyle: { color: '#a855f7' },
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: { width: 2.5, color: '#a855f7' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(168, 85, 247, 0.20)' },
              { offset: 1, color: 'rgba(168, 85, 247, 0.02)' }
            ])
          }
        },
        {
          name: 'Sewer Demand Capacity',
          type: 'line',
          smooth: 0.25,
          data: dataset.map(d => Number((d.water_demand_mld * 0.80).toFixed(2))),
          itemStyle: { color: '#ef4444' },
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: { width: 2, type: 'dashed', color: '#ef4444' }
        },
        {
          name: 'Sewer Network Coverage',
          type: 'line',
          yAxisIndex: 1,
          smooth: 0.25,
          data: dataset.map(d => Number(d.sewer_coverage_percentage.toFixed(1))),
          itemStyle: { color: '#06b6d4' },
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: { width: 2, color: '#06b6d4' }
        }
      ]
    };

    chartInstance.setOption(option);
    setupDynamicAxisLegendSync(chartInstance, [
      { index: 0, name: 'Volume (MLD)', seriesNames: ['Sewage Inflow (80% Supply)', 'Sewer Demand Capacity'] },
      { index: 1, name: 'Coverage %', seriesNames: ['Sewer Network Coverage'] }
    ]);

    const handleResize = () => chartInstance.resize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      chartInstance.dispose();
    };
  }, [historyData]);

  return <div ref={chartRef} className="w-full h-full" />;
};

// ─── Main Component ───────────────────────────────────────────────────────────
export const WardIntel: React.FC<WardIntelProps> = ({
  wards, selectedWard, onWardSelect, selectedYear, onExplainWithAi, focusedGap = null, onClearFocus
}) => {
  const [historyData, setHistoryData] = useState<WardYearlyData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Automatically select the first valid ward if no ward is currently selected or if the selected ward is invalid for current scope
  useEffect(() => {
    if (wards.length > 0) {
      const currentValid = selectedWard ? wards.find(w => isSameWard(w.ward_id || w.ward_no, selectedWard)) : null;
      if (!currentValid) {
        onWardSelect(wards[0].ward_id);
      }
    }
  }, [wards, selectedWard]);

  // Clear history if selected ward is cleared or invalid for current municipality
  useEffect(() => {
    if (selectedWard && wards.length > 0) {
      const exists = wards.some(w => isSameWard(w.ward_id || w.ward_no, selectedWard));
      if (!exists) {
        setHistoryData([]);
      }
    }
  }, [selectedWard, wards]);

  // Fetch historical data cleanly on selectedWard change
  const loadHistory = useCallback(() => {
    if (!selectedWard) return;
    setLoading(true);
    setError(null);
    api.getWardHistory(selectedWard)
      .then(data => {
        setHistoryData(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load ward history:', err);
        setError('Failed to load ward history.');
        setLoading(false);
      });
  }, [selectedWard]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const activeWard = wards.find(w => isSameWard(w.ward_id || w.ward_no, selectedWard)) || null;
  const activeYearData = historyData.find(d => d.year === selectedYear) || null;
  const deficit = activeYearData
    ? Math.max(0, activeYearData.water_demand_mld - activeYearData.water_supply_mld)
    : 0;

  return (
    <div className="space-y-4 max-w-full">

      {/* ── 1. Unified Page Header + Ward Selector ──────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
        {/* Left — title block */}
        <div>
          <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 tracking-tight leading-tight">
            Ward Intelligence Registry
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            {wards.length} ward{wards.length !== 1 ? 's' : ''} in administrative scope · Historical analytics &amp; diagnostics
          </p>
        </div>

        {/* Right — ward selector */}
        <div className="w-full sm:max-w-sm sm:ml-auto">
          <WardCombobox
            wards={wards}
            selectedWard={selectedWard}
            onWardSelect={onWardSelect}
          />
        </div>
      </div>

      {/* ── 2. Focused Inspection Banner ────────────────────────────────────── */}
      {focusedGap && (
        <FocusedInspectionBanner
          gap={focusedGap}
          onClearFocus={onClearFocus || (() => { })}
        />
      )}

      {/* ── 3–6. Ward Detail (only when a ward is selected) ─────────────────── */}
      {!selectedWard ? (
        <NoWardSelectedState />
      ) : (
        <>
          {/* ── 4. Current Snapshot KPIs ─────────────────────────────────────── */}
          {activeYearData && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <div className="h-4 w-0.5 rounded bg-brand-teal" />
                  <h4 className="text-sm font-bold text-slate-900">
                    Current Snapshot — {selectedYear}{activeWard ? ` (Ward ${activeWard.ward_no}: ${activeWard.ward_name})` : ''}
                  </h4>
                </div>
                <div className="flex items-center gap-2">
                  {deficit > 0.2 && (
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full border flex-shrink-0 bg-red-50 text-red-700 border-red-200">
                      ⚠ Water Deficit: {deficit.toFixed(2)} MLD
                    </span>
                  )}
                  {onExplainWithAi && activeWard && (
                    <button
                      type="button"
                      onClick={() => onExplainWithAi(`Explain historical trends, water supply, demand, and sewer metrics for Ward ${activeWard.ward_no}: ${activeWard.ward_name} in ${selectedYear}`, activeWard.ward_id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer"
                    >
                      <Sparkles size={13} />
                      <span>Explain with AI</span>
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <StatCard
                  icon={<Compass size={14} className="text-emerald-500" />}
                  label="Ward Area"
                  value={`${(activeWard?.ward_area_km2 ?? activeYearData.ward_area_km2 ?? 0).toFixed(2)} km²`}
                  sub="Spatial extent"
                  valueColor="text-emerald-700"
                />
                <StatCard
                  icon={<Users size={14} className="text-sky-500" />}
                  label="Ward Population"
                  value={activeYearData.population_total.toLocaleString('en-IN')}
                  sub={`${activeYearData.households_total.toLocaleString('en-IN')} households`}
                  valueColor="text-sky-700"
                />
                <StatCard
                  icon={<Layers size={14} className="text-teal-500" />}
                  label="Built-Up Area"
                  value={`${activeYearData.builtup_area_km2.toFixed(2)} km²`}
                  sub={`${activeYearData.builtup_percentage.toFixed(0)}% footprint`}
                  valueColor="text-teal-700"
                />
                <StatCard
                  icon={<Droplet size={14} className="text-blue-500" />}
                  label="Daily Water Supply"
                  value={`${activeYearData.water_supply_mld.toFixed(2)} MLD`}
                  sub={`Deficit: ${deficit.toFixed(1)} MLD`}
                  valueColor="text-blue-700"
                />
                <StatCard
                  icon={<TrendingUp size={14} className="text-purple-500" />}
                  label="Sewer Network Inflow"
                  value={`${(activeYearData.water_supply_mld * 0.80).toFixed(2)} MLD`}
                  sub={`${activeYearData.sewer_coverage_percentage.toFixed(0)}% coverage`}
                  valueColor="text-purple-700"
                />
              </div>
            </div>
          )}

          {/* ── 5. Historical Trends (2 Separate Graphs in Single Row) ───────── */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="h-4 w-0.5 rounded bg-brand-teal" />
              <h4 className="text-sm font-bold text-slate-900">
                Historical &amp; Telemetry Trends ({historyData.length > 0 ? `${Math.min(...historyData.map(d => d.year))}–${Math.max(...historyData.map(d => d.year))}` : '2017–2026'})
              </h4>
            </div>

            {loading ? (
              <LoadingState wardName={activeWard?.ward_name} />
            ) : error ? (
              <ErrorState onRetry={loadHistory} />
            ) : historyData.length === 0 ? (
              <EmptyState />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* 1. Water Supply & Deficit Card */}
                <div className="card-glow rounded-xl overflow-hidden bg-white border border-slate-200 shadow-xs flex flex-col">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600 border border-blue-200/80">
                        <Droplet size={14} />
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-slate-900">Water Supply &amp; Deficit</h5>
                        <p className="text-[10px] text-slate-500 font-medium">Daily Potable Demand vs. Allocated Supply vs. Shortfall</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      MLD Volume
                    </span>
                  </div>
                  <div className="p-3" style={{ height: '340px' }}>
                    <WaterChartPanel historyData={historyData} />
                  </div>
                </div>

                {/* 2. Sewer & Wastewater Load Card */}
                <div className="card-glow rounded-xl overflow-hidden bg-white border border-slate-200 shadow-xs flex flex-col">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-purple-50 text-purple-600 border border-purple-200/80">
                        <TrendingUp size={14} />
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-slate-900">Sewer &amp; Wastewater Load</h5>
                        <p className="text-[10px] text-slate-500 font-medium">Sewage Generation (80% Inflow) vs. Network Coverage %</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                      MLD &amp; Coverage %
                    </span>
                  </div>
                  <div className="p-3" style={{ height: '340px' }}>
                    <SewerChartPanel historyData={historyData} />
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

