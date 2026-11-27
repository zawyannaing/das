import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Fuel,
  Gauge,
  Plus,
  Ship,
  SlidersHorizontal,
  Truck,
} from 'lucide-react';
import type { ComputedOpsMetrics, FuelTankSnapshot, PondState } from '../types/ops';
import { formatMmk } from '../utils/calculations';

interface PondsAndFuelSectionProps {
  ponds: [PondState, PondState];
  fuelTank: FuelTankSnapshot;
  metrics: ComputedOpsMetrics;
  pumpingCostMmk: number;
  pumpingKyinUnit: number;
  onSwitchPonds: () => void;
  onSavePumpingRate: (costMmk: number, kyinUnit: number) => void;
  onLogPondInflow: (pondId: 1 | 2, addedKyin: number) => void;
  onOpenFuelDipModal: () => void;
  mode?: 'all' | 'ponds' | 'fuel';
}

export function PondsAndFuelSection({
  ponds,
  fuelTank,
  metrics,
  pumpingCostMmk,
  pumpingKyinUnit,
  onSwitchPonds,
  onSavePumpingRate,
  onLogPondInflow,
  onOpenFuelDipModal,
  mode = 'all',
}: PondsAndFuelSectionProps) {
  const [costInput, setCostInput] = useState(String(pumpingCostMmk));
  const [kyinInput, setKyinInput] = useState(String(pumpingKyinUnit));
  const [inflowInput, setInflowInput] = useState('25');

  useEffect(() => {
    setCostInput(String(pumpingCostMmk));
    setKyinInput(String(pumpingKyinUnit));
  }, [pumpingCostMmk, pumpingKyinUnit]);

  const fillingPond = ponds.find((p) => p.status === 'Filling') ?? ponds[0];
  const sellingPond = ponds.find((p) => p.status === 'Selling') ?? ponds[1];

  const handleSaveRate = () => {
    const cost = Math.max(1000, Number(costInput) || 12000);
    const kyin = Math.max(1, Number(kyinInput) || 5);
    onSavePumpingRate(cost, kyin);
  };

  const handleQuickInflow = () => {
    const val = Number(inflowInput);
    if (!Number.isFinite(val) || val <= 0) return;
    onLogPondInflow(fillingPond.id, val);
  };

  const showPonds = mode === 'all' || mode === 'ponds';
  const showFuel = mode === 'all' || mode === 'fuel';

  return (
    <div id="fleet-fuel" className="space-y-6 scroll-mt-20">
      {/* ROW 2: 2-COLUMN OPERATIONS SPLIT OR FULL-WIDTH FOCUSED SECTION */}
      <section className={mode === 'all' ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch' : 'space-y-6'}>
        {/* LEFT: ALTERNATING SAND PONDS */}
        {showPonds && (
        <div className={`${mode === 'all' ? 'lg:col-span-5' : 'w-full'} bg-white rounded-xl border border-slate-200 flex flex-col justify-between overflow-hidden`}>
          <div>
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-slate-900 text-base tracking-tight">
                  Alternating Sand Ponds
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ကန် ၁ နှင့် ကန် ၂ သဲလှောင်ကန် အလှည့်ကျစနစ်
                </p>
              </div>
              <button
                type="button"
                onClick={onSwitchPonds}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 transition-colors border border-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Switch Pond</span>
              </button>
            </div>

            {/* Dual Pond Columns separated by hairline */}
            <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
              {ponds.map((pond) => {
                const isSelling = pond.status === 'Selling';
                const pct = Math.min(
                  100,
                  Math.round((pond.stockKyin / Math.max(1, pond.capacityKyin)) * 100),
                );
                const isLowWarning = isSelling && pond.stockKyin < pond.lowStockThreshold;
                return (
                  <div
                    key={pond.id}
                    className={`p-5 flex flex-col justify-between ${
                      isSelling ? 'bg-emerald-50/20' : 'bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-semibold text-sm text-slate-900">
                          {pond.name} ({pond.burmeseName})
                        </span>
                      </div>
                      <p
                        className={`text-[11px] font-semibold mt-1 ${
                          isSelling ? 'text-emerald-700' : 'text-amber-800'
                        }`}
                      >
                        {isSelling ? 'Active Selling · ရောင်းချနေ' : 'Filling · စုပ်တင်ဆဲ'}
                      </p>

                      <div className="flex items-baseline gap-1.5 mt-3">
                        <span
                          className={`text-2xl font-bold font-mono tabular-nums ${
                            isLowWarning
                              ? 'text-rose-700'
                              : isSelling
                                ? 'text-emerald-900'
                                : 'text-slate-900'
                          }`}
                        >
                          {pond.stockKyin}
                        </span>
                        <span className="text-xs text-slate-500 font-mono">ကျင်း (Kyin)</span>
                      </div>

                      <div className="mt-3 space-y-1 text-[11px] text-slate-600 tabular-nums">
                        {isSelling ? (
                          <>
                            <div className="flex justify-between">
                              <span>Dispatched Today:</span>
                              <span className="font-mono font-semibold text-slate-900">
                                -{pond.todayDispatchedKyin} ကျင်း
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Switch Threshold:</span>
                              <span
                                className={`font-mono font-medium ${
                                  isLowWarning ? 'text-rose-700 font-bold' : 'text-slate-700'
                                }`}
                              >
                                &lt; {pond.lowStockThreshold} ကျင်း
                              </span>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="flex justify-between">
                              <span>Today Inflow:</span>
                              <span className="font-mono font-semibold text-emerald-700">
                                +{pond.todayInflowKyin} ကျင်း
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Active Vessel:</span>
                              <span className="text-slate-800 font-medium truncate max-w-[115px]">
                                {pond.activeVessel}
                              </span>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <div className="flex justify-between text-[11px] text-slate-500 mb-1 tabular-nums">
                        <span>{isSelling ? 'Stock Reserve' : 'Capacity Utilized'}</span>
                        <span className="font-mono font-medium text-slate-800">{pct}%</span>
                      </div>
                      <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isLowWarning
                              ? 'bg-rose-600'
                              : isSelling
                                ? 'bg-emerald-600'
                                : 'bg-amber-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {sellingPond.stockKyin < sellingPond.lowStockThreshold && (
              <div className="mx-5 my-3 px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>
                    <strong>Low Stock Alert:</strong> {sellingPond.name} is below{' '}
                    {sellingPond.lowStockThreshold} Kyin. Switch to {fillingPond.name} before next
                    dispatch.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Footer Controls: Quick Boat Inflow + Editable Pumping Labor Formula */}
          <div className="border-t border-slate-200 bg-slate-50/70 divide-y divide-slate-200">
            {/* Quick Log Inflow to Filling Pond */}
            <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 font-medium">
                Log Boat Load → <strong className="text-slate-900">{fillingPond.name}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  value={inflowInput}
                  onChange={(e) => setInflowInput(e.target.value)}
                  className="w-16 px-2 py-1 bg-white border border-slate-300 rounded-md text-slate-900 text-center font-mono text-xs tabular-nums focus:outline-none focus:border-slate-900"
                  aria-label="Boat inflow Kyin"
                />
                <span className="text-slate-500 text-[11px]">ကျင်း</span>
                <button
                  type="button"
                  onClick={handleQuickInflow}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Inflow</span>
                </button>
              </div>
            </div>

            {/* Editable Pumping Rate Widget */}
            <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-slate-500 shrink-0" />
                <div className="text-xs">
                  <span className="font-semibold text-slate-800 block">Pumping Labor Rate</span>
                  <span className="text-[11px] text-slate-500">စုပ်တင်ခ နှုန်းထားသတ်မှတ်မှု</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <input
                  type="number"
                  min={1000}
                  step={500}
                  value={costInput}
                  onChange={(e) => setCostInput(e.target.value)}
                  className="w-20 px-2 py-1 bg-white border border-slate-300 rounded-md text-slate-900 text-center font-mono font-semibold tabular-nums focus:outline-none focus:border-slate-900"
                  aria-label="Pumping cost in MMK"
                />
                <span className="text-slate-500 font-mono text-[11px]">MMK =</span>
                <input
                  type="number"
                  min={1}
                  value={kyinInput}
                  onChange={(e) => setKyinInput(e.target.value)}
                  className="w-12 px-2 py-1 bg-white border border-slate-300 rounded-md text-slate-900 text-center font-mono font-semibold tabular-nums focus:outline-none focus:border-slate-900"
                  aria-label="Pumping Kyin unit"
                />
                <span className="text-slate-500 text-[11px]">ကျင်း</span>
                <button
                  type="button"
                  onClick={handleSaveRate}
                  title="Apply formula to pumping labor"
                  className="p-1.5 rounded-md bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
        )}

        {/* RIGHT: 3-TIER FUEL TELEMETRY & VEHICLE DIP AUDIT */}
        {showFuel && (
        <div className={`${mode === 'all' ? 'lg:col-span-7' : 'w-full'} bg-white rounded-xl border border-slate-200 flex flex-col justify-between overflow-hidden`}>
          <div>
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-slate-900 text-base tracking-tight">
                  3-Tier Fuel Telemetry &amp; Vehicle Dip Audit
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  လောင်စာဆီ ၃ ဆင့် စစ်ဆေးချက်နှင့် စက်သုံးဆီ ယိုစိမ့်မှု စာရင်းစစ်
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    metrics.isTankBalanced ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {metrics.isTankBalanced ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {metrics.isTankBalanced ? 'Tank Audit Balanced' : 'Tank Variance Alert'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onOpenFuelDipModal}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Fuel className="w-3.5 h-3.5" />
                  <span>Log Fuel Dip</span>
                </button>
              </div>
            </div>

            {/* 4-Column Tank Summary Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-200 border-b border-slate-200 bg-slate-50/70 text-xs">
              <div className="px-4 py-3">
                <span className="text-[11px] text-slate-500 block">Main Tank Dip</span>
                <span className="font-mono font-bold text-slate-900 text-sm tabular-nums">
                  {fuelTank.eveningDipGal.toLocaleString()} / {fuelTank.capacityGal.toLocaleString()}
                </span>
                <span className="text-[11px] text-slate-500 ml-1">Gal</span>
              </div>
              <div className="px-4 py-3">
                <span className="text-[11px] text-slate-500 block">Bulk Inflow (Capital)</span>
                <span className="font-mono font-bold text-emerald-700 text-sm tabular-nums">
                  +{fuelTank.bulkInflowGal.toLocaleString()}
                </span>
                <span className="text-[11px] text-slate-500 ml-1">Gal</span>
              </div>
              <div className="px-4 py-3">
                <span className="text-[11px] text-slate-500 block">Dispensed to Fleet</span>
                <span className="font-mono font-bold text-slate-900 text-sm tabular-nums">
                  {fuelTank.dispensedToFleetGal.toLocaleString()}
                </span>
                <span className="text-[11px] text-slate-500 ml-1">Gal</span>
              </div>
              <div className="px-4 py-3">
                <span className="text-[11px] text-slate-500 block">Tank Audit Variance</span>
                <span
                  className={`font-mono font-bold text-sm tabular-nums ${
                    metrics.isTankBalanced ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {metrics.tankDispensedVarianceGal.toFixed(2)} Gal
                </span>
                <span
                  className={`text-[11px] block ${
                    metrics.isTankBalanced ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {metrics.isTankBalanced ? 'Zero Leakage' : 'Check Pump / Siphon'}
                </span>
              </div>
            </div>

            {/* Vehicle Dip Audit Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <th className="py-2.5 px-4">Asset / ယာဉ်အမည်</th>
                    <th className="py-2.5 px-2.5 text-right">Morning</th>
                    <th className="py-2.5 px-2.5 text-right">Added</th>
                    <th className="py-2.5 px-2.5 text-right">Evening</th>
                    <th className="py-2.5 px-2.5 text-right text-slate-900">Actual Used</th>
                    <th className="py-2.5 px-3 text-right">Output &amp; Rate</th>
                    <th className="py-2.5 px-4 text-center">Audit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px] tabular-nums">
                  {metrics.vehiclePnLs.map((item) => {
                    const v = item.vehicle;
                    const singleDayUsed = Math.max(
                      0,
                      v.morningDipGal + v.addedGal - v.eveningDipGal,
                    );
                    const rateUnit = v.outputUnitLabel === 'Trips' ? 'G/T' : 'G/H';
                    return (
                      <tr
                        key={v.id}
                        className={
                          item.isFlagged
                            ? 'bg-rose-50/50 hover:bg-rose-50 transition-colors'
                            : 'hover:bg-slate-50/70 transition-colors'
                        }
                      >
                        <td className="py-3 px-4 font-sans font-medium text-slate-900">
                          <div className="flex items-center gap-2">
                            {v.type === 'boat' ? (
                              <Ship className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            ) : v.type === 'dozer' ? (
                              <Gauge
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  item.isFlagged ? 'text-rose-600' : 'text-slate-500'
                                }`}
                              />
                            ) : (
                              <Truck className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            )}
                            <div>
                              <span className={item.isFlagged ? 'text-rose-900 font-semibold' : ''}>
                                {v.name}
                              </span>
                              <span className="text-slate-400 text-[11px] ml-1.5">
                                ({v.burmeseName})
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-2.5 text-right text-slate-600">
                          {v.morningDipGal} Gal
                        </td>
                        <td className="py-3 px-2.5 text-right text-emerald-700 font-medium">
                          +{v.addedGal} Gal
                        </td>
                        <td className="py-3 px-2.5 text-right text-slate-600">
                          {v.eveningDipGal} Gal
                        </td>
                        <td
                          className={`py-3 px-2.5 text-right font-bold ${
                            item.isFlagged ? 'text-rose-700' : 'text-slate-900'
                          }`}
                        >
                          {singleDayUsed} Gal
                        </td>
                        <td
                          className={`py-3 px-3 text-right whitespace-nowrap ${
                            item.isFlagged ? 'text-rose-800 font-semibold' : 'text-slate-600'
                          }`}
                        >
                          {v.outputUnits} {v.outputUnitLabel} ({item.burnPerUnit.toFixed(1)}{' '}
                          {rateUnit})
                        </td>
                        <td className="py-3 px-4 text-center font-sans">
                          {item.isFlagged ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-100 text-rose-800 border border-rose-200">
                              <AlertTriangle className="w-3 h-3" />
                              FLAGGED
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              OK
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Audit Summary Footer */}
          <div className="px-6 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span className="flex items-center gap-1.5">
              {metrics.isTankBalanced ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>
                Dispense cross-match: {fuelTank.dispensedToFleetGal} Gal from tank vs{' '}
                {metrics.fleetFuelAddedTotal} Gal fleet intake (
                {Math.abs(metrics.tankDispensedVarianceGal).toFixed(1)} Gal delta).
              </span>
            </span>
            {metrics.flaggedVehicles.length > 0 ? (
              <span className="text-rose-700 font-medium">
                {metrics.flaggedVehicles[0].vehicle.name} burn rate (
                {metrics.flaggedVehicles[0].burnPerUnit.toFixed(1)}) exceeds{' '}
                {metrics.flaggedVehicles[0].vehicle.baselineMaxBurnPerUnit} baseline
              </span>
            ) : (
              <span className="text-emerald-700 font-medium">
                All fleet units within normal burn norms
              </span>
            )}
          </div>
        </div>
        )}
      </section>

      {/* PER-VEHICLE PROFITABILITY & ASSET P&L */}
      {showFuel && (
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display font-bold text-slate-900 text-base tracking-tight">
                Per-Vehicle Profitability &amp; Asset P&amp;L
              </h2>
              <span className="text-slate-300">·</span>
              <span className="text-xs text-slate-600 font-medium">{metrics.horizonLabel}</span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              ကား/စက် တစ်စီးချင်း အရှုံး/အမြတ် တွက်ချက်မှု (ဆီစားနှုန်း၊ ပြင်ဆင်စရိတ်နှင့် ရှာပေးငွေ
              နှိုင်းယှဉ်ချက်)
            </p>
          </div>
          <p className="text-[11px] text-slate-500 font-mono">
            Dip Telemetry @ {formatMmk(fuelTank.unitCostPerGal)} MMK/Gal · Bulk refills excluded
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          {metrics.vehiclePnLs.map((item) => {
            const v = item.vehicle;
            const isLoss = item.netProfitMmk < 0;
            const marginClamped = Math.max(0, Math.min(100, item.marginPercent));
            const statusLabel = item.isFlagged
              ? 'Flagged Cost Center'
              : item.marginPercent >= 75
                ? 'Top Performer'
                : item.marginPercent >= 40
                  ? 'Major Repair Impact'
                  : 'Watch Margin';

            return (
              <div
                key={v.id}
                className={`p-5 flex flex-col justify-between ${
                  isLoss ? 'bg-rose-50/30' : 'bg-white'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3
                        className={`font-display font-bold text-sm ${
                          isLoss ? 'text-rose-900' : 'text-slate-900'
                        }`}
                      >
                        {v.name}
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {v.burmeseName} · {v.driver}
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-semibold whitespace-nowrap ${
                        isLoss
                          ? 'text-rose-700'
                          : item.marginPercent >= 75
                            ? 'text-emerald-700'
                            : 'text-amber-800'
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 space-y-1.5 text-xs tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Attributed Revenue:</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {v.attributedRevenue > 0 ? `+${formatMmk(v.attributedRevenue)}` : '0'}
                      </span>
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-500">Fuel Burn ({item.actualUsedGal} Gal):</span>
                      <span className="font-mono text-rose-700">
                        -{formatMmk(item.fuelCostMmk)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-500 truncate max-w-[140px]" title={v.maintenanceNote}>
                        Maint ({v.maintenanceNote}):
                      </span>
                      <span className="font-mono text-slate-700">
                        -{formatMmk(v.maintenanceCost)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  <div className="flex justify-between items-baseline mb-1.5 tabular-nums">
                    <span className="text-xs font-semibold text-slate-700">Net P&amp;L</span>
                    <span
                      className={`font-mono font-bold text-base ${
                        isLoss ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {item.netProfitMmk >= 0 ? '+' : ''}
                      {formatMmk(item.netProfitMmk)}{' '}
                      <span className="text-[10px] font-normal text-slate-500">MMK</span>
                    </span>
                  </div>

                  {isLoss ? (
                    <p className="text-[11px] text-rose-700 leading-snug">
                      {item.isFlagged
                        ? `${item.burnPerUnit.toFixed(1)} Gal/hr exceeds ${v.baselineMaxBurnPerUnit} baseline. Drain inspection advised.`
                        : 'Site support asset operating as cost center.'}
                    </p>
                  ) : (
                    <>
                      <div className="flex justify-between text-[11px] text-slate-500 mb-1 tabular-nums">
                        <span>Profit Margin</span>
                        <span className="font-mono font-semibold text-slate-800">
                          {item.marginPercent.toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            item.marginPercent >= 60 ? 'bg-emerald-600' : 'bg-amber-500'
                          }`}
                          style={{ width: `${marginClamped}%` }}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
      )}
    </div>
  );
}
