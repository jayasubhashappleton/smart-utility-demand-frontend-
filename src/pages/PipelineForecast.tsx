import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { Ward, WardYearlyData, PipelineLengthForecastItem } from '../types';
import { api } from '../services/api';
import * as echarts from 'echarts';
import {
  Municipality,
  filterWardsByMunicipality,
  extractWardNoFromId,
  getMunicipalityLabel,
  isSameWard
} from '../utils/wardFilters';
import {
  Compass,
  AlertTriangle,
  RefreshCw,
  TrendingUp,
  Filter,
  Search,
  Droplets,
  Zap,
  ShieldCheck,
  Layers,
  Bot,
  Download,
  ChevronRight,
  GitBranch
} from 'lucide-react';
import { PipelineNavIcon } from '../components/icons/GeoIcons';
import { hasValidData, setupDynamicAxisLegendSync } from '../utils/dataValidation';
import { GraphInfoCard } from '../components/GraphInfoCard';

interface PipelineForecastProps {
  wards?: Ward[];
  selectedWard?: string | null;
  onWardSelect?: (wardId: string | null) => void;
  selectedMunicipality?: Municipality;
  onMunicipalitySelect?: (muni: Municipality) => void;
  selectedYear?: number;
  yearlyData?: WardYearlyData[];
  onExplainWithAi?: (promptText: string, wardId?: string) => void;
}

// ─── Standard KPI Card (Identical to Forecasting & UtilityBalance) ────────────
const KpiCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  accentColor?: string;
  valueColor?: string;
}> = ({ icon, label, value, sub, accentColor = 'text-sky-600', valueColor = 'text-slate-900' }) => {
  if (!hasValidData(value)) return null;
  return (
    <div className="card-glow rounded-xl p-3.5 sm:p-4 flex flex-col justify-between h-full bg-white border border-slate-200 shadow-2xs min-w-0 overflow-hidden">
      <div className={`flex items-start gap-1.5 min-w-0 ${accentColor}`}>
        <div className="flex-shrink-0 mt-0.5">{icon}</div>
        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider leading-snug break-words min-w-0 flex-1">{label}</span>
      </div>
      <p className={`text-xl sm:text-[24px] font-extrabold leading-tight tracking-tight my-1 break-words ${valueColor}`}>{value}</p>
      <p className="text-xs text-slate-500 leading-tight break-words mt-auto">{sub}</p>
    </div>
  );
};

// ─── Loading State (Standard across tabs) ──────────────────────────────────────
const LoadingState: React.FC = () => (
  <div className="card-glow rounded-xl flex flex-col items-center justify-center gap-3 py-16 text-center bg-white border border-slate-200 shadow-2xs">
    <div className="w-10 h-10 rounded-full bg-sky-50 flex items-center justify-center">
      <Compass size={20} className="text-sky-600 animate-spin" />
    </div>
    <div>
      <p className="text-xs font-bold text-slate-800">Computing Pipeline Network Projections</p>
      <p className="text-[11px] text-slate-500 mt-0.5">
        Executing Extra Trees Regressor ML pipeline with dynamic CAGR &amp; compound built-up growth…
      </p>
    </div>
  </div>
);

// ─── Error State (Standard across tabs) ────────────────────────────────────────
const ErrorState: React.FC<{ onRetry: () => void; errorMsg?: string | null }> = ({ onRetry, errorMsg }) => (
  <div className="card-glow rounded-xl flex flex-col items-center justify-center gap-3 py-16 text-center bg-white border border-slate-200 shadow-2xs">
    <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
      <AlertTriangle size={20} className="text-red-500" />
    </div>
    <div>
      <p className="text-xs font-bold text-slate-800">Unable to Load Pipeline Forecast Data</p>
      <p className="text-[11px] text-slate-500 mt-0.5 max-w-sm mx-auto">
        {errorMsg || 'The predictive pipeline length calculation could not be computed. Please check connection and try again.'}
      </p>
    </div>
    <button
      onClick={onRetry}
      className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-xs mt-1"
    >
      <RefreshCw size={12} />
      <span>Retry</span>
    </button>
  </div>
);

// ─── Main Component ───────────────────────────────────────────────────────────
export const PipelineForecast: React.FC<PipelineForecastProps> = ({
  wards = [],
  selectedWard = null,
  onWardSelect,
  selectedMunicipality = 'none',
  onMunicipalitySelect,
  selectedYear = 2025,
  yearlyData = [],
  onExplainWithAi
}) => {
  // Scope Mode: 'corporation' (All Wards Overview) | 'ward' (Specific Ward)
  const [scopeMode, setScopeMode] = useState<'corporation' | 'ward'>(selectedWard ? 'ward' : 'corporation');
  const [networkSector, setNetworkSector] = useState<'combined' | 'water' | 'sewer'>('combined');
  const [planningHorizon, setPlanningHorizon] = useState<'short' | 'medium' | 'long'>('long');

  // Custom What-If Growth Parameter
  const [enableCustomGrowth, setEnableCustomGrowth] = useState<boolean>(false);
  const [customGrowthPct, setCustomGrowthPct] = useState<number>(5.0);

  // Table search & filter for All Wards Matrix
  const [tableSearch, setTableSearch] = useState('');
  const [tablePriorityFilter, setTablePriorityFilter] = useState<'all' | 'critical' | 'high' | 'moderate' | 'stable'>('all');

  // Data fetching state
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [singleWardData, setSingleWardData] = useState<PipelineLengthForecastItem[]>([]);
  const [allWardsData, setAllWardsData] = useState<Record<string, PipelineLengthForecastItem[]>>({});

  // Sync mode if selectedWard is passed externally
  useEffect(() => {
    if (selectedWard) {
      setScopeMode('ward');
    }
  }, [selectedWard]);

  // Valid wards filtered by municipality context
  const validWards = useMemo(() => {
    return filterWardsByMunicipality(wards, selectedMunicipality);
  }, [wards, selectedMunicipality]);

  // Currently active ward object
  const activeWardObj = useMemo(() => {
    if (!validWards || !selectedWard) return null;
    return validWards.find(w => isSameWard(w.ward_id || w.ward_no, selectedWard)) || null;
  }, [validWards, selectedWard]);

  const activeWardNo = activeWardObj?.ward_no ?? extractWardNoFromId(selectedWard || '') ?? 1;
  const activeWardName = activeWardObj?.ward_name || (activeWardNo > 0 ? `Ward ${activeWardNo}` : 'Ward 1');
  const activeMuniName = activeWardNo <= 32 ? 'Tadepalli' : 'Mangalagiri';

  const scopeLabel = scopeMode === 'corporation'
    ? (selectedMunicipality === 'none' ? 'All 64 Wards (MTMC Corporation)' : `${getMunicipalityLabel(selectedMunicipality)} (All Wards)`)
    : `Ward ${String(activeWardNo).padStart(2, '0')}: ${activeWardName} (${activeMuniName})`;

  // Determine target planning year from horizon
  const targetYear = useMemo(() => {
    if (planningHorizon === 'short') return 2028;
    if (planningHorizon === 'medium') return 2030;
    return 2035; // long-term
  }, [planningHorizon]);

  const durationLabel = planningHorizon === 'short'
    ? '3-Year'
    : planningHorizon === 'medium'
      ? '5-Year'
      : '10-Year';

  // Scope switcher handler
  const handleScopeChange = (newMode: 'corporation' | 'ward') => {
    setScopeMode(newMode);
    if (newMode === 'corporation') {
      onWardSelect?.(null);
    } else {
      if (validWards.length > 0 && !selectedWard) {
        onWardSelect?.(validWards[0].ward_id);
      }
    }
  };

  // ─── Fetch Forecast Data from /api/pipelength_forcast ───────────────────────────
  const fetchForecast = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const isAll = scopeMode === 'corporation';
      const wardTarget = isAll ? 'AllWards' : (selectedWard || `ward_${activeWardNo}`);

      const response = await api.getPipelineLengthForecast({
        state: 'AndhraPradesh',
        district: 'Guntur',
        municipality: 'Mangalagiri-Tadepalli',
        ward_id: wardTarget,
        year_start: 2026,
        year_end: targetYear,
        annual_building_growth_pct: enableCustomGrowth ? customGrowthPct : undefined
      });

      if (isAll) {
        setAllWardsData(response || {});
      } else {
        setSingleWardData(Array.isArray(response) ? response : []);
      }
    } catch (err: any) {
      console.error('Error fetching pipeline length forecast:', err);
      const msg = err?.response?.data?.detail || err?.message || 'Failed to compute pipeline length forecasts.';
      setError(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setLoading(false);
    }
  }, [scopeMode, selectedWard, activeWardNo, targetYear, enableCustomGrowth, customGrowthPct]);

  useEffect(() => {
    fetchForecast();
  }, [fetchForecast]);

  // ─── Aggregations for Corporation Mode ──────────────────────────────────────
  const aggregatedTimeline = useMemo(() => {
    if (scopeMode === 'ward') {
      return singleWardData.filter(d => d.year <= targetYear);
    }

    // Filter wards based on active municipality
    const wardKeys = Object.keys(allWardsData).filter(wKey => {
      const wNo = extractWardNoFromId(wKey);
      if (!wNo) return true;
      if (selectedMunicipality === 'tadepalli') return wNo <= 32;
      if (selectedMunicipality === 'mangalagiri') return wNo > 32;
      return true;
    });

    const yearlyMap: Record<number, { water: number; sewer: number }> = {};
    wardKeys.forEach(key => {
      const series = allWardsData[key] || [];
      series.forEach(item => {
        if (item.year <= targetYear) {
          if (!yearlyMap[item.year]) {
            yearlyMap[item.year] = { water: 0, sewer: 0 };
          }
          yearlyMap[item.year].water += item.water_pipeline_length_km;
          yearlyMap[item.year].sewer += item.sewer_pipeline_length_km;
        }
      });
    });

    return Object.keys(yearlyMap)
      .map(Number)
      .sort((a, b) => a - b)
      .map(year => ({
        year,
        water_pipeline_length_km: Number(yearlyMap[year].water.toFixed(2)),
        sewer_pipeline_length_km: Number(yearlyMap[year].sewer.toFixed(2))
      }));
  }, [scopeMode, singleWardData, allWardsData, selectedMunicipality, targetYear]);

  // ─── KPI Calculations ───────────────────────────────────────────────────────
  const kpiStats = useMemo(() => {
    if (aggregatedTimeline.length === 0) {
      return {
        baseYear: 2026,
        targetYear,
        waterBase: 0,
        waterTarget: 0,
        waterDelta: 0,
        sewerBase: 0,
        sewerTarget: 0,
        sewerDelta: 0,
        totalBase: 0,
        totalTarget: 0,
        totalDelta: 0,
        cagr: 0,
        yearsSpan: 1
      };
    }

    const first = aggregatedTimeline[0];
    const last = aggregatedTimeline[aggregatedTimeline.length - 1];

    const waterBase = first.water_pipeline_length_km;
    const waterTarget = last.water_pipeline_length_km;
    const waterDelta = Number((waterTarget - waterBase).toFixed(2));

    const sewerBase = first.sewer_pipeline_length_km;
    const sewerTarget = last.sewer_pipeline_length_km;
    const sewerDelta = Number((sewerTarget - sewerBase).toFixed(2));

    const totalBase = Number((waterBase + sewerBase).toFixed(2));
    const totalTarget = Number((waterTarget + sewerTarget).toFixed(2));
    const totalDelta = Number((totalTarget - totalBase).toFixed(2));

    const yearsSpan = Math.max(1, last.year - first.year);
    const cagr = totalBase > 0 ? ((Math.pow(totalTarget / totalBase, 1 / yearsSpan) - 1) * 100) : 0;

    return {
      baseYear: first.year,
      targetYear: last.year,
      waterBase,
      waterTarget,
      waterDelta,
      sewerBase,
      sewerTarget,
      sewerDelta,
      totalBase,
      totalTarget,
      totalDelta,
      cagr: Number(cagr.toFixed(2)),
      yearsSpan
    };
  }, [aggregatedTimeline, targetYear]);

  // ─── Ward Rankings for Corporation Matrix Table ─────────────────────────────
  const wardMatrixRows = useMemo(() => {
    if (scopeMode !== 'corporation') return [];

    return Object.entries(allWardsData)
      .map(([wKey, series]) => {
        const wNo = extractWardNoFromId(wKey) || 0;
        const matchingWard = wards.find(w => isSameWard(w.ward_id || w.ward_no, wKey) || w.ward_no === wNo);
        const wName = matchingWard?.ward_name || `Ward ${wNo}`;
        const muni = wNo <= 32 ? 'Tadepalli' : 'Mangalagiri';

        // Check municipality filter
        if (selectedMunicipality === 'tadepalli' && wNo > 32) return null;
        if (selectedMunicipality === 'mangalagiri' && wNo <= 32) return null;

        const filteredSeries = series.filter(s => s.year <= targetYear);
        const sorted = [...filteredSeries].sort((a, b) => a.year - b.year);
        const first = sorted[0] || { water_pipeline_length_km: 0, sewer_pipeline_length_km: 0, year: 2026 };
        const last = sorted[sorted.length - 1] || first;

        const baseTotal = first.water_pipeline_length_km + first.sewer_pipeline_length_km;
        const targetTotal = last.water_pipeline_length_km + last.sewer_pipeline_length_km;
        const netExpansion = Number((targetTotal - baseTotal).toFixed(2));
        const pctGrowth = baseTotal > 0 ? Number(((netExpansion / baseTotal) * 100).toFixed(1)) : 0;

        let priorityLevel: 'critical' | 'high' | 'moderate' | 'stable' = 'stable';
        let priorityLabel = 'Stable (<2 km)';
        let priorityBadgeClass = 'bg-slate-100 text-slate-700 border-slate-200';

        if (netExpansion >= 10.0) {
          priorityLevel = 'critical';
          priorityLabel = 'Critical Surge (>10 km)';
          priorityBadgeClass = 'bg-red-50 text-red-700 border-red-200';
        } else if (netExpansion >= 5.0) {
          priorityLevel = 'high';
          priorityLabel = 'High Extension (5–10 km)';
          priorityBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        } else if (netExpansion >= 2.0) {
          priorityLevel = 'moderate';
          priorityLabel = 'Moderate (2–5 km)';
          priorityBadgeClass = 'bg-sky-50 text-sky-700 border-sky-200';
        }

        return {
          wardId: matchingWard?.ward_id || wKey,
          wardNo: wNo,
          wardName: wName,
          municipality: muni,
          baseWater: first.water_pipeline_length_km,
          baseSewer: first.sewer_pipeline_length_km,
          baseTotal: Number(baseTotal.toFixed(2)),
          targetWater: last.water_pipeline_length_km,
          targetSewer: last.sewer_pipeline_length_km,
          targetTotal: Number(targetTotal.toFixed(2)),
          netExpansion,
          pctGrowth,
          priorityLevel,
          priorityLabel,
          priorityBadgeClass
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .filter(r => {
        const matchesSearch = tableSearch === ''
          || r.wardName.toLowerCase().includes(tableSearch.toLowerCase())
          || String(r.wardNo).includes(tableSearch)
          || r.municipality.toLowerCase().includes(tableSearch.toLowerCase());

        const matchesCat = tablePriorityFilter === 'all' || r.priorityLevel === tablePriorityFilter;
        return matchesSearch && matchesCat;
      })
      .sort((a, b) => b.netExpansion - a.netExpansion);
  }, [allWardsData, scopeMode, wards, selectedMunicipality, targetYear, tableSearch, tablePriorityFilter]);

  // ─── ECharts Chart: Network Trajectory (Matching DemandForecastChart) ────────
  const chartRef = useRef<HTMLDivElement | null>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current || aggregatedTimeline.length === 0) return;

    if (chartInstance.current) {
      chartInstance.current.dispose();
      chartInstance.current = null;
    }

    const chart = echarts.init(chartRef.current);
    chartInstance.current = chart;

    const years = aggregatedTimeline.map(r => String(r.year));
    const waterData = aggregatedTimeline.map(r => r.water_pipeline_length_km);
    const sewerData = aggregatedTimeline.map(r => r.sewer_pipeline_length_km);
    const totalData = aggregatedTimeline.map(r => Number((r.water_pipeline_length_km + r.sewer_pipeline_length_km).toFixed(2)));

    // Annual extension deltas
    const annualAdditionData = aggregatedTimeline.map((r, idx) => {
      if (idx === 0) return 0;
      const prev = aggregatedTimeline[idx - 1];
      const curTot = r.water_pipeline_length_km + r.sewer_pipeline_length_km;
      const prevTot = prev.water_pipeline_length_km + prev.sewer_pipeline_length_km;
      return Number(Math.max(0, curTot - prevTot).toFixed(2));
    });

    let series: echarts.SeriesOption[] = [];
    let axisSyncConfigs: { index: number; name: string; seriesNames: string[] }[] = [];

    if (networkSector === 'water') {
      series = [
        {
          name: 'Water Supply Network (km)',
          type: 'line',
          data: waterData,
          smooth: true,
          symbol: 'circle',
          symbolSize: 7,
          itemStyle: { color: '#0284c7' },
          lineStyle: { width: 3, color: '#0284c7' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(2, 132, 199, 0.28)' },
              { offset: 1, color: 'rgba(2, 132, 199, 0.02)' }
            ])
          }
        }
      ];
      axisSyncConfigs = [
        { index: 0, name: 'Water Pipeline (km)', seriesNames: ['Water Supply Network (km)'] }
      ];
    } else if (networkSector === 'sewer') {
      series = [
        {
          name: 'Sewerage Network (km)',
          type: 'line',
          data: sewerData,
          smooth: true,
          symbol: 'circle',
          symbolSize: 7,
          itemStyle: { color: '#8b5cf6' },
          lineStyle: { width: 3, color: '#8b5cf6' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(139, 92, 246, 0.25)' },
              { offset: 1, color: 'rgba(139, 92, 246, 0.02)' }
            ])
          }
        }
      ];
      axisSyncConfigs = [
        { index: 0, name: 'Sewer Pipeline (km)', seriesNames: ['Sewerage Network (km)'] }
      ];
    } else {
      // Combined Networks
      series = [
        {
          name: 'Water Supply Network',
          type: 'line',
          data: waterData,
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          itemStyle: { color: '#0284c7' },
          lineStyle: { width: 2.5, color: '#0284c7' }
        },
        {
          name: 'Sewerage Network',
          type: 'line',
          data: sewerData,
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          itemStyle: { color: '#8b5cf6' },
          lineStyle: { width: 2.5, color: '#8b5cf6' }
        },
        {
          name: 'Combined Total Network',
          type: 'line',
          data: totalData,
          smooth: true,
          symbol: 'rect',
          symbolSize: 7,
          itemStyle: { color: '#10b981' },
          lineStyle: { width: 3, color: '#10b981' }
        },
        {
          name: 'Annual Network Addition',
          type: 'bar',
          yAxisIndex: 1,
          data: annualAdditionData,
          barMaxWidth: 22,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(245, 158, 11, 0.85)' },
              { offset: 1, color: 'rgba(251, 191, 36, 0.25)' }
            ]),
            borderColor: '#f59e0b',
            borderWidth: 1,
            borderRadius: [4, 4, 0, 0]
          }
        }
      ];
      axisSyncConfigs = [
        { index: 0, name: 'Cumulative Network (km)', seriesNames: ['Water Supply Network', 'Sewerage Network', 'Combined Total Network'] },
        { index: 1, name: 'Annual Additions (km/yr)', seriesNames: ['Annual Network Addition'] }
      ];
    }

    const option: echarts.EChartsOption = {
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        borderColor: '#334155',
        textStyle: { color: '#f8fafc', fontSize: 11 },
        formatter: (params: any) => {
          if (!Array.isArray(params) || params.length === 0) return '';
          let out = `<div class="font-bold border-b border-slate-700 pb-1 mb-1 text-sky-400">Year: ${params[0].name}</div>`;
          params.forEach((item: any) => {
            if (item.value === null || item.value === undefined) return;
            const isAdd = item.seriesName.includes('Addition');
            const bulletColor = isAdd ? '#f59e0b' : (typeof item.color === 'string' ? item.color : '#0284c7');
            const formattedVal = isAdd
              ? `+${Number(item.value).toFixed(2)} km/yr`
              : `${Number(item.value).toFixed(2)} km`;
            out += `
              <div class="flex items-center justify-between gap-4 text-[11px] py-0.5">
                <span class="flex items-center gap-1.5">
                  <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background-color:${bulletColor}"></span>
                  <span>${item.seriesName}</span>
                </span>
                <span class="font-bold">${formattedVal}</span>
              </div>
            `;
          });
          return out;
        }
      },
      legend: {
        bottom: 0,
        itemGap: 20,
        itemWidth: 24,
        itemHeight: 10,
        textStyle: { fontSize: 11, color: '#475569', fontWeight: 600 }
      },
      grid: {
        top: 25,
        left: 55,
        right: networkSector === 'combined' ? 65 : 35,
        bottom: 45
      },
      xAxis: {
        type: 'category',
        data: years,
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: {
          color: networkSector === 'water' ? '#0284c7' : networkSector === 'sewer' ? '#8b5cf6' : '#0f172a',
          fontSize: 11,
          fontWeight: 'bold'
        }
      },
      yAxis: [
        {
          type: 'value',
          name: 'Cumulative Pipeline (km)',
          nameTextStyle: { color: '#64748b', fontSize: 10, align: 'left' },
          axisLine: { show: false },
          splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
          axisLabel: { color: '#64748b', fontSize: 11, formatter: (v: number) => `${v} km` }
        },
        ...(networkSector === 'combined' ? [{
          type: 'value' as const,
          name: 'Annual Addition (km/yr)',
          nameTextStyle: { color: '#d97706', fontSize: 10, align: 'right' as const, fontWeight: 'bold' as const },
          axisLine: { show: false },
          splitLine: { show: false },
          axisLabel: { color: '#d97706', fontSize: 11, fontWeight: 'bold' as const, formatter: (v: number) => `+${v}` }
        }] : [])
      ],
      series
    };

    chart.setOption(option);
    setupDynamicAxisLegendSync(chart, axisSyncConfigs);

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      chart.dispose();
    };
  }, [aggregatedTimeline, networkSector]);

  // ─── CSV Export Functionality ───────────────────────────────────────────────
  const exportToCsv = () => {
    let csvContent = 'data:text/csv;charset=utf-8,';

    if (scopeMode === 'ward') {
      csvContent += 'Year,Water Pipeline Length (km),Water Annual Addition (km),Sewer Pipeline Length (km),Sewer Annual Addition (km),Total Pipeline Network (km)\n';
      aggregatedTimeline.forEach((r, idx) => {
        const prev = idx > 0 ? aggregatedTimeline[idx - 1] : r;
        const waterAdd = idx > 0 ? Number((r.water_pipeline_length_km - prev.water_pipeline_length_km).toFixed(2)) : 0;
        const sewerAdd = idx > 0 ? Number((r.sewer_pipeline_length_km - prev.sewer_pipeline_length_km).toFixed(2)) : 0;
        const total = Number((r.water_pipeline_length_km + r.sewer_pipeline_length_km).toFixed(2));
        csvContent += `${r.year},${r.water_pipeline_length_km},${waterAdd},${r.sewer_pipeline_length_km},${sewerAdd},${total}\n`;
      });
    } else {
      csvContent += 'Ward No,Ward Name,Municipality,Baseline Total 2026 (km),Projected Total (km),Water Expansion (km),Sewer Expansion (km),Net Network Addition (km),Expansion Pct (%),Priority\n';
      wardMatrixRows.forEach(row => {
        const waterAdd = Number((row.targetWater - row.baseWater).toFixed(2));
        const sewerAdd = Number((row.targetSewer - row.baseSewer).toFixed(2));
        csvContent += `"${row.wardNo}","${row.wardName}","${row.municipality}",${row.baseTotal},${row.targetTotal},${waterAdd},${sewerAdd},${row.netExpansion},${row.pctGrowth}%,"${row.priorityLabel}"\n`;
      });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `MTMC_Pipeline_Forecast_${scopeMode}_${targetYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ─── Ask Municipal AI Assistance ───────────────────────────────────────────
  const triggerMunicipalAiAnalysis = () => {
    const prompt = scopeMode === 'ward'
      ? `Analyze physical pipeline network expansion requirements for ${activeWardName} (Ward ${activeWardNo}, ${activeMuniName}). By ${targetYear}, water pipeline length reaches ${kpiStats.waterTarget.toFixed(2)} km (+${kpiStats.waterDelta.toFixed(2)} km) and sewer pipeline reaches ${kpiStats.sewerTarget.toFixed(2)} km (+${kpiStats.sewerDelta.toFixed(2)} km). What are the right-of-way (RoW) constraints, priority pipe laying stages, and capital expenditure estimates?`
      : `Provide an executive assessment of MTMC corporation-wide pipeline length projections up to ${targetYear}. The combined underground network expands by +${kpiStats.totalDelta.toFixed(2)} km (+${kpiStats.cagr}% CAGR). Which municipal zones require earliest pipe laying, trenching coordination with road widening, and STP/WTP hydraulic capacity alignment?`;

    onExplainWithAi?.(prompt, scopeMode === 'ward' ? (selectedWard || `ward_${activeWardNo}`) : undefined);
  };

  const totalGrowthPct = kpiStats.totalBase > 0
    ? ((kpiStats.totalDelta / kpiStats.totalBase) * 100)
    : 0;

  return (
    <div className="space-y-4 max-w-full">
      {/* ── Page Header (Identical style to Forecasting & UtilityBalance) ── */}
      <div className="py-1 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 tracking-tight leading-tight flex items-center gap-2">
            <PipelineNavIcon size={24} className="text-sky-600 flex-shrink-0" />
            <span>Pipeline Length Forecasts &amp; Network Planning</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Long-range municipal water distribution mains &amp; underground sewerage collector network extensions (km)
          </p>
        </div>

        {/* Global Toolbar Actions */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            onClick={triggerMunicipalAiAnalysis}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
          >
            <Bot size={13} />
            <span>Explain with AI</span>
          </button>
          <button
            onClick={exportToCsv}
            disabled={loading || aggregatedTimeline.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download size={13} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* ── Unified Toolbar: Scope, Network Sector & Horizon (Single Line) ── */}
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
                onChange={(e) => handleScopeChange(e.target.value as 'corporation' | 'ward')}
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

          {/* 2. Utility Network Sector */}
          <div className={scopeMode === 'ward' ? 'lg:col-span-3 xl:col-span-3' : 'lg:col-span-4'}>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Layers size={11} className="text-sky-600" />
              <span>Select Network Sector</span>
            </label>
            <select
              value={networkSector}
              onChange={(e) => setNetworkSector(e.target.value as any)}
              className="w-full bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-800 font-bold focus:border-sky-500 focus:outline-none transition-colors cursor-pointer"
            >
              <option value="combined">Combined Networks (Water &amp; Sewer)</option>
              <option value="water">Water Supply Distribution Grid</option>
              <option value="sewer">Underground Sewerage (UGD) Network</option>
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
              onChange={(e) => setPlanningHorizon(e.target.value as any)}
              className="w-full bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-800 font-bold focus:border-sky-500 focus:outline-none transition-colors cursor-pointer"
            >
              <option value="short">Short-term (3-Yr: 2026–2028)</option>
              <option value="medium">Medium-term (5-Yr: 2026–2030)</option>
              <option value="long">Long-term (10-Yr: 2026–2035)</option>
            </select>
          </div>
        </div>

        {/* Secondary Sub-Bar: What-If Building Growth Rate Override */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 mt-2.5 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Simulation Scenario:</span>
            <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={enableCustomGrowth}
                onChange={e => setEnableCustomGrowth(e.target.checked)}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500 h-3.5 w-3.5"
              />
              <span>What-If Building Growth Rate Override</span>
            </label>
            {enableCustomGrowth ? (
              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                <input
                  type="range"
                  min="0.5"
                  max="20.0"
                  step="0.5"
                  value={customGrowthPct}
                  onChange={e => setCustomGrowthPct(parseFloat(e.target.value))}
                  className="w-24 accent-sky-600 cursor-pointer"
                />
                <span className="text-xs font-extrabold text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
                  {customGrowthPct.toFixed(1)}% / yr
                </span>
              </div>
            ) : (
              <span className="text-[11px] text-slate-400 italic">
                (Dynamic ward compound growth rate applied automatically)
              </span>
            )}
          </div>

          <div className="text-[11px] font-semibold text-slate-500">
            Active Scope: <span className="font-bold text-slate-800">{scopeLabel}</span>
          </div>
        </div>
      </div>

      {/* ── KPI Summary Cards (Identical layout to Forecasting & UtilityBalance) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          icon={<Droplets size={16} />}
          label="2026 Baseline Network"
          value={`${kpiStats.totalBase.toFixed(2)} km`}
          sub={scopeMode === 'corporation' ? 'MTMC network base' : 'Ward network base'}
          accentColor="text-sky-600"
        />
        <KpiCard
          icon={<TrendingUp size={16} />}
          label={`${targetYear} Projected Total Network`}
          value={`${kpiStats.totalTarget.toFixed(2)} km`}
          sub={`+${kpiStats.totalDelta.toFixed(1)} km (+${totalGrowthPct.toFixed(0)}%)`}
          accentColor="text-sky-600"
          valueColor="text-sky-700"
        />
        <KpiCard
          icon={<Zap size={16} />}
          label={`${targetYear} Water vs Sewer Split`}
          value={`${kpiStats.waterTarget.toFixed(2)} / ${kpiStats.sewerTarget.toFixed(2)} km`}
          sub="Water / Sewer split"
          accentColor="text-blue-600"
        />
        <KpiCard
          icon={<ShieldCheck size={16} />}
          label="Compound Expansion Rate"
          value={`+${kpiStats.cagr.toFixed(2)}% CAGR`}
          sub={`~${(kpiStats.totalDelta / kpiStats.yearsSpan).toFixed(1)} km/yr pace`}
          accentColor="text-purple-600"
        />
      </div>

      {/* ── Main Analytical Forecast Chart View ────────────────── */}
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState onRetry={fetchForecast} errorMsg={error} />
      ) : (
        <div className="space-y-3">
          <GraphInfoCard
            title={
              networkSector === 'water'
                ? `Water Supply Pipeline Network Trajectory (2026 – ${targetYear})`
                : networkSector === 'sewer'
                  ? `Underground Sewerage Network Trajectory (2026 – ${targetYear})`
                  : `Combined Water & Sewer Network Trajectory (2026 – ${targetYear})`
            }
            subtitle={`Machine learning extra trees pipeline projections for ${scopeLabel}`}
            infoDetails={{
              description: 'Multi-metric pipeline infrastructure forecast predicting physical underground transmission mains, distribution branches, and underground sewerage collectors (km) driven by dynamic demographic growth and compound built-up area expansion.',
              dataSource: 'Andhra Pradesh Urban Development Authority & MTMC Engineering Cadastre',
              methodology: 'Extra Trees Regressor ensemble pipeline wrapped with SimpleImputer and dynamic feature propagation.',
              formulas: [
                'Water Pipeline Length (km) = f(Built-up km², Population, Connections, Ward Area)',
                'Sewer Pipeline Length (km) = f(Water Pipeline, Sewer Coverage %, Built-up %)',
                'Net Expansion Needed (km) = Target Horizon Length (km) - Baseline 2026 (km)'
              ],
              unitDefinitions: {
                'km': 'Kilometers of underground pipe infrastructure',
                'CAGR': 'Compound Annual Growth Rate of municipal network footprint',
                'km/yr': 'Incremental physical pipe laying rate per year'
              }
            }}
          >
            <div className="h-80 w-full" ref={chartRef} />
          </GraphInfoCard>
        </div>
      )}

      {/* ── Ward-by-Ward Pipeline Comparison Matrix ────────── */}
      {scopeMode === 'corporation' ? (
        <div className="card-glow rounded-xl p-4 bg-white border border-slate-200 shadow-2xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Ward-Level Pipeline Investment Matrix ({targetYear})
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Projections across all 64 wards sorted by total physical pipe-laying requirements.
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
                value={tablePriorityFilter}
                onChange={(e) => setTablePriorityFilter(e.target.value as any)}
                className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-800 font-bold focus:outline-none cursor-pointer"
              >
                <option value="all">All Categories</option>
                <option value="critical">Critical Surge (&gt;10 km)</option>
                <option value="high">High Extension (5–10 km)</option>
                <option value="moderate">Moderate (2–5 km)</option>
                <option value="stable">Stable (&lt;2 km)</option>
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
                  <th className="py-2.5 px-3 text-right">2026 Baseline Total (km)</th>
                  <th className="py-2.5 px-3 text-right">{targetYear} Forecast Total (km)</th>
                  <th className="py-2.5 px-3 text-right">Net Extension (km)</th>
                  <th className="py-2.5 px-3 text-right">Water / Sewer Split (km)</th>
                  <th className="py-2.5 px-3 text-center">Priority Category</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {wardMatrixRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No matching wards found.
                    </td>
                  </tr>
                ) : (
                  wardMatrixRows.map(row => (
                    <tr key={row.wardId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2 px-3 font-bold text-slate-900">
                        Ward {String(row.wardNo).padStart(2, '0')}: {row.wardName}
                      </td>
                      {(!selectedMunicipality || selectedMunicipality === 'none') && (
                        <td className="py-2 px-3 text-slate-600">{row.municipality}</td>
                      )}
                      <td className="py-2 px-3 text-right text-slate-600">{row.baseTotal.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right font-bold text-sky-700">{row.targetTotal.toFixed(2)}</td>
                      <td className={`py-2 px-3 text-right font-bold ${row.netExpansion >= 5.0 ? 'text-amber-700' : 'text-slate-700'}`}>
                        +{row.netExpansion.toFixed(2)} (+{row.pctGrowth.toFixed(1)}%)
                      </td>
                      <td className="py-2 px-3 text-right text-slate-600 font-medium">
                        {row.targetWater.toFixed(1)} / {row.targetSewer.toFixed(1)}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <span className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded-full border ${row.priorityBadgeClass}`}>
                          {row.priorityLabel}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          onClick={() => {
                            onWardSelect?.(row.wardId);
                            setScopeMode('ward');
                          }}
                          className="inline-flex items-center gap-1 text-sky-600 hover:text-sky-800 font-bold cursor-pointer"
                        >
                          <span>Inspect</span>
                          <ChevronRight size={13} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Ward Drilldown Schedule (Identical card styling) */
        <div className="card-glow rounded-xl p-4 bg-white border border-slate-200 shadow-2xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Year-by-Year Network Expansion Schedule: {activeWardName}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Annual timeline of cumulative pipe lengths and incremental civil works.
              </p>
            </div>
            <button
              onClick={() => handleScopeChange('corporation')}
              className="text-xs font-bold text-sky-700 hover:text-sky-900 cursor-pointer self-start sm:self-auto"
            >
              ← Back to All Wards Matrix
            </button>
          </div>

          <div className="overflow-x-auto max-h-96 border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 z-10">
                <tr className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-2.5 px-3">Year</th>
                  <th className="py-2.5 px-3 text-right">Water Mains (km)</th>
                  <th className="py-2.5 px-3 text-right">Water YoY Addition</th>
                  <th className="py-2.5 px-3 text-right">Sewerage UGD (km)</th>
                  <th className="py-2.5 px-3 text-right">Sewer YoY Addition</th>
                  <th className="py-2.5 px-3 text-right">Combined Network (km)</th>
                  <th className="py-2.5 px-3 text-right">YoY Growth</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {aggregatedTimeline.map((item, idx) => {
                  const prev = idx > 0 ? aggregatedTimeline[idx - 1] : item;
                  const waterDelta = idx > 0 ? Number((item.water_pipeline_length_km - prev.water_pipeline_length_km).toFixed(2)) : 0;
                  const sewerDelta = idx > 0 ? Number((item.sewer_pipeline_length_km - prev.sewer_pipeline_length_km).toFixed(2)) : 0;
                  const total = Number((item.water_pipeline_length_km + item.sewer_pipeline_length_km).toFixed(2));
                  const prevTotal = Number((prev.water_pipeline_length_km + prev.sewer_pipeline_length_km).toFixed(2));
                  const growthPct = idx > 0 && prevTotal > 0 ? Number((((total - prevTotal) / prevTotal) * 100).toFixed(1)) : 0;

                  return (
                    <tr key={item.year} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2 px-3 font-bold text-slate-900">{item.year}</td>
                      <td className="py-2 px-3 text-right text-sky-700 font-semibold">{item.water_pipeline_length_km.toFixed(2)} km</td>
                      <td className="py-2 px-3 text-right text-slate-600">
                        {idx === 0 ? '—' : <span className="text-emerald-600 font-semibold">+{waterDelta.toFixed(2)} km</span>}
                      </td>
                      <td className="py-2 px-3 text-right text-purple-700 font-semibold">{item.sewer_pipeline_length_km.toFixed(2)} km</td>
                      <td className="py-2 px-3 text-right text-slate-600">
                        {idx === 0 ? '—' : <span className="text-emerald-600 font-semibold">+{sewerDelta.toFixed(2)} km</span>}
                      </td>
                      <td className="py-2 px-3 text-right font-extrabold text-slate-900">{total.toFixed(2)} km</td>
                      <td className="py-2 px-3 text-right font-semibold text-slate-700">
                        {idx === 0 ? 'Baseline' : `+${growthPct.toFixed(1)}%`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
