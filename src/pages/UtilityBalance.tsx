import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { Ward, InfrastructureGap, WardYearlyData } from '../types';
import { api } from '../services/api';
import * as echarts from 'echarts';
import { Municipality, filterWardsByMunicipality, extractWardNoFromId, getMunicipalityLabel, isSameWard } from '../utils/wardFilters';
import { FocusedInspectionBanner } from '../components/FocusedInspectionBanner';
import {
  Droplet, Activity, Trash2, Filter,
  TrendingDown, Search, ArrowLeft
} from 'lucide-react';
import {
  WaterSupplyIcon,
  DrainageIcon,
  SolidWasteIcon
} from '../components/icons/GeoIcons';
import { hasValidData, setupDynamicAxisLegendSync } from '../utils/dataValidation';
import { GraphInfoCard } from '../components/GraphInfoCard';

interface UtilityBalanceProps {
  wards?: Ward[];
  selectedWard?: string | null;
  onWardSelect?: (wardId: string | null) => void;
  selectedYear?: number;
  selectedMunicipality?: Municipality;
  focusedGap?: InfrastructureGap | null;
  onClearFocus?: () => void;
  onNavigateToGaps?: () => void;
  yearlyData?: WardYearlyData[];
}

interface KpiCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  accentColor?: string;
  valueColor?: string;
  isFocused?: boolean;
  focusLabel?: string;
  focusSeverity?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
}

const KpiCard: React.FC<KpiCardProps> = ({
  icon, label, value, sub, accentColor = 'text-sky-600', valueColor = 'text-slate-900',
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
    <div className={`card-glow rounded-xl p-3.5 sm:p-4 flex flex-col justify-between h-full relative transition-all duration-200 ${ringClass} bg-white min-w-0 overflow-hidden`}>
      {isFocused && (
        <div className="absolute -top-2.5 right-3 px-2 py-0.5 rounded-full text-[10px] font-extrabold flex items-center gap-1 bg-slate-900 text-white shadow-xs tracking-wider max-w-[85%] truncate">
          <span>⚡</span>
          <span className="truncate">{focusLabel}</span>
        </div>
      )}
      <div className={`flex items-start gap-1.5 min-w-0 ${accentColor}`}>
        <div className="flex-shrink-0 mt-0.5">{icon}</div>
        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider leading-snug break-words min-w-0 flex-1">{label}</span>
      </div>
      <p className={`text-xl sm:text-[24px] font-extrabold leading-tight tracking-tight my-1 break-words ${valueColor}`}>{value}</p>
      <p className="text-xs text-slate-500 leading-tight break-words mt-auto">{sub}</p>
    </div>
  );
};

export const UtilityBalance: React.FC<UtilityBalanceProps> = ({
  wards = [],
  selectedWard = null,
  onWardSelect,
  selectedYear = 2025,
  selectedMunicipality = 'none',
  focusedGap = null,
  onClearFocus,
  onNavigateToGaps,
  yearlyData = []
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Raw data collections for active year
  const [supplyData, setSupplyData] = useState<any>(null);
  const [demandData, setDemandData] = useState<any>(null);
  const [sewerData, setSewerData] = useState<any>(null);

  // Internal yearly data fallback
  const [internalYearlyData, setInternalYearlyData] = useState<WardYearlyData[]>(yearlyData || []);

  // Scope, Search & Status Filter
  const [scopeMode, setScopeMode] = useState<'corporation' | 'ward'>(selectedWard || focusedGap ? 'ward' : 'corporation');
  const [tableSearch, setTableSearch] = useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'all' | 'critical' | 'moderate' | 'optimal'>('all');

  // Load 2017–2025 multi-year series data for corporation-wide trend graph
  useEffect(() => {
    let isMounted = true;
    api.getGeoaiLandcover()
      .then(res => {
        if (isMounted && Array.isArray(res) && res.length > 0) {
          setInternalYearlyData(res);
        }
      })
      .catch(err => console.warn('Failed to load multi-year landcover history:', err));
    return () => { isMounted = false; };
  }, []);

  // Synchronize scope mode when selectedWard or focusedGap changes externally
  useEffect(() => {
    if (selectedWard || focusedGap?.wardId) {
      setScopeMode('ward');
    }
  }, [selectedWard, focusedGap]);

  // Load all 3 utility payloads in parallel for the current year
  const loadAllData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, d, sew] = await Promise.all([
        api.getWaterSupply(selectedYear),
        api.getWaterDemand(selectedYear),
        api.getSewerage(selectedYear)
      ]);
      setSupplyData(s);
      setDemandData(d);
      setSewerData(sew);
      setLoading(false);
    } catch (err) {
      console.error('Failed to load utility balance data:', err);
      setError('Unable to load civic utility data. Please check server connectivity.');
      setLoading(false);
    }
  }, [selectedYear]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Filter wards by municipality
  const validWards = useMemo(() => {
    return filterWardsByMunicipality(wards, selectedMunicipality);
  }, [wards, selectedMunicipality]);

  // Active ward details
  const activeWardObj = useMemo(() => {
    const targetId = selectedWard || focusedGap?.wardId;
    if (!wards || !targetId) return null;
    return wards.find(w => isSameWard(w.ward_id || w.ward_no, targetId)) || null;
  }, [wards, selectedWard, focusedGap]);

  const activeWardNo = activeWardObj?.ward_no ?? extractWardNoFromId(selectedWard || focusedGap?.wardId || '') ?? 0;
  const activeWardName = activeWardObj?.ward_name || (activeWardNo > 0 ? `Ward ${activeWardNo}` : (selectedWard || focusedGap?.wardId || ''));
  const activeMuniName = activeWardNo <= 32 ? 'Tadepalli' : 'Mangalagiri';

  // Ward-specific single-year records
  const wardSupply = useMemo(() => {
    if (!supplyData?.wards || !selectedWard) return null;
    return supplyData.wards.find((w: any) => isSameWard(w.ward_id || w.ward_no, selectedWard)) || null;
  }, [supplyData, selectedWard]);

  const wardDemand = useMemo(() => {
    if (!demandData?.wards || !selectedWard) return null;
    return demandData.wards.find((w: any) => isSameWard(w.ward_id || w.ward_no, selectedWard)) || null;
  }, [demandData, selectedWard]);

  const wardSewer = useMemo(() => {
    if (!sewerData?.wards || !selectedWard) return null;
    return sewerData.wards.find((w: any) => isSameWard(w.ward_id || w.ward_no, selectedWard)) || null;
  }, [sewerData, selectedWard]);

  // Specific ward time series history data (2017–2025)
  const [wardHistoryData, setWardHistoryData] = useState<WardYearlyData[]>([]);

  useEffect(() => {
    const targetWard = selectedWard || focusedGap?.wardId;
    if (!targetWard) {
      setWardHistoryData([]);
      return;
    }

    // Check local yearlyData first
    if (internalYearlyData && internalYearlyData.length > 0) {
      const localRecords = internalYearlyData.filter(d => d.ward_id === targetWard).sort((a, b) => a.year - b.year);
      if (localRecords.length > 0) {
        setWardHistoryData(localRecords);
      }
    }

    // Fetch dedicated history endpoint for complete historical series
    api.getWardHistory(targetWard)
      .then(res => {
        if (Array.isArray(res) && res.length > 0) {
          setWardHistoryData(res.sort((a, b) => a.year - b.year));
        }
      })
      .catch(err => {
        console.warn('Could not load ward history from API:', err);
      });
  }, [selectedWard, focusedGap, internalYearlyData]);

  // Current inspected ward record for selectedYear
  const currentWardRecord = useMemo(() => {
    if (wardHistoryData && wardHistoryData.length > 0) {
      const byYear = wardHistoryData.find(d => d.year === selectedYear);
      if (byYear) return byYear;
      return wardHistoryData[wardHistoryData.length - 1];
    }
    return null;
  }, [wardHistoryData, selectedYear]);

  const wardSupplyMld = currentWardRecord?.water_supply_mld ?? (wardSupply?.water_supply_mld ?? 0);
  const wardDemandMld = currentWardRecord?.water_demand_mld ?? (wardDemand?.water_demand_mld ?? (wardSupplyMld * 1.1));
  const wardDeficitMld = Math.max(0, wardDemandMld - wardSupplyMld);
  const wardSewerCov = currentWardRecord?.sewer_coverage_percentage ?? (wardSewer?.sewer_coverage_percentage ?? 55.0);

  // Time-series dataset for All Wards Overview (2017–2025)
  const allWardsYearlySeries = useMemo(() => {
    try {
      const sourceData = (internalYearlyData && internalYearlyData.length > 0)
        ? internalYearlyData
        : (yearlyData && yearlyData.length > 0)
          ? yearlyData
          : [];

      if (!sourceData || sourceData.length === 0) {
        return {
          years: ['2025'],
          supply: [supplyData?.total_supply_mld ?? 39.96],
          demand: [demandData?.total_demand_mld ?? 51.23],
          sewer: [sewerData?.sewer_demand_mld ?? 40.99],
          deficit: [11.27]
        };
      }

      const rawYears = sourceData.map(d => d.year).filter((y): y is number => typeof y === 'number' && !isNaN(y));
      const uniqueYears = Array.from(new Set(rawYears)).sort((a, b) => a - b);

      const filteredRecords = filterWardsByMunicipality(sourceData, selectedMunicipality, r => {
        if (!r) return undefined;
        if (typeof r.ward_no === 'number') return r.ward_no;
        const matched = wards?.find(w => w.ward_id === r.ward_id);
        return matched?.ward_no ?? extractWardNoFromId(r.ward_id);
      });

      const yearsList: string[] = [];
      const supplyList: number[] = [];
      const demandList: number[] = [];
      const sewerList: number[] = [];
      const deficitList: number[] = [];

      for (const yr of uniqueYears) {
        const yearRows = filteredRecords.filter(r => r && r.year === yr);
        if (yearRows.length === 0) continue;

        const s = yearRows.reduce((acc, r) => acc + (Number(r.water_supply_mld) || 0), 0);
        const d = yearRows.reduce((acc, r) => acc + (Number(r.water_demand_mld) || 0), 0);
        const sew = yearRows.reduce((acc, r) => acc + (Number(r.sewer_demand_mld) || 0), 0);
        const def = Math.max(0, d - s);

        yearsList.push(String(yr));
        supplyList.push(parseFloat(s.toFixed(2)));
        demandList.push(parseFloat(d.toFixed(2)));
        sewerList.push(parseFloat(sew.toFixed(2)));
        deficitList.push(parseFloat(def.toFixed(2)));
      }

      if (yearsList.length === 0) {
        return {
          years: ['2025'],
          supply: [supplyData?.total_supply_mld ?? 39.96],
          demand: [demandData?.total_demand_mld ?? 51.23],
          sewer: [sewerData?.sewer_demand_mld ?? 40.99],
          deficit: [11.27]
        };
      }

      return {
        years: yearsList,
        supply: supplyList,
        demand: demandList,
        sewer: sewerList,
        deficit: deficitList
      };
    } catch (e) {
      console.error('Error computing allWardsYearlySeries:', e);
      return {
        years: ['2025'],
        supply: [39.96],
        demand: [51.23],
        sewer: [40.99],
        deficit: [11.27]
      };
    }
  }, [internalYearlyData, yearlyData, selectedMunicipality, wards, supplyData, demandData, sewerData]);

  // Time-series dataset for Specific Ward (2017–2025)
  const wardTimeSeries = useMemo(() => {
    try {
      if (!wardHistoryData || wardHistoryData.length === 0) {
        return { years: [], supply: [], demand: [], deficit: [], sewer: [], coverage: [] };
      }

      const validRows = wardHistoryData.filter(d => d && typeof d.year === 'number');
      const years = validRows.map(d => String(d.year));
      const supply = validRows.map(d => parseFloat((Number(d.water_supply_mld) || 0).toFixed(2)));
      const demand = validRows.map(d => parseFloat((Number(d.water_demand_mld) || 0).toFixed(2)));
      const deficit = validRows.map(d => parseFloat(Math.max(0, (Number(d.water_demand_mld) || 0) - (Number(d.water_supply_mld) || 0)).toFixed(2)));
      const sewer = validRows.map(d => parseFloat((Number(d.sewer_demand_mld) || 0).toFixed(2)));
      const coverage = validRows.map(d => parseFloat((Number(d.sewer_coverage_percentage) || 0).toFixed(1)));

      return { years, supply, demand, deficit, sewer, coverage };
    } catch (e) {
      console.error('Error computing wardTimeSeries:', e);
      return { years: [], supply: [], demand: [], deficit: [], sewer: [], coverage: [] };
    }
  }, [wardHistoryData]);

  // Unified Ward Table Rows for selectedYear
  const mergedWardRows = useMemo(() => {
    if (!validWards || validWards.length === 0) return [];
    return validWards.map(w => {
      const wSupplyRec = supplyData?.wards?.find((r: any) => r.ward_id === w.ward_id);
      const wDemandRec = demandData?.wards?.find((r: any) => r.ward_id === w.ward_id);
      const wSewerRec = sewerData?.wards?.find((r: any) => r.ward_id === w.ward_id);

      const supplyMld = wSupplyRec?.water_supply_mld ?? 0;
      const demandMld = wDemandRec?.water_demand_mld ?? (supplyMld * 1.08);
      const deficitMld = Math.max(0, demandMld - supplyMld);
      const deficitPct = demandMld > 0 ? (deficitMld / demandMld) * 100 : 0;
      const sewerMld = wSewerRec?.sewer_demand_mld ?? (demandMld * 0.8);
      const sewerCov = wSewerRec?.sewer_coverage_percentage ?? 62.0;

      return {
        ward_id: w.ward_id,
        ward_no: w.ward_no,
        ward_name: w.ward_name,
        municipality: w.ward_no <= 32 ? 'Tadepalli' : 'Mangalagiri',
        supplyMld,
        demandMld,
        deficitMld,
        deficitPct,
        sewerMld,
        sewerCov,
        connections: wSupplyRec?.water_connections ?? 0,
        pipelineKm: wSupplyRec?.water_pipeline_length_km ?? 0,
        status: deficitPct > 20 ? 'Critical' : deficitPct > 5 ? 'Medium' : 'Low'
      };
    });
  }, [validWards, supplyData, demandData, sewerData]);

  // Status Counts for Quick Filter Buttons
  const statusCounts = useMemo(() => {
    return {
      critical: mergedWardRows.filter(r => r.deficitPct > 20).length,
      moderate: mergedWardRows.filter(r => r.deficitPct > 5 && r.deficitPct <= 20).length,
      optimal: mergedWardRows.filter(r => r.deficitPct <= 5).length,
    };
  }, [mergedWardRows]);

  // Filtered Table Rows
  const filteredTableRows = useMemo(() => {
    let rows = mergedWardRows;
    if (selectedStatusFilter === 'critical') {
      rows = rows.filter(r => r.deficitPct > 20);
    } else if (selectedStatusFilter === 'moderate') {
      rows = rows.filter(r => r.deficitPct > 5 && r.deficitPct <= 20);
    } else if (selectedStatusFilter === 'optimal') {
      rows = rows.filter(r => r.deficitPct <= 5);
    }

    if (!tableSearch.trim()) return rows;
    const q = tableSearch.toLowerCase().trim();
    return rows.filter(r =>
      r.ward_name.toLowerCase().includes(q) ||
      String(r.ward_no).includes(q) ||
      r.municipality.toLowerCase().includes(q) ||
      r.status.toLowerCase().includes(q)
    );
  }, [mergedWardRows, selectedStatusFilter, tableSearch]);

  // Chart DOM references
  const overviewChartRef = useRef<HTMLDivElement | null>(null);
  const waterChartRef = useRef<HTMLDivElement | null>(null);
  const sewerChartRef = useRef<HTMLDivElement | null>(null);

  // ECharts instances
  const overviewInst = useRef<echarts.ECharts | null>(null);
  const waterInst = useRef<echarts.ECharts | null>(null);
  const sewerInst = useRef<echarts.ECharts | null>(null);

  const isWardDrilldown = scopeMode === 'ward' && Boolean(selectedWard || focusedGap?.wardId);

  // ── Render Chart A: All Wards Overview ──────────────────────────────────────
  useEffect(() => {
    if (isWardDrilldown || loading) return;

    let timer: number | null = null;

    timer = window.setTimeout(() => {
      try {
        const dom = overviewChartRef.current;
        if (!dom || !document.body.contains(dom)) return;

        if (overviewInst.current) {
          try { overviewInst.current.dispose(); } catch (_) { }
          overviewInst.current = null;
        }

        const chart = echarts.init(dom);
        overviewInst.current = chart;

        const option: echarts.EChartsOption = {
          color: ['#0284c7', '#f59e0b', '#0d9488', '#e11d48'],
          tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            backgroundColor: '#ffffff',
            borderColor: '#e2e8f0',
            textStyle: { fontSize: 11, color: '#0f172a' },
            formatter: (params: any) => {
              if (!Array.isArray(params) || params.length === 0) return '';
              let res = `<div class="font-bold text-slate-800 pb-1 border-b border-slate-100 mb-1">Year ${params[0].axisValue}</div>`;
              params.forEach((item: any) => {
                res += `<div class="flex items-center justify-between gap-4 py-0.5">
                  <span style="color:${item.color}">${item.marker || '●'} ${item.seriesName}</span>
                  <span class="font-bold text-slate-900">${item.value} MLD</span>
                </div>`;
              });
              return res;
            }
          },
          legend: {
            data: ['Water Supply (MLD)', 'Water Demand (MLD)', 'Sewage Generation (MLD)', 'Net Deficit (MLD)'],
            textStyle: { color: '#334155', fontSize: 11, fontWeight: 'bold' },
            bottom: 0,
            itemGap: 16,
            itemWidth: 28,
            itemHeight: 12
          },
          grid: { top: 30, bottom: 50, left: 55, right: 30 },
          xAxis: {
            type: 'category',
            data: allWardsYearlySeries.years,
            axisLabel: { color: '#64748b', fontSize: 11, fontWeight: 'bold' },
            axisLine: { lineStyle: { color: '#cbd5e1' } }
          },
          yAxis: {
            type: 'value',
            name: 'Volume (MLD)',
            nameTextStyle: { color: '#64748b', fontSize: 11, fontWeight: 'bold' },
            axisLabel: { color: '#64748b', fontSize: 11 },
            splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } }
          },
          series: [
            {
              name: 'Water Supply (MLD)',
              type: 'bar',
              data: allWardsYearlySeries.supply,
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: 'rgba(2, 132, 199, 0.95)' },
                  { offset: 1, color: 'rgba(56, 189, 248, 0.6)' }
                ]),
                borderRadius: [4, 4, 0, 0]
              },
              barMaxWidth: 20
            },
            {
              name: 'Water Demand (MLD)',
              type: 'bar',
              data: allWardsYearlySeries.demand,
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: 'rgba(245, 158, 11, 0.95)' },
                  { offset: 1, color: 'rgba(251, 191, 36, 0.6)' }
                ]),
                borderRadius: [4, 4, 0, 0]
              },
              barMaxWidth: 20
            },
            {
              name: 'Sewage Generation (MLD)',
              type: 'line',
              smooth: true,
              data: allWardsYearlySeries.sewer,
              itemStyle: { color: '#0d9488' },
              lineStyle: { width: 3.5, color: '#0d9488' },
              symbol: 'circle',
              symbolSize: 8
            },
            {
              name: 'Net Deficit (MLD)',
              type: 'line',
              smooth: true,
              data: allWardsYearlySeries.deficit,
              itemStyle: { color: '#e11d48' },
              lineStyle: { width: 3.5, color: '#e11d48', type: 'dashed' },
              symbol: 'diamond',
              symbolSize: 8
            }
          ]
        };

        chart.setOption(option);
        setupDynamicAxisLegendSync(chart, [
          { index: 0, name: 'Volume (MLD)', seriesNames: ['Water Supply (MLD)', 'Water Demand (MLD)', 'Sewage Generation (MLD)', 'Net Deficit (MLD)'] }
        ]);
        chart.resize();
      } catch (err) {
        console.error('Error rendering all wards overview chart:', err);
      }
    }, 60);

    const handleResize = () => {
      try { overviewInst.current?.resize(); } catch (_) { }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
      if (overviewInst.current) {
        try { overviewInst.current.dispose(); } catch (_) { }
        overviewInst.current = null;
      }
    };
  }, [isWardDrilldown, allWardsYearlySeries, selectedMunicipality, loading]);

  // ── Render Charts B & C: Specific Ward Drilldown (Two Graphs) ────────────────
  useEffect(() => {
    if (!isWardDrilldown || loading || wardTimeSeries.years.length === 0) return;

    let timer: number | null = null;

    timer = window.setTimeout(() => {
      try {
        // 1. Water Utility Balance Chart
        if (waterChartRef.current && document.body.contains(waterChartRef.current)) {
          if (waterInst.current) {
            try { waterInst.current.dispose(); } catch (_) { }
            waterInst.current = null;
          }
          const wChart = echarts.init(waterChartRef.current);
          waterInst.current = wChart;

          const waterOption: echarts.EChartsOption = {
            tooltip: {
              trigger: 'axis',
              axisPointer: { type: 'line', lineStyle: { color: '#cbd5e1', type: 'dashed' } },
              backgroundColor: '#ffffff',
              borderColor: '#e2e8f0',
              textStyle: { fontSize: 11, color: '#0f172a' },
              formatter: (params: any) => {
                if (!Array.isArray(params) || params.length === 0) return '';
                let res = `<div class="font-bold text-slate-800 pb-1 border-b border-slate-100 mb-1">Year ${params[0].axisValue}</div>`;
                params.forEach((item: any) => {
                  res += `<div class="flex items-center justify-between gap-4 py-0.5">
                    <span style="color:${item.color}">${item.marker || '●'} ${item.seriesName}</span>
                    <span class="font-bold text-slate-900">${typeof item.value === 'number' ? item.value.toFixed(2) : item.value} MLD</span>
                  </div>`;
                });
                return res;
              }
            },
            legend: {
              data: ['Daily Water Supply', 'Daily Water Demand', 'Water Supply Deficit'],
              textStyle: { color: '#334155', fontSize: 11, fontWeight: 'bold' },
              bottom: 0,
              itemGap: 16,
              itemWidth: 28,
              itemHeight: 12
            },
            grid: { top: 30, bottom: 50, left: 50, right: 25 },
            xAxis: {
              type: 'category',
              data: wardTimeSeries.years,
              axisLabel: { color: '#64748b', fontSize: 10.5, fontWeight: 'bold' },
              axisLine: { lineStyle: { color: '#cbd5e1' } }
            },
            yAxis: {
              type: 'value',
              name: 'Volume (MLD)',
              nameTextStyle: { color: '#64748b', fontSize: 10.5, fontWeight: 'bold' },
              axisLabel: { color: '#64748b', fontSize: 10.5 },
              splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } }
            },
            series: [
              {
                name: 'Daily Water Supply',
                type: 'line',
                data: wardTimeSeries.supply,
                itemStyle: { color: '#0284c7' },
                lineStyle: { width: 2.5, color: '#0284c7' },
                symbol: 'circle',
                symbolSize: 5
              },
              {
                name: 'Daily Water Demand',
                type: 'line',
                data: wardTimeSeries.demand,
                itemStyle: { color: '#f59e0b' },
                lineStyle: { width: 2.5, color: '#f59e0b' },
                symbol: 'circle',
                symbolSize: 5
              },
              {
                name: 'Water Supply Deficit',
                type: 'line',
                data: wardTimeSeries.deficit,
                itemStyle: { color: '#ef4444' },
                lineStyle: { width: 2, color: '#ef4444', type: 'dashed' },
                symbol: 'circle',
                symbolSize: 4
              }
            ]
          };
          wChart.setOption(waterOption);
          setupDynamicAxisLegendSync(wChart, [
            { index: 0, name: 'Volume (MLD)', seriesNames: ['Daily Water Supply', 'Daily Water Demand', 'Water Supply Deficit'] }
          ]);
          wChart.resize();
        }

        // 2. Sewage Utility Balance Chart
        if (sewerChartRef.current && document.body.contains(sewerChartRef.current)) {
          if (sewerInst.current) {
            try { sewerInst.current.dispose(); } catch (_) { }
            sewerInst.current = null;
          }
          const sChart = echarts.init(sewerChartRef.current);
          sewerInst.current = sChart;

          const sewerOption: echarts.EChartsOption = {
            tooltip: {
              trigger: 'axis',
              axisPointer: { type: 'cross', crossStyle: { color: '#94a3b8' } },
              backgroundColor: '#ffffff',
              borderColor: '#e2e8f0',
              textStyle: { fontSize: 11, color: '#0f172a' },
              formatter: (params: any) => {
                if (!Array.isArray(params) || params.length === 0) return '';
                let res = `<div class="font-bold text-slate-800 pb-1 border-b border-slate-100 mb-1">Year ${params[0].axisValue}</div>`;
                params.forEach((item: any) => {
                  const unit = item.seriesName === 'Household Sewer Coverage' ? '%' : ' MLD';
                  res += `<div class="flex items-center justify-between gap-4 py-0.5">
                    <span style="color:${item.color}">${item.marker || '●'} ${item.seriesName}</span>
                    <span class="font-bold text-slate-900">${item.value !== undefined ? item.value : '-'}${unit}</span>
                  </div>`;
                });
                return res;
              }
            },
            legend: {
              data: ['Sewage Generation', 'Household Sewer Coverage'],
              textStyle: { color: '#334155', fontSize: 11, fontWeight: 'bold' },
              bottom: 0,
              itemGap: 16,
              itemWidth: 28,
              itemHeight: 12
            },
            grid: { top: 30, bottom: 50, left: 50, right: 50 },
            xAxis: {
              type: 'category',
              data: wardTimeSeries.years,
              axisLabel: { color: '#64748b', fontSize: 10.5, fontWeight: 'bold' },
              axisLine: { lineStyle: { color: '#cbd5e1' } }
            },
            yAxis: [
              {
                type: 'value',
                name: 'Discharge (MLD)',
                nameTextStyle: { color: '#64748b', fontSize: 10.5, fontWeight: 'bold' },
                axisLabel: { color: '#64748b', fontSize: 10.5 },
                splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } }
              },
              {
                type: 'value',
                name: 'Coverage (%)',
                nameTextStyle: { color: '#64748b', fontSize: 10.5, fontWeight: 'bold' },
                min: 0,
                max: 100,
                axisLabel: { color: '#64748b', fontSize: 10.5, formatter: '{value}%' },
                splitLine: { show: false }
              }
            ],
            series: [
              {
                name: 'Sewage Generation',
                type: 'bar',
                data: wardTimeSeries.sewer,
                itemStyle: { color: '#0d9488', borderRadius: [3, 3, 0, 0] },
                barMaxWidth: 22
              },
              {
                name: 'Household Sewer Coverage',
                type: 'line',
                yAxisIndex: 1,
                data: wardTimeSeries.coverage,
                itemStyle: { color: '#6366f1' },
                lineStyle: { width: 2.5, color: '#6366f1' },
                symbol: 'circle',
                symbolSize: 5
              }
            ]
          };
          sChart.setOption(sewerOption);
          setupDynamicAxisLegendSync(sChart, [
            { index: 0, name: 'Discharge (MLD)', seriesNames: ['Sewage Generation'] },
            { index: 1, name: 'Coverage (%)', seriesNames: ['Household Sewer Coverage'] }
          ]);
          sChart.resize();
        }
      } catch (err) {
        console.error('Error rendering ward charts:', err);
      }
    }, 60);

    const handleResize = () => {
      try {
        waterInst.current?.resize();
        sewerInst.current?.resize();
      } catch (_) { }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
      if (waterInst.current) {
        try { waterInst.current.dispose(); } catch (_) { }
        waterInst.current = null;
      }
      if (sewerInst.current) {
        try { sewerInst.current.dispose(); } catch (_) { }
        sewerInst.current = null;
      }
    };
  }, [isWardDrilldown, wardTimeSeries, activeWardName, loading]);

  // Aggregate stats across corporation for selectedYear
  const totalCorporationSupply = supplyData?.total_supply_mld ?? 39.96;
  const totalCorporationDemand = demandData?.total_demand_mld ?? 51.23;
  const netDeficit = Math.max(0, totalCorporationDemand - totalCorporationSupply);
  const stpCapacity = sewerData?.stp_capacity_mld ?? 60.0;
  const stpUtilPct = sewerData?.stp_utilization_percentage ?? 85.0;

  const handleScopeChange = (newMode: 'corporation' | 'ward') => {
    setScopeMode(newMode);
    if (newMode === 'corporation') {
      onWardSelect?.(null);
      onClearFocus?.();
    } else {
      if (validWards.length > 0 && !selectedWard) {
        onWardSelect?.(validWards[0].ward_id);
      }
    }
  };

  return (
    <div className="space-y-4 max-w-full">
      {/* 1. Header (Clean single overview page - top utility navigation tabs removed) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
        <div>
          <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 tracking-tight leading-tight flex items-center gap-2">
            <WaterSupplyIcon size={26} className="text-sky-600 flex-shrink-0" />
            <span>Utility Balance: Water &amp; Sanitation Matrix</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Unified municipal potable water supply distribution, calculated demand deficits &amp; sewerage coverage ({selectedYear})
          </p>
        </div>
      </div>

      {/* 2. Focused Inspection Banner */}
      {focusedGap && (
        <FocusedInspectionBanner
          gap={focusedGap}
          onClearFocus={onClearFocus || (() => { })}
        />
      )}

      {/* 3. Scope Controls */}
      <div className="card-glow rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs bg-white">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
            <Filter size={13} className="text-sky-600" />
            <span>Analysis Scope:</span>
          </span>
          <select
            value={scopeMode}
            onChange={(e) => handleScopeChange(e.target.value as 'corporation' | 'ward')}
            className="bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1 text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
          >
            <option value="corporation">All Wards Overview</option>
            <option value="ward">Specific Ward</option>
          </select>

          {scopeMode === 'ward' && (
            <select
              value={selectedWard || (validWards.length > 0 ? validWards[0].ward_id : '')}
              onChange={(e) => {
                onWardSelect?.(e.target.value);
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
      </div>

      {/* 4. Headline Dynamic KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {isWardDrilldown && activeWardObj ? (
          <>
            <KpiCard
              icon={<WaterSupplyIcon size={16} />}
              label="Ward Water Supply"
              value={`${wardSupplyMld.toFixed(2)} MLD`}
              sub="Allocated outflow"
              accentColor="text-sky-600"
              valueColor="text-sky-700"
            />
            <KpiCard
              icon={<Activity size={15} className="text-amber-600" />}
              label="Ward Water Demand"
              value={`${wardDemandMld.toFixed(2)} MLD`}
              sub="Civic requirement"
              accentColor="text-amber-600"
              valueColor="text-amber-700"
            />
            <KpiCard
              icon={<TrendingDown size={15} className="text-red-600" />}
              label="Ward Water Supply Deficit"
              value={`${wardDeficitMld.toFixed(2)} MLD`}
              sub="Daily shortfall"
              accentColor="text-red-600"
              valueColor="text-red-600"
              isFocused={Boolean(focusedGap)}
              focusLabel={focusedGap?.title || 'Deficit Focus'}
              focusSeverity={focusedGap?.severity || 'HIGH'}
            />
            <KpiCard
              icon={<DrainageIcon size={16} />}
              label="Sewer Network Coverage"
              value={`${wardSewerCov.toFixed(1)}%`}
              sub="Grid connection"
              accentColor="text-teal-600"
              valueColor="text-teal-700"
            />
          </>
        ) : (
          <>
            <KpiCard
              icon={<WaterSupplyIcon size={16} />}
              label="Daily Water Supply (Total)"
              value={`${totalCorporationSupply.toFixed(1)} MLD`}
              sub="Capacity: 85 MLD"
              accentColor="text-sky-600"
              valueColor="text-sky-700"
            />
            <KpiCard
              icon={<Activity size={15} className="text-amber-600" />}
              label="Daily Water Demand (Total)"
              value={`${totalCorporationDemand.toFixed(1)} MLD`}
              sub="135 LPCD benchmark"
              accentColor="text-amber-600"
              valueColor="text-amber-700"
            />
            <KpiCard
              icon={<TrendingDown size={15} className="text-red-600" />}
              label="Total Water Supply Deficit"
              value={`${netDeficit.toFixed(1)} MLD`}
              sub="Monitored wards"
              accentColor="text-red-600"
              valueColor="text-red-600"
            />
            <KpiCard
              icon={<DrainageIcon size={16} />}
              label="Sewage Treatment Plant (STP) Load"
              value={`${stpUtilPct.toFixed(1)}%`}
              sub={`Capacity: ${stpCapacity.toFixed(0)} MLD`}
              accentColor="text-teal-600"
              valueColor="text-teal-700"
            />
          </>
        )}
      </div>

      {/* 5. Primary Visualization Panel */}
      {!isWardDrilldown ? (
        /* State A — All Wards / Overview selected: Single Multi-Year Aggregate Chart + Matrix Table */
        <div className="space-y-4">
          <div className="card-glow rounded-xl overflow-hidden bg-white">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Corporation-Wide Water Supply, Demand &amp; Deficit
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Multi-year trend of aggregated Water Supply, Demand, Water Supply Deficit &amp; Sewage Generation
                </p>
              </div>
            </div>

            <div className="p-4" style={{ height: '380px' }}>
              <div ref={overviewChartRef} className="w-full h-full" style={{ minHeight: '340px' }} />
            </div>
          </div>

          {/* 6. Unified 64-Ward Utility Balance Table (Only shown in All Wards Overview) */}
          <div className="card-glow rounded-xl p-4 sm:p-5 bg-white space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Ward-Wise Water &amp; Sanitation Balance Matrix</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Consolidated register of potable water allocations, supply deficits, and underground sewer metrics ({selectedYear})
                </p>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                {/* Status Filter Dropdown */}
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs shadow-2xs">
                  <Filter size={13} className="text-sky-600 shrink-0" />
                  <span className="text-slate-500 font-medium text-xs whitespace-nowrap">Status:</span>
                  <select
                    value={selectedStatusFilter}
                    onChange={(e) => setSelectedStatusFilter(e.target.value as 'all' | 'critical' | 'moderate' | 'optimal')}
                    className="bg-transparent font-bold text-slate-800 outline-none cursor-pointer text-xs pr-1"
                  >
                    <option value="all">All Wards ({mergedWardRows.length})</option>
                    <option value="critical">Critical Deficit ({statusCounts.critical})</option>
                    <option value="moderate">Moderate Deficit ({statusCounts.moderate})</option>
                    <option value="optimal">Balanced Supply ({statusCounts.optimal})</option>
                  </select>
                </div>

                {/* Search Input */}
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs w-44 sm:w-52 shrink-0 shadow-2xs">
                  <Search size={13} className="text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={tableSearch}
                    onChange={(e) => setTableSearch(e.target.value)}
                    placeholder="Search ward..."
                    className="bg-transparent w-full font-medium text-slate-800 placeholder-slate-400 outline-none text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase font-semibold text-[10px] tracking-wider bg-slate-50/70">
                    <th className="py-2.5 pl-3">Ward</th>
                    {(!selectedMunicipality || selectedMunicipality === 'none') && (
                      <th className="py-2.5">Zone</th>
                    )}
                    <th className="py-2.5">Water Supply (MLD)</th>
                    <th className="py-2.5">Water Demand (MLD)</th>
                    <th className="py-2.5">Water Deficit (MLD)</th>
                    <th className="py-2.5">Sewerage Discharge (MLD)</th>
                    <th className="py-2.5">Sewer Coverage (%)</th>
                    <th className="py-2.5 pr-3 text-right">Status Category</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-xs">
                  {filteredTableRows.map((r) => {
                    const isSelected = selectedWard === r.ward_id;
                    return (
                      <tr
                        key={r.ward_id}
                        onClick={() => {
                          setScopeMode('ward');
                          onWardSelect?.(r.ward_id);
                        }}
                        className={`hover:bg-slate-50/80 transition-colors cursor-pointer ${isSelected ? 'bg-sky-50/60 font-bold' : ''
                          }`}
                      >
                        <td className="py-2.5 pl-3 text-slate-900">
                          Ward {String(r.ward_no).padStart(2, '0')}: {r.ward_name}
                        </td>
                        {(!selectedMunicipality || selectedMunicipality === 'none') && (
                          <td className="py-2.5 text-slate-600">{r.municipality}</td>
                        )}
                        <td className="py-2.5 text-sky-700 font-bold">{r.supplyMld.toFixed(2)}</td>
                        <td className="py-2.5 text-slate-700">{r.demandMld.toFixed(2)}</td>
                        <td className={`py-2.5 font-bold ${r.deficitMld > 0.1 ? 'text-red-600' : 'text-slate-500'}`}>
                          {r.deficitMld > 0 ? `+${r.deficitMld.toFixed(2)}` : '0.00'}
                        </td>
                        <td className="py-2.5 text-teal-700">{r.sewerMld.toFixed(2)}</td>
                        <td className="py-2.5 text-slate-700">{r.sewerCov.toFixed(1)}</td>
                        <td className="py-2.5 pr-3 text-right">
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${r.deficitPct > 20 ? 'bg-red-50 text-red-700 border-red-200'
                            : r.deficitPct > 5 ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}>
                            {r.status}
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
        /* State B — Particular Ward selected: Exactly Two Analytical Graphs */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Graph 1: Water Utility Balance */}
          <div className="card-glow rounded-xl overflow-hidden bg-white">
            <div className="px-4 py-3 border-b border-slate-200">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Droplet size={14} className="text-sky-600" />
                <span>Water Utility Balance (2017–2025)</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Daily water supply, demand and resulting deficit for {activeWardName}
              </p>
            </div>
            <div className="p-4" style={{ height: '340px' }}>
              <div ref={waterChartRef} className="w-full h-full" style={{ minHeight: '300px' }} />
            </div>
          </div>

          {/* Graph 2: Sewage Utility Balance */}
          <div className="card-glow rounded-xl overflow-hidden bg-white">
            <div className="px-4 py-3 border-b border-slate-200">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Trash2 size={14} className="text-teal-600" />
                <span>Sewage Utility Balance (2017–2025)</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Sewage generation and household sewer coverage for {activeWardName}
              </p>
            </div>
            <div className="p-4" style={{ height: '340px' }}>
              <div ref={sewerChartRef} className="w-full h-full" style={{ minHeight: '300px' }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
