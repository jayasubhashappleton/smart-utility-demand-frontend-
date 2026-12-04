import React, { useEffect, useState, useMemo } from 'react';
import { Ward, WardYearlyData, GapType, InfrastructureGap } from '../types';
import { infrastructureGapService } from '../services/infrastructureGapService';
import { Municipality, getMunicipalityLabel } from '../utils/wardFilters';
import { getUtilityNavInfo } from '../utils/gapNavigation';
import { PriorityLeaderboard } from '../components/PriorityLeaderboard';
import {
  CheckCircle2, ChevronRight, ChevronDown, Filter,
  MapPin, Search, ArrowRight, Download, Activity,
  Droplet, Trash2, Wind, ShieldAlert, Zap, IndianRupee, TrendingUp
} from 'lucide-react';
import {
  WaterSupplyIcon,
  DrainageIcon,
  UrbanGrowthIcon,
  CriticalSeverityIcon,
  BudgetIcon
} from '../components/icons/GeoIcons';

interface InfrastructureGapsProps {
  wards: Ward[];
  selectedWard: string | null;
  onWardSelect: (wardId: string | null) => void;
  yearlyData?: WardYearlyData[];
  selectedYear: number;
  selectedMunicipality: Municipality;
  onNavigate?: (tab: string, wardId?: string, focusedGap?: InfrastructureGap) => void;
  onNavigateToModule?: (tab: string, wardId?: string, focusedGap?: InfrastructureGap) => void;
  focusedGap?: InfrastructureGap | null;
  onClearFocus?: () => void;
  onExplainWithAi?: (promptText: string, wardId?: string) => void;
  onMunicipalitySelect?: (muni: Municipality) => void;
}

interface GapGroup {
  id: string;
  gapType: GapType;
  domain: string;
  highestSeverity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  affectedWardsCount: number;
  gaps: InfrastructureGap[];
}

const SEVERITY_ORDER: Record<string, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1
};

const KpiCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  accentColor?: string;
  valueColor?: string;
}> = ({ icon, label, value, sub, accentColor = 'text-sky-600', valueColor = 'text-slate-900' }) => (
  <div className="card-glow rounded-xl p-3.5 sm:p-4 flex flex-col justify-between h-full bg-white border border-slate-200 shadow-2xs min-w-0 overflow-hidden">
    <div className={`flex items-start gap-1.5 min-w-0 ${accentColor}`}>
      <div className="flex-shrink-0 mt-0.5">{icon}</div>
      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider leading-snug break-words min-w-0 flex-1">{label}</span>
    </div>
    <p className={`text-xl sm:text-[24px] font-extrabold leading-tight tracking-tight my-1 break-words ${valueColor}`}>{value}</p>
    <p className="text-xs text-slate-500 leading-tight break-words mt-auto">{sub}</p>
  </div>
);



export const InfrastructureGaps: React.FC<InfrastructureGapsProps> = ({
  wards, selectedWard, onWardSelect, yearlyData = [], selectedYear, selectedMunicipality, onNavigate, onNavigateToModule, focusedGap, onClearFocus, onExplainWithAi, onMunicipalitySelect
}) => {
  const navigateFn = onNavigate || onNavigateToModule;
  const [gaps, setGaps] = useState<InfrastructureGap[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDomain, setSelectedDomain] = useState<string>('All');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  const [showAllWardsMap, setShowAllWardsMap] = useState<Record<string, boolean>>({});

  // Auto-expand and scroll directly to the highlighted card when focusedGap is active
  useEffect(() => {
    if (focusedGap) {
      setExpandedGroupId(focusedGap.gapType);
      setShowAllWardsMap(prev => ({ ...prev, [focusedGap.gapType]: true }));

      const timer = setTimeout(() => {
        const el = document.getElementById(`gap-card-${focusedGap.id}`) ||
          document.getElementById(`gap-card-${focusedGap.wardNo}`) ||
          document.querySelector('[data-focused="true"]');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [focusedGap]);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    infrastructureGapService.getGaps(selectedYear, selectedMunicipality, null, yearlyData)
      .then(resGaps => {
        if (isMounted) {
          setGaps(resGaps);
          setLoading(false);
        }
      })
      .catch(err => {
        console.error("Failed to load infrastructure gaps:", err);
        if (isMounted) setLoading(false);
      });

    return () => { isMounted = false; };
  }, [selectedYear, selectedMunicipality, yearlyData]);

  // Filtered Gaps based on Domain, Severity, Search & Ward
  const filteredGaps = useMemo(() => {
    return gaps.filter(g => {
      if (selectedDomain !== 'All' && g.domain !== selectedDomain) return false;
      if (selectedSeverity !== 'All' && g.severity !== selectedSeverity) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const wardStr = (g.wardName || '').toLowerCase();
        const wardIdStr = (g.wardId || '').toLowerCase();
        const titleStr = (g.title || '').toLowerCase();
        const evidenceStr = (g.evidence || '').toLowerCase();
        const wardNoStr = String(g.wardNo || '');
        return wardStr.includes(q) || wardIdStr.includes(q) || titleStr.includes(q) || evidenceStr.includes(q) || wardNoStr.includes(q);
      }
      return true;
    });
  }, [gaps, selectedDomain, selectedSeverity, searchQuery]);

  // Group filtered gaps by gapType
  const gapGroups = useMemo(() => {
    const groupMap: Record<string, GapGroup> = {};

    filteredGaps.forEach(gap => {
      if (!groupMap[gap.gapType]) {
        groupMap[gap.gapType] = {
          id: gap.gapType,
          gapType: gap.gapType,
          domain: gap.domain,
          highestSeverity: gap.severity,
          affectedWardsCount: 0,
          gaps: []
        };
      }

      const group = groupMap[gap.gapType];
      group.gaps.push(gap);
      group.affectedWardsCount += 1;

      if (SEVERITY_ORDER[gap.severity] > SEVERITY_ORDER[group.highestSeverity]) {
        group.highestSeverity = gap.severity;
      }
    });

    return Object.values(groupMap).sort((a, b) => {
      const sevDiff = SEVERITY_ORDER[b.highestSeverity] - SEVERITY_ORDER[a.highestSeverity];
      if (sevDiff !== 0) return sevDiff;
      return b.affectedWardsCount - a.affectedWardsCount;
    });
  }, [filteredGaps]);

  // Aggregate high-level summary metrics
  const summary = useMemo(() => {
    return infrastructureGapService.calculateSummary(filteredGaps);
  }, [filteredGaps]);

  // Determine top domain
  const topDomain = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredGaps.forEach(g => {
      counts[g.domain] = (counts[g.domain] || 0) + 1;
    });
    let maxD = 'Water Supply';
    let maxC = 0;
    Object.entries(counts).forEach(([d, c]) => {
      if (c > maxC) {
        maxC = c;
        maxD = d;
      }
    });
    return maxD;
  }, [filteredGaps]);

  // Capacity vs. Demand calculations
  const capacityMetrics = useMemo(() => {
    let yearRecords = (yearlyData || []).filter(r => r.year === selectedYear);
    if (selectedMunicipality === 'tadepalli') {
      yearRecords = yearRecords.filter(r => (r.ward_no ?? 0) <= 32);
    } else if (selectedMunicipality === 'mangalagiri') {
      yearRecords = yearRecords.filter(r => (r.ward_no ?? 0) > 32);
    }

    const totDemand = yearRecords.reduce((s, r) => s + (r.water_demand_mld || 0), 0);
    const totSupply = yearRecords.reduce((s, r) => s + (r.water_supply_mld || 0), 0);
    const totDeficit = Math.max(0, totDemand - totSupply);

    const avgBuiltPct = yearRecords.length > 0
      ? yearRecords.reduce((s, r) => s + (r.builtup_percentage || 0), 0) / yearRecords.length
      : 0;

    const avgSewerPct = yearRecords.length > 0
      ? yearRecords.reduce((s, r) => s + (r.sewer_coverage_percentage || 0), 0) / yearRecords.length
      : 0;

    const sewerGap = Math.max(0, 100 - avgSewerPct);

    return {
      totDemand: totDemand.toFixed(1),
      totSupply: totSupply.toFixed(1),
      totDeficit: totDeficit.toFixed(1),
      avgBuiltPct: avgBuiltPct.toFixed(1),
      avgSewerPct: avgSewerPct.toFixed(1),
      sewerGap: sewerGap.toFixed(1)
    };
  }, [yearlyData, selectedYear, selectedMunicipality]);

  // Dynamic gap counts by domain
  const domainCounts = useMemo(() => {
    return {
      all: gaps.length,
      water: gaps.filter(g => g.domain === 'Water Supply').length,
      sewer: gaps.filter(g => g.domain === 'Sewerage').length,
      growth: gaps.filter(g => g.domain === 'Urban Growth').length,
    };
  }, [gaps]);



  const municipalityLabel = getMunicipalityLabel(selectedMunicipality);

  const toggleGroupExpansion = (groupId: string) => {
    setExpandedGroupId(prev => (prev === groupId ? null : groupId));
  };

  const toggleShowAllWards = (groupId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setShowAllWardsMap(prev => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const handleNavigateToUtilityModule = (gap: InfrastructureGap, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const navInfo = getUtilityNavInfo(gap.domain, gap.gapType);
    if (navigateFn) {
      navigateFn(navInfo.tab, gap.wardId, gap);
    } else {
      onWardSelect(gap.wardId);
    }
  };

  const handleExportCsv = () => {
    if (filteredGaps.length === 0) return;
    const headers = ["Gap ID", "Domain", "Gap Type", "Location", "Severity", "Urgency Window", "Evidence", "Recommended Action"];
    const rows = filteredGaps.map(g => [
      g.id,
      g.domain,
      g.gapType,
      g.location,
      g.severity,
      g.urgencyWindow || "Short-Term",
      `"${g.evidence.replace(/"/g, '""')}"`,
      `"${g.recommendedAction.replace(/"/g, '""')}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `MTMC_Infrastructure_Gaps_${selectedYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4 max-w-full">
      {/* ── 1. Page Header & Export Action ──────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
        <div>
          <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 tracking-tight leading-tight">
            Infrastructure Gaps &amp; Remediation Analysis
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Deficiency diagnostics, operational risk analysis &amp; engineering priority across {municipalityLabel} ({selectedYear})
          </p>
        </div>

        <button
          onClick={handleExportCsv}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold rounded-lg transition-all cursor-pointer shadow-xs flex-shrink-0"
        >
          <Download size={13} />
          <span>Export Gaps Report</span>
        </button>
      </div>

      {loading ? (
        <div className="card-glow rounded-xl flex flex-col items-center justify-center gap-3 py-16 text-center">
          <div className="w-10 h-10 rounded-full bg-sky-50 flex items-center justify-center">
            <Activity size={20} className="text-sky-600 animate-spin" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-800">Evaluating Infrastructure Gaps</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Analyzing utility thresholds, deficit models and operational telemetry…
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* ── 2. Headline KPI Cards ───────────────────────────────── */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <KpiCard
              icon={<CriticalSeverityIcon size={16} />}
              label="Critical Infrastructure Gaps"
              value={`${summary?.criticalGaps ?? 0}`}
              sub="Immediate remediation"
              accentColor="text-red-500"
              valueColor="text-red-600"
            />
            <KpiCard
              icon={<MapPin size={15} className="text-teal-600" />}
              label="Wards Requiring Intervention"
              value={`${summary?.affectedWardsCount ?? 0}`}
              sub={`Deficits in ${municipalityLabel}`}
              accentColor="text-teal-600"
              valueColor="text-teal-700"
            />
            <KpiCard
              icon={<Zap size={15} className="text-sky-600" />}
              label="Monitored Deficit Domains"
              value={`${summary?.domainsCount ?? 3}`}
              sub={`Top domain: ${topDomain === 'Sewerage' ? 'Sewage' : topDomain}`}
              accentColor="text-sky-600"
              valueColor="text-sky-700"
            />
          </div>

          {/* ── 3. Empirical Capacity & Coverage Balances Panel ─────────────────── */}
          <div className="card-glow rounded-xl p-4 sm:p-4.5 space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div className="flex items-center gap-2">
                <Activity size={15} className="text-sky-600" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Infrastructure Capacity vs. Required Demand</h3>
              </div>
              <span className="text-[11px] font-bold text-sky-700">
                Real Telemetry · {selectedYear}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
              {/* Card 1: Water Supply Balance */}
              <div
                onClick={() => setSelectedDomain(prev => prev === 'Water Supply' ? 'All' : 'Water Supply')}
                className={`p-2.5 rounded-lg border space-y-0.5 cursor-pointer transition-all duration-200 ${selectedDomain === 'Water Supply'
                  ? 'bg-sky-50/90 border-sky-300 ring-2 ring-sky-500 shadow-sm'
                  : 'bg-slate-50 border-slate-200/80 hover:bg-slate-100/70 hover:border-slate-300'
                  }`}
              >
                <div className="flex items-center justify-between text-slate-800">
                  <span className="font-bold flex items-center gap-1.5">
                    <WaterSupplyIcon size={15} />
                    Water Supply Balance
                  </span>
                  <span className="font-extrabold text-sky-700">{capacityMetrics.totDeficit} MLD Deficit</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Demand: <strong>{capacityMetrics.totDemand} MLD</strong> vs Available Supply: <strong>{capacityMetrics.totSupply} MLD</strong>
                </p>
              </div>

              {/* Card 2: Sewage Systems Deficit */}
              <div
                onClick={() => setSelectedDomain(prev => prev === 'Sewerage' ? 'All' : 'Sewerage')}
                className={`p-2.5 rounded-lg border space-y-0.5 cursor-pointer transition-all duration-200 ${selectedDomain === 'Sewerage'
                  ? 'bg-purple-50/90 border-purple-300 ring-2 ring-purple-500 shadow-sm'
                  : 'bg-slate-50 border-slate-200/80 hover:bg-slate-100/70 hover:border-slate-300'
                  }`}
              >
                <div className="flex items-center justify-between text-slate-800">
                  <span className="font-bold flex items-center gap-1.5">
                    <DrainageIcon size={15} />
                    Sewage Systems Deficit
                  </span>
                  <span className="font-extrabold text-amber-700">{capacityMetrics.sewerGap}% Gap</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Avg Sewer Coverage: <strong>{capacityMetrics.avgSewerPct}%</strong> · Unconnected Households: <strong>{capacityMetrics.sewerGap}%</strong>
                </p>
              </div>

              {/* Card 3: Urban Growth & Expansion */}
              <div
                onClick={() => setSelectedDomain(prev => prev === 'Urban Growth' ? 'All' : 'Urban Growth')}
                className={`p-2.5 rounded-lg border space-y-0.5 cursor-pointer transition-all duration-200 ${selectedDomain === 'Urban Growth'
                  ? 'bg-teal-50/90 border-teal-300 ring-2 ring-teal-500 shadow-sm'
                  : 'bg-slate-50 border-slate-200/80 hover:bg-slate-100/70 hover:border-slate-300'
                  }`}
              >
                <div className="flex items-center justify-between text-slate-800">
                  <span className="font-bold flex items-center gap-1.5">
                    <UrbanGrowthIcon size={15} />
                    Urban Growth &amp; Expansion
                  </span>
                  <span className="font-extrabold text-teal-700">{domainCounts.growth} Active Triggers</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Infrastructure capacity lags and growth mismatches evaluated under municipal limits.
                </p>
              </div>
            </div>
          </div>

          {/* ── 3.5 City-Wide Priority Ranking / Leaderboard (Part A.2) ─────────── */}
          <PriorityLeaderboard
            gaps={filteredGaps}
            selectedYear={selectedYear}
            onSelectGap={handleNavigateToUtilityModule}
          />

          {/* ── 4. Control & Filter Scope Bar ──────────────────────────────────── */}
          <div className="card-glow rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2 flex-wrap flex-1">
              <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1">
                <Filter size={13} className="text-sky-600" />
                <span>Domain Filters:</span>
              </span>

              {/* Domain Quick Pills */}
              <div className="flex items-center gap-1 bg-slate-100/80 p-0.5 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setSelectedDomain('All')}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${selectedDomain === 'All'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                    }`}
                >
                  All ({domainCounts.all})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDomain('Water Supply')}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${selectedDomain === 'Water Supply'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-sky-700 hover:bg-sky-50'
                    }`}
                >
                  <WaterSupplyIcon size={13} />
                  <span>Water Supply ({domainCounts.water})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDomain('Sewerage')}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${selectedDomain === 'Sewerage'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'text-purple-700 hover:bg-purple-50'
                    }`}
                >
                  <DrainageIcon size={13} />
                  <span>Sewage Systems ({domainCounts.sewer})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDomain('Urban Growth')}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${selectedDomain === 'Urban Growth'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-teal-700 hover:bg-teal-50'
                    }`}
                >
                  <UrbanGrowthIcon size={13} />
                  <span>Urban Growth ({domainCounts.growth})</span>
                </button>
              </div>

              {/* Search Box */}
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 min-w-[160px]">
                <Search size={13} className="text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search gaps..."
                  className="bg-transparent text-xs font-medium outline-none text-slate-800 w-full"
                />
              </div>

              <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 shadow-2xs">
                <span className="text-slate-500 font-medium">Severity:</span>
                <select
                  value={selectedSeverity}
                  onChange={(e) => setSelectedSeverity(e.target.value)}
                  className="bg-transparent font-bold text-slate-800 outline-none cursor-pointer text-xs"
                >
                  <option value="All">All Severities</option>
                  <option value="CRITICAL">Critical Only</option>
                  <option value="HIGH">High Priority</option>
                  <option value="MEDIUM">Medium Priority</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 font-semibold">
              <span>Active Scope: <strong className="text-slate-800">{municipalityLabel}</strong> ({gapGroups.length} Gap Groups)</span>
            </div>
          </div>

          {/* ── 5. Enhanced Gap Cards System (Level 1 Cards) ────────────────── */}
          <div className="space-y-2.5">
            {gapGroups.length === 0 ? (
              <div className="card-glow rounded-xl p-12 text-center border border-slate-200">
                <CheckCircle2 size={32} className="text-emerald-500 mx-auto mb-2" />
                <p className="text-sm font-extrabold text-slate-900">No Infrastructure Gaps Detected</p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  No active gap triggers match the selected filter query ({municipalityLabel}). All evaluated parameters are within municipal limits.
                </p>
              </div>
            ) : (
              gapGroups.map(grp => {
                const isExpanded = expandedGroupId === grp.id;
                const showAll = !!showAllWardsMap[grp.id];
                const visibleGaps = showAll ? grp.gaps : grp.gaps.slice(0, 12);
                const hasMoreWards = grp.gaps.length > 12;

                return (
                  <div
                    key={grp.id}
                    className={`card-glow rounded-xl overflow-hidden border transition-all duration-200 ${isExpanded ? 'border-sky-500 ring-1 ring-sky-500/20 shadow-sm' : 'border-slate-200 hover:border-slate-300'
                      }`}
                  >
                    {/* ── Compact Card Header ── */}
                    <div
                      onClick={() => toggleGroupExpansion(grp.id)}
                      className="p-3.5 sm:p-4 cursor-pointer bg-white hover:bg-slate-50/70 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="p-1 rounded bg-slate-100 text-slate-600 flex-shrink-0">
                          {isExpanded ? (
                            <ChevronDown size={16} className="text-sky-600" />
                          ) : (
                            <ChevronRight size={16} className="text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-extrabold text-slate-900 leading-snug truncate">
                            {grp.gapType}
                          </h3>
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mt-0.5">
                            <span>{grp.domain}</span>
                            <span>•</span>
                            <span className="text-sky-700 font-extrabold">
                              {grp.affectedWardsCount} affected ward{grp.affectedWardsCount === 1 ? '' : 's'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className={`inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${grp.highestSeverity === 'CRITICAL'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : grp.highestSeverity === 'HIGH'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                          }`}>
                          <span>{grp.highestSeverity === 'CRITICAL' ? '🔴' : grp.highestSeverity === 'HIGH' ? '🟠' : '🟡'}</span>
                          <span>{grp.highestSeverity}</span>
                        </span>
                      </div>
                    </div>

                    {/* ── Expanded Content (Level 1 Action Opens Level 2 Popup) ── */}
                    {isExpanded && (
                      <div className="p-3.5 sm:p-4 bg-slate-50/80 border-t border-slate-200 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">
                            AFFECTED WARDS ({grp.affectedWardsCount})
                          </span>
                          {hasMoreWards && (
                            <button
                              onClick={(e) => toggleShowAllWards(grp.id, e)}
                              className="text-xs font-bold text-sky-700 hover:underline cursor-pointer"
                            >
                              {showAll
                                ? "Show initial 12 wards ↑"
                                : `Show all ${grp.affectedWardsCount} affected wards ↓`}
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
                          {visibleGaps.map(g => {
                            const navInfo = getUtilityNavInfo(g.domain);
                            const isFocused = focusedGap && (
                              focusedGap.id === g.id ||
                              focusedGap.wardId === g.wardId ||
                              (focusedGap.wardNo === g.wardNo && (focusedGap.domain === g.domain || focusedGap.gapType === g.gapType))
                            );

                            return (
                              <div
                                key={g.id}
                                id={`gap-card-${g.id}`}
                                data-focused={isFocused ? 'true' : 'false'}
                                onClick={() => handleNavigateToUtilityModule(g)}
                                className={`border rounded-lg p-2.5 flex flex-col justify-between gap-1.5 cursor-pointer transition-all text-xs group shadow-2xs ${isFocused
                                  ? 'ring-2 ring-sky-500 bg-sky-50/80 border-sky-400 shadow-md scale-[1.02]'
                                  : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-sky-500/50'
                                  }`}
                              >
                                <div className="flex items-center justify-between gap-1 border-b border-slate-100 pb-1">
                                  <div className="flex items-center gap-1.5 truncate">
                                    {isFocused && (
                                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-sky-700 text-white font-extrabold flex-shrink-0">
                                        FOCUS
                                      </span>
                                    )}
                                    <span className="font-extrabold text-slate-900 text-xs truncate">
                                      Ward {g.wardNo}: {g.wardName}
                                    </span>
                                  </div>
                                  <span className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded border flex-shrink-0 ${g.severity === 'CRITICAL'
                                    ? 'bg-red-50 text-red-700 border-red-200'
                                    : g.severity === 'HIGH'
                                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                                      : 'bg-blue-50 text-blue-700 border-blue-200'
                                    }`}>
                                    {g.severity}
                                  </span>
                                </div>

                                <p className="text-[10px] text-slate-400 font-semibold">
                                  {g.municipality} Zone
                                </p>

                                <p className="text-[11px] text-slate-600 leading-snug font-medium line-clamp-2">
                                  {g.evidence}
                                </p>

                                <div className="flex items-center justify-between text-[10px] pt-1 border-t border-slate-100">
                                  <span className="font-bold text-slate-500 text-[10px]">
                                    {g.urgencyWindow || 'Short-Term'}
                                  </span>
                                  <button
                                    onClick={(e) => handleNavigateToUtilityModule(g, e)}
                                    className="font-extrabold text-sky-700 hover:underline flex items-center gap-0.5 cursor-pointer"
                                  >
                                    <span>{navInfo.fullLabel}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

    </div>
  );
};
