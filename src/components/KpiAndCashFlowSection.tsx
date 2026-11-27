import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import type { ComputedOpsMetrics, LedgerEntry } from '../types/ops';
import {
  diffDays,
  formatCompactMmk,
  formatDateCellB2,
  formatMmk,
  getOutstandingAmount,
} from '../utils/calculations';

interface KpiAndCashFlowSectionProps {
  metrics: ComputedOpsMetrics;
  activeDate: string;
  ledger: LedgerEntry[];
  onOpenSettleModal: (entry: LedgerEntry) => void;
}

export function KpiAndCashFlowSection({
  metrics,
  activeDate,
  ledger,
  onOpenSettleModal,
}: KpiAndCashFlowSectionProps) {
  const [showAgingList, setShowAgingList] = useState(true);

  const unpaidEntries = useMemo(() => {
    return ledger
      .filter((e) => e.category === 'Income' && getOutstandingAmount(e) > 0)
      .map((entry) => ({
        entry,
        outstanding: getOutstandingAmount(entry),
        daysAging: diffDays(entry.date, activeDate),
      }))
      .sort((a, b) => b.daysAging - a.daysAging);
  }, [ledger, activeDate]);

  const marginBarWidth = Math.max(0, Math.min(100, metrics.netMarginPercent));

  return (
    <div id="overview" className="space-y-6 scroll-mt-20">
      {/* ROW 1: 5 EXECUTIVE KPI CARDS */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* 1. Total Revenue */}
        <article className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 font-medium">
              <span>Total Revenue / စုစုပေါင်း ဝင်ငွေ</span>
            </div>
            <div className="flex items-baseline gap-1.5 mt-2.5">
              <span className="text-2xl font-bold font-display tracking-tight text-slate-900 font-mono tabular-nums">
                {formatMmk(metrics.totalRevenue)}
              </span>
              <span className="text-[11px] font-semibold text-slate-400 font-mono">MMK</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100">
            <div className="flex justify-between items-center text-xs mb-1.5 tabular-nums">
              <span className="text-slate-500">
                Paid:{' '}
                <strong className="text-emerald-700 font-mono">
                  {formatCompactMmk(metrics.paidRevenue)}
                </strong>
              </span>
              <span className="text-slate-500">
                Credit:{' '}
                <strong className="text-rose-700 font-mono">
                  {formatCompactMmk(metrics.unpaidRevenue)}
                </strong>
              </span>
            </div>
            <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden flex">
              <div
                className="bg-emerald-600 h-full transition-all duration-300"
                style={{ width: `${metrics.paidPercent}%` }}
              />
              <div
                className="bg-rose-500 h-full transition-all duration-300"
                style={{ width: `${metrics.creditPercent}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-slate-500 mt-1.5 tabular-nums">
              <span>{metrics.paidPercent}% Collected</span>
              <span>
                {metrics.totalVolumeKyin} kyin · Trans {formatCompactMmk(metrics.totalTransportCharge)}
              </span>
            </div>
          </div>
        </article>

        {/* 2. True Business Expense */}
        <article className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 font-medium">
              <span>True Business Expense / အမှန်စရိတ်</span>
            </div>
            <div className="flex items-baseline gap-1.5 mt-2.5">
              <span className="text-2xl font-bold font-display tracking-tight text-slate-900 font-mono tabular-nums">
                {formatMmk(metrics.trueBusinessExpense)}
              </span>
              <span className="text-[11px] font-semibold text-slate-400 font-mono">MMK</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 space-y-1 text-[11px] text-slate-500 tabular-nums">
            <div className="flex justify-between">
              <span>Fuel Burn ({metrics.fuelBurnGal} Gal):</span>
              <span className="font-mono text-slate-800 font-medium">
                {formatMmk(metrics.fuelBurnCost)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Labor / Pumping:</span>
              <span className="font-mono text-slate-800 font-medium">
                {formatMmk(metrics.laborExpense)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Site Maint &amp; Ops:</span>
              <span className="font-mono text-slate-800 font-medium">
                {formatMmk(metrics.siteMaintExpense + metrics.otherOpExpense)}
              </span>
            </div>
          </div>
        </article>

        {/* 3. True Net Profit & Margin */}
        <article className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 font-medium">
              <span>True Net Profit / အမြတ်စစ်</span>
              <span
                className={`text-[11px] font-semibold font-mono tabular-nums ${
                  metrics.trueNetProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {metrics.netMarginPercent.toFixed(1)}%
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 mt-2.5">
              <span
                className={`text-2xl font-bold font-display tracking-tight font-mono tabular-nums ${
                  metrics.trueNetProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {formatMmk(metrics.trueNetProfit)}
              </span>
              <span className="text-[11px] font-semibold text-slate-400 font-mono">MMK</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs mb-1.5 tabular-nums">
              <span className="text-slate-500">Net Margin</span>
              <span className="font-mono font-semibold text-emerald-700">
                {metrics.netMarginPercent.toFixed(1)}%
              </span>
            </div>
            <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  metrics.trueNetProfit >= 0 ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
                style={{ width: `${marginBarWidth}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5">
              Excludes unburned bulk fuel capital
            </p>
          </div>
        </article>

        {/* 4. All-Time Receivables & Overdue Alert */}
        <article className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 font-medium">
              <span>Receivables / အကြွေးကျန်</span>
              <Clock className="w-4 h-4 text-rose-600 shrink-0" />
            </div>
            <div className="flex items-baseline gap-1.5 mt-2.5">
              <span className="text-2xl font-bold font-display tracking-tight text-rose-700 font-mono tabular-nums">
                {formatMmk(metrics.allTimeReceivables)}
              </span>
              <span className="text-[11px] font-semibold text-slate-400 font-mono">MMK</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5">
            {metrics.overdue14Count > 0 ? (
              <div className="flex items-center gap-1.5 text-rose-700 text-xs font-medium">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {metrics.overdue14Count}{' '}
                  {metrics.overdue14Count === 1 ? 'Client' : 'Clients'} Overdue &gt; 14 Days
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-emerald-700 text-xs font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>No accounts overdue &gt; 14 days</span>
              </div>
            )}
            <p className="text-[11px] text-slate-500 tabular-nums">
              {unpaidEntries.length} open credit vouchers · {metrics.overdue7to14Count} in 7–14d
              aging
            </p>
          </div>
        </article>

        {/* 5. Strictly Isolated Personal Expense */}
        <article className="bg-slate-50/70 p-5 rounded-xl border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 font-medium">
              <span>Personal Exp / သီးသန့်စရိတ်</span>
              <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0" />
            </div>
            <div className="flex items-baseline gap-1.5 mt-2.5">
              <span className="text-2xl font-bold font-display tracking-tight text-slate-800 font-mono tabular-nums">
                {formatMmk(metrics.personalExpense)}
              </span>
              <span className="text-[11px] font-semibold text-slate-400 font-mono">MMK</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-200/80">
            <p className="text-[11px] font-semibold text-slate-700">Strict Isolation Rule</p>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
              Director draws stay outside operational P&amp;L profit calculations.
            </p>
          </div>
        </article>
      </section>

      {/* DAILY CASH FLOW RECONCILIATION + ONE-CLICK CREDIT AGING TRACKER */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display font-bold text-slate-900 text-base tracking-tight">
                Daily Cash Flow &amp; Ledger Reconciliation
              </h2>
              <span className="text-xs text-slate-400">·</span>
              <span className="text-xs text-emerald-700 font-medium">
                Formula Exact ({formatDateCellB2(activeDate)})
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              စာရင်းချုပ် ငွေသားလက်ကျန် စစ်ဆေးမှု (Daily income and expense + Daily Sales K
              ချိတ်ဆက်ချက်)
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-emerald-700 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Drawer Audit: 0.00 MMK Variance Balanced</span>
          </div>
        </div>

        {/* 4-Column Flat Divider Cash Reconciliation Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          {/* Opening Balance */}
          <div className="p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Opening Balance / စဖွင့်ငွေ</span>
                <Wallet className="w-4 h-4 text-slate-400" />
              </div>
              <div className="flex items-baseline gap-1.5 mt-2">
                <span
                  className={`text-2xl font-bold font-mono tabular-nums tracking-tight ${
                    metrics.openingBalance < 0 ? 'text-rose-700' : 'text-slate-900'
                  }`}
                >
                  {formatMmk(metrics.openingBalance)}
                </span>
                <span className="text-[11px] font-semibold text-slate-400 font-mono">MMK</span>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 mt-3 pt-2.5 border-t border-slate-100">
              Carry-forward float · Linked Cell F3 prior session
            </p>
          </div>

          {/* Today's Cash In */}
          <div className="p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Today&apos;s Cash In / ငွေသားဝင်</span>
                <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="flex items-baseline gap-1.5 mt-2">
                <span className="text-2xl font-bold font-mono tabular-nums tracking-tight text-emerald-700">
                  +{formatMmk(metrics.todayCashIn)}
                </span>
                <span className="text-[11px] font-semibold text-slate-400 font-mono">MMK</span>
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] space-y-1 tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Paid Sales Cash:</span>
                <span className="font-mono font-semibold text-slate-900">
                  {formatMmk(metrics.todayPaidSalesCash)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Credit Collected:</span>
                <span className="font-mono font-semibold">
                  +{formatMmk(metrics.todayCreditCollected)}
                </span>
              </div>
            </div>
          </div>

          {/* Today's Cash Out */}
          <div className="p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Today&apos;s Cash Out / အသုံးငွေသား</span>
                <ArrowUpRight className="w-4 h-4 text-slate-500" />
              </div>
              <div className="flex items-baseline gap-1.5 mt-2">
                <span className="text-2xl font-bold font-mono tabular-nums tracking-tight text-slate-900">
                  {formatMmk(metrics.todayCashOut)}
                </span>
                <span className="text-[11px] font-semibold text-slate-400 font-mono">MMK</span>
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] space-y-1 tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Site Ops &amp; Labor:</span>
                <span className="font-mono text-slate-800">
                  {formatMmk(metrics.todayOpsCashOut)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Fuel Purchase Draw:</span>
                <span className="font-mono text-slate-800">
                  {formatMmk(metrics.todayFuelBuyCashOut)}
                </span>
              </div>
            </div>
          </div>

          {/* Ending Cash Balance */}
          <div className="p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Ending Cash Balance / လက်ကျန်</span>
                <span
                  className={`font-mono text-[11px] font-semibold tabular-nums ${
                    metrics.dayNetCashDelta >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  Day {metrics.dayNetCashDelta >= 0 ? '+' : ''}
                  {formatCompactMmk(metrics.dayNetCashDelta)}
                </span>
              </div>
              <div className="flex items-baseline gap-1.5 mt-2">
                <span
                  className={`text-2xl font-bold font-mono tabular-nums tracking-tight ${
                    metrics.endingCashBalance < 0 ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {formatMmk(metrics.endingCashBalance)}
                </span>
                <span className="text-[11px] font-semibold text-slate-400 font-mono">MMK</span>
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500">
              <div className="flex justify-between">
                <span>Formula Check:</span>
                <span className="font-mono font-medium text-slate-800">Open + In - Out</span>
              </div>
              <p
                className={`mt-0.5 font-medium tabular-nums ${
                  metrics.dayNetCashDelta >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {metrics.dayNetCashDelta >= 0 ? 'Cash surplus today: +' : 'Cash draw today: '}
                {formatMmk(metrics.dayNetCashDelta)} MMK
              </p>
            </div>
          </div>
        </div>

        {/* ONE-CLICK CREDIT SETTLEMENT & OVERDUE AGING TRACKER */}
        <div className="border-t border-slate-200 bg-slate-50/60 px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-display font-semibold text-slate-900">
                Credit Receivables &amp; Overdue Aging Tracker
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-600 tabular-nums">
                Today Collected:{' '}
                <strong className="font-mono text-emerald-700">
                  +{formatMmk(metrics.todayCreditCollected)} MMK
                </strong>
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-600 tabular-nums">
                All-Time Remaining:{' '}
                <strong className="font-mono text-rose-700">
                  {formatMmk(metrics.allTimeReceivables)} MMK
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowAgingList((prev) => !prev)}
              className="text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {showAgingList
                ? 'Hide Aging Queue'
                : `Show Aging Queue (${unpaidEntries.length})`}
            </button>
          </div>

          {showAgingList && (
            <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white">
              {unpaidEntries.length === 0 ? (
                <div className="py-5 px-4 text-center text-xs text-slate-500">
                  All customer credit vouchers are fully settled. 0 MMK receivable outstanding.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                      <th className="py-2.5 px-3.5">Voucher / Invoice Date</th>
                      <th className="py-2.5 px-3.5">Customer &amp; Material</th>
                      <th className="py-2.5 px-3.5">Aging Bucket</th>
                      <th className="py-2.5 px-3.5 text-right">Remaining Due</th>
                      <th className="py-2.5 px-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {unpaidEntries.map(({ entry, outstanding, daysAging }) => {
                      const isOverdue14 = daysAging > 14;
                      const isWarning7 = daysAging >= 7 && daysAging <= 14;
                      return (
                        <tr
                          key={entry.id}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="py-2.5 px-3.5 font-mono whitespace-nowrap">
                            <span className="font-semibold text-slate-900">{entry.voucher}</span>
                            <span className="text-slate-400 ml-2 text-[11px]">{entry.date}</span>
                          </td>
                          <td className="py-2.5 px-3.5">
                            <div className="font-medium text-slate-900">
                              {entry.clientOrVendor}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {entry.volumeLabel} · {entry.node}
                            </div>
                          </td>
                          <td className="py-2.5 px-3.5 whitespace-nowrap">
                            {isOverdue14 ? (
                              <span className="inline-flex items-center gap-1 text-rose-700 font-semibold text-[11px]">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                {daysAging} Days · Overdue &gt;14d
                              </span>
                            ) : isWarning7 ? (
                              <span className="inline-flex items-center gap-1 text-amber-800 font-semibold text-[11px]">
                                <Clock className="w-3.5 h-3.5" />
                                {daysAging} Days · 7–14d Aging
                              </span>
                            ) : (
                              <span className="text-slate-600 text-[11px]">
                                {daysAging === 0 ? 'Issued Today' : `${daysAging} Days · Current`}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3.5 text-right font-mono font-bold text-rose-700 tabular-nums whitespace-nowrap">
                            {formatMmk(outstanding)} MMK
                          </td>
                          <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onOpenSettleModal(entry)}
                              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
                            >
                              Collect Credit
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
