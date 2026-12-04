import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Ward, InfrastructureGap } from '../types';
import { api } from '../services/api';
import * as echarts from 'echarts';
import { Municipality, filterWardsByMunicipality, getMunicipalityLabel, extractWardNoFromId } from '../utils/wardFilters';
import { FocusedInspectionBanner } from '../components/FocusedInspectionBanner';
import {
  BarChart2, Leaf, AlertTriangle, RefreshCw, Compass,
  TrendingUp, TrendingDown, Filter,
  Search, Sparkles, ArrowLeft, Users, Activity, Building2, Store, Factory
} from 'lucide-react';
import {
  UrbanGrowthIcon,
  GreenCoverIcon
} from '../components/icons/GeoIcons';
import { hasValidData, setupDynamicAxisLegendSync } from '../utils/dataValidation';
import { GraphInfoCard } from '../components/GraphInfoCard';

interface LandcoverRecord {
  ward_id: string;
  ward_no?: number;
  ward_name?: string;
  year: number;
  population_total?: number;
  households_total?: number;
  builtup_area_km2: number;
  veg_area_km2: number;
  water_area_km2: number;
  cropland_pct?: number;
  bareland_pct?: number;
  builtup_pct: number;
  vegetation_pct: number;
  water_pct: number;
  urban_expansion_rate?: number;
  building_count?: number;
  building_residential_count?: number;
  building_commercial_count?: number;
  building_industrial_count?: number;
  water_demand_mld?: number;
  sewer_demand_mld?: number;
  water_supply_mld?: number;
}

interface UrbanGrowthProps {
  wards?: Ward[];
  selectedWard?: string | null;
  onWardSelect?: (wardId: string | null) => void;
  selectedYear?: number;
  selectedMunicipality?: Municipality;
  focusedGap?: InfrastructureGap | null;
  onClearFocus?: () => void;
}

interface GrowthSummary {
  builtUpChangeKm2: number;
  builtUpChangePpt: number;
  greenCoverChangeKm2: number;
  greenCoverChangePpt: number;
  waterChangeKm2: number;
  waterChangePpt: number;
}

function computeGrowthSummary(data: LandcoverRecord[]): GrowthSummary | null {
  if (!data || data.length === 0) return null;
  const years = Array.from(new Set(data.map(r => r.year))).sort((a, b) => a - b);
  if (years.length < 2) return null;
  const startYear = years[0];
  const endYear = years[years.length - 1];

  const rStart = data.filter(r => r.year === startYear);
  const rEnd = data.filter(r => r.year === endYear);
  if (rStart.length === 0 || rEnd.length === 0) return null;

  const sum = (arr: LandcoverRecord[], key: keyof LandcoverRecord) =>
    arr.reduce((s, r) => s + ((r[key] as number) || 0), 0);
  const avg = (arr: LandcoverRecord[], key: keyof LandcoverRecord) =>
    sum(arr, key) / (arr.length || 1);

  return {
    builtUpChangeKm2: sum(rEnd, 'builtup_area_km2') - sum(rStart, 'builtup_area_km2'),
    builtUpChangePpt: avg(rEnd, 'builtup_pct') - avg(rStart, 'builtup_pct'),
    greenCoverChangeKm2: sum(rEnd, 'veg_area_km2') - sum(rStart, 'veg_area_km2'),
    greenCoverChangePpt: avg(rEnd, 'vegetation_pct') - avg(rStart, 'vegetation_pct'),
    waterChangeKm2: sum(rEnd, 'water_area_km2') - sum(rStart, 'water_area_km2'),
    waterChangePpt: avg(rEnd, 'water_pct') - avg(rStart, 'water_pct'),
  };
}

const KpiCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  accentColor?: string;
  valueColor?: string;
  trendPpt?: number;
  isFocused?: boolean;
  focusLabel?: string;
  focusSeverity?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
}> = ({
  icon, label, value, sub, accentColor = 'text-sky-600', valueColor = 'text-slate-900', trendPpt,
  isFocused = false, focusLabel = 'Focus Metric', focusSeverity = 'HIGH'
}) => {
    const isPositive = trendPpt !== undefined && trendPpt > 0;
    const isNegative = trendPpt !== undefined && trendPpt < 0;
    const TrendIcon = isPositive ? TrendingUp : isNegative ? TrendingDown : null;
    const trendColor = isPositive ? 'text-emerald-600' : isNegative ? 'text-rose-600' : 'text-slate-400';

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
        <div className="flex items-end gap-1.5 my-1 min-w-0">
          <p className={`text-xl sm:text-[24px] font-extrabold leading-tight tracking-tight break-words ${valueColor}`}>{value}</p>
          {TrendIcon && <TrendIcon size={14} className={`${trendColor} mb-1 flex-shrink-0`} />}
        </div>
        <p className="text-xs text-slate-500 leading-tight break-words mt-auto">{sub}</p>
      </div>
    );
  };

const LoadingState: React.FC = () => (
  <div className="card-glow rounded-xl flex flex-col items-center justify-center gap-4 py-20 text-center bg-white">
    <div className="w-12 h-12 rounded-full bg-brand-teal/10 flex items-center justify-center">
      <Compass size={24} className="text-brand-teal animate-spin" />
    </div>
    <div>
      <p className="text-sm font-bold text-slate-800">Loading Urban Growth Analytics</p>
      <p className="text-xs text-slate-500 mt-1">
        Retrieving satellite land-cover classification logs &amp; time-series data…
      </p>
    </div>
  </div>
);

const ErrorState: React.FC<{ onRetry: () => void }> = ({ onRetry }) => (
  <div className="card-glow rounded-xl flex flex-col items-center justify-center gap-4 py-20 text-center bg-white">
    <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center">
      <AlertTriangle size={22} className="text-red-500" />
    </div>
    <div>
      <p className="text-sm font-bold text-slate-800">Unable to Load Growth Data</p>
      <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
        The satellite landcover metrics could not be loaded. Please check connectivity.
      </p>
    </div>
    <button
      onClick={onRetry}
      className="flex items-center gap-2 px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-xs"
    >
      <RefreshCw size={13} />
      <span>Retry</span>
    </button>
  </div>
);

// ─── Bar Chart: Top 10 Urban Expansion Hotspots (2017–2025) ─────────────────
const TopExpansionHotspotsPanel: React.FC<{
  data: LandcoverRecord[];
  onWardSelect?: (wardId: string | null) => void;
  selectedYear?: number;
}> = ({ data, onWardSelect, selectedYear }) => {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const chartInst = useRef<echarts.ECharts | null>(null);

  const top10 = useMemo(() => {
    if (!data || data.length === 0) return [];

    const availableYearsInData = data.map(r => r.year);
    const maxDataYear = Math.max(...availableYearsInData);
    const targetEndYear = selectedYear || maxDataYear;

    const rStart = data.filter(r => r.year === 2017);
    const rEnd = data.filter(r => r.year === targetEndYear);

    const list: { wardId: string; name: string; rate: number; built2017: number; built2025: number }[] = [];

    rEnd.forEach(r25 => {
      const r17 = rStart.find(x => x.ward_id === r25.ward_id);
      if (r17) {
        const diff = r25.builtup_pct - r17.builtup_pct;
        if (diff > 0) {
          list.push({
            wardId: r25.ward_id,
            name: r25.ward_name || r25.ward_id.split(':')[1]?.trim() || r25.ward_id,
            rate: parseFloat(diff.toFixed(1)),
            built2017: parseFloat(r17.builtup_pct.toFixed(1)),
            built2025: parseFloat(r25.builtup_pct.toFixed(1))
          });
        }
      }
    });

    list.sort((a, b) => b.rate - a.rate);
    return list.slice(0, 10);
  }, [data, selectedYear]);

  useEffect(() => {
    let timer: number | null = null;

    timer = window.setTimeout(() => {
      try {
        const dom = chartRef.current;
        if (!dom || !document.body.contains(dom) || top10.length === 0) return;

        if (chartInst.current) {
          try { chartInst.current.dispose(); } catch (_) { }
          chartInst.current = null;
        }

        const chart = echarts.init(dom);
        chartInst.current = chart;

        const displayList = [...top10].reverse();
        const categories = displayList.map(d => d.name);
        const values = displayList.map(d => d.rate);

        const maxVal = Math.ceil(Math.max(...values, 16) / 5) * 5;

        const option: echarts.EChartsOption = {
          tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            backgroundColor: 'rgba(255, 255, 255, 0.98)',
            borderColor: '#e2e8f0',
            borderWidth: 1,
            shadowBlur: 8,
            shadowColor: 'rgba(0,0,0,0.06)',
            textStyle: { color: '#0f172a', fontSize: 11 },
            formatter: (params: any) => {
              if (!params || params.length === 0) return '';
              const wardName = params[0].name;
              const item = displayList.find(d => d.name === wardName);
              if (!item) return '';

              return `<div style="padding: 2px 4px; min-width: 190px;">
                <div style="font-weight: 800; font-size: 12px; color: #0284c7; margin-bottom: 4px; border-bottom: 1px solid #f1f5f9; padding-bottom: 3px;">
                  ${wardName}
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom: 2px;">
                  <span style="color:#64748b;">2017 Baseline:</span>
                  <strong>${item.built2017}%</strong>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom: 2px;">
                  <span style="color:#64748b;">2025 Observed:</span>
                  <strong>${item.built2025}%</strong>
                </div>
                <div style="display:flex; justify-content:space-between; padding-top: 4px; border-top: 1px dashed #e2e8f0; font-size: 11px;">
                  <span style="color:#0f172a; font-weight:600;">8-Year Expansion:</span>
                  <strong style="color:#0284c7;">+${item.rate}% pts</strong>
                </div>
              </div>`;
            }
          },
          grid: {
            left: '3%',
            right: '8%',
            bottom: '8%',
            top: '6%',
            containLabel: true
          },
          xAxis: {
            type: 'value',
            max: maxVal,
            name: '% Points Built-up Delta',
            nameTextStyle: { color: '#64748b', fontSize: 10 },
            axisLabel: { color: '#64748b', fontSize: 10 },
            splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } }
          },
          yAxis: {
            type: 'category',
            data: categories,
            axisLabel: {
              color: '#334155',
              fontSize: 10.5,
              fontWeight: 600
            }
          },
          series: [
            {
              name: 'Built-up Expansion (2017–2025)',
              type: 'bar',
              barWidth: '60%',
              showBackground: true,
              backgroundStyle: {
                color: '#f8fafc',
                borderRadius: [0, 4, 4, 0]
              },
              data: values.map(val => ({
                value: val,
                itemStyle: {
                  color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
                    { offset: 0, color: '#0284c7' },
                    { offset: 1, color: '#38bdf8' }
                  ]),
                  borderRadius: [0, 4, 4, 0]
                }
              })),
              label: {
                show: true,
                position: 'right',
                color: '#0284c7',
                fontSize: 10.5,
                fontWeight: 'bold',
                formatter: '+{c}%'
              }
            }
          ]
        };

        chart.setOption(option);

        chart.on('click', (params: any) => {
          const match = top10.find(d => d.name === params.name);
          if (match && onWardSelect) onWardSelect(match.wardId);
        });

        chart.resize();
      } catch (err) {
        console.error('Error rendering expansion hotspots chart:', err);
      }
    }, 50);

    const handleResize = () => {
      try { chartInst.current?.resize(); } catch (_) { }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
      if (chartInst.current) {
        try { chartInst.current.dispose(); } catch (_) { }
        chartInst.current = null;
      }
    };
  }, [top10, onWardSelect]);

  return <div ref={chartRef} className="w-full h-full" style={{ minHeight: '300px' }} />;
};

// ─── Component: Corporation-Wide Multi-Parameter Growth Chart ─────────────────
const CorporationGrowthPanel: React.FC<{
  series: { years: string[]; popGrowth: number[]; builtupGrowth: number[] };
}> = ({ series }) => {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const chartInst = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    let timer: number | null = null;
    if (!series || series.years.length === 0) return;

    timer = window.setTimeout(() => {
      try {
        const dom = chartRef.current;
        if (!dom || !document.body.contains(dom)) return;

        if (chartInst.current) {
          try { chartInst.current.dispose(); } catch (_) { }
          chartInst.current = null;
        }

        const chart = echarts.init(dom);
        chartInst.current = chart;

        const option: echarts.EChartsOption = {
          tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            backgroundColor: 'rgba(255, 255, 255, 0.98)',
            borderColor: '#e2e8f0',
            borderWidth: 1,
            shadowBlur: 10,
            shadowColor: 'rgba(0,0,0,0.08)',
            textStyle: { fontSize: 11, color: '#0f172a' },
            formatter: (params: any) => {
              if (!Array.isArray(params) || params.length === 0) return '';
              let res = `<div class="font-bold text-slate-800 pb-1 border-b border-slate-100 mb-1">Year ${params[0].axisValue} (vs 2017 Baseline)</div>`;
              params.forEach((item: any) => {
                const sign = item.value >= 0 ? '+' : '';
                res += `<div class="flex items-center justify-between gap-4 py-0.5">
                  <span style="color:${item.color}">${item.marker || '●'} ${item.seriesName}</span>
                  <span class="font-bold text-slate-900">${sign}${item.value}%</span>
                </div>`;
              });
              return res;
            }
          },
          legend: {
            data: ['Built-up Area Growth (%)', 'Population Growth (%)'],
            textStyle: { color: '#334155', fontSize: 11, fontWeight: 'bold' },
            bottom: 0,
            itemGap: 16,
            itemWidth: 28,
            itemHeight: 12
          },
          grid: { top: 30, bottom: 50, left: 45, right: 15 },
          xAxis: {
            type: 'category',
            data: series.years,
            axisLabel: { color: '#64748b', fontSize: 10.5, fontWeight: 'bold' },
            axisLine: { lineStyle: { color: '#cbd5e1' } }
          },
          yAxis: {
            type: 'value',
            name: 'Growth %',
            nameTextStyle: { color: '#64748b', fontSize: 10.5, fontWeight: 'bold' },
            axisLabel: {
              color: '#64748b',
              fontSize: 10.5,
              formatter: '{value}%'
            },
            splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } }
          },
          series: [
            {
              name: 'Built-up Area Growth (%)',
              type: 'bar',
              data: series.builtupGrowth,
              barMaxWidth: 18,
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: 'rgba(225, 29, 72, 0.95)' },
                  { offset: 1, color: 'rgba(251, 113, 133, 0.6)' }
                ]),
                borderRadius: [4, 4, 0, 0]
              }
            },
            {
              name: 'Population Growth (%)',
              type: 'bar',
              data: series.popGrowth,
              barMaxWidth: 18,
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: 'rgba(2, 132, 199, 0.95)' },
                  { offset: 1, color: 'rgba(56, 189, 248, 0.6)' }
                ]),
                borderRadius: [4, 4, 0, 0]
              }
            }
          ]
        };

        chart.setOption(option);
        setupDynamicAxisLegendSync(chart, [
          { index: 0, name: 'Growth %', seriesNames: ['Built-up Area Growth (%)', 'Population Growth (%)'] }
        ]);
        chart.resize();
      } catch (err) {
        console.error('Error rendering corporation growth chart:', err);
      }
    }, 50);

    const handleResize = () => {
      try { chartInst.current?.resize(); } catch (_) { }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
      if (chartInst.current) {
        try { chartInst.current.dispose(); } catch (_) { }
        chartInst.current = null;
      }
    };
  }, [series]);

  return <div ref={chartRef} className="w-full h-full" style={{ minHeight: '300px' }} />;
};

// ─── Component: Ward Spatial & Demographic Growth Chart ───────────────────────
const WardSpatialGrowthPanel: React.FC<{
  series: { years: string[]; popGrowth: number[]; builtupGrowth: number[] };
}> = ({ series }) => {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const chartInst = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    let timer: number | null = null;
    if (!series || series.years.length === 0) return;

    timer = window.setTimeout(() => {
      try {
        const dom = chartRef.current;
        if (!dom || !document.body.contains(dom)) return;

        if (chartInst.current) {
          try { chartInst.current.dispose(); } catch (_) { }
          chartInst.current = null;
        }

        const chart = echarts.init(dom);
        chartInst.current = chart;

        const option: echarts.EChartsOption = {
          tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            backgroundColor: 'rgba(255, 255, 255, 0.98)',
            borderColor: '#e2e8f0',
            borderWidth: 1,
            shadowBlur: 10,
            shadowColor: 'rgba(0,0,0,0.08)',
            textStyle: { fontSize: 11, color: '#0f172a' },
            formatter: (params: any) => {
              if (!Array.isArray(params) || params.length === 0) return '';
              let res = `<div class="font-bold text-slate-800 pb-1 border-b border-slate-100 mb-1">Year ${params[0].axisValue} (vs 2017 Baseline)</div>`;
              params.forEach((item: any) => {
                const sign = item.value >= 0 ? '+' : '';
                res += `<div class="flex items-center justify-between gap-4 py-0.5">
                  <span style="color:${item.color}">${item.marker || '●'} ${item.seriesName}</span>
                  <span class="font-bold text-slate-900">${sign}${item.value}%</span>
                </div>`;
              });
              return res;
            }
          },
          legend: {
            data: ['Built-up Area Growth (%)', 'Population Growth (%)'],
            textStyle: { color: '#334155', fontSize: 11, fontWeight: 'bold' },
            bottom: 0,
            itemGap: 16,
            icon: 'roundRect'
          },
          grid: { top: 30, bottom: 50, left: 45, right: 15 },
          xAxis: {
            type: 'category',
            data: series.years,
            axisLabel: { color: '#64748b', fontSize: 10.5, fontWeight: 'bold' },
            axisLine: { lineStyle: { color: '#cbd5e1' } }
          },
          yAxis: {
            type: 'value',
            name: 'Growth %',
            nameTextStyle: { color: '#64748b', fontSize: 10.5, fontWeight: 'bold' },
            axisLabel: {
              color: '#64748b',
              fontSize: 10.5,
              formatter: '{value}%'
            },
            splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } }
          },
          series: [
            {
              name: 'Built-up Area Growth (%)',
              type: 'bar',
              data: series.builtupGrowth,
              barMaxWidth: 18,
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: 'rgba(225, 29, 72, 0.95)' },
                  { offset: 1, color: 'rgba(251, 113, 133, 0.6)' }
                ]),
                borderRadius: [4, 4, 0, 0]
              }
            },
            {
              name: 'Population Growth (%)',
              type: 'bar',
              data: series.popGrowth,
              barMaxWidth: 18,
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: 'rgba(2, 132, 199, 0.95)' },
                  { offset: 1, color: 'rgba(56, 189, 248, 0.6)' }
                ]),
                borderRadius: [4, 4, 0, 0]
              }
            }
          ]
        };

        chart.setOption(option);
        setupDynamicAxisLegendSync(chart, [
          { index: 0, name: 'Growth %', seriesNames: ['Built-up Area Growth (%)', 'Population Growth (%)'] }
        ]);
        chart.resize();
      } catch (err) {
        console.error('Error rendering ward spatial chart:', err);
      }
    }, 50);

    const handleResize = () => {
      try { chartInst.current?.resize(); } catch (_) { }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
      if (chartInst.current) {
        try { chartInst.current.dispose(); } catch (_) { }
        chartInst.current = null;
      }
    };
  }, [series]);

  return <div ref={chartRef} className="w-full h-full" style={{ minHeight: '300px' }} />;
};

// ─── Component: Ward Structural & Commercial Growth Chart ─────────────────────
const WardStructuralGrowthPanel: React.FC<{
  series: { years: string[]; commercialGrowth: number[]; industrialGrowth: number[] };
}> = ({ series }) => {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const chartInst = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    let timer: number | null = null;
    if (!series || series.years.length === 0) return;

    timer = window.setTimeout(() => {
      try {
        const dom = chartRef.current;
        if (!dom || !document.body.contains(dom)) return;

        if (chartInst.current) {
          try { chartInst.current.dispose(); } catch (_) { }
          chartInst.current = null;
        }

        const chart = echarts.init(dom);
        chartInst.current = chart;

        const option: echarts.EChartsOption = {
          tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            backgroundColor: 'rgba(255, 255, 255, 0.98)',
            borderColor: '#e2e8f0',
            borderWidth: 1,
            shadowBlur: 10,
            shadowColor: 'rgba(0,0,0,0.08)',
            textStyle: { fontSize: 11, color: '#0f172a' },
            formatter: (params: any) => {
              if (!Array.isArray(params) || params.length === 0) return '';
              let res = `<div class="font-bold text-slate-800 pb-1 border-b border-slate-100 mb-1">Year ${params[0].axisValue} (vs 2017 Baseline)</div>`;
              params.forEach((item: any) => {
                const sign = item.value >= 0 ? '+' : '';
                res += `<div class="flex items-center justify-between gap-4 py-0.5">
                  <span style="color:${item.color}">${item.marker || '●'} ${item.seriesName}</span>
                  <span class="font-bold text-slate-900">${sign}${item.value}%</span>
                </div>`;
              });
              return res;
            }
          },
          legend: {
            data: ['Commercial Buildings Growth (%)', 'Industrial Buildings Growth (%)'],
            textStyle: { color: '#334155', fontSize: 11, fontWeight: 'bold' },
            bottom: 0,
            itemGap: 16,
            icon: 'roundRect'
          },
          grid: { top: 30, bottom: 50, left: 45, right: 15 },
          xAxis: {
            type: 'category',
            data: series.years,
            axisLabel: { color: '#64748b', fontSize: 10.5, fontWeight: 'bold' },
            axisLine: { lineStyle: { color: '#cbd5e1' } }
          },
          yAxis: {
            type: 'value',
            name: 'Growth %',
            nameTextStyle: { color: '#64748b', fontSize: 10.5 },
            axisLabel: {
              color: '#64748b',
              fontSize: 10.5,
              formatter: '{value}%'
            },
            splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } }
          },
          series: [
            {
              name: 'Commercial Buildings Growth (%)',
              type: 'bar',
              data: series.commercialGrowth,
              barMaxWidth: 18,
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: 'rgba(245, 158, 11, 0.95)' },
                  { offset: 1, color: 'rgba(251, 191, 36, 0.5)' }
                ]),
                borderRadius: [4, 4, 0, 0]
              }
            },
            {
              name: 'Industrial Buildings Growth (%)',
              type: 'bar',
              data: series.industrialGrowth,
              barMaxWidth: 18,
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: 'rgba(13, 148, 136, 0.95)' },
                  { offset: 1, color: 'rgba(45, 212, 191, 0.5)' }
                ]),
                borderRadius: [4, 4, 0, 0]
              }
            }
          ]
        };

        chart.setOption(option);
        chart.resize();
      } catch (err) {
        console.error('Error rendering ward structural chart:', err);
      }
    }, 50);

    const handleResize = () => {
      try { chartInst.current?.resize(); } catch (_) { }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
      if (chartInst.current) {
        try { chartInst.current.dispose(); } catch (_) { }
        chartInst.current = null;
      }
    };
  }, [series]);

  return <div ref={chartRef} className="w-full h-full" style={{ minHeight: '300px' }} />;
};

// ─── Main Component ───────────────────────────────────────────────────────────
export const UrbanGrowth: React.FC<UrbanGrowthProps> = ({
  wards = [],
  selectedWard = null,
  onWardSelect,
  selectedYear = 2025,
  selectedMunicipality = 'none',
  focusedGap = null,
  onClearFocus
}) => {
  const [growthData, setGrowthData] = useState<LandcoverRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTypologyFilter, setSelectedTypologyFilter] = useState<'all' | 'critical' | 'medium' | 'low'>('all');
  const [tableSearch, setTableSearch] = useState('');

  const [scopeMode, setScopeMode] = useState<'corporation' | 'ward'>(selectedWard || focusedGap ? 'ward' : 'corporation');

  // Synchronize scope mode when selectedWard or focusedGap changes externally
  useEffect(() => {
    if (selectedWard || focusedGap?.wardId) {
      setScopeMode('ward');
    }
  }, [selectedWard, focusedGap]);

  const loadData = useCallback(() => {
    setLoading(true);
    setError(null);
    api.getGeoaiLandcover()
      .then(data => { setGrowthData(data); setLoading(false); })
      .catch(err => {
        console.error('Failed to load geoai landcover:', err);
        setError('Failed to load data.');
        setLoading(false);
      });
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const validData = useMemo(() => {
    return filterWardsByMunicipality(growthData, selectedMunicipality);
  }, [growthData, selectedMunicipality]);

  const validWards = useMemo(() => {
    if (wards.length > 0) {
      return filterWardsByMunicipality(wards, selectedMunicipality);
    }
    if (growthData.length === 0) return [];
    return filterWardsByMunicipality(growthData, selectedMunicipality);
  }, [wards, growthData, selectedMunicipality]);

  // Ward Clustering & Typology Derivation: Critical, Medium, Low
  const wardTypologies = useMemo(() => {
    if (validWards.length === 0) return [];
    const maxYr = growthData.length > 0 ? Math.max(...growthData.map(r => r.year)) : 2025;
    const targetYr = selectedYear || maxYr;
    const rEnd = growthData.filter(r => r.year === targetYr);
    const rStart = growthData.filter(r => r.year === 2017);
    const yrSpan = Math.max(1, targetYr - 2017);

    return validWards.map(w => {
      const rec25 = rEnd.find(r => r.ward_id === w.ward_id);
      const recStart = rStart.find(r => r.ward_id === w.ward_id);

      const built25 = rec25?.builtup_pct ?? 45.0;
      const builtStart = recStart?.builtup_pct ?? 30.0;
      const expansionPpt = built25 - builtStart;
      const expansionRate = expansionPpt / yrSpan; // annual ppt

      // Typology logic: purely based on Expansion Rate (%/yr)
      let typology: 'critical' | 'medium' | 'low' = 'low';
      let label = 'Low';
      let color = '#10b981';
      let bgClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
      let badgeClass = 'bg-emerald-100 text-emerald-800';

      if (expansionRate >= 2.2) {
        typology = 'critical';
        label = 'Critical';
        color = '#ef4444';
        bgClass = 'bg-red-50 text-red-800 border-red-200';
        badgeClass = 'bg-red-100 text-red-800';
      } else if (expansionRate >= 1.0) {
        typology = 'medium';
        label = 'Medium';
        color = '#f59e0b';
        bgClass = 'bg-amber-50 text-amber-800 border-amber-200';
        badgeClass = 'bg-amber-100 text-amber-800';
      } else {
        typology = 'low';
        label = 'Low';
        color = '#10b981';
        bgClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
        badgeClass = 'bg-emerald-100 text-emerald-800';
      }

      return {
        wardId: w.ward_id,
        wardNo: w.ward_no,
        wardName: w.ward_name,
        zone: w.ward_no <= 32 ? 'Tadepalli' : 'Mangalagiri',
        typology,
        label,
        color,
        bgClass,
        badgeClass,
        growthRatePct: expansionRate,
        builtupPct: built25
      };
    });
  }, [validWards, growthData]);

  // Typology counts
  const typologyCounts = useMemo(() => {
    const counts = {
      critical: 0,
      medium: 0,
      low: 0
    };
    wardTypologies.forEach(t => {
      if (t.typology in counts) {
        counts[t.typology]++;
      }
    });
    return counts;
  }, [wardTypologies]);

  const isWardDrilldown = scopeMode === 'ward' && Boolean(selectedWard || focusedGap?.wardId);

  const activeWardRecords = useMemo(() => {
    const targetId = selectedWard || focusedGap?.wardId;
    if (!growthData || !targetId) return [];
    return growthData.filter(r => r.ward_id === targetId).sort((a, b) => a.year - b.year);
  }, [growthData, selectedWard, focusedGap]);

  const activeWard2025 = useMemo(() => {
    return activeWardRecords.find(r => r.year === 2025) || activeWardRecords[activeWardRecords.length - 1] || null;
  }, [activeWardRecords]);

  const activeWard2017 = useMemo(() => {
    return activeWardRecords.find(r => r.year === 2017) || activeWardRecords[0] || null;
  }, [activeWardRecords]);

  const activeWardObj = useMemo(() => {
    const targetId = selectedWard || focusedGap?.wardId;
    if (!wards || !targetId) return null;
    return wards.find(w => w.ward_id === targetId) || null;
  }, [wards, selectedWard, focusedGap]);

  const activeWardNo = activeWardObj?.ward_no ?? extractWardNoFromId(selectedWard || focusedGap?.wardId || '') ?? 0;
  const activeWardName = activeWardObj?.ward_name || (activeWardNo > 0 ? `Ward ${activeWardNo}` : (selectedWard || focusedGap?.wardId || ''));

  const growthSummary = useMemo(() => {
    return computeGrowthSummary(validData);
  }, [validData]);

  const totalBuiltUp2025 = useMemo(() => {
    const maxYr = validData.length > 0 ? Math.max(...validData.map(r => r.year)) : 2025;
    const targetYr = selectedYear || maxYr;
    return validData.filter(r => r.year === targetYr).reduce((s, r) => s + (r.builtup_area_km2 || 0), 0);
  }, [validData, selectedYear]);

  const totalGreen2025 = useMemo(() => {
    const maxYr = validData.length > 0 ? Math.max(...validData.map(r => r.year)) : 2025;
    const targetYr = selectedYear || maxYr;
    return validData.filter(r => r.year === targetYr).reduce((s, r) => s + (r.veg_area_km2 || 0), 0);
  }, [validData, selectedYear]);

  // ── 1. Corporation-Wide Multi-Parameter Growth Percentage Time Series ─────────
  const corporationGrowthSeries = useMemo(() => {
    if (!validData || validData.length === 0) {
      return { years: [], popGrowth: [], builtupGrowth: [] };
    }

    const uniqueYears = Array.from(new Set(validData.map(d => d.year))).sort((a, b) => a - b);
    if (uniqueYears.length === 0) return { years: [], popGrowth: [], builtupGrowth: [] };

    // Baseline Year (2017)
    const baseYear = uniqueYears[0];
    const baseRows = validData.filter(r => r.year === baseYear);
    const basePop = baseRows.reduce((s, r) => s + (Number(r.population_total) || 0), 0);
    const baseBuilt = baseRows.reduce((s, r) => s + (Number(r.builtup_area_km2) || 0), 0);

    const years: string[] = [];
    const popGrowth: number[] = [];
    const builtupGrowth: number[] = [];

    for (const yr of uniqueYears) {
      const yearRows = validData.filter(r => r.year === yr);
      if (yearRows.length === 0) continue;

      const popY = yearRows.reduce((s, r) => s + (Number(r.population_total) || 0), 0);
      const builtY = yearRows.reduce((s, r) => s + (Number(r.builtup_area_km2) || 0), 0);

      const pG = basePop > 0 ? ((popY - basePop) / basePop) * 100 : 0;
      const bG = baseBuilt > 0 ? ((builtY - baseBuilt) / baseBuilt) * 100 : 0;

      years.push(String(yr));
      popGrowth.push(parseFloat(pG.toFixed(2)));
      builtupGrowth.push(parseFloat(bG.toFixed(2)));
    }

    return { years, popGrowth, builtupGrowth };
  }, [validData]);

  // ── 2. Ward-Specific Multi-Parameter Growth Percentage Time Series ────────────
  const wardGrowthSeries = useMemo(() => {
    if (!activeWardRecords || activeWardRecords.length === 0) {
      return { years: [], popGrowth: [], builtupGrowth: [] };
    }

    const sorted = [...activeWardRecords].sort((a, b) => a.year - b.year);
    const baseRec = sorted[0];

    const basePop = Number(baseRec.population_total) || 0;
    const baseBuilt = Number(baseRec.builtup_area_km2) || 0;

    const years: string[] = [];
    const popGrowth: number[] = [];
    const builtupGrowth: number[] = [];

    for (const r of sorted) {
      const popY = Number(r.population_total) || 0;
      const builtY = Number(r.builtup_area_km2) || 0;

      const pG = basePop > 0 ? ((popY - basePop) / basePop) * 100 : 0;
      const bG = baseBuilt > 0 ? ((builtY - baseBuilt) / baseBuilt) * 100 : 0;

      years.push(String(r.year));
      popGrowth.push(parseFloat(pG.toFixed(2)));
      builtupGrowth.push(parseFloat(bG.toFixed(2)));
    }

    return { years, popGrowth, builtupGrowth };
  }, [activeWardRecords]);

  // ── 3. Ward-Specific Structural Growth Percentage Series ───────────────────────
  const wardStructuralSeries = useMemo(() => {
    if (!activeWardRecords || activeWardRecords.length === 0) {
      return { years: [], commercialGrowth: [], industrialGrowth: [] };
    }

    const sorted = [...activeWardRecords].sort((a, b) => a.year - b.year);
    const baseRec = sorted[0];

    const basePop = Number(baseRec.population_total) || 0;
    const baseHh = Number(baseRec.households_total) || Math.round(basePop / 4.2);
    const baseComm = Number(baseRec.building_commercial_count) || (baseRec.building_count ? Math.round(baseRec.building_count * 0.05) : Math.round(baseHh * 0.04));
    const baseInd = Number(baseRec.building_industrial_count) || (baseRec.building_count ? Math.round(baseRec.building_count * 0.015) : Math.round(baseHh * 0.012));

    const years: string[] = [];
    const commercialGrowth: number[] = [];
    const industrialGrowth: number[] = [];

    for (const r of sorted) {
      years.push(String(r.year));
      const pop = Number(r.population_total) || 0;
      const hh = Number(r.households_total) || Math.round(pop / 4.2);
      const comm = Number(r.building_commercial_count) || (r.building_count ? Math.round(r.building_count * 0.05) : Math.round(hh * 0.04));
      const ind = Number(r.building_industrial_count) || (r.building_count ? Math.round(r.building_count * 0.015) : Math.round(hh * 0.012));

      const cG = baseComm > 0 ? ((comm - baseComm) / baseComm) * 100 : 0;
      const iG = baseInd > 0 ? ((ind - baseInd) / baseInd) * 100 : 0;

      commercialGrowth.push(parseFloat(cG.toFixed(2)));
      industrialGrowth.push(parseFloat(iG.toFixed(2)));
    }

    return { years, commercialGrowth, industrialGrowth };
  }, [activeWardRecords]);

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

  const filteredTypologyRows = useMemo(() => {
    return wardTypologies.filter(t => {
      if (selectedTypologyFilter !== 'all' && t.typology !== selectedTypologyFilter) return false;
      if (tableSearch.trim()) {
        const q = tableSearch.toLowerCase().trim();
        return t.wardName.toLowerCase().includes(q) || String(t.wardNo).includes(q) || t.label.toLowerCase().includes(q);
      }
      return true;
    });
  }, [wardTypologies, selectedTypologyFilter, tableSearch]);

  const fmt = (n: number) => new Intl.NumberFormat('en-IN').format(n);

  return (
    <div className="space-y-4 max-w-full">
      {/* ── 1. Page Header ─────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
        <div>
          <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 tracking-tight leading-tight flex items-center gap-2">
            <UrbanGrowthIcon size={26} className="text-sky-600 flex-shrink-0" />
            <span>Urban Growth &amp; Land Dynamics</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Satellite land-cover transitions, built-up expansion tracking &amp; cumulative growth comparisons
          </p>
        </div>
      </div>

      {/* ── 2. Focused Inspection Banner ────────────────────────────────────── */}
      {focusedGap && (
        <FocusedInspectionBanner
          gap={focusedGap}
          onClearFocus={onClearFocus || (() => { })}
        />
      )}

      {/* ── 3. Scope Controls (Aligned exactly with UtilityBalance page pattern) ── */}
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

      {/* ── Loading / Error States ─────────────────────────────────────────── */}
      {loading && <LoadingState />}
      {!loading && error && <ErrorState onRetry={loadData} />}

      {!loading && !error && validData.length > 0 && (
        <>
          {/* ── 4. Headline Dynamic KPI Cards (Changes according to Ward selection) ── */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {isWardDrilldown && activeWard2025 ? (
              <>
                <KpiCard
                  icon={<UrbanGrowthIcon size={16} />}
                  label="Ward Built-Up Area"
                  value={`${(activeWard2025.builtup_area_km2 || 0).toFixed(2)} km²`}
                  sub={`${(activeWard2025.builtup_pct || 0).toFixed(0)}% built-up`}
                  accentColor="text-rose-500"
                  valueColor="text-rose-600"
                  trendPpt={activeWard2017 ? activeWard2025.builtup_pct - activeWard2017.builtup_pct : undefined}
                />
                <KpiCard
                  icon={<GreenCoverIcon size={16} />}
                  label="Ward Green Cover"
                  value={`${(activeWard2025.veg_area_km2 || 0).toFixed(2)} km²`}
                  sub={`${(activeWard2025.vegetation_pct || 0).toFixed(0)}% cover`}
                  accentColor="text-emerald-600"
                  valueColor="text-emerald-700"
                />
                <KpiCard
                  icon={<Users size={15} className="text-indigo-600" />}
                  label="Ward Population"
                  value={fmt(activeWard2025.population_total || 0)}
                  sub={activeWard2017 && activeWard2017.population_total ? `+${(((activeWard2025.population_total || 0) - activeWard2017.population_total) / activeWard2017.population_total * 100).toFixed(0)}% growth` : 'Population'}
                  accentColor="text-indigo-600"
                  valueColor="text-indigo-700"
                />
              </>
            ) : (
              <>
                <KpiCard
                  icon={<UrbanGrowthIcon size={16} />}
                  label="Total Built-Up Area"
                  value={`${totalBuiltUp2025.toFixed(1)} km²`}
                  sub={growthSummary ? `+${growthSummary.builtUpChangeKm2.toFixed(1)} km²` : 'Urban footprint'}
                  accentColor="text-rose-500"
                  valueColor="text-rose-600"
                  trendPpt={growthSummary?.builtUpChangePpt}
                />
                <KpiCard
                  icon={<GreenCoverIcon size={16} />}
                  label="Green Cover &amp; Agricultural Area"
                  value={`${totalGreen2025.toFixed(1)} km²`}
                  sub={growthSummary ? `${growthSummary.greenCoverChangeKm2.toFixed(1)} km² net` : 'Canopy ratio'}
                  accentColor="text-emerald-600"
                  valueColor="text-emerald-700"
                  trendPpt={growthSummary?.greenCoverChangePpt}
                />
                <KpiCard
                  icon={<Sparkles size={15} className="text-teal-600" />}
                  label="Rapid Urban Expansion Wards"
                  value={`${typologyCounts.critical} Wards`}
                  sub="Expansion > 2.2%/yr"
                  accentColor="text-teal-600"
                  valueColor="text-teal-700"
                />
              </>
            )}
          </div>

          {/* ── 5. Main Analytics Section ───────────────────────────────────────── */}
          {!isWardDrilldown ? (
            /* State A — All Wards Overview: Side-by-Side 2 Quadrants on Desktop + Ward Typology Table */
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Left side: Top Expansion Hotspots Bar Chart */}
                <div className="card-glow rounded-xl p-4 sm:p-5 flex flex-col bg-white">
                  <div className="border-b border-slate-200 pb-2.5 mb-3 shrink-0">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Top 10 Fast-Expanding Wards
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">Wards with highest percentage increase in built-up land</p>
                  </div>
                  <div className="w-full flex-1" style={{ height: '320px', minHeight: '300px' }}>
                    <TopExpansionHotspotsPanel
                      data={validData}
                      selectedYear={selectedYear}
                      onWardSelect={(wardId) => {
                        if (wardId) {
                          setScopeMode('ward');
                          onWardSelect?.(wardId);
                        }
                      }}
                    />
                  </div>
                </div>

                {/* Right side: Corporation-Wide Multi-Parameter Growth Percentage Graph */}
                <div className="card-glow rounded-xl p-4 sm:p-5 flex flex-col bg-white">
                  <div className="border-b border-slate-200 pb-2.5 mb-3 shrink-0">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Built-Up Area &amp; Population Growth
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">Cumulative growth percentage comparing built-up footprint and population</p>
                  </div>
                  <div className="w-full flex-1" style={{ height: '320px', minHeight: '300px' }}>
                    <CorporationGrowthPanel series={corporationGrowthSeries} />
                  </div>
                </div>
              </div>

              {/* Panel 3: Ward Typology & Landcover Table (Only shown in All Wards Overview) */}
              <div className="card-glow rounded-xl p-4 sm:p-5 bg-white space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-2 border-b border-slate-100">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Ward Growth Classification &amp; Typology</h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Built-up ratio, expansion rate &amp; strategic infrastructure focus for {getMunicipalityLabel(selectedMunicipality)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 flex-wrap">
                    {/* Typology Filter Dropdown */}
                    <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs shadow-2xs">
                      <Filter size={13} className="text-sky-600 shrink-0" />
                      <span className="text-slate-500 font-medium text-xs whitespace-nowrap">Typology:</span>
                      <select
                        value={selectedTypologyFilter}
                        onChange={(e) => setSelectedTypologyFilter(e.target.value as any)}
                        className="bg-transparent font-bold text-slate-800 outline-none cursor-pointer text-xs pr-1"
                      >
                        <option value="all">All Typologies ({wardTypologies.length})</option>
                        <option value="critical">Critical (&gt;2.2%/yr) ({typologyCounts.critical})</option>
                        <option value="medium">Medium (1.0–2.2%/yr) ({typologyCounts.medium})</option>
                        <option value="low">Low (&lt;1.0%/yr) ({typologyCounts.low})</option>
                      </select>
                    </div>

                    {/* Search Input */}
                    <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs w-44 sm:w-56 shrink-0 shadow-2xs">
                      <Search size={13} className="text-slate-400 shrink-0" />
                      <input
                        type="text"
                        value={tableSearch}
                        onChange={(e) => setTableSearch(e.target.value)}
                        placeholder="Filter ward or cluster..."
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
                        <th className="py-2.5">Built-up Area (%)</th>
                        <th className="py-2.5">Expansion Rate (%/yr)</th>
                        <th className="py-2.5 pr-3 text-right">Growth Typology</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-xs">
                      {filteredTypologyRows.map((t) => {
                        const isSelected = selectedWard === t.wardId;
                        return (
                          <tr
                            key={t.wardId}
                            onClick={() => {
                              setScopeMode('ward');
                              onWardSelect?.(t.wardId);
                            }}
                            className={`hover:bg-slate-50/80 transition-colors cursor-pointer ${isSelected ? 'bg-sky-50/60 font-bold' : ''
                              }`}
                          >
                            <td className="py-2.5 pl-3 text-slate-900">
                              Ward {String(t.wardNo).padStart(2, '0')}: {t.wardName}
                            </td>
                            {(!selectedMunicipality || selectedMunicipality === 'none') && (
                              <td className="py-2.5 text-slate-600 font-medium">
                                {t.zone}
                              </td>
                            )}
                            <td className="py-2.5 text-slate-800 font-bold">
                              {t.builtupPct.toFixed(1)}%
                            </td>
                            <td className="py-2.5 text-sky-700 font-bold">
                              +{t.growthRatePct.toFixed(1)}%
                            </td>
                            <td className="py-2.5 pr-3 text-right">
                              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${t.bgClass}`}>
                                {t.label}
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
            /* State B — Particular Ward Selected: Dual Structured Quadrants */
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Left Quadrant: Built-Up & Demographic Growth */}
              <div className="card-glow rounded-xl p-4 sm:p-5 flex flex-col bg-white">
                <div className="border-b border-slate-200 pb-2.5 mb-3 shrink-0">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                    <Activity size={14} className="text-sky-600" />
                    <span>Built-Up &amp; Demographic Growth: {activeWardName}</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Growth trajectory of built-up area and population
                  </p>
                </div>
                <div className="w-full flex-1" style={{ height: '340px', minHeight: '300px' }}>
                  <WardSpatialGrowthPanel series={wardGrowthSeries} />
                </div>
              </div>

              {/* Right Quadrant: Commercial & Industrial Expansion */}
              <div className="card-glow rounded-xl p-4 sm:p-5 flex flex-col bg-white">
                <div className="border-b border-slate-200 pb-2.5 mb-3 shrink-0">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                    <Building2 size={14} className="text-indigo-600" />
                    <span>Commercial &amp; Industrial Expansion: {activeWardName}</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Growth trajectory of commercial and industrial establishments
                  </p>
                </div>
                <div className="w-full flex-1" style={{ height: '340px', minHeight: '300px' }}>
                  <WardStructuralGrowthPanel series={wardStructuralSeries} />
                </div>
              </div>
            </div>
          )}
        </>
      )}

    </div>
  );
};
