import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles, X, RefreshCw, ChevronRight, Download, FileText,
  AlertTriangle, CheckCircle2, XCircle, ShieldAlert, Activity
} from 'lucide-react';
import { CopilotAvatar } from './icons/GeoIcons';
import { api } from '../services/api';
import { ChatMessage, ChatContext, Ward, ActionConfirmation, MetricBadge } from '../types';
import { AIInputWithLoading } from '@/components/ui/ai-input-with-loading';

interface MunicipalChatbotProps {
  currentTab: string;
  selectedWard: string | null;
  selectedYear: number;
  selectedMunicipality: string;
  focusedGap?: any;
  wards: Ward[];
  onNavigate: (tab: string) => void;
  onWardSelect: (wardId: string | null) => void;
  isOpen: boolean;
  onToggle: () => void;
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
}

const getContextualStarters = (tab: string, ward: string | null): string[] => {
  const wardName = ward || 'Ward 7';
  switch (tab) {
    case 'ward-intel':
      return [
        `Analyze ${wardName} demand & deficit`,
        `Show ${wardName} satellite land cover & water trends`,
        "Compare 2017 vs 2025 across all wards",
        "Which wards have the highest water deficit in 2025?"
      ];
    case 'model-intel':
      return [
        "Explain the 6 multi-target ML models",
        "What is the 2-year model retention policy?",
        "What are the R² and sMAPE evaluation metrics?",
        "Compare Random Forest vs XGBoost accuracy"
      ];
    case 'urban-growth':
      return [
        "Show satellite built-up area vs green cover changes",
        "Which wards show the fastest urban sprawl?",
        `How does ${wardName} NDVI correlate with water demand?`,
        "Show historical land cover data from 2017 to 2025"
      ];
    case 'utility-balance':
      return [
        "Simulate +15% population growth scenario",
        "Which wards exceed 80% sewer network capacity?",
        "Show water demand vs supply balance",
        "What are the priority pipeline replacement recommendations?"
      ];
    default:
      return [
        "Which wards have the highest water deficit in 2025?",
        "Explain the 6 ML models and active 2-year version",
        "Analyze Ward 7 satellite land cover & water trends",
        "Summarize the latest municipal executive report"
      ];
  }
};

export const MunicipalChatbot: React.FC<MunicipalChatbotProps> = ({
  currentTab,
  selectedWard,
  selectedYear,
  selectedMunicipality,
  focusedGap,
  wards,
  onNavigate,
  onWardSelect,
  isOpen,
  onToggle,
  initialPrompt,
  onClearInitialPrompt
}) => {
  const initialPills = getContextualStarters(currentTab, selectedWard);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: `Hello! I'm **CivicAI**, your MTMC Smart Civic Utilities Assistant.\n\nI can analyze **64 administrative wards**, compare historical years (**2017–2025/2026**), inspect our **6 multi-target ML models**, check **Sentinel-2 land cover**, evaluate **utility deficits**, and assist with authorized municipal simulations.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      suggested_actions: initialPills
    }
  ]);
  const [loading, setLoading] = useState<boolean>(false);
  const [sessionId, setSessionId] = useState<string>('');
  const [inputPrefill, setInputPrefill] = useState<string>('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Process pre-filled initial prompt from [Ask CivicAI] buttons
  useEffect(() => {
    if (initialPrompt && isOpen) {
      handleSendMessage(initialPrompt);
      if (onClearInitialPrompt) {
        onClearInitialPrompt();
      }
    }
  }, [initialPrompt, isOpen]);

  // Auto-scroll chat message list
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSendMessage = async (promptText: string, confirmedAction?: ActionConfirmation) => {
    const textToSend = promptText.trim();
    if (!textToSend || loading) return;

    setInputPrefill('');

    const userMsg: ChatMessage = {
      role: 'user',
      content: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    const contextPayload: ChatContext = {
      current_tab: currentTab,
      selected_ward: selectedWard,
      selected_year: selectedYear,
      selected_municipality: selectedMunicipality,
      focused_gap: focusedGap
    };

    try {
      const res = await api.sendChatMessage({
        message: textToSend,
        session_id: sessionId || undefined,
        history: messages.slice(-6),
        context: contextPayload,
        confirmed_action: confirmedAction
      });

      if (res && res.message) {
        if (res.session_id) setSessionId(res.session_id);
        setMessages(prev => [...prev, res.message]);
      } else {
        throw new Error('Invalid response structure');
      }
    } catch (err: any) {
      console.error('CivicAI error:', err);
      const fallbackMsg: ChatMessage = {
        role: 'assistant',
        content: "I encountered an issue retrieving data for that specific request. Please verify the ward and year (available: 2017–2025/2026) or try one of the suggested municipal queries below.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggested_actions: getContextualStarters(currentTab, selectedWard)
      };
      setMessages(prev => [...prev, fallbackMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmAction = async (action: ActionConfirmation) => {
    await handleSendMessage(
      `Confirm execution of ${action.title}`,
      { ...action, confirmed: true }
    );
  };

  const handleCancelAction = (actionTitle: string) => {
    const cancelMsg: ChatMessage = {
      role: 'assistant',
      content: `Action **${actionTitle}** was cancelled. No changes were made to platform state.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      suggested_actions: getContextualStarters(currentTab, selectedWard)
    };
    setMessages(prev => [...prev, cancelMsg]);
  };

  const handleClearHistory = () => {
    setSessionId('');
    setInputPrefill('');
    setMessages([
      {
        role: 'assistant',
        content: `Hello! I'm **CivicAI**, your MTMC Smart Civic Utilities Assistant.\n\nI can analyze **64 administrative wards**, compare historical years (**2017–2025/2026**), inspect our **6 multi-target ML models**, check **Sentinel-2 land cover**, evaluate **utility deficits**, and assist with authorized municipal simulations.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggested_actions: getContextualStarters(currentTab, selectedWard)
      }
    ]);
  };

  const handleSuggestedActionClick = (actionText: string) => {
    setInputPrefill(actionText);
  };

  const handleExportTranscript = () => {
    if (messages.length <= 1) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    const transcriptHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>CivicAI Conversation Transcript - ${new Date().toLocaleDateString()}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; padding: 24px; color: #1e293b; max-width: 800px; margin: 0 auto; line-height: 1.5; }
            h1 { font-size: 18px; border-bottom: 2px solid #0284c7; padding-bottom: 8px; color: #0f172a; margin-bottom: 4px; }
            .meta { font-size: 11px; color: #64748b; margin-bottom: 20px; }
            .turn { margin-bottom: 16px; padding: 14px; border-radius: 8px; font-size: 12.5px; }
            .user { background: #f0f9ff; border-left: 4px solid #0284c7; }
            .assistant { background: #f8fafc; border-left: 4px solid #64748b; border: 1px solid #e2e8f0; }
            .role { font-weight: bold; font-size: 11px; text-transform: uppercase; margin-bottom: 6px; }
            .time { font-size: 10px; color: #94a3b8; margin-left: 8px; font-weight: normal; }
            .content { white-space: pre-wrap; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; margin-bottom: 10px; font-size: 11.5px; }
            th, td { border: 1px solid #cbd5e1; padding: 6px 10px; text-align: left; }
            th { background: #f1f5f9; font-weight: bold; }
          </style>
        </head>
        <body>
          <h1>MTMC GeoUtilityAI — CivicAI Session Transcript</h1>
          <div class="meta">Generated: ${new Date().toLocaleString()} | Session ID: ${sessionId || 'Local Session'} | Route: ${currentTab}</div>
          ${messages.map(m => `
            <div class="turn ${m.role}">
              <div class="role">${m.role === 'user' ? '👤 Municipal Officer' : '🤖 CivicAI Assistant'}<span class="time">${m.timestamp || ''}</span></div>
              <div class="content">${m.content}</div>
            </div>
          `).join('')}
        </body>
      </html>
    `;
    printWindow.document.write(transcriptHtml);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  const handleNavClick = (tab: string, wardId?: string) => {
    if (wardId) {
      onWardSelect(wardId);
    }
    onNavigate(tab);
  };

  // Format message content with clean markdown table support, headings, bold text, bullets
  const renderMessageContent = (content: string) => {
    const lines = content.split('\n');
    let inTable = false;
    let tableRows: string[][] = [];
    const elements: React.ReactNode[] = [];

    const flushTable = (keySuffix: string | number) => {
      if (tableRows.length === 0) return;
      const headerRow = tableRows[0];
      const dataRows = tableRows.filter((r, i) => i !== 0 && !r.every(c => c.startsWith(':---') || c.startsWith('---') || c.startsWith(':-')));

      elements.push(
        <div key={`table-${keySuffix}`} className="my-2.5 overflow-x-auto max-w-full rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-xs text-slate-800 border-collapse min-w-[280px]">
            <thead className="bg-slate-100/90 text-[11px] uppercase tracking-wider text-slate-900 font-bold border-b border-slate-200">
              <tr>
                {headerRow.map((h, i) => (
                  <th key={i} className="px-3 py-2 whitespace-nowrap">{h.replace(/\*\*/g, '')}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-sans text-[11.5px]">
              {dataRows.map((row, rIdx) => (
                <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70 hover:bg-sky-50/40'}>
                  {row.map((cell, cIdx) => {
                    const isBold = cell.includes('**');
                    const isRed = cell.includes('🔴') || cell.includes('CRITICAL');
                    const isGreen = cell.includes('🟢');
                    const isYellow = cell.includes('🟡') || cell.includes('WARNING');
                    return (
                      <td key={cIdx} className={`px-3 py-1.5 ${isBold ? 'font-bold text-slate-900' : ''} ${isRed ? 'text-red-700 font-bold' : ''} ${isGreen ? 'text-emerald-700 font-bold' : ''} ${isYellow ? 'text-amber-700 font-bold' : ''}`}>
                        {cell.replace(/\*\*/g, '')}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      tableRows = [];
    };

    lines.forEach((line, idx) => {
      const trimmed = line.trim();

      // Table formatting check
      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        inTable = true;
        const cells = trimmed.split('|').slice(1, -1).map(c => c.trim());
        tableRows.push(cells);
        return;
      } else if (inTable) {
        inTable = false;
        flushTable(idx);
      }

      // Heading 3 formatting
      if (trimmed.startsWith('### ')) {
        elements.push(
          <h3 key={idx} className="text-xs font-bold text-sky-900 mt-2.5 mb-1.5 flex items-center gap-1.5 border-b border-slate-100 pb-1 uppercase tracking-wider">
            {trimmed.replace('### ', '')}
          </h3>
        );
        return;
      }

      // Bullet points
      if (trimmed.startsWith('• ') || trimmed.startsWith('* ') || trimmed.startsWith('- ')) {
        const text = trimmed.substring(2);
        elements.push(
          <div key={idx} className="flex items-start gap-2 my-1 text-slate-700 text-xs pl-1">
            <span className="text-sky-600 font-bold mt-0.5 text-xs">•</span>
            <span className="leading-relaxed">{parseInlineBold(text)}</span>
          </div>
        );
        return;
      }

      // Numbered lists
      const numberedMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
      if (numberedMatch) {
        elements.push(
          <div key={idx} className="flex items-start gap-2 my-1 text-slate-700 text-xs pl-1">
            <span className="font-bold text-sky-700 text-[11px] min-w-[14px]">{numberedMatch[1]}.</span>
            <span className="leading-relaxed">{parseInlineBold(numberedMatch[2])}</span>
          </div>
        );
        return;
      }

      if (trimmed.length > 0) {
        elements.push(
          <p key={idx} className="my-1.5 text-xs text-slate-700 leading-relaxed">
            {parseInlineBold(trimmed)}
          </p>
        );
      }
    });

    if (inTable && tableRows.length > 0) {
      flushTable('trailing');
    }

    return elements;
  };

  const parseInlineBold = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i} className="font-bold text-slate-900">{part.slice(2, -2)}</strong>;
      }
      return part;
    });
  };

  return (
    <>
      {/* Floating Trigger Button with Custom CivicAI Logo */}
      {!isOpen && (
        <button
          onClick={onToggle}
          className="fixed bottom-5 right-5 z-[9999] flex items-center gap-2.5 bg-slate-900 hover:bg-slate-800 text-white px-4 py-3 rounded-full shadow-2xl transition-all duration-300 transform hover:scale-105 border border-slate-700 group cursor-pointer"
          title="Open CivicAI"
          aria-label="Open CivicAI assistant"
        >
          <div className="relative flex items-center justify-center">
            <CopilotAvatar
              size={26}
              className="group-hover:rotate-6 transition-transform duration-300"
            />
            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
          </div>
          <span className="text-xs font-extrabold tracking-wide text-white">CivicAI</span>
        </button>
      )}

      {/* Upgraded CivicAI Chat Window Drawer */}
      {isOpen && (
        <div className="fixed bottom-4 right-4 z-[9999] w-full sm:w-[450px] max-w-[calc(100vw-24px)] h-[620px] max-h-[calc(100vh-28px)] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden transition-all duration-300 font-sans">

          {/* Executive Header with Custom CivicAI Logo & Actions */}
          <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center justify-between text-white flex-shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center flex-shrink-0 shadow-xs">
                <CopilotAvatar size={32} />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-white tracking-wide flex items-center gap-1.5">
                  <span>CivicAI Assistant</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[9.5px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Live
                  </span>
                </h3>
                <p className="text-[10px] text-slate-300 font-medium leading-none mt-0.5">
                  MTMC Utilities &middot; {selectedWard || 'All 64 Wards'} &middot; {selectedYear}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {messages.length > 1 && (
                <button
                  onClick={handleExportTranscript}
                  className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                  title="Export / Print transcript"
                >
                  <Download size={14} />
                </button>
              )}
              <button
                onClick={handleClearHistory}
                className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                title="Clear conversation"
              >
                <RefreshCw size={14} />
              </button>
              <button
                onClick={onToggle}
                className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                title="Close window"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 font-sans text-xs bg-slate-50/60">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-4 py-3 ${msg.role === 'user'
                      ? 'bg-sky-600 text-white shadow-sm rounded-br-none font-medium'
                      : 'bg-white border border-slate-200 text-slate-800 shadow-card rounded-bl-none'
                    }`}
                >
                  {/* Text Content */}
                  <div>{renderMessageContent(msg.content)}</div>

                  {/* Visual Metric Badges */}
                  {msg.metric_badges && msg.metric_badges.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-slate-100 grid grid-cols-2 gap-2">
                      {msg.metric_badges.map((badge, bIdx) => {
                        let badgeStyle = "bg-slate-50 text-slate-800 border-slate-200";
                        let dotColor = "bg-slate-400";
                        if (badge.status === 'positive') {
                          badgeStyle = "bg-emerald-50 text-emerald-900 border-emerald-200";
                          dotColor = "bg-emerald-500";
                        } else if (badge.status === 'warning') {
                          badgeStyle = "bg-amber-50 text-amber-900 border-amber-200";
                          dotColor = "bg-amber-500";
                        } else if (badge.status === 'danger') {
                          badgeStyle = "bg-rose-50 text-rose-900 border-rose-200";
                          dotColor = "bg-rose-500";
                        } else if (badge.status === 'neutral') {
                          badgeStyle = "bg-sky-50 text-sky-900 border-sky-200";
                          dotColor = "bg-sky-500";
                        }

                        return (
                          <div
                            key={bIdx}
                            className={`flex flex-col px-2.5 py-1.5 rounded-xl border text-xs shadow-2xs ${badgeStyle}`}
                          >
                            <div className="flex items-center gap-1.5 text-[10px] font-semibold opacity-75">
                              <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                              <span className="truncate">{badge.label}</span>
                            </div>
                            <span className="font-bold text-xs mt-0.5 tracking-tight">{badge.value}</span>
                            {badge.subtext && (
                              <span className="text-[9.5px] opacity-75 mt-0.5 leading-none truncate">{badge.subtext}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Action Confirmation Card (Two-Step Confirmation) */}
                  {msg.action_confirmation && (
                    <div className="mt-3 p-3 rounded-xl border border-amber-200 bg-amber-50/80 text-slate-800 shadow-xs">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-xs font-bold text-amber-950">{msg.action_confirmation.title}</h4>
                            {msg.action_confirmation.requires_admin && (
                              <span className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-amber-200/80 text-amber-900">
                                <ShieldAlert size={10} /> Admin Required
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-700 mt-1 leading-relaxed">
                            {msg.action_confirmation.description}
                          </p>

                          <div className="mt-3 flex items-center gap-2">
                            <button
                              onClick={() => handleConfirmAction(msg.action_confirmation!)}
                              disabled={loading}
                              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs px-3 py-1.5 rounded-lg shadow-2xs transition-all cursor-pointer active:scale-98"
                            >
                              <CheckCircle2 size={13} />
                              <span>Confirm & Execute</span>
                            </button>
                            <button
                              onClick={() => handleCancelAction(msg.action_confirmation!.title)}
                              disabled={loading}
                              className="flex items-center gap-1 bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-700 border border-slate-300 font-semibold text-xs px-3 py-1.5 rounded-lg shadow-2xs transition-all cursor-pointer"
                            >
                              <XCircle size={13} />
                              <span>Cancel</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Nav Target Action Button */}
                  {msg.nav_target && (
                    <div className="mt-3 pt-2 border-t border-slate-100">
                      <button
                        onClick={() => handleNavClick(msg.nav_target!.tab, msg.nav_target!.ward_id)}
                        className="inline-flex items-center gap-2 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all group cursor-pointer shadow-2xs"
                      >
                        <span>{msg.nav_target.label || `Open ${msg.nav_target.tab}`}</span>
                        <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                      </button>
                    </div>
                  )}

                  {/* Source citations */}
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap gap-1 items-center">
                      <span className="text-[9.5px] font-bold text-slate-400 uppercase tracking-wider mr-1">Sources:</span>
                      {msg.sources.map((src, sIdx) => (
                        <span
                          key={sIdx}
                          className="inline-flex items-center px-1.5 py-0.5 rounded text-[9.5px] font-medium bg-slate-100 text-slate-600 border border-slate-200"
                          title={src.detail || src.module}
                        >
                          {src.title}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <span className="text-[10px] text-slate-400 mt-1 px-1 font-mono">
                  {msg.timestamp}
                </span>

                {/* Suggested Action Pills */}
                {msg.suggested_actions && (
                  <div className="mt-2 flex flex-wrap gap-1.5 max-w-[92%]">
                    {msg.suggested_actions.map((act, aIdx) => (
                      <button
                        key={aIdx}
                        onClick={() => handleSuggestedActionClick(act)}
                        className="text-[11px] text-sky-700 bg-white hover:bg-sky-50 border border-sky-200 hover:border-sky-300 font-semibold px-3 py-1 rounded-full shadow-2xs transition-all text-left cursor-pointer active:scale-98"
                        title="Click to place in input field"
                      >
                        {act}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {/* Thinking Indicator */}
            {loading && (
              <div className="flex items-center gap-2.5 text-slate-600 bg-white border border-slate-200 shadow-xs px-3.5 py-2 rounded-2xl w-fit">
                <CopilotAvatar size={18} className="animate-spin" />
                <span className="text-xs font-semibold text-slate-700">CivicAI is analyzing municipal telemetry...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Footer */}
          <div className="bg-white border-t border-slate-200 px-3 py-2 flex-shrink-0">
            <AIInputWithLoading
              placeholder="Ask CivicAI anything..."
              onSubmit={async (val) => {
                await handleSendMessage(val);
              }}
              externalValue={inputPrefill}
              minHeight={42}
              maxHeight={140}
            />
          </div>

        </div>
      )}
    </>
  );
};
