import React, { useState } from 'react';
import { Info, X, Filter, Database, Calculator, HelpCircle, Layers } from 'lucide-react';

export interface GraphInfoDetails {
  description: string;
  dataSource?: string;
  methodology?: string;
  formulas?: string[];
  unitDefinitions?: Record<string, string>;
  interpretation?: string;
}

interface GraphInfoCardProps {
  title: string;
  subtitle?: string;
  infoDetails: GraphInfoDetails;
  unitOptions?: string[];
  selectedUnit?: string;
  onUnitChange?: (unit: string) => void;
  children: React.ReactNode;
  headerAction?: React.ReactNode;
  className?: string;
}

export const GraphInfoCard: React.FC<GraphInfoCardProps> = ({
  title,
  subtitle,
  infoDetails,
  unitOptions = [],
  selectedUnit,
  onUnitChange,
  children,
  headerAction,
  className = ''
}) => {
  const [showModal, setShowModal] = useState(false);

  return (
    <div className={`card-glow rounded-xl bg-white border border-slate-200 shadow-2xs p-4 sm:p-5 flex flex-col relative min-w-0 ${className}`}>
      {/* Header section with Title, Unit Filter Pills & Info Button */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100 min-w-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-800 tracking-tight truncate">{title}</h3>
            <button
              onClick={() => setShowModal(true)}
              className="p-1 rounded-full text-slate-400 hover:text-sky-600 hover:bg-sky-50 transition-colors flex-shrink-0 cursor-pointer"
              title="View full graph details & methodology"
            >
              <Info size={16} />
            </button>
          </div>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5 leading-snug break-words">{subtitle}</p>}
        </div>

        {/* Right side controls: Optional Action */}
        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          {headerAction}
        </div>
      </div>

      {/* Main Chart Content */}
      <div className="flex-1 w-full min-w-0 mt-3">
        {children}
      </div>

      {/* Graph Info Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-5 sm:p-6 text-slate-800 space-y-4">
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-sky-50 text-sky-600">
                  <Info size={16} />
                </div>
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Methodology &amp; Details</span>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Description */}
            <div>
              <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Overview</h5>
              <p className="text-xs text-slate-600 leading-relaxed">{infoDetails.description}</p>
            </div>

            {/* Data Source & Horizon */}
            {infoDetails.dataSource && (
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/80">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1">
                  <Database size={13} className="text-sky-600" />
                  <span>Data Source &amp; Scope</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{infoDetails.dataSource}</p>
              </div>
            )}

            {/* Methodology */}
            {infoDetails.methodology && (
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1">
                  <Layers size={13} className="text-indigo-600" />
                  <span>Analytical Methodology</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{infoDetails.methodology}</p>
              </div>
            )}

            {/* Engineering Formulas */}
            {infoDetails.formulas && infoDetails.formulas.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5">
                  <Calculator size={13} className="text-emerald-600" />
                  <span>Formulas &amp; Normative Standards</span>
                </div>
                <ul className="space-y-1.5">
                  {infoDetails.formulas.map((f, i) => (
                    <li key={i} className="text-xs text-slate-700 bg-slate-100/80 font-mono px-2.5 py-1.5 rounded-lg border border-slate-200/60 leading-normal">
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Units Dictionary */}
            {infoDetails.unitDefinitions && (
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5">
                  <Filter size={13} className="text-teal-600" />
                  <span>Measurement Units</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {Object.entries(infoDetails.unitDefinitions).map(([unit, def]) => (
                    <div key={unit} className="p-2 rounded-lg bg-teal-50/60 border border-teal-100">
                      <span className="font-bold text-teal-800">{unit}:</span>{' '}
                      <span className="text-slate-600">{def}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Interpretation */}
            {infoDetails.interpretation && (
              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1">
                  <HelpCircle size={13} className="text-amber-600" />
                  <span>How to Interpret This Graph</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{infoDetails.interpretation}</p>
              </div>
            )}

            {/* Close button */}
            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >
                Close Info
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
