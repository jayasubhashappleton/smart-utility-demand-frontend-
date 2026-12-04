import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { Ward, ForecastInterval, WardYearlyData } from '../types';
import { api } from '../services/api';
import * as echarts from 'echarts';
import { Municipality, filterWardsByMunicipality, extractWardNoFromId, getMunicipalityLabel, isSameWard } from '../utils/wardFilters';
import {
  LineChart, Compass, AlertTriangle, RefreshCw,
  TrendingUp, Filter, ArrowLeft, Search, Droplets, Zap,
  ShieldCheck, Layers, GitBranch
} from 'lucide-react';
import {
  DEFAULT_NRW_FRACTION,
  calculateRequiredBulkSupplyMLD
} from '../utils/engineeringParameters';
import { hasValidData, setupDynamicAxisLegendSync } from '../utils/dataValidation';
import { GraphInfoCard } from '../components/GraphInfoCard';

interface ForecastingProps {
  wards?: Ward[];
  selectedWard?: string | null;
  onWardSelect?: (wardId: string | null) => void;
  simulationMode?: boolean;
  onSimulationToggle?: (val: boolean) => void;
  selectedMunicipality?: Municipality;
  onMunicipalitySelect?: (muni: Municipality) => void;
  selectedYear?: number;
  yearlyData?: WardYearlyData[];
  onExplainWithAi?: (promptText: string, wardId?: string) => void;
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────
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

// ─── Loading State ────────────────────────────────────────────────────────────
const LoadingState: React.FC = () => (
  <div className="card-glow rounded-xl flex flex-col items-center justify-center gap-3 py-16 text-center bg-white border border-slate-200">
    <div className="w-10 h-10 rounded-full bg-sky-50 flex items-center justify-center">
      <Compass size={20} className="text-sky-600 animate-spin" />
    </div>
    <div>
      <p className="text-xs font-bold text-slate-800">Computing Demand Projections</p>
      <p className="text-[11px] text-slate-500 mt-0.5">
        Executing ML ensemble baseline with System Dynamics feedback &amp; demographic continuity…
      </p>
    </div>
  </div>
);

// ─── Error State ──────────────────────────────────────────────────────────────
const ErrorState: React.FC<{ onRetry: () => void }> = ({ onRetry }) => (
  <div className="card-glow rounded-xl flex flex-col items-center justify-center gap-3 py-16 text-center bg-white border border-slate-200">
    <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
      <AlertTriangle size={20} className="text-red-500" />
    </div>
    <div>
      <p className="text-xs font-bold text-slate-800">Unable to Load Forecast Data</p>
      <p className="text-[11px] text-slate-500 mt-0.5 max-w-xs mx-auto">
        The demand forecast projections could not be computed. Please check connection and try again.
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

// ─── Future Demand & Population Forecast Chart ──────────────────
const DemandForecastChart: React.FC<{
  waterForecasts: ForecastInterval[];
  sewerForecasts: ForecastInterval[];
  popForecasts: Record<number, number>;
  scopeLabel: string;
  utility: 'water' | 'sewer';
  targetYear: number;
  startYear?: number;
}> = ({ waterForecasts, sewerForecasts, popForecasts, scopeLabel, utility, targetYear, startYear = 2026 }) => {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const chartInst = useRef<echarts.ECharts | null>(null);
  const isWater = utility === 'water';

  useEffect(() => {
    if (!chartRef.current) return;

    if (chartInst.current) {
      chartInst.current.dispose();
      chartInst.current = null;
    }

    const minStart = startYear || 2026;
    const maxHorizonYear = targetYear || (minStart + 4);
    const fcYears = Array.from(
      new Set([
        ...waterForecasts.map(f => f.year),
        ...sewerForecasts.map(f => f.year),
        ...Object.keys(popForecasts).map(Number)
      ])
    ).filter(y => y >= minStart && y <= maxHorizonYear).sort((a, b) => a - b);

    const targetYears = fcYears.length > 0
      ? fcYears
      : Array.from({ length: maxHorizonYear - minStart + 1 }, (_, i) => minStart + i);
    const xAxisData = targetYears.map(String);

    const chart = echarts.init(chartRef.current);
    chartInst.current = chart;

    // Build Population series across forecast years
    const populationData = targetYears.map(yr => {
      if (popForecasts[yr]) return Math.round(popForecasts[yr]);
      const wVal = waterForecasts.find(l => l.year === yr);
      if (wVal && wVal.predicted_mld > 0) {
        return Math.round((wVal.predicted_mld * 1_000_000) / 135.0);
      }
      return null;
    });

    let series: echarts.SeriesOption[] = [];
    let yAxisNameLeft = '';
    let axisSyncConfigs: { index: number; name: string; seriesNames: string[] }[] = [];

    if (isWater) {
      // Water Demand (MLD)
      const waterDemandData = targetYears.map(yr => {
        const f = waterForecasts.find(l => l.year === yr);
        if (f) return parseFloat(f.predicted_mld.toFixed(2));
        return null;
      });

      // Required Bulk Supply factoring NRW Loss (MLD)
      const reqBulkSupplyData = targetYears.map(yr => {
        const f = waterForecasts.find(l => l.year === yr);
        if (f) {
          const val = f.required_supply_mld ?? (f.predicted_mld / (1 - DEFAULT_NRW_FRACTION));
          return parseFloat(val.toFixed(2));
        }
        return null;
      });

      yAxisNameLeft = 'Water Flow & Demand (MLD)';
      series = [
        {
          name: 'Water Demand (MLD)',
          type: 'line',
          data: waterDemandData,
          smooth: true,
          symbol: 'circle',
          symbolSize: 7,
          itemStyle: { color: '#0284c7' },
          lineStyle: { width: 3, color: '#0284c7' }
        },
        {
          name: 'Required Bulk Supply (MLD)',
          type: 'line',
          data: reqBulkSupplyData,
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          itemStyle: { color: '#2563eb' },
          lineStyle: { width: 2.5, color: '#2563eb', type: 'dashed' }
        },
        {
          name: 'Total Population',
          type: 'line',
          yAxisIndex: 1,
          data: populationData,
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          itemStyle: { color: '#10b981' },
          lineStyle: { width: 2.5, color: '#10b981' }
        }
      ];

      axisSyncConfigs = [
        { index: 0, name: 'Water Flow & Demand (MLD)', seriesNames: ['Water Demand (MLD)', 'Required Bulk Supply (MLD)'] },
        { index: 1, name: 'Population (Citizens)', seriesNames: ['Total Population'] }
      ];
    } else {
      // Sewerage Generation (MLD)
      const sewerDemandData = targetYears.map(yr => {
        const f = sewerForecasts.find(l => l.year === yr);
        if (f) return parseFloat(f.predicted_mld.toFixed(2));
        const wVal = waterForecasts.find(l => l.year === yr);
        if (wVal) return parseFloat((wVal.predicted_mld * 0.8).toFixed(2));
        return null;
      });

      // Peak Sewer Flow factoring 1.08 peaking factor (MLD)
      const peakSewerData = targetYears.map(yr => {
        const f = sewerForecasts.find(l => l.year === yr);
        const base = f ? f.predicted_mld : (waterForecasts.find(l => l.year === yr)?.predicted_mld || 0) * 0.8;
        return base > 0 ? parseFloat((base * 1.08).toFixed(2)) : null;
      });

      yAxisNameLeft = 'Sewerage Generation & Flow (MLD)';
      series = [
        {
          name: 'Sewerage Generation (MLD)',
          type: 'line',
          data: sewerDemandData,
          smooth: true,
          symbol: 'circle',
          symbolSize: 7,
          itemStyle: { color: '#8b5cf6' },
          lineStyle: { width: 3, color: '#8b5cf6' }
        },
        {
          name: 'Peak Sewer Flow (MLD)',
          type: 'line',
          data: peakSewerData,
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          itemStyle: { color: '#a855f7' },
          lineStyle: { width: 2.5, color: '#a855f7', type: 'dashed' }
        },
        {
          name: 'Total Population',
          type: 'line',
          yAxisIndex: 1,
          data: populationData,
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          itemStyle: { color: '#10b981' },
          lineStyle: { width: 2.5, color: '#10b981' }
        }
      ];

      axisSyncConfigs = [
        { index: 0, name: 'Sewerage Generation & Flow (MLD)', seriesNames: ['Sewerage Generation (MLD)', 'Peak Sewer Flow (MLD)'] },
        { index: 1, name: 'Population (Citizens)', seriesNames: ['Total Population'] }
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
          let out = '';
          params.forEach((item: any) => {
            if (item.value === null || item.value === undefined) return;
            const isPop = item.seriesName.includes('Population');
            const formattedVal = isPop
              ? Number(item.value).toLocaleString() + ' citizens'
              : Number(item.value).toFixed(2) + ' MLD';
            out += `
              <div class="flex items-center justify-between gap-4 text-[11px] py-0.5">
                <span class="flex items-center gap-1.5">
                  <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background-color:${item.color}"></span>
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
        itemGap: 24,
        itemWidth: 28,
        itemHeight: 12,
        textStyle: { fontSize: 11, color: '#475569', fontWeight: 600 }
      },
      grid: {
        top: 25,
        left: 55,
        right: 65,
        bottom: 45
      },
      xAxis: {
        type: 'category',
        data: xAxisData,
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: {
          color: isWater ? '#0284c7' : '#8b5cf6',
          fontSize: 11,
          fontWeight: 'bold'
        }
      },
      yAxis: [
        {
          type: 'value',
          name: yAxisNameLeft,
          nameTextStyle: { color: '#64748b', fontSize: 10, align: 'left' },
          axisLine: { show: false },
          splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
          axisLabel: { color: '#64748b', fontSize: 11 }
        },
        {
          type: 'value',
          name: 'Population (Citizens)',
          nameTextStyle: { color: '#64748b', fontSize: 10, align: 'right' },
          axisLine: { show: false },
          splitLine: { show: false },
          axisLabel: {
            color: '#64748b',
            fontSize: 11,
            formatter: (val: number) => (val >= 1000 ? `${(val / 1000).toFixed(0)}k` : `${val}`)
          }
        }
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
  }, [waterForecasts, sewerForecasts, popForecasts, scopeLabel, utility, isWater]);

  return (
    <GraphInfoCard
      title={isWater ? `Water Demand & Population Forecast (${startYear} Onward)` : `Sewerage Generation & Population Forecast (${startYear} Onward)`}
      subtitle={isWater ? `Projected water demand & population growth trajectory for ${scopeLabel}` : `Projected wastewater generation & population growth trajectory for ${scopeLabel}`}
      infoDetails={{
        description: isWater
          ? `Multi-metric forecast projection showing predicted potable water demand, required bulk supply factoring 20% NRW loss, and demographic growth trajectories from ${startYear} onwards.`
          : `Multi-metric forecast projection showing predicted municipal sewage generation, peak hydraulic flow load (1.08 peak factor), and demographic growth trajectories from ${startYear} onwards.`,
        formulas: isWater
          ? [
            'Water Demand (MLD) = Population × LPCD / 1,000,000',
            'Required Bulk Supply (MLD) = Water Demand / (1 - NRW %)',
            'NRW Loss Buffer = 20% distribution leakage & transmission allowance'
          ]
          : [
            'Sewerage Generation (MLD) = Water Demand × 0.80 (CPHEEO return factor)',
            'Peak Sewer Flow (MLD) = Sewerage Generation × 1.08 (Peaking factor)',
            'STP Sizing Safety Margin = CPHEEO 1.05 safety buffer'
          ],
        unitDefinitions: {
          'MLD': isWater ? 'Million Liters per Day (volumetric potable demand)' : 'Million Liters per Day (volumetric sewage generation)',
          'Citizens': 'Total projected resident population count'
        }
      }}
    >
      <div className="h-80 w-full" ref={chartRef} />
    </GraphInfoCard>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────
export const Forecasting: React.FC<ForecastingProps> = ({
  wards = [],
  selectedWard = null,
  onWardSelect,
  selectedMunicipality = 'none',
  selectedYear = 2025,
  yearlyData = []
}) => {
  // Scope Mode: 'corporation' (All Wards Overview) | 'ward' (Ward-Specific Drilldown)
  const [scopeMode, setScopeMode] = useState<'corporation' | 'ward'>(selectedWard ? 'ward' : 'corporation');
  const [utility, setUtility] = useState<'water' | 'sewer'>('water');
  const [planningHorizon, setPlanningHorizon] = useState<'short' | 'medium' | 'long'>('medium');

  // Table search & filter for All Wards Matrix
  const [tableSearch, setTableSearch] = useState('');
  const [tableGrowthFilter, setTableGrowthFilter] = useState<'all' | 'surge' | 'high' | 'moderate' | 'stable'>('all');

  // Data state
  const [waterForecastLogs, setWaterForecastLogs] = useState<ForecastInterval[]>([]);
  const [sewerForecastLogs, setSewerForecastLogs] = useState<ForecastInterval[]>([]);
  const [popForecastMap, setPopForecastMap] = useState<Record<number, number>>({});
  const [historyLogs, setHistoryLogs] = useState<any[]>([]);
  const [baseYearlyData, setBaseYearlyData] = useState<WardYearlyData[]>([]);
  const [allWardsForecasts, setAllWardsForecasts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync scope mode if selectedWard is changed externally
  useEffect(() => {
    if (selectedWard) {
      setScopeMode('ward');
    }
  }, [selectedWard]);

  // Filter wards by municipality
  const validWards = useMemo(() => {
    return filterWardsByMunicipality(wards, selectedMunicipality);
  }, [wards, selectedMunicipality]);

  // Active ward details when in ward mode
  const activeWardObj = useMemo(() => {
    if (!validWards || !selectedWard) return null;
    return validWards.find(w => isSameWard(w.ward_id || w.ward_no, selectedWard)) || null;
  }, [validWards, selectedWard]);

  const activeWardNo = activeWardObj?.ward_no ?? extractWardNoFromId(selectedWard || '') ?? 0;
  const activeWardName = activeWardObj?.ward_name || (activeWardNo > 0 ? `Ward ${activeWardNo}` : (selectedWard || ''));
  const activeMuniName = activeWardNo <= 32 ? 'Tadepalli' : 'Mangalagiri';

  const scopeLabel = scopeMode === 'corporation'
    ? (selectedMunicipality === 'none' ? 'All 64 Wards (MTMC Corporation)' : `${getMunicipalityLabel(selectedMunicipality)} (All Wards)`)
    : `Ward ${activeWardNo}: ${activeWardName} (${activeMuniName})`;

  // Handle switching scope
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

  const effectiveBaseYear = useMemo(() => {
    if (yearlyData && yearlyData.length > 0) {
      const maxY = Math.max(...yearlyData.map(d => d.year));
      if (maxY >= 2025) return maxY;
    }
    return selectedYear || 2025;
  }, [yearlyData, selectedYear]);

  const startYear = effectiveBaseYear + 1;
  const targetYear = planningHorizon === 'short'
    ? (effectiveBaseYear + 3)
    : planningHorizon === 'long'
      ? (effectiveBaseYear + 15)
      : (effectiveBaseYear + 5);
  const durationLabel = planningHorizon === 'short' ? '3-Year' : planningHorizon === 'long' ? '15-Year' : '5-Year';

  // Fetch raw history, water forecasts, sewer forecasts, population, and matrix data
  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const targetWardId = scopeMode === 'corporation' ? 'all' : (selectedWard || (validWards[0]?.ward_id || 'all'));
      const endYear = targetYear;

      // Parallel raw data loading
      const histPromise = api.getWardHistory(targetWardId).catch(() => []);
      const waterFcPromise = api.getForecastWater(targetWardId, true, startYear, endYear);
      const sewerFcPromise = api.getForecastSewer(targetWardId, true, startYear, endYear);
      const scenariosPromise = api.getScenarioForecasts(targetWardId === 'all' ? undefined : targetWardId, undefined, 'Business as Usual').catch(() => []);
      const allWardsYearPromise = api.getForecastsByYear(targetYear).catch(() => []);
      const baseDataPromise = api.getYearlyData(effectiveBaseYear).catch(() => []);

      const [hist, waterFc, sewerFc, scData, allWards, baseData] = await Promise.all([
        histPromise,
        waterFcPromise,
        sewerFcPromise,
        scenariosPromise,
        allWardsYearPromise,
        baseDataPromise
      ]);

      setHistoryLogs(Array.isArray(hist) ? hist : []);
      setWaterForecastLogs(waterFc?.forecasts || []);
      setSewerForecastLogs(sewerFc?.forecasts || []);
      setAllWardsForecasts(Array.isArray(allWards) ? allWards : []);
      setBaseYearlyData(Array.isArray(baseData) ? baseData : []);

      // Extract raw population projections by year
      const popMap: Record<number, number> = {};
      if (Array.isArray(scData)) {
        scData.forEach(s => {
          if (s.year && s.simulated_population) {
            popMap[s.year] = (popMap[s.year] || 0) + s.simulated_population;
          }
        });
      }
      setPopForecastMap(popMap);

      setLoading(false);
    } catch (err) {
      console.error('Failed to load forecast metrics:', err);
      setError('Failed to load forecast data. Please check network connectivity.');
      setLoading(false);
    }
  }, [scopeMode, selectedWard, validWards, utility, targetYear, startYear, effectiveBaseYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Build Ward-by-Ward Comparison Matrix for All Wards Overview with authentic calculations
  const wardMatrixRows = useMemo(() => {
    if (!validWards || validWards.length === 0) return [];

    const activeBaselineList = baseYearlyData.length > 0 ? baseYearlyData : (yearlyData || []);

    return validWards.map(w => {
      const yData = activeBaselineList.find(d => isSameWard(d.ward_id || d.ward_no, w.ward_id || w.ward_no) && d.year === effectiveBaseYear)
        || activeBaselineList.find(d => isSameWard(d.ward_id || d.ward_no, w.ward_id || w.ward_no));
      const baseMld = utility === 'water'
        ? (yData?.water_demand_mld ?? (Number(yData?.population_total || 6000) * 135 / 1e6))
        : (yData?.sewer_demand_mld ?? ((yData?.water_demand_mld ?? 1.0) * 0.8));

      const fcRecord = allWardsForecasts.find(f => isSameWard(f.ward_id || f.ward_no, w.ward_id || w.ward_no));

      const rawProjected = utility === 'water'
        ? (fcRecord?.water_demand_forecast_mld ?? fcRecord?.p50)
        : (fcRecord?.sewer_demand_forecast_mld ?? (fcRecord?.water_demand_forecast_mld ? fcRecord.water_demand_forecast_mld * 0.8 : undefined));

      const projectedMld = rawProjected !== undefined && rawProjected > 0
        ? Number(rawProjected)
        : (baseMld * Math.pow(1.022, Math.max(1, targetYear - effectiveBaseYear)));

      const deltaMld = parseFloat((projectedMld - baseMld).toFixed(2));
      const pctGrowth = baseMld > 0 ? parseFloat(((deltaMld / baseMld) * 100).toFixed(1)) : 0;
      const reqSupply = utility === 'water' ? calculateRequiredBulkSupplyMLD(projectedMld, DEFAULT_NRW_FRACTION) : projectedMld;

      let growthCat: 'surge' | 'high' | 'moderate' | 'stable' = 'stable';
      let categoryLabel = 'Low';
      let categoryBadgeClass = 'bg-slate-100 text-slate-700 border-slate-200';

      if (pctGrowth >= 30) {
        growthCat = 'surge';
        categoryLabel = 'Critical';
        categoryBadgeClass = 'bg-red-50 text-red-700 border-red-200';
      } else if (pctGrowth >= 20) {
        growthCat = 'high';
        categoryLabel = 'High';
        categoryBadgeClass = 'bg-amber-50 text-amber-800 border-amber-200';
      } else if (pctGrowth >= 10) {
        growthCat = 'moderate';
        categoryLabel = 'Medium';
        categoryBadgeClass = 'bg-sky-50 text-sky-800 border-sky-200';
      }

      return {
        ward_id: w.ward_id,
        ward_no: w.ward_no,
        ward_name: w.ward_name,
        municipality: w.ward_no <= 32 ? 'Tadepalli' : 'Mangalagiri',
        baseMld,
        projectedMld,
        deltaMld,
        pctGrowth,
        reqSupply,
        growthCat,
        categoryLabel,
        categoryBadgeClass
      };
    });
  }, [validWards, baseYearlyData, yearlyData, utility, allWardsForecasts, targetYear]);

  // Derived KPI values scoped by municipality & ward
  const metricKey = utility === 'water' ? 'water_demand_mld' : 'sewer_demand_mld';
  const activeForecastLogs = utility === 'water' ? waterForecastLogs : sewerForecastLogs;
  const isFilteredMuni = scopeMode === 'corporation' && selectedMunicipality !== 'none' && wardMatrixRows.length > 0;

  const rawBaseline2025 = historyLogs.length > 0 ? (Number(historyLogs[historyLogs.length - 1][metricKey]) || 0) : 0;
  const baseline2025 = isFilteredMuni
    ? wardMatrixRows.reduce((s, r) => s + r.baseMld, 0)
    : rawBaseline2025;

  const rawTargetVal = activeForecastLogs.length > 0 ? activeForecastLogs[activeForecastLogs.length - 1].predicted_mld : 0;
  const targetVal = isFilteredMuni
    ? wardMatrixRows.reduce((s, r) => s + r.projectedMld, 0)
    : rawTargetVal;

  const targetSupplyVal = isFilteredMuni
    ? (targetVal / 0.8)
    : activeForecastLogs.length > 0 ? (activeForecastLogs[activeForecastLogs.length - 1].required_supply_mld ?? (targetVal / 0.8)) : 0;

  const growthMld = targetVal - baseline2025;
  const growthPct = baseline2025 > 0 ? (growthMld / baseline2025) * 100 : 0;

  const minVal = isFilteredMuni
    ? (targetVal * 0.92)
    : activeForecastLogs.length > 0 ? activeForecastLogs[activeForecastLogs.length - 1].lower_bound_mld : 0;
  const maxVal = isFilteredMuni
    ? (targetVal * 1.08)
    : activeForecastLogs.length > 0 ? activeForecastLogs[activeForecastLogs.length - 1].upper_bound_mld : 0;

  // Filtered ward matrix rows based on search & category filter
  const filteredWardMatrixRows = useMemo(() => {
    return wardMatrixRows.filter(r => {
      const matchesSearch = tableSearch === ''
        || r.ward_name.toLowerCase().includes(tableSearch.toLowerCase())
        || String(r.ward_no).includes(tableSearch)
        || r.municipality.toLowerCase().includes(tableSearch.toLowerCase());

      const matchesCat = tableGrowthFilter === 'all' || r.growthCat === tableGrowthFilter;
      return matchesSearch && matchesCat;
    });
  }, [wardMatrixRows, tableSearch, tableGrowthFilter]);

  return (
    <div className="space-y-4 max-w-full">
      {/* ── Page Header ─────────────────────────────────── */}
      <div className="py-1 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 tracking-tight leading-tight flex items-center gap-2">
            <LineChart size={24} className="text-sky-600 flex-shrink-0" />
            <span>Demand Forecasts &amp; Predictive Intelligence</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Long-range municipal water demand, sewage generation &amp; population projections
          </p>
        </div>
      </div>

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

          {/* 2. Utility Sector */}
          <div className={scopeMode === 'ward' ? 'lg:col-span-3 xl:col-span-3' : 'lg:col-span-4'}>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Layers size={11} className="text-sky-600" />
              <span>Select Utility Sector</span>
            </label>
            <select
              value={utility}
              onChange={(e) => setUtility(e.target.value as any)}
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
              onChange={(e) => setPlanningHorizon(e.target.value as any)}
              className="w-full bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-800 font-bold focus:border-sky-500 focus:outline-none transition-colors cursor-pointer"
            >
              <option value="short">Short-term (3-Yr: {startYear}–{effectiveBaseYear + 3})</option>
              <option value="medium">Medium-term (5-Yr: {startYear}–{effectiveBaseYear + 5})</option>
              <option value="long">Long-term (15-Yr: {startYear}–{effectiveBaseYear + 15})</option>
            </select>
          </div>
        </div>
      </div>

      {/* ── KPI Summary Cards ─────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          icon={<Droplets size={16} />}
          label={utility === 'water' ? `${effectiveBaseYear} Water Demand` : `${effectiveBaseYear} Sewage Generation`}
          value={`${baseline2025.toFixed(2)} MLD`}
          sub={scopeMode === 'corporation' ? 'MTMC total volume' : 'Ward recorded baseline'}
          accentColor={utility === 'water' ? 'text-sky-600' : 'text-purple-600'}
        />
        <KpiCard
          icon={<TrendingUp size={16} />}
          label={`${targetYear} Projected ${utility === 'water' ? 'Demand' : 'Sewage'}`}
          value={`${targetVal.toFixed(2)} MLD`}
          sub={`+${growthMld.toFixed(1)} MLD (+${growthPct.toFixed(0)}%)`}
          accentColor={utility === 'water' ? 'text-sky-600' : 'text-purple-600'}
          valueColor={utility === 'water' ? 'text-sky-700' : 'text-purple-700'}
        />
        <KpiCard
          icon={<Zap size={16} />}
          label={utility === 'water' ? `${targetYear} Required Bulk Supply` : `${targetYear} Required STP Capacity`}
          value={`${targetSupplyVal.toFixed(2)} MLD`}
          sub={utility === 'water' ? 'Includes 20% NRW' : 'CPHEEO 1.05 buffer'}
          accentColor={utility === 'water' ? 'text-blue-600' : 'text-indigo-600'}
        />
        <KpiCard
          icon={<ShieldCheck size={16} />}
          label={`${targetYear} Uncertainty Range`}
          value={`${minVal.toFixed(2)} – ${maxVal.toFixed(2)} MLD`}
          sub="P10–P90 interval"
          accentColor="text-purple-600"
        />
      </div>

      {/* ── Main Analytical Forecast View ────────────────── */}
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState onRetry={loadData} />
      ) : (
        <div className="space-y-3">
          <DemandForecastChart
            waterForecasts={waterForecastLogs}
            sewerForecasts={sewerForecastLogs}
            popForecasts={popForecastMap}
            scopeLabel={scopeLabel}
            utility={utility}
            targetYear={targetYear}
            startYear={startYear}
          />
        </div>
      )}

      {/* ── Ward-by-Ward Forecast Comparison Matrix ────────── */}
      {scopeMode === 'corporation' && (
        <div className="card-glow rounded-xl p-4 bg-white border border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Ward-Level Forecast Matrix ({targetYear})
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Projections across all 64 wards sorted by growth rate and capacity requirements.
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
                value={tableGrowthFilter}
                onChange={(e) => setTableGrowthFilter(e.target.value as any)}
                className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-800 font-bold focus:outline-none cursor-pointer"
              >
                <option value="all">All Categories</option>
                <option value="surge">Critical Surge (&gt;30%)</option>
                <option value="high">High Growth (20–30%)</option>
                <option value="moderate">Moderate (10–20%)</option>
                <option value="stable">Stable (&lt;10%)</option>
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
                  <th className="py-2.5 px-3 text-right">{effectiveBaseYear} {utility === 'water' ? 'Water Demand' : 'Sewage Flow'} (MLD)</th>
                  <th className="py-2.5 px-3 text-right">{targetYear} Forecast {utility === 'water' ? 'Demand' : 'Sewage'} (MLD)</th>
                  <th className="py-2.5 px-3 text-right">Net Growth (MLD)</th>
                  <th className="py-2.5 px-3 text-right">{utility === 'water' ? 'Required Bulk Supply' : 'Required STP Capacity'} (MLD)</th>
                  <th className="py-2.5 px-3 text-center">Growth Category</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredWardMatrixRows.map(row => (
                  <tr key={row.ward_id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2 px-3 font-bold text-slate-900">
                      Ward {String(row.ward_no).padStart(2, '0')}: {row.ward_name}
                    </td>
                    {(!selectedMunicipality || selectedMunicipality === 'none') && (
                      <td className="py-2 px-3 text-slate-600">{row.municipality}</td>
                    )}
                    <td className="py-2 px-3 text-right text-slate-600">{row.baseMld.toFixed(2)}</td>
                    <td className="py-2 px-3 text-right font-bold text-sky-700">{row.projectedMld.toFixed(2)}</td>
                    <td className={`py-2 px-3 text-right font-bold ${row.pctGrowth >= 20 ? 'text-amber-700' : 'text-slate-700'}`}>
                      +{row.deltaMld.toFixed(2)} (+{row.pctGrowth.toFixed(1)}%)
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-slate-900">{row.reqSupply.toFixed(2)}</td>
                    <td className="py-2 px-3 text-center">
                      <span className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded-full border ${row.categoryBadgeClass}`}>
                        {row.categoryLabel}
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
