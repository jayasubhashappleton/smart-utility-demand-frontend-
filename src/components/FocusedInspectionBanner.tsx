import React, { useState } from 'react';
import { InfrastructureGap } from '../types';
import {
  AlertOctagon, ShieldAlert, Zap, Clock,
  ChevronDown, ChevronUp, X, CheckCircle2, ArrowRight, Activity, MapPin, Layers, Info
} from 'lucide-react';

interface FocusedInspectionBannerProps {
  gap: InfrastructureGap;
  onClearFocus: () => void;
  onNavigateToGaps?: () => void;
  onNavigateToSector?: () => void;
  sectorLabel?: string;
}

export const FocusedInspectionBanner: React.FC<FocusedInspectionBannerProps> = ({
  gap,
  onClearFocus,
  onNavigateToGaps,
  onNavigateToSector,
  sectorLabel
}) => {
  const [expanded, setExpanded] = useState(true);

  const isCritical = gap.severity === 'CRITICAL';
  const isHigh = gap.severity === 'HIGH';

  const severityBadgeClass = isCritical
    ? 'bg-red-50 text-red-700 border-red-200'
    : isHigh
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-blue-50 text-blue-700 border-blue-200';

  const bannerThemeClass = isCritical
    ? 'border-red-300 bg-gradient-to-r from-red-50/90 via-white to-amber-50/50 shadow-sm'
    : isHigh
      ? 'border-amber-300 bg-gradient-to-r from-amber-50/90 via-white to-teal-50/50 shadow-sm'
      : 'border-sky-300 bg-gradient-to-r from-sky-50/90 via-white to-slate-50/50 shadow-sm';

  const headerAccentClass = isCritical
    ? 'text-red-700 bg-red-100/90 border-red-200'
    : isHigh
      ? 'text-amber-700 bg-amber-100/90 border-amber-200'
      : 'text-sky-700 bg-sky-100/90 border-sky-200';

  return (
    <div className={`rounded-xl border p-3.5 sm:p-4 mb-4 transition-all duration-200 ${bannerThemeClass}`}>
      {/* ── Top Header Row ─────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5 flex-wrap min-w-0">
          <div className={`px-2.5 py-1 rounded-md border text-[11px] font-extrabold flex items-center gap-1.5 uppercase tracking-wider ${headerAccentClass}`}>
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-current"></span>
            </span>
            <span>Focused Diagnostic Inspection</span>
          </div>

          <span className="text-xs font-bold text-slate-400 hidden sm:inline">•</span>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-extrabold text-slate-900">
              {gap.domain}
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs font-bold text-sky-800 flex items-center gap-0.5">
              <MapPin size={12} className="text-sky-600" />
              Ward {gap.wardNo}: {gap.wardName} ({gap.municipality} Zone)
            </span>
          </div>

          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${severityBadgeClass}`}>
            {isCritical ? '🔴 CRITICAL' : isHigh ? '🟠 HIGH' : '🟡 MEDIUM'}
          </span>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 flex-shrink-0 self-end md:self-auto flex-wrap">
          {onNavigateToSector && (
            <button
              onClick={onNavigateToSector}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-700 hover:bg-sky-800 text-white text-xs font-extrabold rounded-lg transition-all cursor-pointer shadow-xs"
              title="Open full sector analytics page for this ward"
            >
              <span>{sectorLabel || 'Inspect Sector Module'}</span>
              <ArrowRight size={13} />
            </button>
          )}

          <button
            onClick={() => setExpanded(prev => !prev)}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-2xs"
          >
            <span>{expanded ? 'Hide Details' : 'View Full Diagnostics'}</span>
            {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>

          {onNavigateToGaps && (
            <button
              onClick={onNavigateToGaps}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-2xs"
              title="Return to Infrastructure Gaps Matrix"
            >
              <span>Gaps Matrix</span>
              <ArrowRight size={12} />
            </button>
          )}

          <button
            onClick={onClearFocus}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-2xs"
            title="Exit focused inspection mode"
          >
            <X size={13} />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* ── Diagnostic Indicator & Measured Value Grid (Same as Civic Alerts) ── */}
      <div className="mt-3 pt-2.5 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <div className="bg-white/90 p-2.5 rounded-lg border border-slate-200/80">
          <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Indicator / Sector</p>
          <p className="font-extrabold text-slate-900 mt-0.5 text-xs truncate">
            {gap.domain} — {gap.title}
          </p>
        </div>

        <div className="bg-white/90 p-2.5 rounded-lg border border-slate-200/80">
          <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Measured Telemetry Value</p>
          <p className={`font-bold mt-0.5 text-xs ${isCritical ? 'text-red-700' : 'text-amber-700'}`}>
            {gap.evidence}
          </p>
        </div>

        <div className="bg-white/90 p-2.5 rounded-lg border border-slate-200/80">
          <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Operating Benchmark</p>
          <p className="font-semibold text-slate-700 mt-0.5 text-xs">
            Standard Benchmark ({gap.gapType})
          </p>
        </div>

        <div className="bg-white/90 p-2.5 rounded-lg border border-slate-200/80">
          <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Action Urgency Window</p>
          <p className="font-bold text-slate-800 mt-0.5 text-xs flex items-center gap-1">
            <Clock size={12} className="text-amber-600 flex-shrink-0" />
            <span>{gap.urgencyWindow || 'Immediate (0–3 Months)'}</span>
          </p>
        </div>
      </div>

      {/* ── Expandable Details: Exact Issue & Engineering Recommendation ── */}
      {expanded && (
        <div className="mt-2.5 pt-2.5 border-t border-slate-200/80 space-y-2.5 text-xs">
          {/* Exact Issue / Diagnostic Finding */}
          <div className="bg-white/90 p-3 rounded-lg border border-slate-200/80 space-y-1">
            <div className="flex items-center gap-1.5 text-slate-800 font-extrabold uppercase text-[10.5px] tracking-wide">
              <Info size={13} className="text-sky-600" />
              <span>Exact Diagnostic Issue &amp; Community Impact</span>
            </div>
            <p className="text-slate-800 font-medium leading-relaxed">
              <strong>Deficit Summary:</strong> {gap.description}
            </p>
            {gap.impact && (
              <p className="text-slate-600 font-medium text-[11px] leading-relaxed">
                <strong>Operational Risk:</strong> {gap.impact}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {/* Recommended Engineering Action */}
            <div className="bg-white/90 p-3 rounded-lg border border-sky-300/70 space-y-1">
              <div className="flex items-center gap-1.5 text-sky-800 font-extrabold uppercase text-[10.5px] tracking-wide">
                <CheckCircle2 size={13} className="text-sky-600" />
                <span>Engineering Solution &amp; Recommendation</span>
              </div>
              <p className="text-slate-800 font-medium leading-relaxed">
                {gap.recommendedAction}
              </p>
            </div>

            {/* Expected Civic Outcome */}
            <div className="bg-white/90 p-3 rounded-lg border border-emerald-300/70 space-y-1">
              <div className="flex items-center gap-1.5 text-emerald-800 font-extrabold uppercase text-[10.5px] tracking-wide">
                <Zap size={13} className="text-emerald-600" />
                <span>Expected Civic Outcome</span>
              </div>
              <p className="text-slate-800 font-medium leading-relaxed">
                {gap.expectedImpact}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
