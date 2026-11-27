import * as XLSX from 'xlsx';
import type {
  ComputedOpsMetrics,
  LedgerCategory,
  LedgerEntry,
  OpsStoreState,
  PaymentStatus,
} from '../types/ops';
import { formatDateCellB2 } from './calculations';

/**
 * Exports a 3-sheet .xlsx workbook matching the user's EXACT real Excel column structure:
 * 1. "Daily Sales K" (Burmese + English columns)
 * 2. "Daily income and expense" (Date, Type, Category, Vehicle / Pond, Descrition, Amount, Note)
 * 3. "Fuel Log" (Tank Log + Vehicle Dip Audit columns)
 */
export function exportWorkbookXlsx(state: OpsStoreState, metrics: ComputedOpsMetrics) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Daily Sales K (exact user columns)
  const salesRows = state.ledger
    .filter((e) => e.sheetTarget === 'Daily Sales K')
    .map((e) => ({
      Date: formatDateCellB2(e.date),
      'ယာဉ်အမှတ်': e.vehicleNo ?? e.vehicleId ?? '',
      'ဝယ်သူအမည်': e.clientOrVendor,
      'ပေးပို့မည့်နေရာ': e.destination ?? '',
      Pond: e.node.replace(/[^0-9]/g, '') || '1',
      Code: e.itemCode ?? '0001',
      'Item Name': e.itemName ?? 'sand',
      'ရေတွက်ပုံ': 'kyin',
      'င်းအရေအတွက်': e.qtyKyin ?? 0,
      'နှုန်း': e.unitRate ?? 35000,
      'ပမာဏ ရရှိငွေ': e.materialAmount ?? Math.max(0, e.amount - (e.transportCharge ?? 0)),
      'ပို့ဆောင်ခ ကားဈေးနှုန်း': e.transportCharge || '',
      'Total Amount': e.amount,
      'Payment Satus': e.status,
      Note: e.note ?? '',
    }));

  const wsSales = XLSX.utils.json_to_sheet(
    salesRows.length > 0 ? salesRows : [{ Date: formatDateCellB2(state.settings.activeDate) }],
  );
  XLSX.utils.book_append_sheet(wb, wsSales, 'Daily Sales K');

  // Sheet 2: Daily income and expense (exact user columns + opening balance row)
  const cashRows = [
    {
      Date: formatDateCellB2(state.settings.activeDate),
      Type: 'Opening Balance',
      Category: 'Opening Balance',
      'Vehicle / Pond': 'None',
      Descrition: 'Balance brought forward from Day 1',
      Amount: state.settings.openingBalance,
      Note: '',
    },
    ...state.ledger
      .filter((e) => e.sheetTarget === 'Daily income and expense')
      .map((e) => ({
        Date: formatDateCellB2(e.date),
        Type: e.category === 'Credit Collection' ? 'Income' : 'Expense',
        Category: e.category === 'Labour' ? 'labour' : e.category,
        'Vehicle / Pond': e.node || 'None',
        Descrition: e.description,
        Amount: e.amount,
        Note: e.note ?? '',
      })),
  ];

  const wsCash = XLSX.utils.json_to_sheet(cashRows);
  XLSX.utils.book_append_sheet(wb, wsCash, 'Daily income and expense');

  // Sheet 3: Fuel Log (matching Screenshot 1 side-by-side Tank Log & Vehicle Dip Audit)
  const fuelDate = formatDateCellB2(state.fuelTank.date);
  const tankEvents: Array<Record<string, unknown>> = [
    {
      Date: fuelDate,
      'Tank ID': state.fuelTank.tankId || 'Main Tank',
      Action: 'Purchase In',
      'Target Asset': state.fuelTank.tankId || 'Main Tank',
      'Qty Gal': state.fuelTank.bulkInflowGal,
      'Unit Price': state.fuelTank.unitCostPerGal,
      Amount: state.fuelTank.bulkInflowGal * state.fuelTank.unitCostPerGal,
      Note: 'Bulk Refill',
    },
    ...state.vehicles
      .filter((v) => v.addedGal > 0)
      .map((v) => ({
        Date: fuelDate,
        'Tank ID': state.fuelTank.tankId || 'Main Tank',
        Action: 'Dispense out',
        'Target Asset': v.name,
        'Qty Gal': v.addedGal,
        'Unit Price': state.fuelTank.unitCostPerGal,
        Amount: v.addedGal * state.fuelTank.unitCostPerGal,
        Note: v.remark ?? '',
      })),
  ];

  const vehicleDips = metrics.vehiclePnLs.map((item) => ({
    Date_Dip: fuelDate,
    'Vehicle ID': item.vehicle.name,
    'Morning Dip Gal': item.vehicle.morningDipGal,
    'Added from Tank': item.vehicle.addedGal,
    'Evening Dip Gal': item.vehicle.eveningDipGal,
    'Actual Used Gal': item.actualUsedGal,
    'Trips Count': item.vehicle.outputUnits,
    Remark: item.isFlagged
      ? `FLAGGED (${item.burnPerUnit.toFixed(1)} vs ${item.vehicle.baselineMaxBurnPerUnit})`
      : item.vehicle.remark ?? 'OK',
  }));

  const maxLen = Math.max(tankEvents.length, vehicleDips.length);
  const combinedFuelRows = Array.from({ length: maxLen }, (_, i) => ({
    ...(tankEvents[i] ?? {
      Date: '',
      'Tank ID': '',
      Action: '',
      'Target Asset': '',
      'Qty Gal': '',
      'Unit Price': '',
      Amount: '',
      Note: '',
    }),
    ' ': '',
    ...(vehicleDips[i] ?? {
      Date_Dip: '',
      'Vehicle ID': '',
      'Morning Dip Gal': '',
      'Added from Tank': '',
      'Evening Dip Gal': '',
      'Actual Used Gal': '',
      'Trips Count': '',
      Remark: '',
    }),
  }));

  const wsFuel = XLSX.utils.json_to_sheet(combinedFuelRows);
  XLSX.utils.book_append_sheet(wb, wsFuel, 'Fuel Log');

  XLSX.writeFile(wb, `Smart_Ledger_Ops_${state.settings.activeDate}.xlsx`);
}

export function exportFilteredLedgerCsv(entries: LedgerEntry[], activeDate: string) {
  const rows = entries.map((e) => ({
    Date: formatDateCellB2(e.date),
    Voucher: e.voucher,
    Sheet: e.sheetTarget,
    Category: e.category,
    Vehicle_No: e.vehicleNo ?? '',
    Client_Vendor: e.clientOrVendor,
    Destination: e.destination ?? '',
    Node: e.node,
    Volume: e.volumeLabel,
    Transport_MMK: e.transportCharge ?? 0,
    Amount_MMK: e.amount,
    Paid_MMK: e.paidAmount,
    Status: e.status,
    Note: e.note ?? '',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Smart_Ledger_Export_${activeDate}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/** Parses D.M.YYYY, DD/MM/YYYY, YYYY-MM-DD, or Excel serial date numbers into YYYY-MM-DD */
function parseFlexibleDate(raw: unknown, fallbackDate: string): string {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 20000 && raw < 80000) {
    // Excel serial date (epoch 1899-12-30)
    const ms = Math.round((raw - 25569) * 86_400_000);
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString().slice(0, 10);
    }
  }
  const str = String(raw ?? '').trim();
  if (!str) return fallbackDate;
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);

  // Match D.M.YYYY or D/M/YYYY (e.g. 2.11.2026 or 22.11.2026)
  const dmMatch = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(str);
  if (dmMatch) {
    const day = dmMatch[1].padStart(2, '0');
    const month = dmMatch[2].padStart(2, '0');
    const year = dmMatch[3];
    return `${year}-${month}-${day}`;
  }
  return fallbackDate;
}

function parseNumeric(raw: unknown): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  const cleaned = String(raw ?? '').replace(/,/g, '').trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function normalizeCategory(rawCat: unknown, rawType: unknown, sheetName: string): LedgerCategory {
  const cat = String(rawCat ?? '').trim().toLowerCase();
  const typ = String(rawType ?? '').trim().toLowerCase();

  if (sheetName.toLowerCase().includes('sales')) return 'Income';
  if (cat.includes('credit') || cat.includes('collection')) return 'Credit Collection';
  if (cat.includes('personal')) return 'Personal';
  if (cat.includes('fuel')) return 'Fuel Buy';
  if (cat.includes('labour') || cat.includes('labor')) return 'Labour';
  if (cat.includes('maint')) return 'Maintenance';
  if (cat.includes('loan')) return 'Loan Repayment';
  if (cat.includes('office')) return 'Office Use';
  if (cat.includes('refund')) return 'Refund Adjustment';
  if (cat === 'other') return 'Other';
  if (typ === 'income') return 'Income';
  return 'Expense';
}

function normalizeStatus(raw: unknown, amount: number, paidAmount: number): PaymentStatus {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'unpaid') return 'Unpaid';
  if (s === 'partial') return 'Partial';
  if (s === 'paid') return 'Paid';
  if (paidAmount <= 0 && amount > 0) return 'Unpaid';
  if (paidAmount < amount) return 'Partial';
  return 'Paid';
}

export interface WorkbookImportResult {
  importedEntries: LedgerEntry[];
  openingBalanceFound?: number;
  sheetSummary: string;
}

export async function parseImportedWorkbook(
  file: File,
  fallbackDate: string,
): Promise<WorkbookImportResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  const importedEntries: LedgerEntry[] = [];
  const parsedSheets: string[] = [];
  let openingBalanceFound: number | undefined;

  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    if (!rows.length) continue;

    // Detect if this is a Daily Sales K style sheet by checking headers
    const sampleKeys = Object.keys(rows[0] ?? {});
    const isSalesSheet =
      sheetName.toLowerCase().includes('sales') ||
      sampleKeys.some(
        (k) =>
          k.includes('ဝယ်သူအမည်') ||
          k.includes('ယာဉ်အမှတ်') ||
          k.includes('Total Amount') ||
          k.includes('Payment Satus'),
      );

    // Skip Fuel-only sheets from adding duplicate ledger rows
    const isFuelSheet =
      sheetName.toLowerCase().includes('fuel') ||
      sampleKeys.some((k) => k === 'Tank ID' || k === 'Morning Dip Gal');
    if (isFuelSheet && !isSalesSheet) {
      parsedSheets.push(`${sheetName} (Fuel sheet recognized)`);
      continue;
    }

    let sheetCount = 0;

    rows.forEach((row, idx) => {
      const rawType = row.Type ?? row.type ?? '';
      const rawCategory = row.Category ?? row.category ?? '';

      // Detect Opening Balance row in Daily income and expense
      if (
        String(rawType).toLowerCase().includes('opening balance') ||
        String(rawCategory).toLowerCase().includes('opening balance')
      ) {
        const obVal = parseNumeric(row.Amount ?? row.Amount_MMK ?? row.amount);
        if (obVal !== 0) {
          openingBalanceFound = obVal;
        }
        return;
      }

      if (isSalesSheet) {
        const amount = parseNumeric(
          row['Total Amount'] ?? row.Total_MMK ?? row.Amount_MMK ?? row.Amount,
        );
        if (amount <= 0) return;

        const date = parseFlexibleDate(row.Date ?? row.date, fallbackDate);
        const vehicleNo = String(row['ယာဉ်အမှတ်'] ?? row.Vehicle_No ?? '').trim();
        const client = String(
          row['ဝယ်သူအမည်'] ?? row.Customer ?? row.Client_Vendor ?? 'Walk-in Buyer',
        ).trim();
        const destination = String(row['ပေးပို့မည့်နေရာ'] ?? row.Destination ?? '').trim();
        const pondRaw = String(row.Pond ?? row.Pond_No ?? '1').trim();
        const pondLabel = pondRaw.toLowerCase().includes('pond') ? pondRaw : `Pond ${pondRaw || '1'}`;
        const itemCode = String(row.Code ?? '0001').trim();
        const itemName = String(row['Item Name'] ?? 'sand').trim();
        const qtyKyin = parseNumeric(row['င်းအရေအတွက်'] ?? row.Qty_Kyin ?? row.qtyKyin);
        const unitRate = parseNumeric(row['နှုန်း'] ?? row.Unit_Rate);
        const materialAmount = parseNumeric(row['ပမာဏ ရရှိငွေ'] ?? row.Material_Amount);
        const transportCharge = parseNumeric(
          row['ပို့ဆောင်ခ ကားဈေးနှုန်း'] ?? row.Transport_MMK,
        );
        const statusRaw = row['Payment Satus'] ?? row['Payment Status'] ?? row.Payment_Status ?? row.Status;
        const paidRaw = row.Paid_MMK;
        const status = normalizeStatus(
          statusRaw,
          amount,
          paidRaw !== '' && paidRaw !== undefined ? parseNumeric(paidRaw) : String(statusRaw).toLowerCase() === 'unpaid' ? 0 : amount,
        );
        const paidAmount =
          status === 'Paid' ? amount : status === 'Unpaid' ? 0 : parseNumeric(paidRaw);
        const note = String(row.Note ?? '').trim();

        const voucher =
          String(row.Voucher_No ?? row.Voucher ?? '').trim() ||
          `DSK-${String(idx + 1).padStart(3, '0')}`;

        importedEntries.push({
          id: `imp-s-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          date,
          voucher,
          sheetTarget: 'Daily Sales K',
          category: 'Income',
          description: `${itemName || 'sand'} (${itemCode || '0001'}) — ${qtyKyin ? `${Number(qtyKyin.toFixed(2))} kyin` : ''}${destination ? ` · ${destination}` : ''}${transportCharge > 0 ? ` (+Transport ${transportCharge.toLocaleString()})` : ''}`,
          clientOrVendor: client,
          node: pondLabel,
          vehicleNo: vehicleNo || undefined,
          destination: destination || undefined,
          itemCode: itemCode || undefined,
          itemName: itemName || undefined,
          unitRate: unitRate || undefined,
          materialAmount: materialAmount || undefined,
          transportCharge: transportCharge || 0,
          note: note || undefined,
          volumeLabel: qtyKyin ? `${Number(qtyKyin.toFixed(2))} kyin` : '-',
          qtyKyin: qtyKyin || undefined,
          amount,
          paidAmount,
          status,
          auditNote: status === 'Paid' ? 'Verified' : 'Pending Followup',
        });
        sheetCount += 1;
      } else {
        // Daily income and expense format
        const amount = parseNumeric(row.Amount ?? row.Amount_MMK ?? row.Total_MMK ?? row.amount);
        if (amount <= 0) return;

        const date = parseFlexibleDate(row.Date ?? row.date, fallbackDate);
        const category = normalizeCategory(rawCategory, rawType, sheetName);
        const vehicleOrPond = String(
          row['Vehicle / Pond'] ?? row.Node ?? row.Pond_No ?? 'None',
        ).trim();
        const desc = String(
          row.Descrition ?? row.Description ?? row.description ?? category,
        ).trim();
        const note = String(row.Note ?? '').trim();

        const isMainTankFuel =
          category === 'Fuel Buy' &&
          (vehicleOrPond.toLowerCase().includes('tank') ||
            desc.toLowerCase().includes('purchase in'));

        const voucher =
          String(row.Voucher_No ?? row.Voucher ?? '').trim() ||
          `DIE-${String(idx + 1).padStart(3, '0')}`;

        importedEntries.push({
          id: `imp-e-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          date,
          voucher,
          sheetTarget: 'Daily income and expense',
          category,
          fuelBuyMode:
            category === 'Fuel Buy'
              ? isMainTankFuel
                ? 'tank_purchase'
                : 'direct_refill'
              : undefined,
          description: note ? `${desc} (${note})` : desc,
          clientOrVendor: vehicleOrPond && vehicleOrPond !== 'None' ? vehicleOrPond : desc,
          node: vehicleOrPond || 'None',
          note: note || undefined,
          volumeLabel: note || (category === 'Credit Collection' ? 'Cash Receipt' : '-'),
          amount,
          paidAmount: amount,
          status: 'Paid',
          auditNote:
            category === 'Personal'
              ? 'Isolated'
              : isMainTankFuel
                ? 'Inventory Asset'
                : 'Verified',
        });
        sheetCount += 1;
      }
    });

    if (sheetCount > 0) {
      parsedSheets.push(`${sheetName} (${sheetCount})`);
    }
  }

  return {
    importedEntries,
    openingBalanceFound,
    sheetSummary: parsedSheets.join(', ') || file.name,
  };
}
