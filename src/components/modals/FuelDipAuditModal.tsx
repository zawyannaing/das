import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Fuel, X } from 'lucide-react';
import type { FuelTankSnapshot, VehicleTelemetry } from '../../types/ops';
import { formatMmk } from '../../utils/calculations';

interface FuelDipAuditModalProps {
  isOpen: boolean;
  fuelTank: FuelTankSnapshot;
  vehicles: VehicleTelemetry[];
  onClose: () => void;
  onSaveFuelAudit: (tank: FuelTankSnapshot, vehicles: VehicleTelemetry[]) => void;
}

export function FuelDipAuditModal({
  isOpen,
  fuelTank,
  vehicles,
  onClose,
  onSaveFuelAudit,
}: FuelDipAuditModalProps) {
  const [draftTank, setDraftTank] = useState<FuelTankSnapshot>(fuelTank);
  const [draftVehicles, setDraftVehicles] = useState<VehicleTelemetry[]>(vehicles);

  useEffect(() => {
    if (isOpen) {
      setDraftTank({ ...fuelTank });
      setDraftVehicles(vehicles.map((v) => ({ ...v })));
    }
  }, [isOpen, fuelTank, vehicles]);

  if (!isOpen) return null;

  const fleetAddedSum = draftVehicles.reduce((s, v) => s + v.addedGal, 0);
  const dispenseDelta = Math.round((draftTank.dispensedToFleetGal - fleetAddedSum) * 100) / 100;
  const expectedTankEnd =
    draftTank.morningDipGal + draftTank.bulkInflowGal - draftTank.dispensedToFleetGal;
  const physicalDelta = Math.round((draftTank.eveningDipGal - expectedTankEnd) * 100) / 100;
  const isBalanced = Math.abs(dispenseDelta) < 0.01 && Math.abs(physicalDelta) < 0.01;

  const updateVehicleField = (
    id: string,
    field: keyof VehicleTelemetry,
    value: number,
  ) => {
    setDraftVehicles((prev) =>
      prev.map((v) => (v.id === id ? { ...v, [field]: Math.max(0, value) } : v)),
    );
  };

  const handleAutoSyncTank = () => {
    setDraftTank((prev) => ({
      ...prev,
      dispensedToFleetGal: fleetAddedSum,
      eveningDipGal: Math.max(0, prev.morningDipGal + prev.bulkInflowGal - fleetAddedSum),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveFuelAudit(draftTank, draftVehicles);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 w-full max-w-4xl max-h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <Fuel className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-slate-900 text-sm">
                3-Tier Fuel Dip Entry &amp; Leakage Audit Calculator
              </h3>
              <p className="text-[11px] text-slate-500">
                ပင်မဆီကန်နှင့် ယာဉ်တစ်စီးချင်း ဆီတိုင်းတာမှု မှတ်တမ်းသွင်းရန်
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-800 p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {/* Tier 1: Main Tank Readings */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h4 className="font-display font-semibold text-slate-900 text-sm">
                Tier 1: Main Storage Tank Dip (Gal)
              </h4>
              <button
                type="button"
                onClick={handleAutoSyncTank}
                className="text-[11px] font-semibold text-slate-700 hover:text-slate-900 underline underline-offset-4 cursor-pointer"
              >
                Auto-match Dispensed &amp; Evening Dip to Fleet Sum ({fleetAddedSum} Gal)
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="text-slate-500 block mb-1">Morning Dip (Gal)</label>
                <input
                  type="number"
                  min={0}
                  value={draftTank.morningDipGal}
                  onChange={(e) =>
                    setDraftTank({ ...draftTank, morningDipGal: Number(e.target.value) || 0 })
                  }
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono tabular-nums text-slate-900"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Bulk Inflow (Gal)</label>
                <input
                  type="number"
                  min={0}
                  value={draftTank.bulkInflowGal}
                  onChange={(e) =>
                    setDraftTank({ ...draftTank, bulkInflowGal: Number(e.target.value) || 0 })
                  }
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono tabular-nums text-emerald-700 font-semibold"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Dispensed (Gal)</label>
                <input
                  type="number"
                  min={0}
                  value={draftTank.dispensedToFleetGal}
                  onChange={(e) =>
                    setDraftTank({
                      ...draftTank,
                      dispensedToFleetGal: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono tabular-nums text-slate-900 font-semibold"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Evening Dip (Gal)</label>
                <input
                  type="number"
                  min={0}
                  value={draftTank.eveningDipGal}
                  onChange={(e) =>
                    setDraftTank({ ...draftTank, eveningDipGal: Number(e.target.value) || 0 })
                  }
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono tabular-nums text-slate-900"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Cost / Gal (MMK)</label>
                <input
                  type="number"
                  min={1000}
                  step={50}
                  value={draftTank.unitCostPerGal}
                  onChange={(e) =>
                    setDraftTank({
                      ...draftTank,
                      unitCostPerGal: Math.max(1, Number(e.target.value) || 10125),
                    })
                  }
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono tabular-nums text-slate-900"
                />
              </div>
            </div>

            {/* Live Variance Strip */}
            <div
              className={`mt-3 p-3 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs ${
                isBalanced
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <div className="flex items-center gap-2 font-medium">
                {isBalanced ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span>
                  Tier 1 vs Tier 2 Dispense Delta:{' '}
                  <strong className="font-mono">{dispenseDelta.toFixed(2)} Gal</strong> · Physical
                  Tank Dip Delta:{' '}
                  <strong className="font-mono">{physicalDelta.toFixed(2)} Gal</strong>
                </span>
              </div>
              <span className="font-mono text-[11px]">
                Fleet Intake Total: {fleetAddedSum} Gal
              </span>
            </div>
          </div>

          {/* Tier 2 & 3: Vehicle Dips & Efficiency */}
          <div>
            <h4 className="font-display font-semibold text-slate-900 text-sm mb-2">
              Tier 2 &amp; 3: Per-Vehicle Dip &amp; Output Audit
            </h4>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <th className="py-2.5 px-3">Vehicle</th>
                    <th className="py-2.5 px-2 text-right">Morning</th>
                    <th className="py-2.5 px-2 text-right">Added</th>
                    <th className="py-2.5 px-2 text-right">Evening</th>
                    <th className="py-2.5 px-2 text-right">Output</th>
                    <th className="py-2.5 px-2 text-right">Burned</th>
                    <th className="py-2.5 px-3 text-right">Fuel Cost</th>
                    <th className="py-2.5 px-3 text-center">Audit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {draftVehicles.map((v) => {
                    const used = Math.max(0, v.morningDipGal + v.addedGal - v.eveningDipGal);
                    const rate = v.outputUnits > 0 ? used / v.outputUnits : 0;
                    const flagged = rate > v.baselineMaxBurnPerUnit;
                    const cost = Math.round(used * draftTank.unitCostPerGal);

                    return (
                      <tr key={v.id} className={flagged ? 'bg-rose-50/40' : ''}>
                        <td className="py-2.5 px-3 font-sans">
                          <div className="font-semibold text-slate-900">{v.name}</div>
                          <div className="text-[10px] text-slate-500">
                            Max {v.baselineMaxBurnPerUnit} Gal/{v.outputUnitLabel === 'Trips' ? 'Trip' : 'Hr'}
                          </div>
                        </td>
                        <td className="py-2 px-2 text-right">
                          <input
                            type="number"
                            min={0}
                            value={v.morningDipGal}
                            onChange={(e) =>
                              updateVehicleField(v.id, 'morningDipGal', Number(e.target.value) || 0)
                            }
                            className="w-16 px-2 py-1 border border-slate-300 rounded text-right bg-white"
                          />
                        </td>
                        <td className="py-2 px-2 text-right">
                          <input
                            type="number"
                            min={0}
                            value={v.addedGal}
                            onChange={(e) =>
                              updateVehicleField(v.id, 'addedGal', Number(e.target.value) || 0)
                            }
                            className="w-16 px-2 py-1 border border-slate-300 rounded text-right bg-white text-emerald-700 font-semibold"
                          />
                        </td>
                        <td className="py-2 px-2 text-right">
                          <input
                            type="number"
                            min={0}
                            value={v.eveningDipGal}
                            onChange={(e) =>
                              updateVehicleField(v.id, 'eveningDipGal', Number(e.target.value) || 0)
                            }
                            className="w-16 px-2 py-1 border border-slate-300 rounded text-right bg-white"
                          />
                        </td>
                        <td className="py-2 px-2 text-right">
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              step="0.5"
                              value={v.outputUnits}
                              onChange={(e) =>
                                updateVehicleField(v.id, 'outputUnits', Number(e.target.value) || 0)
                              }
                              className="w-14 px-1.5 py-1 border border-slate-300 rounded text-right bg-white"
                            />
                            <span className="text-[10px] text-slate-500 font-sans">
                              {v.outputUnitLabel === 'Trips' ? 'T' : 'Hr'}
                            </span>
                          </div>
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-bold ${
                            flagged ? 'text-rose-700' : 'text-slate-900'
                          }`}
                        >
                          {used} Gal
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-700">
                          {formatMmk(cost)}
                        </td>
                        <td className="py-2.5 px-3 text-center font-sans">
                          {flagged ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-100 text-rose-800 border border-rose-200">
                              FLAG ({rate.toFixed(1)})
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              OK ({rate.toFixed(1)})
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

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Save Fuel Audit &amp; Recalculate P&amp;L
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
