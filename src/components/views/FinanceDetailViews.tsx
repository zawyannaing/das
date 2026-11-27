import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileText,
  Plus,
  Search,
  Shield,
  Trash2,
} from 'lucide-react';
import type { ComputedOpsMetrics, LedgerEntry, TimeHorizon } from '../../types/ops';
import {
  diffDays,
  formatDateCellB2,
  formatMmk,
  getOutstandingAmount,
  isDateInHorizon,
  isOperatingCashOutCategory,
} from '../../utils/calculations';

/* ============================================================================
   1. DAILY SALES K DETAIL VIEW (EXACT USER SHEET FORMAT)
============================================================================ */
interface DailySalesDetailViewProps {
  ledger: LedgerEntry[];
  activeDate: string;
  horizon: TimeHorizon;
  metrics: ComputedOpsMetrics;
  isDirector?: boolean;
  onOpenAddSale: () => void;
  onOpenSettleModal: (entry: LedgerEntry) => void;
  onOpenCustomerStatement: (customerName: string) => void;
  onDeleteEntry: (id: string) => void;
  onExportCsv: (rows: LedgerEntry[]) => void;
}

export function DailySalesDetailView({
  ledger,
  activeDate,
  horizon,
  metrics,
  isDirector = true,
  onOpenAddSale,
  onOpenSettleModal,
  onOpenCustomerStatement,
  onDeleteEntry,
  onExportCsv,
}: DailySalesDetailViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Paid' | 'Unpaid'>('all');
  const [destFilter, setDestFilter] = useState<string>('all');
  const [allDates, setAllDates] = useState(false);

  const salesInScope = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ledger.filter((e) => {
      if (e.sheetTarget !== 'Daily Sales K') return false;
      if (!allDates && !isDateInHorizon(e.date, activeDate, horizon)) return false;
      if (statusFilter === 'Paid' && e.status !== 'Paid') return false;
      if (statusFilter === 'Unpaid' && getOutstandingAmount(e) <= 0) return false;
      if (destFilter !== 'all' && (e.destination || 'Other') !== destFilter) return false;
      if (!q) return true;
      return (
        e.clientOrVendor.toLowerCase().includes(q) ||
        (e.vehicleNo ?? '').toLowerCase().includes(q) ||
        (e.destination ?? '').toLowerCase().includes(q) ||
        e.voucher.toLowerCase().includes(q)
      );
    });
  }, [ledger, activeDate, horizon, search, statusFilter, destFilter, allDates]);

  const destinations = useMemo(() => {
    const set = new Set<string>();
    ledger
      .filter((e) => e.sheetTarget === 'Daily Sales K')
      .forEach((e) => set.add(e.destination || 'Other'));
    return Array.from(set);
  }, [ledger]);

  const buyerSummary = useMemo(() => {
    const map = new Map<
      string,
      { buyer: string; trips: number; kyin: number; total: number; paid: number; unpaid: number }
    >();
    salesInScope.forEach((e) => {
      const prev = map.get(e.clientOrVendor) ?? {
        buyer: e.clientOrVendor,
        trips: 0,
        kyin: 0,
        total: 0,
        paid: 0,
        unpaid: 0,
      };
      prev.trips += 1;
      prev.kyin += e.qtyKyin ?? 0;
      prev.total += e.amount;
      prev.paid += e.paidAmount;
      prev.unpaid += getOutstandingAmount(e);
      map.set(e.clientOrVendor, prev);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [salesInScope]);

  const totals = useMemo(() => {
    return salesInScope.reduce(
      (acc, e) => ({
        kyin: acc.kyin + (e.qtyKyin ?? 0),
        material: acc.material + (e.materialAmount ?? Math.max(0, e.amount - (e.transportCharge ?? 0))),
        transport: acc.transport + (e.transportCharge ?? 0),
        total: acc.total + e.amount,
        paid: acc.paid + e.paidAmount,
        unpaid: acc.unpaid + getOutstandingAmount(e),
      }),
      { kyin: 0, material: 0, transport: 0, total: 0, paid: 0, unpaid: 0 },
    );
  }, [salesInScope]);

  return (
    <div className="space-y-6">
      {/* Top 4 Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <span className="text-xs text-slate-500 font-medium">Total Sales ({metrics.horizonLabel})</span>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatMmk(totals.total)} <span className="text-xs font-normal text-slate-400">MMK</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {salesInScope.length} trips · {Number(totals.kyin.toFixed(2))} kyin dispatched
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <span className="text-xs text-slate-500 font-medium">Total Paid (ငွေသားရရှိ)</span>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {formatMmk(totals.paid)} <span className="text-xs font-normal text-slate-400">MMK</span>
          </div>
          <p className="text-[11px] text-emerald-700 mt-1 tabular-nums">
            {totals.total > 0 ? Math.round((totals.paid / totals.total) * 100) : 0}% cash collected
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <span className="text-xs text-slate-500 font-medium">Total Unpaid (အကြွေးကျန်)</span>
          <div className="mt-2 font-mono text-2xl font-bold text-rose-700 tabular-nums">
            {formatMmk(totals.unpaid)} <span className="text-xs font-normal text-slate-400">MMK</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Click Settle on any unpaid row below</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <span className="text-xs text-slate-500 font-medium">Transport Charge (ပို့ဆောင်ခ)</span>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatMmk(totals.transport)} <span className="text-xs font-normal text-slate-400">MMK</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Sand Material: {formatMmk(totals.material)} MMK
          </p>
        </div>
      </section>

      {/* Main Sheet Table */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-slate-900 text-base">
              Daily Sales K · Itemized Dispatch Sheet
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ယာဉ်အမှတ်၊ ဝယ်သူအမည်၊ ပေးပို့မည့်နေရာ၊ ကျင်းအရေအတွက်နှင့် ပို့ဆောင်ခ အသေးစိတ်စာရင်း
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAllDates((p) => !p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                allDates
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {allDates ? 'All Dates' : 'Selected Period'}
            </button>
            <button
              type="button"
              onClick={() => onExportCsv(salesInScope)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={onOpenAddSale}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Sale</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="px-6 py-3 border-b border-slate-200 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'Paid', 'Unpaid'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'all' ? 'All Status' : st}
              </button>
            ))}

            <select
              value={destFilter}
              onChange={(e) => setDestFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-medium"
            >
              <option value="all">All Destinations</option>
              {destinations.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-full sm:w-60">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search buyer, vehicle, MLD..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>
        </div>

        {/* Exact Sheet Columns Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200 whitespace-nowrap">
                <th className="py-3 px-3.5">Date</th>
                <th className="py-3 px-3">ယာဉ်အမှတ်</th>
                <th className="py-3 px-3">ဝယ်သူအမည်</th>
                <th className="py-3 px-3">ပေးပို့နေရာ</th>
                <th className="py-3 px-2.5 text-center">Pond</th>
                <th className="py-3 px-2.5 text-right">ကျင်း</th>
                <th className="py-3 px-2.5 text-right">နှုန်း</th>
                <th className="py-3 px-3 text-right">ပမာဏ</th>
                <th className="py-3 px-3 text-right">ပို့ဆောင်ခ</th>
                <th className="py-3 px-3.5 text-right text-slate-900">Total Amount</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {salesInScope.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-10 text-center text-slate-500">
                    No sales vouchers found for this filter.
                  </td>
                </tr>
              ) : (
                salesInScope.map((row) => {
                  const unpaid = getOutstandingAmount(row);
                  const matAmt =
                    row.materialAmount ?? Math.max(0, row.amount - (row.transportCharge ?? 0));
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3.5 font-mono text-slate-600 whitespace-nowrap">
                        {formatDateCellB2(row.date)}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {row.vehicleNo || '-'}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                        {row.clientOrVendor}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                        {row.destination || '-'}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-mono text-slate-700">
                        {row.node.replace(/[^0-9]/g, '') || '1'}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono text-slate-800">
                        {row.qtyKyin ? Number(row.qtyKyin.toFixed(2)) : '-'}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono text-slate-600">
                        {row.unitRate ? formatMmk(row.unitRate) : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                        {formatMmk(matAmt)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                        {row.transportCharge ? formatMmk(row.transportCharge) : '-'}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono font-bold text-slate-900">
                        {formatMmk(row.amount)}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                            row.status === 'Paid'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : row.status === 'Partial'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-rose-50 text-rose-800 border-rose-200'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {unpaid > 0 && (
                            <button
                              type="button"
                              onClick={() => onOpenSettleModal(row)}
                              className="px-2.5 py-1 rounded-md bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 cursor-pointer"
                            >
                              Collect
                            </button>
                          )}
                          {isDirector && (
                            <button
                              type="button"
                              onClick={() => onDeleteEntry(row.id)}
                              className="p-1 rounded text-slate-400 hover:text-rose-700 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t border-slate-200 font-mono font-bold text-slate-900 tabular-nums">
                <td colSpan={5} className="py-3 px-3.5 font-sans text-slate-700">
                  Sheet Totals ({salesInScope.length} rows)
                </td>
                <td className="py-3 px-2.5 text-right">{Number(totals.kyin.toFixed(2))}</td>
                <td />
                <td className="py-3 px-3 text-right">{formatMmk(totals.material)}</td>
                <td className="py-3 px-3 text-right">{formatMmk(totals.transport)}</td>
                <td className="py-3 px-3.5 text-right">{formatMmk(totals.total)}</td>
                <td colSpan={2} className="py-3 px-3 text-right text-[11px] font-sans">
                  <span className="text-emerald-700">Paid {formatMmk(totals.paid)}</span> ·{' '}
                  <span className="text-rose-700">Unpaid {formatMmk(totals.unpaid)}</span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Buyer Summary Breakdown */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-display font-bold text-slate-900 text-sm">
            Customer Dispatch Summary (ဝယ်သူအလိုက် ခွဲခြမ်းစိတ်ဖြာမှု)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <th className="py-2.5 px-4">Customer (ဝယ်သူ)</th>
                <th className="py-2.5 px-3 text-right">Trips</th>
                <th className="py-2.5 px-3 text-right">Volume (kyin)</th>
                <th className="py-2.5 px-3 text-right">Total Sales</th>
                <th className="py-2.5 px-3 text-right">Paid</th>
                <th className="py-2.5 px-3 text-right">Remaining Credit</th>
                <th className="py-2.5 px-4 text-right">Statement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {buyerSummary.map((b) => (
                <tr key={b.buyer} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-semibold text-slate-900">{b.buyer}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-600">{b.trips}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                    {Number(b.kyin.toFixed(2))}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">
                    {formatMmk(b.total)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-emerald-700">
                    {formatMmk(b.paid)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono font-bold ${
                      b.unpaid > 0 ? 'text-rose-700' : 'text-slate-400'
                    }`}
                  >
                    {formatMmk(b.unpaid)}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenCustomerStatement(b.buyer)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-800 cursor-pointer"
                    >
                      <FileText className="w-3 h-3" />
                      <span>Statement</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* ============================================================================
   2. CASH FLOW & DAILY INCOME/EXPENSE DETAIL VIEW
============================================================================ */
interface CashFlowDetailViewProps {
  ledger: LedgerEntry[];
  activeDate: string;
  horizon: TimeHorizon;
  metrics: ComputedOpsMetrics;
  openingBalance: number;
  isDirector?: boolean;
  onUpdateOpeningBalance: (val: number) => void;
  onOpenAddExpense: () => void;
  onOpenReceiptModal: (entry: LedgerEntry) => void;
  onDeleteEntry: (id: string) => void;
}

export function CashFlowDetailView({
  ledger,
  activeDate,
  horizon,
  metrics,
  openingBalance,
  isDirector = true,
  onUpdateOpeningBalance,
  onOpenAddExpense,
  onOpenReceiptModal,
  onDeleteEntry,
}: CashFlowDetailViewProps) {
  const [editingOB, setEditingOB] = useState(false);
  const [obDraft, setObDraft] = useState(String(openingBalance));
  const [catFilter, setCatFilter] = useState<string>('all');

  const sheetEntries = useMemo(() => {
    return ledger.filter((e) => {
      if (e.sheetTarget !== 'Daily income and expense') return false;
      if (!isDateInHorizon(e.date, activeDate, horizon)) return false;
      if (catFilter !== 'all' && e.category !== catFilter) return false;
      return true;
    });
  }, [ledger, activeDate, horizon, catFilter]);

  const categoryRollup = useMemo(() => {
    const map = new Map<string, number>();
    ledger
      .filter(
        (e) =>
          e.sheetTarget === 'Daily income and expense' &&
          isDateInHorizon(e.date, activeDate, horizon) &&
          e.category !== 'Credit Collection',
      )
      .forEach((e) => {
        map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
      });
    return Array.from(map.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [ledger, activeDate, horizon]);

  const maxCat = Math.max(1, ...categoryRollup.map((c) => c.amount));

  return (
    <div className="space-y-6">
      {/* Editable Cash Drawer Reconciliation Banner */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-slate-900 text-base">
              Daily Cash Drawer Reconciliation ({formatDateCellB2(activeDate)})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Opening Balance + Cash In (Paid Sales + Credit Collection) - Cash Out = Net Cash
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddExpense}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Income / Expense</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Opening Balance (စဖွင့်ငွေ)</span>
              {isDirector && !editingOB && (
                <button
                  type="button"
                  onClick={() => {
                    setObDraft(String(openingBalance));
                    setEditingOB(true);
                  }}
                  className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 font-medium cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Edit</span>
                </button>
              )}
            </div>
            {editingOB ? (
              <div className="mt-2 flex items-center gap-1.5">
                <input
                  type="number"
                  value={obDraft}
                  onChange={(e) => setObDraft(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono text-sm tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => {
                    const n = Number(obDraft);
                    if (Number.isFinite(n)) onUpdateOpeningBalance(n);
                    setEditingOB(false);
                  }}
                  className="p-2 rounded-lg bg-slate-900 text-white cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div
                className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                  metrics.openingBalance < 0 ? 'text-rose-700' : 'text-slate-900'
                }`}
              >
                {formatMmk(metrics.openingBalance)}
              </div>
            )}
            <p className="text-[11px] text-slate-500 mt-1">Balance brought forward</p>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Today&apos;s Cash In (ငွေသားဝင်)</span>
              <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
              +{formatMmk(metrics.todayCashIn)}
            </div>
            <p className="text-[11px] text-slate-600 mt-1 tabular-nums">
              Paid Sales {formatMmk(metrics.todayPaidSalesCash)} + Credit{' '}
              {formatMmk(metrics.todayCreditCollected)}
            </p>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Today&apos;s Cash Out (အသုံးငွေသား)</span>
              <ArrowUpRight className="w-4 h-4 text-slate-500" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatMmk(metrics.todayCashOut)}
            </div>
            <p className="text-[11px] text-slate-600 mt-1 tabular-nums">
              Ops {formatMmk(metrics.todayOpsCashOut)} + Fuel Buy{' '}
              {formatMmk(metrics.todayFuelBuyCashOut)}
            </p>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Net Cash Ending (လက်ကျန်)</span>
              <span
                className={`font-mono font-semibold text-[11px] ${
                  metrics.dayNetCashDelta >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                Day {metrics.dayNetCashDelta >= 0 ? '+' : ''}
                {formatMmk(metrics.dayNetCashDelta)}
              </span>
            </div>
            <div
              className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                metrics.endingCashBalance < 0 ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {formatMmk(metrics.endingCashBalance)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Exact formula: Open + In - Out</p>
          </div>
        </div>
      </section>

      {/* 2-Column Split: Category Breakdown + Itemized Sheet */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div>
            <h3 className="font-display font-bold text-slate-900 text-sm">
              Cash Out by Category
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any category to filter the itemized sheet
            </p>
          </div>

          <div className="space-y-3">
            {categoryRollup.length === 0 ? (
              <p className="text-xs text-slate-500">No cash outflows in this period.</p>
            ) : (
              categoryRollup.map((item) => {
                const isSelected = catFilter === item.category;
                const pct = Math.round((item.amount / maxCat) * 100);
                return (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() =>
                      setCatFilter(isSelected ? 'all' : item.category)
                    }
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-slate-900 bg-slate-50'
                        : 'border-slate-100 hover:border-slate-200'
                    }`}
                  >
                    <div className="flex justify-between text-xs mb-1.5 tabular-nums">
                      <span className="font-semibold text-slate-800">{item.category}</span>
                      <span className="font-mono font-bold text-slate-900">
                        {formatMmk(item.amount)} MMK
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          item.category === 'Personal' ? 'bg-slate-400' : 'bg-slate-900'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-slate-900 text-sm">
                Daily income and expense · Itemized Sheet
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {catFilter === 'all' ? 'All categories' : `Filtered: ${catFilter}`} ·{' '}
                {sheetEntries.length} rows
              </p>
            </div>
            {catFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setCatFilter('all')}
                className="text-xs font-semibold text-slate-700 underline cursor-pointer"
              >
                Clear Filter
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                  <th className="py-2.5 px-3.5">Date</th>
                  <th className="py-2.5 px-3">Type / Category</th>
                  <th className="py-2.5 px-3">Vehicle / Pond</th>
                  <th className="py-2.5 px-3">Description &amp; Note</th>
                  <th className="py-2.5 px-3.5 text-right">Amount (MMK)</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {sheetEntries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No income or expense entries in this period.
                    </td>
                  </tr>
                ) : (
                  sheetEntries.map((row) => {
                    const isCashIn = row.category === 'Credit Collection';
                    const isPersonal = row.category === 'Personal';
                    const isCapital =
                      row.category === 'Fuel Buy' && row.fuelBuyMode === 'tank_purchase';
                    return (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3.5 font-mono text-slate-600 whitespace-nowrap">
                          {formatDateCellB2(row.date)}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">{row.category}</div>
                          <div className="text-[10px] text-slate-400">
                            {isCashIn
                              ? 'Income'
                              : isPersonal
                                ? 'Isolated Personal'
                                : isCapital
                                  ? 'Inventory Capital'
                                  : isOperatingCashOutCategory(row.category)
                                    ? 'Operating Expense'
                                    : 'Direct Fuel'}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                          {row.node}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="text-slate-900 font-medium">{row.description}</div>
                          {row.note && (
                            <div className="text-[11px] text-slate-500">Note: {row.note}</div>
                          )}
                        </td>
                        <td
                          className={`py-2.5 px-3.5 text-right font-mono font-bold whitespace-nowrap ${
                            isCashIn
                              ? 'text-emerald-700'
                              : isPersonal
                                ? 'text-slate-500'
                                : 'text-slate-900'
                          }`}
                        >
                          {isCashIn ? '+' : '-'}
                          {formatMmk(row.amount)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenReceiptModal(row)}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border cursor-pointer ${
                                row.receiptUrl
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : (row.note ?? '').toLowerCase().includes('photo')
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                              }`}
                              title={row.receiptUrl ? 'View receipt photo' : 'Attach receipt photo'}
                            >
                              <Camera className="w-3 h-3" />
                              <span>{row.receiptUrl ? 'Photo ✓' : 'Photo'}</span>
                            </button>
                            {isDirector && (
                              <button
                                type="button"
                                onClick={() => onDeleteEntry(row.id)}
                                className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer"
                                title="Delete entry"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ============================================================================
   3. CREDIT RECEIVABLES & AGING DETAIL VIEW
============================================================================ */
interface ReceivablesDetailViewProps {
  ledger: LedgerEntry[];
  activeDate: string;
  onOpenSettleModal: (entry: LedgerEntry) => void;
  onOpenCustomerStatement: (customerName: string) => void;
}

export function ReceivablesDetailView({
  ledger,
  activeDate,
  onOpenSettleModal,
  onOpenCustomerStatement,
}: ReceivablesDetailViewProps) {
  const [bucketFilter, setBucketFilter] = useState<'all' | 'overdue14' | 'warn7' | 'current'>('all');

  const unpaidList = useMemo(() => {
    return ledger
      .filter((e) => e.category === 'Income' && getOutstandingAmount(e) > 0)
      .map((entry) => ({
        entry,
        outstanding: getOutstandingAmount(entry),
        daysAging: diffDays(entry.date, activeDate),
      }))
      .sort((a, b) => b.daysAging - a.daysAging);
  }, [ledger, activeDate]);

  const bucketTotals = useMemo(() => {
    let overdue14 = 0;
    let warn7 = 0;
    let current = 0;
    unpaidList.forEach((item) => {
      if (item.daysAging > 14) overdue14 += item.outstanding;
      else if (item.daysAging >= 7) warn7 += item.outstanding;
      else current += item.outstanding;
    });
    return { overdue14, warn7, current, total: overdue14 + warn7 + current };
  }, [unpaidList]);

  const filteredList = useMemo(() => {
    return unpaidList.filter((item) => {
      if (bucketFilter === 'overdue14') return item.daysAging > 14;
      if (bucketFilter === 'warn7') return item.daysAging >= 7 && item.daysAging <= 14;
      if (bucketFilter === 'current') return item.daysAging < 7;
      return true;
    });
  }, [unpaidList, bucketFilter]);

  const recentCollections = useMemo(() => {
    return ledger.filter((e) => e.category === 'Credit Collection').slice(0, 10);
  }, [ledger]);

  const customerBalances = useMemo(() => {
    const map = new Map<
      string,
      { name: string; vouchers: number; totalDue: number; maxAging: number }
    >();
    unpaidList.forEach(({ entry, outstanding, daysAging }) => {
      const prev = map.get(entry.clientOrVendor) ?? {
        name: entry.clientOrVendor,
        vouchers: 0,
        totalDue: 0,
        maxAging: 0,
      };
      prev.vouchers += 1;
      prev.totalDue += outstanding;
      prev.maxAging = Math.max(prev.maxAging, daysAging);
      map.set(entry.clientOrVendor, prev);
    });
    return Array.from(map.values()).sort((a, b) => b.totalDue - a.totalDue);
  }, [unpaidList]);

  return (
    <div className="space-y-6">
      {/* Aging Buckets Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setBucketFilter('all')}
          className={`text-left p-5 rounded-xl border transition-colors cursor-pointer ${
            bucketFilter === 'all' ? 'bg-white border-slate-900' : 'bg-white border-slate-200'
          }`}
        >
          <span className="text-xs text-slate-500 font-medium">Total All-Time Receivables</span>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatMmk(bucketTotals.total)}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">{unpaidList.length} open credit vouchers</p>
        </button>

        <button
          type="button"
          onClick={() => setBucketFilter('overdue14')}
          className={`text-left p-5 rounded-xl border transition-colors cursor-pointer ${
            bucketFilter === 'overdue14' ? 'bg-rose-50/40 border-rose-600' : 'bg-white border-slate-200'
          }`}
        >
          <span className="text-xs text-rose-700 font-semibold flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            Overdue &gt; 14 Days
          </span>
          <div className="mt-2 font-mono text-2xl font-bold text-rose-700 tabular-nums">
            {formatMmk(bucketTotals.overdue14)}
          </div>
          <p className="text-[11px] text-rose-700 mt-1">Immediate collection priority</p>
        </button>

        <button
          type="button"
          onClick={() => setBucketFilter('warn7')}
          className={`text-left p-5 rounded-xl border transition-colors cursor-pointer ${
            bucketFilter === 'warn7' ? 'bg-amber-50/40 border-amber-600' : 'bg-white border-slate-200'
          }`}
        >
          <span className="text-xs text-amber-800 font-semibold flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            7 – 14 Days Aging
          </span>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-800 tabular-nums">
            {formatMmk(bucketTotals.warn7)}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Send payment reminder soon</p>
        </button>

        <button
          type="button"
          onClick={() => setBucketFilter('current')}
          className={`text-left p-5 rounded-xl border transition-colors cursor-pointer ${
            bucketFilter === 'current' ? 'bg-emerald-50/30 border-emerald-600' : 'bg-white border-slate-200'
          }`}
        >
          <span className="text-xs text-slate-600 font-medium">Current (&lt; 7 Days)</span>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatMmk(bucketTotals.current)}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Recent dispatches</p>
        </button>
      </section>

      {/* Per-Customer Balance Statement Cards (One-click Viber/Telegram Shareable Statements) */}
      {customerBalances.length > 0 && (
        <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display font-bold text-slate-900 text-sm">
              Customer Credit Statements (ဖောက်သည်တစ်ဦးချင်း အကြွေးရှင်းတမ်းထုတ်ရန်)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Open any customer&apos;s consolidated statement to copy for Viber/Telegram or print PDF
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px bg-slate-200">
            {customerBalances.map((c) => (
              <div
                key={c.name}
                className="bg-white p-4 flex items-center justify-between gap-3 tabular-nums"
              >
                <div>
                  <div className="font-semibold text-slate-900 text-xs">{c.name}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {c.vouchers} voucher(s) · max {c.maxAging}d
                  </div>
                  <div className="font-mono font-bold text-rose-700 text-sm mt-1">
                    {formatMmk(c.totalDue)} MMK
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCustomerStatement(c.name)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 shrink-0 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Statement</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Open Credit Accounts Table */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-slate-900 text-base">
              Open Customer Credit Vouchers (ဖောက်သည်အကြွေးကျန် အသေးစိတ်)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Collecting credit automatically records a Cash Receipt and updates Ending Cash Balance
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <th className="py-3 px-4">Voucher / Date</th>
                <th className="py-3 px-4">Customer &amp; Vehicle</th>
                <th className="py-3 px-3">Volume / Destination</th>
                <th className="py-3 px-3">Aging Status</th>
                <th className="py-3 px-3 text-right">Total Billed</th>
                <th className="py-3 px-3 text-right">Already Paid</th>
                <th className="py-3 px-4 text-right">Remaining Due</th>
                <th className="py-3 px-4 text-right">Settle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto mb-1.5" />
                    No open receivables in this aging bucket.
                  </td>
                </tr>
              ) : (
                filteredList.map(({ entry, outstanding, daysAging }) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      <div className="font-semibold text-slate-900">{entry.voucher}</div>
                      <div className="text-[11px] text-slate-400">{formatDateCellB2(entry.date)}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{entry.clientOrVendor}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {entry.vehicleNo || 'Self-Pickup'}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-mono text-slate-800">{entry.volumeLabel}</div>
                      <div className="text-[11px] text-slate-500">
                        {entry.destination || '-'} · {entry.node}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {daysAging > 14 ? (
                        <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {daysAging} days (Overdue)
                        </span>
                      ) : daysAging >= 7 ? (
                        <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
                          <Clock className="w-3.5 h-3.5" />
                          {daysAging} days
                        </span>
                      ) : (
                        <span className="text-slate-600">
                          {daysAging === 0 ? 'Today' : `${daysAging} days`}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-700">
                      {formatMmk(entry.amount)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-emerald-700">
                      {formatMmk(entry.paidAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-rose-700">
                      {formatMmk(outstanding)} MMK
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenCustomerStatement(entry.clientOrVendor)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-semibold cursor-pointer"
                        >
                          Statement
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenSettleModal(entry)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 cursor-pointer"
                        >
                          Collect Credit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Credit Collection Receipt Log */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-display font-bold text-slate-900 text-sm">
            Recent Credit Collection Receipts (အကြွေးဟောင်း ကောက်ခံရရှိမှု မှတ်တမ်း)
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {recentCollections.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 text-center">No credit collections logged yet.</div>
          ) : (
            recentCollections.map((c) => (
              <div
                key={c.id}
                className="px-6 py-3 flex items-center justify-between gap-4 text-xs"
              >
                <div className="flex items-center gap-3">
                  <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div>
                    <div className="font-semibold text-slate-900">{c.description}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {formatDateCellB2(c.date)} · {c.voucher}
                    </div>
                  </div>
                </div>
                <span className="font-mono font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                  +{formatMmk(c.amount)} MMK
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
