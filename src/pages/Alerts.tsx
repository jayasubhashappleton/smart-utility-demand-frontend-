import React, { useState, useEffect } from 'react';
import { Alert } from '../types';
import { api } from '../services/api';
import { extractWardNoFromId } from '../utils/wardFilters';
import { Search, Activity } from 'lucide-react';
import { CriticalSeverityIcon, HighSeverityIcon, ModerateSeverityIcon, HealthySeverityIcon, CivicAlertsNavIcon } from '../components/icons/GeoIcons';

interface AlertsProps {
  alerts: Alert[];
}

export const Alerts: React.FC<AlertsProps> = ({ alerts: initialAlerts = [] }) => {
  const [alerts, setAlerts] = useState<Alert[]>(initialAlerts);
  const [filter, setFilter] = useState<'ALL' | 'CRITICAL' | 'WARNING'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const cardsPerPage = 8;

  // Sync or fetch alerts if initialAlerts is empty
  useEffect(() => {
    if (initialAlerts && initialAlerts.length > 0) {
      setAlerts(initialAlerts);
    } else if (alerts.length === 0) {
      setLoading(true);
      api.getAlerts()
        .then(data => {
          if (Array.isArray(data) && data.length > 0) setAlerts(data);
        })
        .catch(err => console.error('Failed to load alerts in Alerts page:', err))
        .finally(() => setLoading(false));
    }
  }, [initialAlerts]);

  // Reset pagination when search queries or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filter, searchQuery]);

  const criticalCount = alerts.filter(x => x.severity === 'CRITICAL').length;
  const warningCount = alerts.filter(x => x.severity === 'WARNING').length;

  const filteredAlerts = alerts.filter(a => {
    if (filter !== 'ALL' && a.severity !== filter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const wardStr = (a.ward_id || '').toLowerCase();
      const typeStr = (a.type || '').toLowerCase();
      const metricStr = (a.metric || '').toLowerCase();
      const recStr = (a.recommended_action || '').toLowerCase();
      const valStr = (a.current_value || '').toLowerCase();
      const wardNoStr = String(a.ward_no || '');
      return wardStr.includes(q) || typeStr.includes(q) || metricStr.includes(q) || wardNoStr.includes(q) || recStr.includes(q) || valStr.includes(q);
    }
    return true;
  });

  const totalPages = Math.ceil(filteredAlerts.length / cardsPerPage);
  const startIndex = (currentPage - 1) * cardsPerPage;
  const paginatedAlerts = filteredAlerts.slice(startIndex, startIndex + cardsPerPage);

  return (
    <div className="space-y-4 max-w-full">
      {/* 1. Page Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
        <div>
          <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 tracking-tight leading-tight flex items-center gap-2">
            <CivicAlertsNavIcon size={24} className="text-red-600 flex-shrink-0" />
            <span>Civic Alerts &amp; Risk Registry</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Real-time physical infrastructure stress alerts, deficit logs, and critical operational thresholds
          </p>
        </div>

        {/* Severity Filter Tabs */}
        <div className="flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-lg p-1 text-xs text-slate-600 flex-wrap">
          <button
            onClick={() => setFilter('ALL')}
            className={`px-3 py-1 rounded-md font-bold transition-all cursor-pointer ${
              filter === 'ALL' ? 'bg-white text-slate-900 shadow-xs' : 'hover:text-slate-900'
            }`}
          >
            All ({alerts.length})
          </button>
          <button
            onClick={() => setFilter('CRITICAL')}
            className={`px-3 py-1 rounded-md font-bold transition-all cursor-pointer ${
              filter === 'CRITICAL' ? 'bg-red-50 text-red-700 border border-red-200 shadow-xs' : 'hover:text-slate-900'
            }`}
          >
            Critical ({criticalCount})
          </button>
          <button
            onClick={() => setFilter('WARNING')}
            className={`px-3 py-1 rounded-md font-bold transition-all cursor-pointer ${
              filter === 'WARNING' ? 'bg-amber-50 text-amber-700 border border-amber-200 shadow-xs' : 'hover:text-slate-900'
            }`}
          >
            Warnings ({warningCount})
          </button>
        </div>
      </div>

      {/* 2. Headline Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="card-glow rounded-xl p-3.5 sm:p-4 flex items-center justify-between min-w-0 gap-3 bg-white">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider leading-snug break-words">Active Civic Alerts</p>
            <p className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-tight mt-1 break-words">{alerts.length}</p>
            <p className="text-xs text-slate-500 mt-0.5 leading-tight break-words">Monitored civic boundaries</p>
          </div>
          <div className="p-2.5 rounded-lg bg-sky-50 text-sky-600 border border-sky-100 flex-shrink-0">
            <Activity size={18} />
          </div>
        </div>

        <div className="card-glow rounded-xl p-3.5 sm:p-4 flex items-center justify-between min-w-0 gap-3 bg-white">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider leading-snug break-words">Critical Service Deficits</p>
            <p className="text-xl sm:text-2xl font-extrabold text-red-600 leading-tight mt-1 break-words">{criticalCount}</p>
            <p className="text-xs text-slate-500 mt-0.5 leading-tight break-words">Immediate intervention needed</p>
          </div>
          <div className="p-2.5 rounded-lg bg-red-50 text-red-600 border border-red-100 flex-shrink-0">
            <CriticalSeverityIcon size={20} />
          </div>
        </div>

        <div className="card-glow rounded-xl p-3.5 sm:p-4 flex items-center justify-between min-w-0 gap-3 bg-white">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider leading-snug break-words">Operational Monitoring Warnings</p>
            <p className="text-xl sm:text-2xl font-extrabold text-amber-600 leading-tight mt-1 break-words">{warningCount}</p>
            <p className="text-xs text-slate-500 mt-0.5 leading-tight break-words">Elevated risk threshold</p>
          </div>
          <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600 border border-amber-100 flex-shrink-0">
            <ModerateSeverityIcon size={20} />
          </div>
        </div>
      </div>

      {/* 3. Search Bar */}
      <div className="card-glow rounded-xl p-3 flex items-center gap-2.5">
        <Search size={15} className="text-slate-400 flex-shrink-0 ml-1" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filter alerts by Ward Name, Ward No, or Indicator..."
          className="w-full bg-transparent text-xs font-semibold text-slate-900 placeholder-slate-400 outline-none"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="text-xs font-bold text-slate-500 hover:text-slate-800 px-2 py-0.5 rounded cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      {/* 4. Alert Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {loading ? (
          <div className="col-span-full card-glow rounded-xl p-12 text-center text-slate-500 text-xs flex flex-col items-center justify-center gap-2">
            <Activity size={28} className="text-sky-600 animate-spin" />
            <h3 className="text-sm font-bold text-slate-800">Loading Civic Alerts</h3>
            <p className="text-xs text-slate-500 max-w-xs mx-auto">
              Querying municipal threshold telemetry and deficit logs...
            </p>
          </div>
        ) : filteredAlerts.length === 0 ? (
          <div className="col-span-full card-glow rounded-xl p-12 text-center text-slate-500 text-xs flex flex-col items-center justify-center gap-2">
            <HealthySeverityIcon size={36} />
            <h3 className="text-sm font-bold text-slate-900">No Alerts Found</h3>
            <p className="text-xs text-slate-500 max-w-xs mx-auto">
              No alert logs match your selected filter or search criteria.
            </p>
          </div>
        ) : (
          paginatedAlerts.map((a) => {
            const isCritical = a.severity === 'CRITICAL';
            return (
              <div
                key={a.id}
                className={`card-glow rounded-xl p-4 flex flex-col justify-between border-l-4 ${
                  isCritical ? 'border-l-red-500' : 'border-l-amber-500'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-1.5 rounded-lg border flex-shrink-0 ${
                        isCritical ? 'bg-red-50 text-red-700 border-red-100' : 'bg-amber-50 text-amber-700 border-amber-100'
                      }`}>
                        {isCritical ? <CriticalSeverityIcon size={18} /> : <ModerateSeverityIcon size={18} />}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 leading-tight">
                          {a.ward_id ? (a.ward_id.includes(':') ? a.ward_id.split(':')[1].trim() : a.ward_id) : 'All Wards'}
                        </h4>
                        <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                          {a.ward_no || extractWardNoFromId(a.ward_id) ? `Ward ${a.ward_no || extractWardNoFromId(a.ward_id)}` : 'Corporation-Wide'} &nbsp;•&nbsp; {a.type}
                        </p>
                      </div>
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border flex-shrink-0 ${
                      isCritical
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}>
                      {a.severity}
                    </span>
                  </div>

                  {/* Alert Metric Details */}
                  <div className="grid grid-cols-2 gap-2 mt-3 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-200/80">
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase font-bold">Indicator</p>
                      <p className="font-semibold text-slate-800 mt-0.5 text-xs truncate">{a.metric}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase font-bold">Measured Value</p>
                      <p className="font-bold text-red-600 mt-0.5 text-xs">{a.current_value}</p>
                    </div>
                    <div className="col-span-2 pt-1.5 border-t border-slate-200/60 mt-1">
                      <p className="text-[10px] text-slate-500 uppercase font-bold">Operating Threshold</p>
                      <p className="font-semibold text-slate-700 mt-0.5 text-xs">{a.threshold}</p>
                    </div>
                  </div>
                </div>

                {/* Recommended Action */}
                <div className="mt-3 border-l-2 border-sky-600/70 pl-2.5">
                  <span className="text-[10px] uppercase font-bold text-sky-800">Engineering Recommendation:</span>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed font-medium">{a.recommended_action}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200 mt-2">
          <div className="text-xs text-slate-500 font-medium">
            Showing <span className="font-bold text-slate-800">{startIndex + 1}</span>–
            <span className="font-bold text-slate-800">
              {Math.min(startIndex + cardsPerPage, filteredAlerts.length)}
            </span> of <span className="font-bold text-slate-800">{filteredAlerts.length}</span> active warnings
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className={`px-2.5 py-1 rounded-md border text-xs font-bold transition-all cursor-pointer ${
                currentPage === 1
                  ? 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-2xs'
              }`}
            >
              Previous
            </button>

            <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden relative border border-slate-200">
              <div
                className="h-full bg-sky-600 rounded-full transition-all duration-300"
                style={{ width: `${(currentPage / totalPages) * 100}%` }}
              />
            </div>

            <button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className={`px-2.5 py-1 rounded-md border text-xs font-bold transition-all cursor-pointer ${
                currentPage === totalPages
                  ? 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-2xs'
              }`}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
