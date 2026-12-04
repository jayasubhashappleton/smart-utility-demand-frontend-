import React, { useMemo } from 'react';
import { InfrastructureGap } from '../types';
import { ArrowRight, AlertTriangle, ShieldAlert, CheckCircle2 } from 'lucide-react';

export interface PriorityLeaderboardProps {
  gaps: InfrastructureGap[];
  selectedYear: number;
  onSelectGap: (gap: InfrastructureGap, e?: React.MouseEvent) => void;
  compact?: boolean;
  limit?: number;
  onViewAll?: () => void;
}

const SEVERITY_RANK: Record<string, number> = {
  CRITICAL: 3,
  HIGH: 2,
  MEDIUM: 1,
  LOW: 0
};

export const PriorityLeaderboard: React.FC<PriorityLeaderboardProps> = ({
  gaps,
  selectedYear,
  onSelectGap,
  compact = false,
  limit = 5,
  onViewAll
}) => {
  const topGaps = useMemo(() => {
    const list = [...(gaps || [])];
    list.sort((a, b) => {
      const sevA = SEVERITY_RANK[a.severity] || 0;
      const sevB = SEVERITY_RANK[b.severity] || 0;
      if (sevB !== sevA) return sevB - sevA;
      const urgA = a.urgencyWindow?.includes('Immediate') ? 2 : 1;
      const urgB = b.urgencyWindow?.includes('Immediate') ? 2 : 1;
      return urgB - urgA;
    });
    return list.slice(0, limit);
  }, [gaps, limit]);

  const criticalCount = topGaps.filter(g => g.severity === 'CRITICAL').length;

  return (
    <div className={`card-glow rounded-xl ${compact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5'} border-l-4 border-l-sky-600 bg-white space-y-3`}>
      {/* ── Header ────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-sky-700 text-white uppercase tracking-wider">
              Priority Ranking
            </span>
            <h3 className={`${compact ? 'text-xs sm:text-sm' : 'text-sm'} font-extrabold text-slate-900 tracking-tight`}>
              City-Wide Top {limit} Priority Infrastructure Deficits ({selectedYear})
            </h3>
          </div>
          {compact ? (
            onViewAll && (
              <div className="mt-1">
                <button
                  type="button"
                  onClick={onViewAll}
                  className="text-[11px] font-bold text-sky-700 hover:text-sky-800 inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>View All Infrastructure Gaps</span>
                  <ArrowRight size={11} />
                </button>
              </div>
            )
          ) : (
            <p className="text-xs text-slate-500 mt-0.5 font-medium">
              Ranked list of critical municipal wards requiring urgent engineering interventions and service deficit remediation
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg text-red-800 font-bold flex-shrink-0">
          <ShieldAlert size={14} className="text-red-600" />
          <span>Immediate Focus:</span>
          <span className="text-red-700 font-extrabold">
            {criticalCount} Critical Wards
          </span>
        </div>
      </div>

      {/* ── Cards Grid ────────────────────────────────────────── */}
      {topGaps.length === 0 ? (
        <p className="text-xs text-slate-500 italic py-2">
          No critical priority interventions in current filter scope.
        </p>
      ) : (
        <div className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5' : 'md:grid-cols-5'} gap-2.5 pt-1`}>
          {topGaps.map((gap, idx) => {
            const isCritical = gap.severity === 'CRITICAL';
            const isHigh = gap.severity === 'HIGH';
            const rankColor =
              idx === 0
                ? 'bg-red-600 text-white'
                : idx === 1
                ? 'bg-amber-600 text-white'
                : idx === 2
                ? 'bg-amber-700 text-white'
                : 'bg-slate-300 text-slate-800';

            return (
              <div
                key={gap.id}
                onClick={(e) => onSelectGap(gap, e)}
                className={`rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-sky-50/50 hover:border-sky-400 transition-all cursor-pointer flex flex-col justify-between relative shadow-2xs ${
                  compact ? 'p-2.5 space-y-1.5' : 'p-3 space-y-2'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold shadow-2xs ${rankColor}`}>
                      #{idx + 1}
                    </span>
                    <span className={`text-[9.5px] font-extrabold px-1.5 py-0.5 rounded border ${
                      isCritical
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : isHigh
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-blue-50 text-blue-700 border-blue-200'
                    }`}>
                      {gap.severity}
                    </span>
                  </div>

                  <h4 className={`${compact ? 'text-[11px]' : 'text-xs'} font-bold text-slate-900 line-clamp-1 mt-1`}>
                    {gap.title}
                  </h4>
                  <p className={`${compact ? 'text-[10px]' : 'text-[11px]'} text-slate-600 font-medium line-clamp-1`}>
                    Ward {gap.wardNo}: {gap.wardName}
                  </p>
                  {!compact && (
                    <p className="text-[10px] text-slate-500 line-clamp-2 leading-tight font-medium">
                      {gap.evidence}
                    </p>
                  )}
                </div>

                <div className={`pt-2 border-t border-slate-200/80 flex items-center justify-between ${compact ? 'text-[10px]' : 'text-[11px]'}`}>
                  <span className="font-bold text-slate-500 text-[10px]">
                    {gap.urgencyWindow || gap.domain}
                  </span>
                  <span className="font-bold text-sky-700 hover:underline flex items-center gap-0.5 text-[10px]">
                    Inspect Ward →
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
