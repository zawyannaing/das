import { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Download,
  Plus,
  Search,
  Shield,
  Trash2,
} from 'lucide-react';
import type { LedgerEntry, LedgerFilterTab, TimeHorizon } from '../types/ops';
import { formatMmk, getOutstandingAmount, isDateInHorizon } from '../utils/calculations';

interface OperationsLedgerSectionProps {
  ledger: LedgerEntry[];
  activeDate: string;
  horizon: TimeHorizon;
  isDirector?: boolean;
  onOpenAddSale: () => void;
  onOpenSettleModal: (entry: LedgerEntry) => void;
  onOpenReceiptModal: (entry: LedgerEntry) => void;
  onDeleteEntry: (id: string) => void;
  onExportFilteredCsv: (filtered: LedgerEntry[]) => void;
}

const FILTER_TABS: Array<{ id: LedgerFilterTab; label: string }> = [
  { id: 'all', label: 'All (အားလုံး)' },
  { id: 'Income', label: 'Income (ဝင်ငွေ)' },
  { id: 'Expense', label: 'Expense (စရိတ်)' },
  { id: 'Unpaid', label: 'Unpaid Credit (အကြွေး)' },
  { id: 'Pond 1', label: 'Pond 1 (ကန် ၁)' },
  { id: 'Pond 2', label: 'Pond 2 (ကန် ၂)' },
  { id: 'Fuel', label: 'Fuel (ဆီ)' },
  { id: 'Personal', label: 'Personal (သီးသန့်)' },
];

export function OperationsLedgerSection({
  ledger,
  activeDate,
  horizon,
  isDirector = true,
  onOpenAddSale,
  onOpenSettleModal,
  onOpenReceiptModal,
  onDeleteEntry,
  onExportFilteredCsv,
}: OperationsLedgerSectionProps) {
  const [activeTab, setActiveTab] = useState<LedgerFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [scopeAllDates, setScopeAllDates] = useState(false);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ledger.filter((item) => {
      // Unpaid tab defaults to showing all open receivables across dates so none are hidden
      const checkDate =
        scopeAllDates || activeTab === 'Unpaid'
          ? true
          : isDateInHorizon(item.date, activeDate, horizon);
      if (!checkDate) return false;

      const matchTab =
        activeTab === 'all' ||
        (activeTab === 'Income' &&
          (item.category === 'Income' || item.category === 'Credit Collection')) ||
        (activeTab === 'Expense' &&
          (item.category === 'Expense' ||
            item.category === 'Labour' ||
            item.category === 'Maintenance' ||
            item.category === 'Loan Repayment' ||
            item.category === 'Office Use' ||
            item.category === 'Other' ||
            item.category === 'Refund Adjustment')) ||
        (activeTab === 'Unpaid' &&
          item.category === 'Income' &&
          getOutstandingAmount(item) > 0) ||
        (activeTab === 'Pond 1' && item.node === 'Pond 1') ||
        (activeTab === 'Pond 2' && item.node === 'Pond 2') ||
        (activeTab === 'Fuel' &&
          (item.node === 'Fuel' || item.node === 'Main Tank' || item.category === 'Fuel Buy')) ||
        (activeTab === 'Personal' && item.category === 'Personal');

      if (!matchTab) return false;

      if (!q) return true;
      return (
        item.voucher.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.clientOrVendor.toLowerCase().includes(q) ||
        (item.vehicleNo ?? '').toLowerCase().includes(q) ||
        (item.destination ?? '').toLowerCase().includes(q) ||
        item.node.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [ledger, activeDate, horizon, activeTab, searchQuery, scopeAllDates]);

  const totals = useMemo(() => {
    let income = 0;
    let opsExpense = 0;
    let personal = 0;
    filteredEntries.forEach((e) => {
      if (e.category === 'Income' || e.category === 'Credit Collection') {
        income += e.amount;
      } else if (e.category === 'Personal') {
        personal += e.amount;
      } else if (!(e.category === 'Fuel Buy' && e.fuelBuyMode === 'tank_purchase')) {
        opsExpense += e.amount;
      }
    });
    return { income, opsExpense, personal, net: income - opsExpense };
  }, [filteredEntries]);

  return (
    <section
      id="ledger"
      className="bg-white rounded-xl border border-slate-200 overflow-hidden scroll-mt-20"
    >
      {/* Header & Controls */}
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-slate-900 text-base tracking-tight">
            Live Operations Ledger &amp; Audit Log
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            စစ်ဆေးနိုင်သော အသေးစိတ် လုပ်ငန်းနှင့် ဘဏ္ဍာရေး စာရင်းဇယား
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setScopeAllDates((prev) => !prev)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
              scopeAllDates
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {scopeAllDates ? 'Showing All Dates' : 'Filtered by Period'}
          </button>

          <button
            type="button"
            onClick={() => onExportFilteredCsv(filteredEntries)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search voucher, client, node..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:bg-white transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="px-6 py-3 border-b border-slate-200 bg-slate-50/50 flex items-center gap-1.5 overflow-x-auto text-xs font-medium">
        {FILTER_TABS.filter((t) => isDirector || t.id !== 'Personal').map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-slate-900 text-white font-semibold'
                  : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <th className="py-3 px-4">Voucher / Date</th>
              <th className="py-3 px-4">Category &amp; Description</th>
              <th className="py-3 px-3">Node / Sheet</th>
              <th className="py-3 px-3 text-right">Volume</th>
              <th className="py-3 px-4 text-right">Amount (MMK)</th>
              <th className="py-3 px-3 text-center">Payment</th>
              <th className="py-3 px-3 text-center">Audit</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-[12px]">
            {filteredEntries.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 px-4 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    No matching ledger transactions for this filter.
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Try expanding to All Dates, clearing search, or logging a new entry.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenAddSale}
                    className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Sale</span>
                  </button>
                </td>
              </tr>
            ) : (
              filteredEntries.map((item) => {
                const isIncome =
                  item.category === 'Income' || item.category === 'Credit Collection';
                const isPersonal = item.category === 'Personal';
                const outstanding = getOutstandingAmount(item);

                return (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      <div className="font-semibold text-slate-900">{item.voucher}</div>
                      <div className="text-[11px] text-slate-400">{item.date}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{item.description}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {item.category} · {item.clientOrVendor}
                        {item.vehicleNo ? ` · ${item.vehicleNo}` : ''}
                        {item.destination ? ` (${item.destination})` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-medium text-slate-800">{item.node}</div>
                      <div className="text-[11px] text-slate-400">{item.sheetTarget}</div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {item.volumeLabel}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      <div
                        className={`font-bold ${
                          isIncome
                            ? 'text-emerald-800'
                            : isPersonal
                              ? 'text-slate-500'
                              : 'text-slate-900'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatMmk(item.amount)}
                      </div>
                      {outstanding > 0 && (
                        <div className="text-[10px] text-rose-700 font-medium">
                          Due: {formatMmk(outstanding)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      {item.status === 'Paid' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Paid
                        </span>
                      ) : item.status === 'Partial' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                          Partial
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-50 text-rose-800 border border-rose-200">
                          Unpaid
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      {item.auditNote === 'Isolated' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <Shield className="w-3.5 h-3.5" />
                          Isolated
                        </span>
                      ) : outstanding > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-rose-700">
                          <Clock className="w-3.5 h-3.5" />
                          {item.auditNote}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {item.auditNote}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {item.sheetTarget === 'Daily income and expense' && (
                          <button
                            type="button"
                            onClick={() => onOpenReceiptModal(item)}
                            title={item.receiptUrl ? 'View receipt photo' : 'Attach receipt photo'}
                            className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
                              item.receiptUrl
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-white text-slate-400 border-slate-200 hover:text-slate-800'
                            }`}
                          >
                            <Camera className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {outstanding > 0 && (
                          <button
                            type="button"
                            onClick={() => onOpenSettleModal(item)}
                            className="px-2.5 py-1 rounded-md bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            Settle
                          </button>
                        )}
                        {isDirector && (
                          <button
                            type="button"
                            onClick={() => onDeleteEntry(item.id)}
                            title="Delete ledger entry"
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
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

      {/* Reconciled Summary Footer (fixes prototype blind addition bug!) */}
      <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-4 text-xs tabular-nums">
        <span className="text-slate-600">
          Showing <strong className="text-slate-900">{filteredEntries.length}</strong> of{' '}
          {ledger.length} total entries
        </span>
        <div className="flex flex-wrap items-center gap-4 font-mono">
          <span className="text-slate-600">
            Inflow:{' '}
            <strong className="text-emerald-700">+{formatMmk(totals.income)} MMK</strong>
          </span>
          <span className="text-slate-600">
            Ops Out:{' '}
            <strong className="text-slate-900">-{formatMmk(totals.opsExpense)} MMK</strong>
          </span>
          {totals.personal > 0 && (
            <span className="text-slate-500">
              Isolated Personal: <strong>{formatMmk(totals.personal)} MMK</strong>
            </span>
          )}
          <span className="text-slate-700 pl-3 border-l border-slate-300">
            Net Filtered:{' '}
            <strong className={totals.net >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
              {totals.net >= 0 ? '+' : ''}
              {formatMmk(totals.net)} MMK
            </strong>
          </span>
        </div>
      </div>
    </section>
  );
}
