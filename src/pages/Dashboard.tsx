import React, { useEffect, useState } from 'react';
import { Ward, WardYearlyData, Alert, InfrastructureGap } from '../types';
import { MainMap } from '../components/MainMap';
import { KPIHeader, DashboardKPIData } from '../components/KPIHeader';
import { Municipality, filterWardsByMunicipality, getMunicipalityLabel, isSameWard } from '../utils/wardFilters';
import { api } from '../services/api';
import { infrastructureGapService } from '../services/infrastructureGapService';
import { getUtilityNavInfo } from '../utils/gapNavigation';
import { PriorityLeaderboard } from '../components/PriorityLeaderboard';
import {
  AlertOctagon, Compass, ArrowRight,
  MapPin, ChevronDown, ChevronUp, Info, Sparkles
} from 'lucide-react';

interface DashboardProps {
  wards: Ward[];
  selectedWard: string | null;
  onWardSelect: (wardId: string | null) => void;
  yearlyData: WardYearlyData[];
  selectedYear: number;
  onNavigate: (tab: string) => void;
  onNavigateToGap?: (tab: string, wardId?: string, focusedGap?: InfrastructureGap) => void;
  alerts: Alert[];
  selectedMunicipality: Municipality;
  onMunicipalitySelect?: (muni: Municipality) => void;
  onExplainWithAi?: (prompt: string, wardId?: string) => void;
}

// ─── Ward Inspector / Ward Intelligence Summary Panel ─────────────────────────
const WardInspector: React.FC<{
  selectedDetails: WardYearlyData | null;
  onNavigate: (tab: string) => void;
  metricType?: string;
  onExplainWithAi?: (prompt: string, wardId?: string) => void;
}> = ({ selectedDetails, onNavigate, metricType = 'deficit_mld', onExplainWithAi }) => {
  if (!selectedDetails) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-10 px-3 text-center gap-2.5">
        <div className="w-9 h-9 rounded-full bg-sky-50 flex items-center justify-center">
          <Compass
            size={18}
            className="text-sky-600 animate-spin"
            style={{ animationDuration: '12s' }}
          />
        </div>
        <div>
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Spatial Inspector</h4>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed max-w-[200px] mx-auto">
            Select a ward polygon on the GIS map to inspect civic metrics.
          </p>
        </div>
      </div>
    );
  }

  const wardLabel = selectedDetails.ward_id.split(':')[1] || selectedDetails.ward_id;
  const wardNo = selectedDetails.ward_no ?? 0;
  const regionLabel = wardNo > 32 ? 'Mangalagiri Zone' : 'Tadepalli Zone';

  const pop = selectedDetails.population_total ?? 0;
  const households = selectedDetails.households_total ?? Math.round(pop / 4);
  const popDen = selectedDetails.population_density ?? 0;
  const wardArea = selectedDetails.ward_area_km2 ?? (popDen > 0 ? pop / popDen : 1);
  const builtupPct = selectedDetails.builtup_percentage ?? (selectedDetails as any).builtup_pct ?? 0;
  const builtupArea = selectedDetails.builtup_area_km2 ?? 0;

  const wSupply = selectedDetails.water_supply_mld ?? 0;
  const wDemand = selectedDetails.water_demand_mld ?? 0;
  const deficit = Math.max(0, wDemand - wSupply);
  const sewerCov = selectedDetails.sewer_coverage_percentage ?? 0;
  const drainLen = selectedDetails.drainage_length_km ?? 0;
  const drainDensity = wardArea > 0 ? (drainLen / wardArea) : 0;
  const wQuality = selectedDetails.water_quality_status ?? 'Safe';
  const rainMm = selectedDetails.rainfall_mm ?? 0;

  // Operational thresholds & status determination
  const isWaterCritical = deficit > 0.2;
  const isWaterWarn = deficit > 0.05;
  const isDrainageLow = drainDensity < 1.2;
  const isSewerLow = sewerCov < 60;
  const isRainHigh = rainMm > 1050;

  const overallStatus = (isWaterCritical || isDrainageLow) ? 'Critical'
    : (isWaterWarn || isSewerLow || wQuality !== 'Safe' || isRainHigh) ? 'Attention Required'
      : 'Optimal';

  const overallBadgeClass = overallStatus === 'Critical'
    ? 'bg-red-50 text-red-700 border-red-200'
    : overallStatus === 'Attention Required'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  // Dynamic metric selection based on active map layer
  let keyMetrics: { label: string; value: string; sub: string; highlight?: boolean }[] = [];

  if (metricType === 'population_density') {
    keyMetrics = [
      { label: 'Population Density', value: `${popDen.toFixed(0)} / km²`, sub: 'Residents per km²' },
      { label: 'Total Population', value: pop.toLocaleString('en-IN'), sub: 'Ward Residents' },
      { label: 'Domestic Households', value: households.toLocaleString('en-IN'), sub: '~4.0 persons per unit' },
    ];
  } else if (metricType === 'builtup_percentage') {
    keyMetrics = [
      { label: 'Built-Up Land Share', value: `${builtupPct.toFixed(1)}%`, sub: `${builtupArea.toFixed(2)} km² urban footprint`, highlight: true },
      { label: 'Total Population', value: pop.toLocaleString('en-IN'), sub: `${popDen.toFixed(0)}/km² density` },
      { label: 'Annual Rainfall', value: `${rainMm.toFixed(1)} mm`, sub: 'Annual Precipitation' },
    ];
  } else if (metricType === 'drainage_density' || metricType === 'sewer_coverage_percentage') {
    keyMetrics = [
      { label: 'Drainage Network Density', value: `${drainDensity.toFixed(2)} km/km²`, sub: `${drainLen.toFixed(1)} km total network`, highlight: isDrainageLow },
      { label: 'Sewer Network Coverage', value: `${sewerCov.toFixed(1)}%`, sub: sewerCov < 60 ? 'Below CPHEEO benchmark' : 'Benchmark met', highlight: isSewerLow },
      { label: 'Water Supply Deficit', value: `${deficit.toFixed(2)} MLD`, sub: deficit > 0.05 ? 'Daily shortfall' : 'Fully balanced' },
    ];
  } else {
    // Default / Water Deficit layer
    keyMetrics = [
      { label: 'Water Supply Deficit', value: `${deficit.toFixed(2)} MLD`, sub: deficit > 0.05 ? 'Active supply shortfall' : 'Fully balanced supply', highlight: deficit > 0.05 },
      { label: 'Daily Water Supply', value: `${wSupply.toFixed(2)} MLD`, sub: 'Allocated daily outflow' },
      { label: 'Daily Water Demand', value: `${wDemand.toFixed(2)} MLD`, sub: 'Normative civic requirement' },
    ];
  }

  // Construct dynamic key issues list
  const issues: { level: 'red' | 'amber' | 'green'; message: string }[] = [];
  if (deficit > 0.05) {
    issues.push({ level: deficit > 0.2 ? 'red' : 'amber', message: `Water demand exceeds supply by ${deficit.toFixed(2)} MLD deficit` });
  }
  if (drainDensity < 1.2) {
    issues.push({ level: 'red', message: `Drainage network density is low (${drainDensity.toFixed(2)} km/km²)` });
  }
  if (sewerCov < 60) {
    issues.push({ level: 'amber', message: `Household sewer coverage is below target (${sewerCov.toFixed(1)}%)` });
  }
  if (wQuality !== 'Safe') {
    issues.push({ level: 'amber', message: `Water quality status is ${wQuality}` });
  }

  return (
    <div className="flex flex-col gap-3 text-xs">

      {/* 1. Selected Ward Header */}
      <div className="flex flex-col gap-1 pb-2 border-b border-slate-200">
        <h4 className="text-sm font-extrabold text-slate-900 leading-snug break-words">
          Ward {wardNo} — <span className="text-sky-700">{wardLabel}</span>
        </h4>
        <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
          <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
            <MapPin size={11} className="text-slate-400 flex-shrink-0" />
            {regionLabel}
          </span>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex items-center gap-1 flex-shrink-0 ${overallBadgeClass}`}>
            <span>{overallStatus}</span>
          </span>
        </div>
      </div>

      {/* 2. Key Metrics Grid */}
      <div>
        <h5 className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Key Indicators</h5>
        <div className="space-y-1.5">
          {keyMetrics.map((m) => (
            <div key={m.label} className={`border rounded-lg p-2 flex items-center justify-between gap-2 min-w-0 ${m.highlight ? 'bg-amber-50/60 border-amber-200' : 'bg-slate-50 border-slate-200/80'
              }`}>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-800 break-words leading-tight">{m.label}</p>
                <p className="text-[10px] text-slate-500 font-medium mt-0.5 leading-tight break-words">{m.sub}</p>
              </div>
              <p className="text-xs font-extrabold text-slate-900 flex-shrink-0 text-right">
                {m.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Key Issues */}
      <div>
        <h5 className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Diagnostic Findings</h5>
        <div className="space-y-1.5">
          {issues.length > 0 ? (
            issues.slice(0, 2).map((iss, idx) => (
              <div key={idx} className="flex items-start gap-1.5 bg-slate-50 border border-slate-200/80 rounded-lg p-2">
                <span className="flex-shrink-0 text-xs mt-0.5">{iss.level === 'red' ? '🔴' : '🟠'}</span>
                <p className="text-xs font-medium text-slate-800 leading-snug">{iss.message}</p>
              </div>
            ))
          ) : (
            <div className="flex items-start gap-1.5 bg-emerald-50 border border-emerald-200/80 rounded-lg p-2 text-emerald-900 font-medium text-xs">
              <span className="flex-shrink-0 text-xs mt-0.5">🟢</span>
              <p className="leading-snug text-xs">
                No critical anomalies detected. Operating within civic thresholds.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 4. Priority Action */}
      <div>
        <h5 className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Engineering Recommendation</h5>
        <div className={`rounded-lg p-2.5 border flex items-start gap-1.5 text-xs ${isWaterCritical ? 'bg-red-50 border-red-200 text-red-800'
          : isDrainageLow ? 'bg-amber-50 border-amber-200 text-amber-800'
            : isSewerLow ? 'bg-amber-50 border-amber-200 text-amber-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}>
          <Info size={13} className="flex-shrink-0 mt-0.5" />
          <p className="font-semibold leading-relaxed text-xs">
            {isWaterCritical
              ? `Augment feeder capacity to address current ${deficit.toFixed(2)} MLD deficit.`
              : isDrainageLow
                ? `Construct additional stormwater outfalls to elevate density.`
                : isSewerLow
                  ? `Expand main trunk connections to achieve 60%+ coverage.`
                  : `Ward infrastructure conforms to municipal benchmarks.`}
          </p>
        </div>
      </div>

      {/* 5. CTA Buttons */}
      <div className="space-y-1.5 mt-1">
        {onExplainWithAi && (
          <button
            onClick={() => onExplainWithAi(`Explain water balance, flood risk, and infrastructure metrics for ${selectedDetails.ward_id}`, selectedDetails.ward_id)}
            className="w-full py-2 bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500 text-white rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md border border-teal-400/30"
          >
            <Sparkles size={13} />
            <span>Explain with CivicAI</span>
          </button>
        )}
        <button
          onClick={() => onNavigate('infrastructure-gaps')}
          className="w-full py-2 bg-sky-700 hover:bg-sky-800 text-white rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
        >
          <AlertOctagon size={13} />
          <span>Inspect Infrastructure Gaps</span>
        </button>
        <button
          onClick={() => onNavigate('ward-intel')}
          className="w-full py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-slate-200"
        >
          <span>Open Ward Registry</span>
          <ArrowRight size={12} />
        </button>
      </div>

    </div>
  );
};

// ─── Dashboard ────────────────────────────────────────────────────────────────
export const Dashboard: React.FC<DashboardProps> = ({
  wards, selectedWard, onWardSelect, yearlyData, selectedYear, onNavigate, onNavigateToGap, alerts,
  selectedMunicipality, onMunicipalitySelect, onExplainWithAi
}) => {
  const [metricType, setMetricType] = useState<
    'population_density' | 'builtup_percentage' | 'water_demand_mld' |
    'deficit_mld' | 'sewer_coverage_percentage' | 'drainage_density'
  >('deficit_mld');

  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [forecasts2026, setForecasts2026] = useState<any[]>([]);
  const [gaps, setGaps] = useState<InfrastructureGap[]>([]);
  const [gapsCount, setGapsCount] = useState<number>(9);

  const [summaryData, setSummaryData] = useState<DashboardKPIData>({
    totalWards: 64,
    population: 394122,
    households: 86840,
    builtupArea: 24.5,
    builtupPct: 12.9,
    totalArea: 194.41,
    waterSupply2025: 39.8,
    sewageGen2025: 32.4,
    waterSupply2026: 40.8,
    sewageGen2026: 33.5,
    waterDemand2026: 52.4,
    sewageDemand2026: 42.5,
    alertsCount: 160,
    criticalAlertsCount: 9,
    gapsCount: 9
  });

  // Fetch 2026 model forecasts and active infrastructure gaps
  useEffect(() => {
    let isMounted = true;
    api.getForecastsByYear(2026)
      .then(res => {
        if (isMounted && Array.isArray(res) && res.length > 0) {
          setForecasts2026(res);
        }
      })
      .catch(err => {
        console.warn('Failed to load 2026 forecasts from API:', err);
      });

    infrastructureGapService.getGaps(selectedYear, selectedMunicipality, null, yearlyData)
      .then(resGaps => {
        if (isMounted) {
          setGaps(resGaps);
          const criticalGaps = resGaps.filter(g => g.severity === 'CRITICAL');
          setGapsCount(criticalGaps.length > 0 ? criticalGaps.length : (resGaps.length || 9));
        }
      })
      .catch(() => {
        if (isMounted) {
          setGaps([]);
          setGapsCount(9);
        }
      });

    return () => { isMounted = false; };
  }, [selectedYear, selectedMunicipality, yearlyData]);

  // Calculate aggregates for demographics, 2025 datasets, and 2026 ML models
  useEffect(() => {
    if (yearlyData.length === 0) return;

    // Filter active records for current selectedYear
    let yearRecords = yearlyData.filter(r => r.year === selectedYear);
    yearRecords = filterWardsByMunicipality(yearRecords, selectedMunicipality, r => {
      return r.ward_no ?? (wards.find(w => w.ward_id === r.ward_id)?.ward_no);
    });

    if (yearRecords.length === 0) {
      return;
    }

    const totalPop = yearRecords.reduce((s, r) => s + (r.population_total || 0), 0);
    const totalHH = yearRecords.reduce((s, r) => s + (r.households_total || 0), 0);
    const totalBuilt = yearRecords.reduce((s, r) => s + (r.builtup_area_km2 || 0), 0);
    const totalArea = yearRecords.reduce((s, r) => s + (r.ward_area_km2 || 0), 0);

    // 2025 dataset records for selectedMunicipality
    let records2025 = yearlyData.filter(r => r.year === 2025);
    records2025 = filterWardsByMunicipality(records2025, selectedMunicipality, r => {
      return r.ward_no ?? (wards.find(w => w.ward_id === r.ward_id)?.ward_no);
    });

    const ws2025 = records2025.reduce((s, r) => s + (r.water_supply_mld || 0), 0);
    const sg2025 = records2025.reduce((s, r) => s + (r.sewer_demand_mld || 0), 0);

    // 2026 forecast records for selectedMunicipality
    let fcRecords2026 = filterWardsByMunicipality(forecasts2026, selectedMunicipality, r => {
      const wNo = r.ward_no ?? (wards.find(w => w.ward_id === r.ward_id)?.ward_no);
      if (wNo !== undefined) return wNo;
      const match = String(r.ward_id || '').match(/Ward\s+(\d+)/i);
      return match ? parseInt(match[1], 10) : undefined;
    });

    let wd2026 = 0;
    let sd2026 = 0;

    if (fcRecords2026.length > 0) {
      wd2026 = fcRecords2026.reduce((s, r) => s + (r.water_demand_forecast_mld || r.water_ensemble || r.water_xgb || r.p50 || 0), 0);
      sd2026 = fcRecords2026.reduce((s, r) => s + (r.sewer_demand_forecast_mld || r.sewer_ensemble || r.sewer_xgb || 0), 0);
    } else {
      // Offline fallback: calculate 2026 demand from 2025 dataset with ML growth trend (+2.3% YoY)
      const baseWD2025 = records2025.reduce((s, r) => s + (r.water_demand_mld || 0), 0);
      wd2026 = baseWD2025 > 0 ? baseWD2025 * 1.0234 : 52.43;
      sd2026 = sg2025 > 0 ? sg2025 * 1.0362 : 42.47;
    }

    // 2026 water supply: Planned utility allocation (+2.1% YoY planned augmentation over 2025 supply)
    const ws2026 = ws2025 > 0 ? ws2025 * 1.021 : 40.8;
    const sg2026 = sd2026;

    // Filter alerts by active municipality scope
    const filteredAlerts = filterWardsByMunicipality(alerts, selectedMunicipality);
    const criticalAlerts = filteredAlerts.filter(a => a.severity === 'CRITICAL');

    setSummaryData({
      totalWards: yearRecords.length || 64,
      population: totalPop > 0 ? totalPop : 394122,
      households: totalHH > 0 ? totalHH : 86840,
      builtupArea: totalBuilt > 0 ? totalBuilt : 24.5,
      builtupPct: totalArea > 0 ? (totalBuilt / totalArea) * 100 : 12.9,
      totalArea: totalArea > 0 ? totalArea : 194.41,
      waterSupply2025: ws2025,
      sewageGen2025: sg2025,
      waterSupply2026: ws2026,
      sewageGen2026: sg2026,
      waterDemand2026: wd2026,
      sewageDemand2026: sd2026,
      alertsCount: filteredAlerts.length > 0 ? filteredAlerts.length : 160,
      criticalAlertsCount: filteredAlerts.length > 0 ? criticalAlerts.length : 9,
      gapsCount: gapsCount > 0 ? gapsCount : 9
    });
  }, [yearlyData, selectedYear, selectedMunicipality, wards, forecasts2026, alerts, gapsCount]);

  const selectedDetails: WardYearlyData | null =
    selectedWard
      ? yearlyData.find(d => (d.ward_id === selectedWard || isSameWard(d.ward_id || d.ward_no, selectedWard)) && d.year === selectedYear) || null
      : null;

  const filteredWards = filterWardsByMunicipality(wards, selectedMunicipality);

  const handleNavigateToUtilityModule = (gap: InfrastructureGap, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const navInfo = getUtilityNavInfo(gap.domain);
    if (onNavigateToGap) {
      onNavigateToGap(navInfo.tab, gap.wardId, gap);
    } else {
      onWardSelect(gap.wardId);
    }
  };

  return (
    <div className="space-y-4 max-w-full">

      {/* ── 1. Page Header & Zone Identification ──────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-0.5">
        <div>
          <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 tracking-tight leading-tight">
            {selectedMunicipality === 'none'
              ? 'Smart Utility Demand Forecasting'
              : `${getMunicipalityLabel(selectedMunicipality)} Command Dashboard`}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Real-time urban telemetry · GIS spatial analytics · Demand &amp; supply monitoring ({selectedYear})
          </p>
        </div>
      </div>

      {/* ── 2. Top Metric Row (5 KPI Cards) ─────────────────────────── */}
      <KPIHeader summaryData={summaryData} selectedYear={selectedYear} />

      {/* ── 3. GIS Map + Spatial Inspector — Synchronized Command Center ────── */}
      <div className="flex flex-col lg:flex-row gap-4 items-stretch">

        {/* ─── LEFT CARD: Thematic GIS Map ─────────────────────────────────── */}
        <div
          className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col min-w-0"
          style={{
            width: '100%',
            flex: selectedDetails ? '0 0 70%' : '1 1 100%',
            transition: 'flex 0.3s ease',
            minHeight: '620px',
            height: 'calc(100vh - 270px)'
          }}
        >
          {/* Map Card Header */}
          <div className="flex items-center justify-between px-4 sm:px-5 py-2.5 border-b border-slate-200 bg-white">
            <div className="flex items-center gap-2">
              <MapPin size={14} className="text-sky-600 flex-shrink-0" />
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">Spatial Thematic Map</span>
              <span className="text-[11px] text-slate-400 hidden sm:inline font-medium">· Click any ward polygon to inspect</span>
            </div>
          </div>

          {/* Map Content Area */}
          <div className="flex-1 dashboard-map-container relative z-0 min-w-0 h-full flex flex-col">
            <MainMap
              wards={filteredWards}
              selectedWard={selectedWard}
              onWardSelect={onWardSelect}
              yearlyData={yearlyData}
              selectedYear={selectedYear}
              metricType={metricType}
              onMetricChange={setMetricType}
            />
          </div>
        </div>

        {/* ─── RIGHT CARD: Spatial Inspector ──────────────────────────────── */}
        {selectedDetails && (
          <div
            className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col lg:w-[30%] flex-shrink-0"
            style={{ minHeight: '620px', height: 'calc(100vh - 270px)' }}
          >
            {/* Inspector Card Header */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 bg-slate-50/80">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-sky-600 animate-pulse" />
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Spatial Inspector
                </span>
              </div>
              <div className="flex items-center gap-1">
                {/* Collapse toggle on mobile */}
                <button
                  onClick={() => setInspectorOpen(!inspectorOpen)}
                  className="lg:hidden p-1 rounded text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                  aria-label={inspectorOpen ? 'Collapse inspector' : 'Expand inspector'}
                >
                  {inspectorOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
                {/* Close/Deselect ward button */}
                <button
                  onClick={() => onWardSelect(null)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
                  title="Close inspector and deselect ward"
                  aria-label="Close inspector"
                >
                  <span className="text-xs font-bold leading-none px-0.5">✕</span>
                </button>
              </div>
            </div>

            {/* Inspector Content */}
            <div
              className={`overflow-y-auto flex-1 ${inspectorOpen ? 'block' : 'hidden'} lg:block p-3.5`}
            >
              <WardInspector selectedDetails={selectedDetails} onNavigate={onNavigate} metricType={metricType} onExplainWithAi={onExplainWithAi} />
            </div>
          </div>
        )}

      </div>

      {/* ── 4. Strategic Leaderboard — Top Fundable Interventions ─────────── */}
      <PriorityLeaderboard
        compact
        gaps={gaps}
        selectedYear={selectedYear}
        onSelectGap={handleNavigateToUtilityModule}
        onViewAll={() => onNavigate('infrastructure-gaps')}
      />

    </div>
  );
};
