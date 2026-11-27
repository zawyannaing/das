import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import type { ChatMessage, ComputedOpsMetrics } from '../types/ops';
import { formatCompactMmk, formatMmk } from '../utils/calculations';

interface AnalyticsAndAiSectionProps {
  metrics: ComputedOpsMetrics;
  activeDateLabel: string;
  briefingText: string;
  briefingUpdatedAt: string;
  briefingIsAi: boolean;
  isGeneratingBriefing: boolean;
  briefingError: string | null;
  chatMessages: ChatMessage[];
  isChatLoading: boolean;
  isSendingTelegram?: boolean;
  onRegenerateBriefing: () => void;
  onCopyBriefing: () => void;
  onSendTelegram?: () => void;
  onSendAiQuestion: (question: string) => void;
}

const QUICK_PROMPTS: Array<{ id: string; label: string; prompt: string }> = [
  {
    id: 'profit',
    label: 'Analyze Net Profit',
    prompt:
      'Analyze our True Net Profit, margin, Paid vs Credit split, and explain why Bulk Fuel and Personal Expense are excluded.',
  },
  {
    id: 'leakage',
    label: 'Check Fuel Leakage',
    prompt:
      'Audit our 3-tier fuel telemetry: check Main Tank dispense variance and inspect any FLAGGED vehicles like Dozer 1.',
  },
  {
    id: 'overdue',
    label: 'Overdue Receivables',
    prompt:
      'List all unpaid credit accounts, highlight clients overdue more than 14 days, and suggest priority collection order.',
  },
  {
    id: 'ponds',
    label: 'Pond 1 & 2 Stock',
    prompt:
      'Summarize Pond 1 and Pond 2 stock levels in Kyin and advise when we should switch active selling ponds.',
  },
  {
    id: 'vehicle_pnl',
    label: 'Vehicle P&L (ကားအလိုက် အမြတ်)',
    prompt:
      'Compare Per-Vehicle Profitability (ကားနှင့်စက် တစ်စီးချင်း အရှုံး/အမြတ်) across 1P-7978, 2R-8945, Sand Boat, and Dozer.',
  },
];

export function AnalyticsAndAiSection({
  metrics,
  activeDateLabel,
  briefingText,
  briefingUpdatedAt,
  briefingIsAi,
  isGeneratingBriefing,
  briefingError,
  chatMessages,
  isChatLoading,
  isSendingTelegram = false,
  onRegenerateBriefing,
  onCopyBriefing,
  onSendTelegram,
  onSendAiQuestion,
}: AnalyticsAndAiSectionProps) {
  const [inputValue, setInputValue] = useState('');
  const [copiedBriefing, setCopiedBriefing] = useState(false);
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  const maxChartVal = Math.max(
    1,
    ...metrics.dailyChartSeries.map((d) => Math.max(d.revenue, d.burn)),
  );

  // Donut calculations (circumference of r=38 is 2 * pi * 38 = 238.76)
  const C = 238.76;
  const totalBurn = Math.max(1, metrics.trueBusinessExpense);
  const fuelRatio = metrics.fuelBurnCost / totalBurn;
  const laborRatio = metrics.laborExpense / totalBurn;
  const maintRatio = Math.max(0, 1 - fuelRatio - laborRatio);

  const fuelDash = fuelRatio * C;
  const laborDash = laborRatio * C;
  const maintDash = maintRatio * C;

  const handleSubmitChat = () => {
    const trimmed = inputValue.trim();
    if (!trimmed || isChatLoading) return;
    setInputValue('');
    onSendAiQuestion(trimmed);
  };

  const handleCopy = () => {
    onCopyBriefing();
    setCopiedBriefing(true);
    setTimeout(() => setCopiedBriefing(false), 2000);
  };

  return (
    <section id="ai-briefing" className="grid grid-cols-1 lg:grid-cols-12 gap-6 scroll-mt-20">
      {/* LEFT: FINANCIAL VISUALS (5 COLS) */}
      <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h3 className="font-display font-bold text-slate-900 text-base tracking-tight">
                Revenue vs. True Operating Burn
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                ဝင်ငွေနှင့် တကယ့်လုပ်ငန်းလည်ပတ်စရိတ် နှိုင်းယှဉ်ချက် (7-Day Rolling)
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs shrink-0">
              <span className="inline-flex items-center gap-1.5 text-slate-700">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-900" />
                Revenue
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-300" />
                Burn
              </span>
            </div>
          </div>

          {/* Interactive Tooltip Strip */}
          <div className="h-6 mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600">
            {hoveredDayIdx !== null && metrics.dailyChartSeries[hoveredDayIdx] ? (
              <>
                <span className="font-semibold text-slate-900">
                  {metrics.dailyChartSeries[hoveredDayIdx].date} (
                  {metrics.dailyChartSeries[hoveredDayIdx].label})
                </span>
                <span>
                  Rev{' '}
                  <strong className="text-slate-900">
                    {formatCompactMmk(metrics.dailyChartSeries[hoveredDayIdx].revenue)}
                  </strong>{' '}
                  · Burn{' '}
                  <strong className="text-slate-700">
                    {formatCompactMmk(metrics.dailyChartSeries[hoveredDayIdx].burn)}
                  </strong>
                </span>
              </>
            ) : (
              <span className="text-slate-400">Hover bars to inspect daily MMK revenue &amp; burn</span>
            )}
          </div>

          {/* Reactive SVG Bar Chart */}
          <div className="w-full h-44 mt-1 relative">
            <svg className="w-full h-full" viewBox="0 0 460 160" preserveAspectRatio="none">
              <line stroke="#f1f5f9" strokeDasharray="3" x1="0" x2="460" y1="20" y2="20" />
              <line stroke="#f1f5f9" strokeDasharray="3" x1="0" x2="460" y1="60" y2="60" />
              <line stroke="#f1f5f9" strokeDasharray="3" x1="0" x2="460" y1="100" y2="100" />
              <line stroke="#e2e8f0" x1="0" x2="460" y1="140" y2="140" />

              {metrics.dailyChartSeries.map((day, idx) => {
                const groupX = 18 + idx * 64;
                const revH = Math.max(4, Math.round((day.revenue / maxChartVal) * 124));
                const burnH = Math.max(4, Math.round((day.burn / maxChartVal) * 124));
                const isHovered = hoveredDayIdx === idx;
                return (
                  <g
                    key={day.date}
                    onMouseEnter={() => setHoveredDayIdx(idx)}
                    onMouseLeave={() => setHoveredDayIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={groupX - 4}
                      y={0}
                      width={44}
                      height={145}
                      fill={isHovered ? 'rgba(15, 23, 42, 0.04)' : 'transparent'}
                      rx="4"
                    />
                    <rect
                      x={groupX}
                      y={140 - revH}
                      width={16}
                      height={revH}
                      rx="3"
                      fill={day.isToday || isHovered ? '#0f172a' : '#334155'}
                    />
                    <rect
                      x={groupX + 20}
                      y={140 - burnH}
                      width={16}
                      height={burnH}
                      rx="3"
                      fill={day.isToday || isHovered ? '#94a3b8' : '#cbd5e1'}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="grid grid-cols-7 text-center text-[10px] text-slate-500 font-mono mt-1.5">
            {metrics.dailyChartSeries.map((day) => (
              <span
                key={day.date}
                className={day.isToday ? 'text-slate-900 font-bold' : ''}
              >
                {day.label}
              </span>
            ))}
          </div>

          {/* Reactive Expense Burn Donut */}
          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between gap-5">
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  fill="transparent"
                  r="38"
                  stroke="#f1f5f9"
                  strokeWidth="10"
                />
                <circle
                  cx="50"
                  cy="50"
                  fill="transparent"
                  r="38"
                  stroke="#0f172a"
                  strokeDasharray={`${fuelDash} ${C}`}
                  strokeDashoffset="0"
                  strokeWidth="10"
                />
                <circle
                  cx="50"
                  cy="50"
                  fill="transparent"
                  r="38"
                  stroke="#64748b"
                  strokeDasharray={`${laborDash} ${C}`}
                  strokeDashoffset={-fuelDash}
                  strokeWidth="10"
                />
                <circle
                  cx="50"
                  cy="50"
                  fill="transparent"
                  r="38"
                  stroke="#cbd5e1"
                  strokeDasharray={`${maintDash} ${C}`}
                  strokeDashoffset={-(fuelDash + laborDash)}
                  strokeWidth="10"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[9px] font-mono text-slate-400">BURN</span>
                <span className="text-xs font-bold text-slate-900 font-mono tabular-nums">
                  {formatCompactMmk(metrics.trueBusinessExpense)}
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-2 text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-600">
                  <span className="w-2 h-2 rounded-full bg-slate-900" />
                  Fuel Burned ({Math.round(fuelRatio * 100)}%)
                </span>
                <span className="font-mono font-medium text-slate-900">
                  {formatMmk(metrics.fuelBurnCost)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-600">
                  <span className="w-2 h-2 rounded-full bg-slate-500" />
                  Pumping Labor ({Math.round(laborRatio * 100)}%)
                </span>
                <span className="font-mono font-medium text-slate-900">
                  {formatMmk(metrics.laborExpense)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-600">
                  <span className="w-2 h-2 rounded-full bg-slate-300" />
                  Site Maint &amp; Ops ({Math.round(maintRatio * 100)}%)
                </span>
                <span className="font-mono font-medium text-slate-900">
                  {formatMmk(metrics.siteMaintExpense + metrics.otherOpExpense)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <p className="mt-5 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
          Bulk fuel tank refills are tracked as inventory capital and never distort daily operating
          burn.
        </p>
      </div>

      {/* RIGHT: DYNAMIC TELEGRAM PA BRIEFING & LIVE GEMINI ASSISTANT (7 COLS) */}
      <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 flex flex-col justify-between overflow-hidden">
        {/* Top Half: Dynamic Evening Telegram PA Briefing */}
        <div className="p-6 border-b border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700 shrink-0">
                <Send className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display font-bold text-slate-900 text-sm">
                  Evening Telegram PA Briefing
                </h3>
                <p className="text-[11px] text-slate-500">
                  {activeDateLabel} · {briefingIsAi ? 'Gemini AI Generated' : 'Live Auto-Sync'} ·{' '}
                  {briefingUpdatedAt}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRegenerateBriefing}
                disabled={isGeneratingBriefing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isGeneratingBriefing ? 'animate-spin' : ''}`}
                />
                <span>{isGeneratingBriefing ? 'Drafting...' : 'Generate with AI'}</span>
              </button>
              {onSendTelegram && (
                <button
                  type="button"
                  onClick={onSendTelegram}
                  disabled={isSendingTelegram}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSendingTelegram ? 'Sending...' : 'Send Telegram'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedBriefing ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {briefingError && (
            <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{briefingError}</span>
            </div>
          )}

          {isGeneratingBriefing ? (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2 animate-pulse">
              <div className="h-3 bg-slate-200 rounded w-3/4" />
              <div className="h-3 bg-slate-200 rounded w-full" />
              <div className="h-3 bg-slate-200 rounded w-5/6" />
              <div className="h-3 bg-slate-200 rounded w-2/3" />
            </div>
          ) : (
            <pre className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap font-sans leading-relaxed max-h-48 overflow-y-auto">
              {briefingText}
            </pre>
          )}
        </div>

        {/* Bottom Half: Live Gemini Operations Assistant */}
        <div className="p-6 flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-slate-700" />
                <h4 className="font-display font-semibold text-slate-900 text-sm">
                  Interactive Operations Assistant
                </h4>
              </div>
              <span className="text-[11px] text-slate-500">
                Live Gemini AI · Grounded in current ledger
              </span>
            </div>

            {/* Quick Suggestion Chips (All 5 Working including Vehicle P&L) */}
            <div className="flex flex-wrap gap-1.5 mb-3">
              {QUICK_PROMPTS.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  disabled={isChatLoading}
                  onClick={() => onSendAiQuestion(chip.prompt)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium transition-colors border border-slate-200 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Chat Message Viewport */}
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 h-44 overflow-y-auto space-y-3 text-xs">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={
                    msg.role === 'user' ? 'flex justify-end' : 'flex items-start gap-2.5'
                  }
                >
                  {msg.role !== 'user' && (
                    <div
                      className={`w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0 ${
                        msg.role === 'error'
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-900 text-white'
                      }`}
                    >
                      {msg.role === 'error' ? '!' : 'AI'}
                    </div>
                  )}
                  <div
                    className={`px-3 py-2 rounded-lg leading-relaxed whitespace-pre-wrap max-w-[88%] ${
                      msg.role === 'user'
                        ? 'bg-slate-900 text-white'
                        : msg.role === 'error'
                          ? 'bg-rose-50 border border-rose-200 text-rose-800'
                          : 'bg-white border border-slate-200 text-slate-800'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}

              {isChatLoading && (
                <div className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-md bg-slate-900 text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                    AI
                  </div>
                  <div className="bg-white border border-slate-200 px-3 py-2 rounded-lg text-slate-500">
                    Analyzing live ledger, ponds, and fuel telemetry...
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Input Bar */}
          <div className="mt-3 flex items-center gap-2">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSubmitChat();
              }}
              placeholder="Ask in Burmese or English: e.g. 'Dozer 1 ဆီစားနှုန်း ဘာကြောင့်များနေတာလဲ?'"
              className="flex-1 px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
            />
            <button
              type="button"
              disabled={isChatLoading || !inputValue.trim()}
              onClick={handleSubmitChat}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Ask</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
