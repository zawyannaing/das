import { useMemo, useState } from 'react';
import { Check, Copy, Printer, Receipt, X } from 'lucide-react';
import type { LedgerEntry } from '../../types/ops';
import {
  diffDays,
  formatDateCellB2,
  formatMmk,
  getOutstandingAmount,
} from '../../utils/calculations';

interface CustomerStatementModalProps {
  customerName: string | null;
  ledger: LedgerEntry[];
  activeDate: string;
  onClose: () => void;
  onOpenSettleModal: (entry: LedgerEntry) => void;
  onCopied: (msg: string) => void;
}

export function CustomerStatementModal({
  customerName,
  ledger,
  activeDate,
  onClose,
  onOpenSettleModal,
  onCopied,
}: CustomerStatementModalProps) {
  const [copied, setCopied] = useState(false);

  const customerSales = useMemo(() => {
    if (!customerName) return [];
    const target = customerName.trim().toLowerCase();
    return ledger
      .filter(
        (e) =>
          e.sheetTarget === 'Daily Sales K' &&
          e.clientOrVendor.trim().toLowerCase() === target,
      )
      .sort((a, b) => (b.date > a.date ? 1 : -1));
  }, [customerName, ledger]);

  const customerPayments = useMemo(() => {
    if (!customerName) return [];
    const target = customerName.trim().toLowerCase();
    return ledger
      .filter(
        (e) =>
          e.category === 'Credit Collection' &&
          e.clientOrVendor.trim().toLowerCase() === target,
      )
      .sort((a, b) => (b.date > a.date ? 1 : -1));
  }, [customerName, ledger]);

  if (!customerName) return null;

  const totals = customerSales.reduce(
    (acc, e) => ({
      trips: acc.trips + 1,
      kyin: acc.kyin + (e.qtyKyin ?? 0),
      billed: acc.billed + e.amount,
      paid: acc.paid + e.paidAmount,
      due: acc.due + getOutstandingAmount(e),
    }),
    { trips: 0, kyin: 0, billed: 0, paid: 0, due: 0 },
  );

  const unpaidSales = customerSales.filter((e) => getOutstandingAmount(e) > 0);

  const buildShareText = () => {
    const lines = [
      `SMART LEDGER OPS — အကြွေးရှင်းတမ်း (Customer Statement)`,
      `ဝယ်သူအမည် (Customer): ${customerName}`,
      `ရက်စွဲ (Statement Date): ${formatDateCellB2(activeDate)}`,
      `--------------------------------`,
      `စုစုပေါင်းအခေါက်: ${totals.trips} trips (${Number(totals.kyin.toFixed(2))} kyin)`,
      `စုစုပေါင်းကျသင့်ငွေ: ${formatMmk(totals.billed)} MMK`,
      `ပေးချေပြီးငွေ: ${formatMmk(totals.paid)} MMK`,
      `လက်ကျန်အကြွေး (Balance Due): ${formatMmk(totals.due)} MMK`,
      `--------------------------------`,
    ];

    if (unpaidSales.length > 0) {
      lines.push(`မရှင်းရသေးသော ဘောင်ချာများ (Open Vouchers):`);
      unpaidSales.forEach((u) => {
        const due = getOutstandingAmount(u);
        const days = diffDays(u.date, activeDate);
        lines.push(
          `• ${formatDateCellB2(u.date)} | ${u.voucher} | ${u.vehicleNo || '-'} | ${u.volumeLabel} | ကျန်ငွေ ${formatMmk(due)} MMK (${days}d)`,
        );
      });
    } else {
      lines.push(`လက်ကျန်အကြွေး မရှိပါ (All Paid - 0 MMK Due)`);
    }

    lines.push(`--------------------------------`);
    lines.push(`ကျေးဇူးတင်ပါသည် — Smart Ledger Ops`);
    return lines.join('\n');
  };

  const handleCopyStatement = async () => {
    await navigator.clipboard.writeText(buildShareText());
    setCopied(true);
    onCopied(`Copied statement for ${customerName} (ready for Viber / Telegram)`);
    setTimeout(() => setCopied(false), 1800);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 print:bg-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-slate-900 text-sm">
                Customer Statement &amp; Voucher — {customerName}
              </h3>
              <p className="text-[11px] text-slate-500">
                ဖောက်သည်တစ်ဦးချင်း အကြွေးရှင်းတမ်း · Statement Date: {formatDateCellB2(activeDate)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={handleCopyStatement}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy for Viber / Telegram'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-800 p-1 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto text-xs">
          {/* 4 KPI Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[11px] text-slate-500 block">Total Volume</span>
              <span className="font-mono text-lg font-bold text-slate-900">
                {Number(totals.kyin.toFixed(2))} kyin
              </span>
              <span className="text-[11px] text-slate-400 block">{totals.trips} trips</span>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[11px] text-slate-500 block">Total Billed</span>
              <span className="font-mono text-lg font-bold text-slate-900">
                {formatMmk(totals.billed)}
              </span>
              <span className="text-[11px] text-slate-400 block">MMK</span>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200">
              <span className="text-[11px] text-emerald-700 block">Total Paid</span>
              <span className="font-mono text-lg font-bold text-emerald-800">
                {formatMmk(totals.paid)}
              </span>
              <span className="text-[11px] text-emerald-700 block">MMK</span>
            </div>
            <div className="p-3.5 rounded-xl bg-rose-50/50 border border-rose-200">
              <span className="text-[11px] text-rose-700 block">Balance Due (ကျန်ငွေ)</span>
              <span className="font-mono text-lg font-bold text-rose-700">
                {formatMmk(totals.due)}
              </span>
              <span className="text-[11px] text-rose-600 block">
                {unpaidSales.length} open voucher(s)
              </span>
            </div>
          </div>

          {/* Itemized Dispatches */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 font-semibold text-slate-800">
              Dispatch &amp; Voucher History (အရောင်းဘောင်ချာ အသေးစိတ်)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-white border-b border-slate-200 text-slate-500">
                    <th className="py-2 px-3">Date / Ref</th>
                    <th className="py-2 px-2.5">Vehicle / Dest</th>
                    <th className="py-2 px-2.5 text-right">Kyin</th>
                    <th className="py-2 px-2.5 text-right">Total</th>
                    <th className="py-2 px-2.5 text-right">Paid</th>
                    <th className="py-2 px-3 text-right">Due</th>
                    <th className="py-2 px-3 text-right print:hidden">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {customerSales.map((s) => {
                    const due = getOutstandingAmount(s);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3 font-mono">
                          <div className="font-semibold text-slate-900">{s.voucher}</div>
                          <div className="text-[10px] text-slate-400">
                            {formatDateCellB2(s.date)}
                          </div>
                        </td>
                        <td className="py-2 px-2.5 font-mono text-slate-700">
                          {s.vehicleNo || '-'} · {s.destination || '-'}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono">
                          {s.qtyKyin ? Number(s.qtyKyin.toFixed(2)) : '-'}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono text-slate-800">
                          {formatMmk(s.amount)}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono text-emerald-700">
                          {formatMmk(s.paidAmount)}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-mono font-bold ${
                            due > 0 ? 'text-rose-700' : 'text-slate-400'
                          }`}
                        >
                          {formatMmk(due)}
                        </td>
                        <td className="py-2 px-3 text-right print:hidden">
                          {due > 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenSettleModal(s);
                              }}
                              className="px-2.5 py-1 rounded bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 cursor-pointer"
                            >
                              Collect
                            </button>
                          ) : (
                            <span className="text-[11px] text-emerald-700 font-medium">Paid</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Credit Collection Payments */}
          {customerPayments.length > 0 && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 font-semibold text-slate-800">
                Recent Credit Collections Received (ငွေပေးချေမှုမှတ်တမ်း)
              </div>
              <div className="divide-y divide-slate-100">
                {customerPayments.map((p) => (
                  <div
                    key={p.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-4 tabular-nums"
                  >
                    <div>
                      <div className="font-medium text-slate-900">{p.description}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {formatDateCellB2(p.date)} · {p.voucher}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-emerald-700">
                      +{formatMmk(p.amount)} MMK
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
