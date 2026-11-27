import { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Terminal,
  Upload,
  X,
} from 'lucide-react';

/* ================= WORKBOOK EXCEL / CSV SYNC MODAL ================= */
interface WorkbookSyncModalProps {
  isOpen: boolean;
  entryCount: number;
  activeDate: string;
  onClose: () => void;
  onExportXlsx: () => void;
  onImportFile: (file: File) => Promise<void>;
  onResetDemoData: () => void;
}

export function WorkbookSyncModal({
  isOpen,
  entryCount,
  activeDate,
  onClose,
  onExportXlsx,
  onImportFile,
  onResetDemoData,
}: WorkbookSyncModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    try {
      await onImportFile(file);
      onClose();
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-slate-900 text-sm">
                Workbook Sync · Excel &amp; CSV Persistence
              </h3>
              <p className="text-[11px] text-slate-500">
                Auto-saved locally ({entryCount} records · Active Date {activeDate})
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

        <div className="p-6 space-y-4 text-xs">
          {/* Export Multi-Sheet Excel */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex items-center justify-between gap-4">
            <div>
              <h4 className="font-semibold text-slate-900">Export 3-Sheet Excel Workbook (.xlsx)</h4>
              <p className="text-slate-500 mt-0.5 leading-snug">
                Generates tabs: <strong>Daily Sales K</strong>,{' '}
                <strong>Daily income and expense</strong>, and <strong>Fuel Audit</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={onExportXlsx}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export .xlsx</span>
            </button>
          </div>

          {/* Import Excel / CSV */}
          <div className="p-4 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-4">
            <div>
              <h4 className="font-semibold text-slate-900">Import Excel (.xlsx) or CSV Ledger</h4>
              <p className="text-slate-500 mt-0.5 leading-snug">
                Appends validated rows into your local ledger and recalculates all KPIs &amp; cash
                balances immediately.
              </p>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={isImporting}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 font-semibold hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isImporting ? 'Importing...' : 'Import File'}</span>
              </button>
            </div>
          </div>

          {/* Reset Demo Data */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
            <span className="text-slate-500">
              Restore original baseline dataset (clears local edits)
            </span>
            {confirmReset ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1 rounded-md border border-slate-300 text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetDemoData();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="px-3 py-1 rounded-md bg-rose-600 text-white font-semibold hover:bg-rose-700 cursor-pointer"
                >
                  Confirm Reset
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-rose-700 hover:text-rose-800 font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Demo Data</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ================= MAKE.COM & SCHEMA ARCHITECTURE MODAL ================= */
interface MakeSchemaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCopied: (label: string) => void;
}

const SYSTEM_PROMPT_SNIPPET = `You are the Executive Operational Auditor & Telegram PA for a heavy Sand/Gravel Quarry and Fleet Operation in Myanmar.
Your mission is to audit daily operational spreadsheets, strictly enforce business logic, prevent fuel theft, and output an executive Telegram briefing.

================ CRITICAL OPERATING RULES ================
1. STRICT EXPENSE ISOLATION:
   - "Personal Expense" (ကိုယ်ရေးကိုယ်တာ ကုန်ကျစရိတ်): NEVER deduct from operational Net Profit. Keep isolated in a separate accountability column.
   - "Bulk Fuel Inflow": Bulk tank refills (+1,000 Gal) are ASSET TRANSFERS (Inventory Capital). NEVER count unburned bulk fuel as daily operating loss.
   - "True Fuel Expense" = (Morning Dip + Fuel Added - Evening Dip) × Bulk Purchase Rate per Gallon.

2. THREE-TIER FUEL VARIANCE AUDIT:
   - Tier 1: Main Tank Dispensed (e.g. 320 Gal).
   - Tier 2: Sum of Fleet Fuel Added (Dump Trucks + Boats + Dozers).
   - Leakage Flag 1: If Tier 1 != Tier 2, flag "Direct Pump Spillage / Siphoning" with exact gallon delta.
   - Leakage Flag 2: If asset burn rate exceeds norms (Dozer > 12 Gal/hr, Dump Truck > 8 Gal/trip), flag "Suspicious Consumption".

3. ALTERNATING SAND PONDS (POND 1 & POND 2):
   - Only ONE pond actively sells at a time while the other fills/dries.
   - Trigger Switch Warning whenever the active selling pond drops below 50 Kyin (ကျင်း).`;

const MAKE_WEBHOOK_SNIPPET = `{
  "scenario_id": "make_ops_daily_audit_v4",
  "trigger": "Google Sheets - Watch New Rows in Batch",
  "datasets": [
    {
      "sheet_name": "Daily Sales K",
      "fields": ["Date", "Voucher_No", "Customer", "Pond_No", "Qty_Kyin", "Total_MMK", "Paid_MMK", "Payment_Status"]
    },
    {
      "sheet_name": "Daily income and expense",
      "fields": ["Date", "Voucher_No", "Category", "Vendor_Or_Client", "Description", "Node", "Amount_MMK"]
    },
    {
      "sheet_name": "Fuel Audit",
      "fields": ["Date", "Asset", "Morning_Dip_Gal", "Added_Gal", "Evening_Dip_Gal", "Actual_Used_Gal", "Output", "Audit_Status"]
    }
  ],
  "ai_module": {
    "model": "gemini-4-hydrogen",
    "output_routing": [
      {
        "channel": "Telegram_Bot",
        "chat_id": "@SmartLedgerOps_Myanmar"
      }
    ]
  }
}`;

const SHEETS_SCHEMA_SNIPPET = `TAB 1: 'Daily Sales K'
Columns: [Date | Voucher_No | Customer | Description | Pond_No | Qty_Kyin | Total_MMK | Paid_MMK | Remaining_Credit_MMK | Payment_Status | Audit_Note]

TAB 2: 'Daily income and expense'
Columns: [Date | Voucher_No | Category | Vendor_Or_Client | Description | Node | Volume | Amount_MMK | Status | Audit_Note]

TAB 3: 'Fuel Audit'
Columns: [Date | Asset | Driver | Morning_Dip_Gal | Added_Gal | Evening_Dip_Gal | Actual_Used_Gal | Output | Burn_Rate | Audit_Status | Net_PnL_MMK]`;

export function MakeSchemaModal({ isOpen, onClose, onCopied }: MakeSchemaModalProps) {
  const [activeTab, setActiveTab] = useState<'prompt' | 'webhook' | 'schema'>('prompt');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!isOpen) return null;

  const activeText =
    activeTab === 'prompt'
      ? SYSTEM_PROMPT_SNIPPET
      : activeTab === 'webhook'
        ? MAKE_WEBHOOK_SNIPPET
        : SHEETS_SCHEMA_SNIPPET;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeText);
    setCopiedId(activeTab);
    onCopied('Blueprint copied to clipboard');
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 w-full max-w-3xl max-h-[85vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <Terminal className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-slate-900 text-sm">
                Make.com Webhook &amp; AI Audit Architecture
              </h3>
              <p className="text-[11px] text-slate-500">
                မြန်မာနိုင်ငံ သဲ၊ ကျောက်နှင့် ဆီလုပ်ငန်း အလိုအလျောက် စာရင်းစစ် Blueprint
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

        <div className="px-6 pt-3 flex gap-5 border-b border-slate-200 bg-white text-xs">
          {(
            [
              { id: 'prompt', label: '1. Audit System Prompt' },
              { id: 'webhook', label: '2. Make.com Webhook JSON' },
              { id: 'schema', label: '3. 3-Dataset Workbook Schema' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`pb-2.5 border-b-2 transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-6 flex-1 overflow-y-auto bg-slate-50 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 font-medium">
              {activeTab === 'prompt'
                ? 'Active Auditor Ruleset (Synced with Gemini Endpoint)'
                : activeTab === 'webhook'
                  ? 'Make.com Scenario Payload'
                  : 'Multi-Sheet Workbook Columns'}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 text-slate-700 hover:text-slate-900 font-semibold cursor-pointer"
            >
              {copiedId === activeTab ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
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
          <pre className="p-4 bg-white border border-slate-200 rounded-xl text-slate-800 font-mono text-[11px] overflow-x-auto whitespace-pre-wrap leading-relaxed">
            {activeText}
          </pre>
        </div>

        <div className="px-6 py-3 bg-white border-t border-slate-200 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
