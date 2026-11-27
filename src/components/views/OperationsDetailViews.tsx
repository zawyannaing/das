import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Fuel,
  Layers,
  Receipt,
  Sparkles,
  Truck,
  Wallet,
} from 'lucide-react';
import type {
  ComputedOpsMetrics,
  FuelTankSnapshot,
  LedgerEntry,
  PondState,
} from '../../types/ops';
import {
  formatCompactMmk,
  formatDateCellB2,
  formatMmk,
} from '../../utils/calculations';
import { PondsAndFuelSection } from '../PondsAndFuelSection';

export type NavSectionId =
  | 'overview'
  | 'sales'
  | 'cashflow'
  | 'receivables'
  | 'staff'
  | 'ponds'
  | 'fleet-fuel'
  | 'ai-briefing'
  | 'ledger'
  | 'cloud-sync';

/* ============================================================================
   EXECUTIVE OVERVIEW VIEW (CLEAN CLICK-TO-DRILL-DOWN CARDS)
============================================================================ */
interface OverviewViewProps {
  metrics: ComputedOpsMetrics;
  activeDate: string;
  ponds: [PondState, PondState];
  fuelTank: FuelTankSnapshot;
  ledger: LedgerEntry[];
  isDirector?: boolean;
  onNavigate: (section: NavSectionId) => void;
}

export function OverviewView({
  metrics,
  activeDate,
  ponds,
  fuelTank,
  ledger,
  isDirector = true,
  onNavigate,
}: OverviewViewProps) {
  const sellingPond = ponds.find((p) => p.status === 'Selling') ?? ponds[0];
  const fillingPond = ponds.find((p) => p.status === 'Filling') ?? ponds[1];
  const recentRows = useMemo(() => ledger.slice(0, 6), [ledger]);

  return (
    <div className="space-y-6">
      {/* 5 Clickable Executive KPI Tiles */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('sales')}
          className="text-left bg-white p-5 rounded-xl border border-slate-200 hover:border-slate-400 transition-colors flex flex-col justify-between group cursor-pointer"
        >
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Daily Sales K / စုစုပေါင်းရောင်း</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-900 transition-colors" />
            </div>
            <div className="mt-2.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatMmk(metrics.totalRevenue)}
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex justify-between tabular-nums">
            <span>{metrics.totalVolumeKyin} kyin</span>
            <span className="text-emerald-700 font-semibold">{metrics.paidPercent}% Paid</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('cashflow')}
          className="text-left bg-white p-5 rounded-xl border border-slate-200 hover:border-slate-400 transition-colors flex flex-col justify-between group cursor-pointer"
        >
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Ending Cash / ငွေသားလက်ကျန်</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-900 transition-colors" />
            </div>
            <div
              className={`mt-2.5 font-mono text-2xl font-bold tabular-nums ${
                metrics.endingCashBalance < 0 ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {formatMmk(metrics.endingCashBalance)}
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] flex justify-between tabular-nums">
            <span className="text-slate-500">Day Net</span>
            <span
              className={`font-mono font-semibold ${
                metrics.dayNetCashDelta >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {metrics.dayNetCashDelta >= 0 ? '+' : ''}
              {formatMmk(metrics.dayNetCashDelta)}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('cashflow')}
          className="text-left bg-white p-5 rounded-xl border border-slate-200 hover:border-slate-400 transition-colors flex flex-col justify-between group cursor-pointer"
        >
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>True Operating Burn</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-900 transition-colors" />
            </div>
            <div className="mt-2.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatMmk(metrics.trueBusinessExpense)}
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex justify-between tabular-nums">
            <span>Fuel + Labor + Maint</span>
            <span className="font-mono">{metrics.fuelBurnGal} Gal</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('receivables')}
          className="text-left bg-white p-5 rounded-xl border border-slate-200 hover:border-slate-400 transition-colors flex flex-col justify-between group cursor-pointer"
        >
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Receivables / အကြွေးကျန်</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-900 transition-colors" />
            </div>
            <div className="mt-2.5 font-mono text-2xl font-bold text-rose-700 tabular-nums">
              {formatMmk(metrics.allTimeReceivables)}
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] flex justify-between tabular-nums">
            <span className={metrics.overdue14Count > 0 ? 'text-rose-700 font-semibold' : 'text-emerald-700'}>
              {metrics.overdue14Count > 0
                ? `${metrics.overdue14Count} Overdue >14d`
                : 'No >14d overdue'}
            </span>
            <span className="text-slate-500">Collect →</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('fleet-fuel')}
          className="text-left bg-white p-5 rounded-xl border border-slate-200 hover:border-slate-400 transition-colors flex flex-col justify-between group cursor-pointer"
        >
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Fuel Audit / ဆီစာရင်း</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-900 transition-colors" />
            </div>
            <div className="mt-2.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {fuelTank.eveningDipGal} <span className="text-xs font-normal text-slate-400">Gal</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] flex justify-between">
            <span className={metrics.isTankBalanced ? 'text-emerald-700 font-medium' : 'text-rose-700 font-semibold'}>
              {metrics.isTankBalanced ? 'Tank Balanced' : 'Variance Alert'}
            </span>
            <span className={metrics.flaggedVehicles.length > 0 ? 'text-rose-700 font-semibold' : 'text-slate-500'}>
              {metrics.flaggedVehicles.length} Flagged
            </span>
          </div>
        </button>
      </section>

      {/* 2x2 Section Quick-Access Cards (Click any card to open its full Detail Workspace) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card A: Cash Flow Summary */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-slate-700" />
                <h2 className="font-display font-bold text-slate-900 text-sm">
                  Cash Flow &amp; Reconciliation ({formatDateCellB2(activeDate)})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('cashflow')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                <span>Open Detail</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-xs tabular-nums">
              <div>
                <span className="text-slate-500 block">Cash In</span>
                <span className="font-mono font-bold text-emerald-700 text-base">
                  +{formatMmk(metrics.todayCashIn)}
                </span>
                <span className="text-[11px] text-slate-400 block">
                  Sales {formatCompactMmk(metrics.todayPaidSalesCash)} + Credit{' '}
                  {formatCompactMmk(metrics.todayCreditCollected)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Cash Out</span>
                <span className="font-mono font-bold text-slate-900 text-base">
                  -{formatMmk(metrics.todayCashOut)}
                </span>
                <span className="text-[11px] text-slate-400 block">
                  Ops + Fuel Purchase
                </span>
              </div>
              {isDirector ? (
                <div>
                  <span className="text-slate-500 block">Isolated Personal</span>
                  <span className="font-mono font-bold text-slate-600 text-base">
                    {formatMmk(metrics.personalExpense)}
                  </span>
                  <span className="text-[11px] text-slate-400 block">Excluded from P&amp;L</span>
                </div>
              ) : (
                <div>
                  <span className="text-slate-500 block">Site Role</span>
                  <span className="font-mono font-bold text-slate-700 text-base">Clerk</span>
                  <span className="text-[11px] text-slate-400 block">Ops access active</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Card B: Sand Ponds Status */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-slate-700" />
                <h2 className="font-display font-bold text-slate-900 text-sm">
                  Alternating Sand Ponds (သဲကန် ၁ နှင့် ၂)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('ponds')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                <span>Manage Ponds</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 text-xs tabular-nums">
              <div>
                <span className="text-emerald-700 font-semibold block">
                  {sellingPond.name} · Active Selling
                </span>
                <span className="font-mono text-xl font-bold text-slate-900">
                  {sellingPond.stockKyin} <span className="text-xs font-normal text-slate-500">kyin</span>
                </span>
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  Dispatched today: -{sellingPond.todayDispatchedKyin} kyin
                </span>
              </div>
              <div className="pl-4 border-l border-slate-200">
                <span className="text-amber-800 font-semibold block">
                  {fillingPond.name} · Filling
                </span>
                <span className="font-mono text-xl font-bold text-slate-900">
                  {fillingPond.stockKyin} <span className="text-xs font-normal text-slate-500">kyin</span>
                </span>
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  Inflow today: +{fillingPond.todayInflowKyin} kyin
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Card C: Fleet & Fuel Alerts */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-slate-700" />
                <h2 className="font-display font-bold text-slate-900 text-sm">
                  Fleet Fuel Telemetry &amp; Per-Vehicle P&amp;L
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('fleet-fuel')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                <span>Open Fuel Audit</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-3 divide-y divide-slate-100 text-xs tabular-nums">
              {metrics.vehiclePnLs.map((v) => (
                <div key={v.vehicle.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{v.vehicle.name}</span>
                    <span className="text-slate-400 text-[11px]">{v.vehicle.driver}</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono">
                    <span className={v.isFlagged ? 'text-rose-700 font-bold' : 'text-slate-600'}>
                      {v.actualUsedGal} Gal
                    </span>
                    <span
                      className={`font-semibold ${
                        v.netProfitMmk >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {v.netProfitMmk >= 0 ? '+' : ''}
                      {formatCompactMmk(v.netProfitMmk)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Card D: AI Auditor & Telegram PA Quick Access */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-slate-700" />
                <h2 className="font-display font-bold text-slate-900 text-sm">
                  AI Auditor &amp; Evening Telegram PA
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('ai-briefing')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                <span>Open AI Workspace</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-4 space-y-2.5 text-xs text-slate-600">
              <div className="flex items-start gap-2">
                {metrics.flaggedVehicles.length > 0 ? (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                )}
                <span>
                  {metrics.flaggedVehicles.length > 0
                    ? `${metrics.flaggedVehicles[0].vehicle.name} burn rate (${metrics.flaggedVehicles[0].burnPerUnit.toFixed(1)} Gal/hr) flagged above baseline.`
                    : 'All fleet vehicles running within baseline fuel efficiency.'}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Receipt className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <span>
                  Live Gemini Assistant is grounded in all {ledger.length} entries across Daily
                  Sales K, Cash Flow, and Fuel Audit.
                </span>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('ai-briefing')}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
                >
                  Generate Telegram Briefing / Ask AI
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Compact Recent Activity Strip */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display font-bold text-slate-900 text-sm">
            Recent Operational Entries
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('ledger')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
          >
            <span>View Full Ledger ({ledger.length})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="divide-y divide-slate-100">
          {recentRows.map((r) => {
            const isIn = r.category === 'Income' || r.category === 'Credit Collection';
            return (
              <div
                key={r.id}
                className="px-6 py-2.5 flex items-center justify-between gap-4 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 truncate">{r.description}</div>
                  <div className="text-[11px] text-slate-500">
                    {formatDateCellB2(r.date)} · {r.clientOrVendor}
                    {r.vehicleNo ? ` · ${r.vehicleNo}` : ''}
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums whitespace-nowrap">
                  <span className={`font-bold ${isIn ? 'text-emerald-700' : 'text-slate-900'}`}>
                    {isIn ? '+' : '-'}
                    {formatMmk(r.amount)} MMK
                  </span>
                  <span className="block text-[10px] text-slate-400">{r.status}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ============================================================================
   SAND PONDS & FLEET FUEL DETAIL WRAPPER VIEWS
============================================================================ */
interface SandPondsDetailViewProps {
  ponds: [PondState, PondState];
  fuelTank: FuelTankSnapshot;
  metrics: ComputedOpsMetrics;
  ledger: LedgerEntry[];
  pumpingCostMmk: number;
  pumpingKyinUnit: number;
  onSwitchPonds: () => void;
  onSavePumpingRate: (costMmk: number, kyinUnit: number) => void;
  onLogPondInflow: (pondId: 1 | 2, addedKyin: number) => void;
  onOpenFuelDipModal: () => void;
}

export function SandPondsDetailView({
  ponds,
  fuelTank,
  metrics,
  ledger,
  pumpingCostMmk,
  pumpingKyinUnit,
  onSwitchPonds,
  onSavePumpingRate,
  onLogPondInflow,
  onOpenFuelDipModal,
}: SandPondsDetailViewProps) {
  const pondTransactions = useMemo(
    () =>
      ledger.filter(
        (e) =>
          e.node === 'Pond 1' ||
          e.node === 'Pond 2' ||
          e.description.toLowerCase().includes('pond'),
      ),
    [ledger],
  );

  return (
    <div className="space-y-6">
      <PondsAndFuelSection
        ponds={ponds}
        fuelTank={fuelTank}
        metrics={metrics}
        pumpingCostMmk={pumpingCostMmk}
        pumpingKyinUnit={pumpingKyinUnit}
        onSwitchPonds={onSwitchPonds}
        onSavePumpingRate={onSavePumpingRate}
        onLogPondInflow={onLogPondInflow}
        onOpenFuelDipModal={onOpenFuelDipModal}
        mode="ponds"
      />

      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-display font-bold text-slate-900 text-sm">
            Pond-Specific Movement &amp; Pumping Log ({pondTransactions.length} entries)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-3">Pond</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Description / Buyer</th>
                <th className="py-2.5 px-3 text-right">Volume</th>
                <th className="py-2.5 px-4 text-right">Amount (MMK)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {pondTransactions.slice(0, 20).map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono text-slate-600">
                    {formatDateCellB2(t.date)}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900">{t.node}</td>
                  <td className="py-2.5 px-3 text-slate-600">{t.category}</td>
                  <td className="py-2.5 px-3 text-slate-900">
                    {t.description} · <span className="text-slate-500">{t.clientOrVendor}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                    {t.volumeLabel}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900">
                    {formatMmk(t.amount)}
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
   FLEET & FUEL DETAIL VIEW (MATCHES SCREENSHOT 1 TANK LOG + DIP AUDIT + P&L)
============================================================================ */
interface FleetFuelDetailViewProps {
  ponds: [PondState, PondState];
  fuelTank: FuelTankSnapshot;
  metrics: ComputedOpsMetrics;
  ledger: LedgerEntry[];
  pumpingCostMmk: number;
  pumpingKyinUnit: number;
  onSwitchPonds: () => void;
  onSavePumpingRate: (costMmk: number, kyinUnit: number) => void;
  onLogPondInflow: (pondId: 1 | 2, addedKyin: number) => void;
  onOpenFuelDipModal: () => void;
}

export function FleetFuelDetailView({
  ponds,
  fuelTank,
  metrics,
  ledger,
  pumpingCostMmk,
  pumpingKyinUnit,
  onSwitchPonds,
  onSavePumpingRate,
  onLogPondInflow,
  onOpenFuelDipModal,
}: FleetFuelDetailViewProps) {
  // Build Main Tank Transaction Log rows matching Screenshot 1 (Purchase In + Dispense out)
  const tankLogRows = useMemo(() => {
    const rows = [
      {
        date: formatDateCellB2(fuelTank.date),
        tankId: fuelTank.tankId || 'Main Tank',
        action: 'Purchase In',
        targetAsset: fuelTank.tankId || 'Main Tank',
        qtyGal: fuelTank.bulkInflowGal,
        unitPrice: fuelTank.unitCostPerGal,
        amount: fuelTank.bulkInflowGal * fuelTank.unitCostPerGal,
        note: 'Bulk inventory capital',
      },
      ...metrics.vehiclePnLs
        .filter((v) => v.vehicle.addedGal > 0)
        .map((v) => ({
          date: formatDateCellB2(fuelTank.date),
          tankId: fuelTank.tankId || 'Main Tank',
          action: 'Dispense out',
          targetAsset: v.vehicle.name,
          qtyGal: v.vehicle.addedGal,
          unitPrice: fuelTank.unitCostPerGal,
          amount: v.vehicle.addedGal * fuelTank.unitCostPerGal,
          note: v.vehicle.remark ?? '',
        })),
    ];
    return rows;
  }, [fuelTank, metrics.vehiclePnLs]);

  const directFuelEntries = useMemo(
    () => ledger.filter((e) => e.category === 'Fuel Buy'),
    [ledger],
  );

  return (
    <div className="space-y-6">
      {/* Main Tank Transaction Log (Screenshot 1 Left Table Format) */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-slate-900 text-base">
              Main Tank Fuel Ledger (Purchase In / Dispense out)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Matches your Fuel Sheet format: Date · Tank ID · Action · Target Asset · Qty Gal · Unit
              Price · Amount · Note
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenFuelDipModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            <Fuel className="w-3.5 h-3.5" />
            <span>Edit Tank &amp; Vehicle Dips</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-3">Tank ID</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Target Asset</th>
                <th className="py-2.5 px-3 text-right">Qty Gal</th>
                <th className="py-2.5 px-3 text-right">Unit Price</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 px-4">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {tankLogRows.map((r, idx) => (
                <tr key={`${r.targetAsset}-${idx}`} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 text-slate-600">{r.date}</td>
                  <td className="py-2.5 px-3 font-sans font-medium text-slate-800">{r.tankId}</td>
                  <td className="py-2.5 px-3 font-sans">
                    <span
                      className={`font-semibold ${
                        r.action === 'Purchase In' ? 'text-emerald-700' : 'text-slate-800'
                      }`}
                    >
                      {r.action}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900">{r.targetAsset}</td>
                  <td className="py-2.5 px-3 text-right font-bold text-slate-900">{r.qtyGal}</td>
                  <td className="py-2.5 px-3 text-right text-slate-600">
                    {formatMmk(r.unitPrice)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold text-slate-900">
                    {formatMmk(r.amount)}
                  </td>
                  <td className="py-2.5 px-4 font-sans text-slate-500">{r.note || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Full Vehicle Dip Audit + Per-Vehicle P&L */}
      <PondsAndFuelSection
        ponds={ponds}
        fuelTank={fuelTank}
        metrics={metrics}
        pumpingCostMmk={pumpingCostMmk}
        pumpingKyinUnit={pumpingKyinUnit}
        onSwitchPonds={onSwitchPonds}
        onSavePumpingRate={onSavePumpingRate}
        onLogPondInflow={onLogPondInflow}
        onOpenFuelDipModal={onOpenFuelDipModal}
        mode="fuel"
      />

      {/* Direct Refill & Bulk Fuel Purchases from Daily income and expense */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-display font-bold text-slate-900 text-sm">
            Fuel Purchases Logged in Daily income and expense ({directFuelEntries.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {directFuelEntries.map((f) => (
            <div
              key={f.id}
              className="px-6 py-3 flex items-center justify-between gap-4 text-xs"
            >
              <div>
                <div className="font-semibold text-slate-900">{f.description}</div>
                <div className="text-[11px] text-slate-500">
                  {formatDateCellB2(f.date)} · {f.node} ·{' '}
                  {f.fuelBuyMode === 'tank_purchase'
                    ? 'Inventory Capital (Excluded from daily burn)'
                    : 'Direct Refill (Operating Fuel Burn)'}
                </div>
              </div>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {formatMmk(f.amount)} MMK
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
