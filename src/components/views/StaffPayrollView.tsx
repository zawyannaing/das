import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Plus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { LedgerEntry, StaffMember } from '../../types/ops';
import { formatDateCellB2, formatMmk } from '../../utils/calculations';

interface StaffPayrollViewProps {
  staff: StaffMember[];
  ledger: LedgerEntry[];
  activeDate: string;
  onAddStaff: (member: Omit<StaffMember, 'id'>) => void;
  onPayWage: (staffId: string, amountMmk: number, units: number, note: string) => void;
  onGiveLoanAdvance: (staffId: string, amountMmk: number, note: string) => void;
  onRecordLoanRepayment: (staffId: string, amountMmk: number, note: string) => void;
}

type ActionMode = 'wage' | 'advance' | 'repay';

export function StaffPayrollView({
  staff,
  ledger,
  activeDate,
  onAddStaff,
  onPayWage,
  onGiveLoanAdvance,
  onRecordLoanRepayment,
}: StaffPayrollViewProps) {
  const [actionTarget, setActionTarget] = useState<{ member: StaffMember; mode: ActionMode } | null>(
    null,
  );
  const [actionAmount, setActionAmount] = useState('');
  const [actionUnits, setActionUnits] = useState('1');
  const [actionNote, setActionNote] = useState('');

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newBurmese, setNewBurmese] = useState('');
  const [newRole, setNewRole] = useState('Driver');
  const [newVehicle, setNewVehicle] = useState('');
  const [newWageType, setNewWageType] = useState<'daily' | 'trip'>('daily');
  const [newRate, setNewRate] = useState('25000');
  const [newOpeningLoan, setNewOpeningLoan] = useState('0');

  const totals = useMemo(() => {
    return staff.reduce(
      (acc, s) => ({
        wages: acc.wages + s.totalWagesPaidMmk,
        loanBalance: acc.loanBalance + s.loanBalanceMmk,
        repaid: acc.repaid + s.totalRepaidMmk,
        advances: acc.advances + s.totalAdvancesMmk,
      }),
      { wages: 0, loanBalance: 0, repaid: 0, advances: 0 },
    );
  }, [staff]);

  const payrollLedgerRows = useMemo(() => {
    return ledger
      .filter((e) => e.category === 'Labour' || e.category === 'Loan Repayment')
      .slice(0, 15);
  }, [ledger]);

  const openActionModal = (member: StaffMember, mode: ActionMode) => {
    setActionTarget({ member, mode });
    setActionUnits('1');
    if (mode === 'wage') {
      setActionAmount(String(member.baseRateMmk || 25000));
      setActionNote(`${member.name} — ${member.wageType === 'trip' ? 'Trip wage' : 'Daily wage'}`);
    } else if (mode === 'advance') {
      setActionAmount('50000');
      setActionNote(`${member.name} — Cash advance / loan`);
    } else {
      setActionAmount(String(Math.min(member.loanBalanceMmk || 50000, member.loanBalanceMmk)));
      setActionNote(`${member.name} — Loan repayment`);
    }
  };

  const handleConfirmAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionTarget) return;
    const amt = Math.max(0, Number(actionAmount) || 0);
    if (amt <= 0) return;

    if (actionTarget.mode === 'wage') {
      onPayWage(actionTarget.member.id, amt, Math.max(1, Number(actionUnits) || 1), actionNote);
    } else if (actionTarget.mode === 'advance') {
      onGiveLoanAdvance(actionTarget.member.id, amt, actionNote);
    } else {
      onRecordLoanRepayment(actionTarget.member.id, amt, actionNote);
    }
    setActionTarget(null);
  };

  const handleCreateStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const openingLoan = Math.max(0, Number(newOpeningLoan) || 0);
    onAddStaff({
      name: newName.trim(),
      burmeseName: newBurmese.trim() || newName.trim(),
      roleTitle: newRole.trim() || 'Operator',
      assignedVehicle: newVehicle.trim() || undefined,
      wageType: newWageType,
      baseRateMmk: Math.max(0, Number(newRate) || 0),
      loanBalanceMmk: openingLoan,
      totalAdvancesMmk: openingLoan,
      totalRepaidMmk: 0,
      totalWagesPaidMmk: 0,
      unitsWorked: 0,
      lastPaidDate: activeDate,
    });
    setNewName('');
    setNewBurmese('');
    setNewVehicle('');
    setNewOpeningLoan('0');
    setIsAddOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* 4 KPI Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Active Site Crew (ဝန်ထမ်းဦးရေ)</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900">{staff.length}</div>
          <p className="text-[11px] text-slate-500 mt-1">Drivers, mechanics &amp; operators</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Wages &amp; Trip Pay Logged</span>
            <Banknote className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900">
            {formatMmk(totals.wages)} <span className="text-xs font-normal text-slate-400">MMK</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Linked to Daily income &amp; expense</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-xs text-rose-700 font-medium">
            <span>Outstanding Staff Loans (ချေးငွေကျန်)</span>
            <ArrowUpRight className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-rose-700">
            {formatMmk(totals.loanBalance)}{' '}
            <span className="text-xs font-normal text-rose-400">MMK</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Total Advances: {formatMmk(totals.advances)} MMK
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-xs text-emerald-700 font-medium">
            <span>Loans Repaid (ပြန်ဆပ်ပြီးငွေ)</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-700">
            {formatMmk(totals.repaid)}{' '}
            <span className="text-xs font-normal text-emerald-500">MMK</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Auto-deducted from worker balances</p>
        </div>
      </section>

      {/* Main Staff Payroll & Loan Table */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-slate-900 text-base">
              Staff Payroll &amp; Driver Loan Ledger (ဝန်ထမ်းလုပ်အားခနှင့် ချေးငွေစာရင်း)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Every wage payout, advance, or loan repayment automatically posts to Daily income and
              expense
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Staff Member</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <th className="py-3 px-4">Worker / ဝန်ထမ်း</th>
                <th className="py-3 px-3">Role &amp; Asset</th>
                <th className="py-3 px-3 text-right">Base Rate</th>
                <th className="py-3 px-3 text-right">Wages Paid</th>
                <th className="py-3 px-3 text-right">Repaid</th>
                <th className="py-3 px-3 text-right">Loan Balance</th>
                <th className="py-3 px-4 text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {staff.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">
                      {m.name}{' '}
                      <span className="font-normal text-slate-500">({m.burmeseName})</span>
                    </div>
                    {m.notes && (
                      <div className="text-[11px] text-slate-400 truncate max-w-[260px]">
                        {m.notes}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="font-medium text-slate-800">{m.roleTitle}</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {m.assignedVehicle || 'Site Crew'}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-slate-700">
                    {formatMmk(m.baseRateMmk)}
                    <span className="text-[10px] text-slate-400 block">
                      /{m.wageType === 'trip' ? 'trip' : 'day'} ({m.unitsWorked} logged)
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                    {formatMmk(m.totalWagesPaidMmk)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-emerald-700 whitespace-nowrap">
                    {formatMmk(m.totalRepaidMmk)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono font-bold whitespace-nowrap ${
                      m.loanBalanceMmk > 0 ? 'text-rose-700' : 'text-slate-400'
                    }`}
                  >
                    {formatMmk(m.loanBalanceMmk)} MMK
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openActionModal(m, 'wage')}
                        className="px-2.5 py-1 rounded-md bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 cursor-pointer"
                      >
                        Pay Wage
                      </button>
                      <button
                        type="button"
                        onClick={() => openActionModal(m, 'advance')}
                        className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-medium cursor-pointer"
                      >
                        + Advance
                      </button>
                      {m.loanBalanceMmk > 0 && (
                        <button
                          type="button"
                          onClick={() => openActionModal(m, 'repay')}
                          className="px-2.5 py-1 rounded-md border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-[11px] font-semibold cursor-pointer"
                        >
                          Repay
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Recent Labour & Loan Activity */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-display font-bold text-slate-900 text-sm">
            Recent Wage &amp; Loan Repayment Entries ({payrollLedgerRows.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {payrollLedgerRows.map((row) => (
            <div
              key={row.id}
              className="px-6 py-3 flex items-center justify-between gap-4 text-xs tabular-nums"
            >
              <div>
                <div className="font-medium text-slate-900">{row.description}</div>
                <div className="text-[11px] text-slate-500">
                  {formatDateCellB2(row.date)} · {row.category} · {row.node}
                </div>
              </div>
              <span className="font-mono font-bold text-slate-900">
                {formatMmk(row.amount)} MMK
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* PAY / ADVANCE / REPAY MODAL */}
      {actionTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-slate-800" />
                <h3 className="font-display font-bold text-slate-900 text-sm">
                  {actionTarget.mode === 'wage'
                    ? `Pay Wage — ${actionTarget.member.name}`
                    : actionTarget.mode === 'advance'
                      ? `Give Loan / Advance — ${actionTarget.member.name}`
                      : `Record Loan Repayment — ${actionTarget.member.name}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActionTarget(null)}
                className="text-slate-400 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmAction} className="p-6 space-y-4 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex justify-between tabular-nums">
                <span className="text-slate-500">Current Loan Balance:</span>
                <span className="font-mono font-bold text-rose-700">
                  {formatMmk(actionTarget.member.loanBalanceMmk)} MMK
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className={actionTarget.mode === 'wage' ? '' : 'col-span-2'}>
                  <label className="text-slate-600 block mb-1 font-medium">Amount (MMK)</label>
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    value={actionAmount}
                    onChange={(e) => setActionAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold text-slate-900"
                  />
                </div>
                {actionTarget.mode === 'wage' && (
                  <div>
                    <label className="text-slate-600 block mb-1 font-medium">
                      {actionTarget.member.wageType === 'trip' ? 'Trips Count' : 'Days Worked'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={actionUnits}
                      onChange={(e) => setActionUnits(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-slate-900"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="text-slate-600 block mb-1 font-medium">Note / Description</label>
                <input
                  type="text"
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActionTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800 cursor-pointer"
                >
                  Confirm &amp; Post to Cash Flow
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD STAFF MODAL */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display font-bold text-slate-900 text-sm">
                Add Site Staff / Driver (ဝန်ထမ်းအသစ်ထည့်ရန်)
              </h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="text-slate-400 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateStaff} className="p-6 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-600 block mb-1 font-medium">Name (English)</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Kyaw Zin"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-slate-600 block mb-1 font-medium">အမည် (Burmese)</label>
                  <input
                    type="text"
                    value={newBurmese}
                    onChange={(e) => setNewBurmese(e.target.value)}
                    placeholder="ဥပမာ - ကိုကျော်ဇင်"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-600 block mb-1 font-medium">Role</label>
                  <input
                    type="text"
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-slate-600 block mb-1 font-medium">Assigned Vehicle</label>
                  <input
                    type="text"
                    value={newVehicle}
                    onChange={(e) => setNewVehicle(e.target.value)}
                    placeholder="e.g. 1P-7978"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-slate-600 block mb-1 font-medium">Wage Type</label>
                  <select
                    value={newWageType}
                    onChange={(e) => setNewWageType(e.target.value as 'daily' | 'trip')}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="daily">Daily</option>
                    <option value="trip">Per Trip</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-600 block mb-1 font-medium">Rate (MMK)</label>
                  <input
                    type="number"
                    min={0}
                    value={newRate}
                    onChange={(e) => setNewRate(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-600 block mb-1 font-medium">Opening Loan</label>
                  <input
                    type="number"
                    min={0}
                    value={newOpeningLoan}
                    onChange={(e) => setNewOpeningLoan(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800 cursor-pointer"
                >
                  Add Staff Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
