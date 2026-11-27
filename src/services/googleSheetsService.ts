import type {
  ComputedOpsMetrics,
  LedgerCategory,
  LedgerEntry,
  OpsStoreState,
  PaymentStatus,
} from '../types/ops';
import { formatDateCellB2 } from '../utils/calculations';

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  sheets: Array<{ sheetId: number; title: string }>;
  spreadsheetUrl: string;
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const urlMatch = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/.exec(trimmed);
  if (urlMatch) return urlMatch[1];
  return trimmed;
}

function normalizeSheetDate(raw: unknown, fallbackDate: string): string {
  if (!raw) return fallbackDate;
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmyDot = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s);
  if (dmyDot) {
    return `${dmyDot[3]}-${dmyDot[2].padStart(2, '0')}-${dmyDot[1].padStart(2, '0')}`;
  }
  const dmySlash = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (dmySlash) {
    return `${dmySlash[3]}-${dmySlash[2].padStart(2, '0')}-${dmySlash[1].padStart(2, '0')}`;
  }
  return fallbackDate;
}

function numVal(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const cleaned = String(v ?? '').replace(/,/g, '').trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function mapCategory(raw: string): LedgerCategory {
  const l = raw.trim().toLowerCase();
  if (l.includes('credit')) return 'Credit Collection';
  if (l.includes('fuel')) return 'Fuel Buy';
  if (l.includes('labour') || l.includes('labor')) return 'Labour';
  if (l.includes('maint')) return 'Maintenance';
  if (l.includes('loan')) return 'Loan Repayment';
  if (l.includes('office')) return 'Office Use';
  if (l.includes('refund')) return 'Refund Adjustment';
  if (l.includes('personal')) return 'Personal';
  return 'Other';
}

export async function fetchSpreadsheetMetadata(
  spreadsheetIdInput: string,
  accessToken: string,
): Promise<SpreadsheetMetadata> {
  const spreadsheetId = extractSpreadsheetId(spreadsheetIdInput);
  if (!spreadsheetId) {
    throw new Error('Please enter a valid Google Sheets URL or Spreadsheet ID.');
  }

  const res = await fetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      data?.error?.message || 'Unable to access spreadsheet. Check permissions or Spreadsheet ID.',
    );
  }

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Untitled Spreadsheet',
    spreadsheetUrl:
      data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}`,
    sheets: Array.isArray(data.sheets)
      ? data.sheets.map((s: { properties?: { sheetId?: number; title?: string } }) => ({
          sheetId: s.properties?.sheetId ?? 0,
          title: s.properties?.title ?? 'Sheet1',
        }))
      : [],
  };
}

export async function createSmartLedgerSpreadsheet(
  accessToken: string,
  title: string,
): Promise<SpreadsheetMetadata> {
  const res = await fetch(SHEETS_API, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title: title || 'Smart Ledger Ops — Quarry Workbook' },
      sheets: [
        { properties: { title: 'Daily Sales K' } },
        { properties: { title: 'Daily income and expense' } },
        { properties: { title: 'Fuel Log' } },
      ],
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || 'Failed to create Google Spreadsheet.');
  }

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || title,
    spreadsheetUrl: data.spreadsheetUrl,
    sheets: (data.sheets ?? []).map((s: { properties: { sheetId: number; title: string } }) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
    })),
  };
}

export async function pullFromGoogleSheets(
  spreadsheetIdInput: string,
  accessToken: string,
  salesTabName: string,
  expenseTabName: string,
  fallbackDate: string,
): Promise<{
  entries: LedgerEntry[];
  openingBalanceFound?: number;
  summary: string;
}> {
  const spreadsheetId = extractSpreadsheetId(spreadsheetIdInput);
  const ranges: string[] = [];
  if (salesTabName) ranges.push(`'${salesTabName.replace(/'/g, "''")}'!A1:P500`);
  if (expenseTabName) ranges.push(`'${expenseTabName.replace(/'/g, "''")}'!A1:K500`);

  if (ranges.length === 0) {
    throw new Error('Select at least one tab to pull data from.');
  }

  const queryParams = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&');
  const res = await fetch(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${queryParams}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || 'Failed to read values from Google Sheets.');
  }

  const valueRanges: Array<{ range: string; values?: string[][] }> = data.valueRanges ?? [];
  const entries: LedgerEntry[] = [];
  let openingBalanceFound: number | undefined;
  let salesCount = 0;
  let expCount = 0;

  valueRanges.forEach((vr, idx) => {
    const rows = vr.values ?? [];
    if (rows.length < 2) return;
    const isSalesTab = salesTabName && idx === 0;

    if (isSalesTab) {
      // Find header row index
      const headerIdx = rows.findIndex((r) =>
        r.some((c) => /date|ဝယ်သူအမည်|total amount/i.test(String(c))),
      );
      const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;

      for (let i = startRow; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length < 4) continue;
        const vehicleNo = String(row[1] ?? '').trim();
        const buyer = String(row[2] ?? '').trim();
        const total = numVal(row[12] ?? row[10]);
        if (!buyer || total <= 0) continue;

        const date = normalizeSheetDate(row[0], fallbackDate);
        const destination = String(row[3] ?? '').trim();
        const pondNum = String(row[4] ?? '1').replace(/[^0-9]/g, '') || '1';
        const itemCode = String(row[5] ?? '0001').trim();
        const itemName = String(row[6] ?? 'sand').trim();
        const qtyKyin = numVal(row[8]);
        const unitRate = numVal(row[9]);
        const materialAmount = numVal(row[10]) || Math.round(qtyKyin * unitRate);
        const transportCharge = numVal(row[11]);
        const statusRaw = String(row[13] ?? 'Unpaid').trim().toLowerCase();
        const status: PaymentStatus =
          statusRaw === 'paid' ? 'Paid' : statusRaw === 'partial' ? 'Partial' : 'Unpaid';
        const note = String(row[14] ?? '').trim();

        salesCount++;
        entries.push({
          id: `gs-sale-${Date.now()}-${i}`,
          date,
          voucher: `GS-${String(salesCount).padStart(3, '0')}`,
          sheetTarget: 'Daily Sales K',
          category: 'Income',
          visibility: 'team',
          description: `${itemName} (${itemCode}) — ${Number(qtyKyin.toFixed(2))} kyin · ${destination || 'MLD'}${transportCharge > 0 ? ` (+Transport ${transportCharge.toLocaleString()})` : ''}`,
          clientOrVendor: buyer,
          node: `Pond ${pondNum}`,
          vehicleNo,
          destination,
          itemCode,
          itemName,
          unitRate,
          materialAmount,
          transportCharge,
          note: note || undefined,
          volumeLabel: qtyKyin > 0 ? `${Number(qtyKyin.toFixed(2))} kyin` : '-',
          qtyKyin,
          amount: total,
          paidAmount: status === 'Paid' ? total : 0,
          status,
          auditNote: status === 'Paid' ? 'Synced from Sheets' : 'Pending Followup',
        });
      }
    } else {
      const headerIdx = rows.findIndex((r) =>
        r.some((c) => /category|descrition|description|amount/i.test(String(c))),
      );
      const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;

      for (let i = startRow; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length < 6) continue;
        const typeStr = String(row[1] ?? '').trim();
        const catStr = String(row[2] ?? '').trim();
        const vehiclePond = String(row[3] ?? 'None').trim() || 'None';
        const desc = String(row[4] ?? '').trim();
        const amt = numVal(row[5]);
        const note = String(row[6] ?? '').trim();

        if (/opening balance/i.test(typeStr) || /opening balance/i.test(catStr)) {
          openingBalanceFound = amt;
          continue;
        }
        if (amt <= 0 || (!catStr && !desc)) continue;

        const category = mapCategory(catStr || typeStr);
        const isTankBuy =
          category === 'Fuel Buy' &&
          (/main tank/i.test(vehiclePond) || /purchase in/i.test(desc));

        expCount++;
        entries.push({
          id: `gs-exp-${Date.now()}-${i}`,
          date: normalizeSheetDate(row[0], fallbackDate),
          voucher: `GIE-${String(expCount).padStart(3, '0')}`,
          sheetTarget: 'Daily income and expense',
          category,
          visibility: category === 'Personal' ? 'director_only' : 'team',
          fuelBuyMode:
            category === 'Fuel Buy'
              ? isTankBuy
                ? 'tank_purchase'
                : 'direct_refill'
              : undefined,
          description: desc || catStr,
          clientOrVendor: vehiclePond !== 'None' ? vehiclePond : desc || catStr,
          node: vehiclePond,
          note: note || undefined,
          volumeLabel: note || '-',
          amount: amt,
          paidAmount: amt,
          status: 'Paid',
          auditNote: 'Synced from Sheets',
        });
      }
    }
  });

  return {
    entries,
    openingBalanceFound,
    summary: `${salesCount} sales + ${expCount} cash-flow rows pulled from Google Sheets`,
  };
}

export async function pushToGoogleSheets(
  spreadsheetIdInput: string,
  accessToken: string,
  state: OpsStoreState,
  metrics: ComputedOpsMetrics,
  tabs: { salesTab: string; expenseTab: string; fuelTab?: string },
): Promise<{ updatedCells: number }> {
  const spreadsheetId = extractSpreadsheetId(spreadsheetIdInput);

  const salesRows: Array<Array<string | number>> = [
    [
      'Date',
      'ယာဉ်အမှတ်',
      'ဝယ်သူအမည်',
      'ပေးပို့မည့်နေရာ',
      'Pond',
      'Code',
      'Item Name',
      'ရေတွက်ပုံ',
      'င်းအရေအတွက်',
      'နှုန်း',
      'ပမာဏ ရရှိငွေ',
      'ပို့ဆောင်ခ ကားဈေးနှုန်း',
      'Total Amount',
      'Payment Satus',
      'Note',
    ],
    ...state.ledger
      .filter((e) => e.sheetTarget === 'Daily Sales K')
      .map((e) => [
        formatDateCellB2(e.date),
        e.vehicleNo ?? '',
        e.clientOrVendor,
        e.destination ?? '',
        e.node.replace(/[^0-9]/g, '') || '1',
        e.itemCode ?? '0001',
        e.itemName ?? 'sand',
        'kyin',
        e.qtyKyin ?? 0,
        e.unitRate ?? 0,
        e.materialAmount ?? Math.max(0, e.amount - (e.transportCharge ?? 0)),
        e.transportCharge ?? 0,
        e.amount,
        e.status,
        e.note ?? '',
      ]),
  ];

  const expenseRows: Array<Array<string | number>> = [
    [
      'Date',
      'Type',
      'Category',
      'Vehicle / Pond',
      'Descrition',
      'Amount',
      'Note',
      '',
      'Summary',
      formatDateCellB2(state.settings.activeDate),
    ],
    [
      formatDateCellB2(state.settings.activeDate),
      'Opening Balance',
      'Opening Balance',
      'None',
      'Balance brought forward',
      state.settings.openingBalance,
      '',
      '',
      'opening balance',
      state.settings.openingBalance,
    ],
    ...state.ledger
      .filter((e) => e.sheetTarget === 'Daily income and expense')
      .map((e, i) => {
        const rightLabel =
          i === 0 ? 'Cash In' : i === 1 ? 'Cash Out' : i === 2 ? 'Net Cash' : '';
        const rightVal =
          i === 0
            ? metrics.todayCashIn
            : i === 1
              ? metrics.todayCashOut
              : i === 2
                ? metrics.endingCashBalance
                : '';
        return [
          formatDateCellB2(e.date),
          e.category === 'Credit Collection' ? 'Income' : 'Expense',
          e.category === 'Labour' ? 'labour' : e.category,
          e.node,
          e.description,
          e.amount,
          e.note ?? (e.receiptUrl ? 'photo attached' : ''),
          '',
          rightLabel,
          rightVal,
        ];
      }),
  ];

  const dataBatch: Array<{ range: string; values: Array<Array<string | number>> }> = [
    {
      range: `'${tabs.salesTab.replace(/'/g, "''")}'!A1`,
      values: salesRows,
    },
    {
      range: `'${tabs.expenseTab.replace(/'/g, "''")}'!A1`,
      values: expenseRows,
    },
  ];

  if (tabs.fuelTab) {
    const fuelRows: Array<Array<string | number>> = [
      [
        'Date',
        'Tank ID',
        'Action',
        'Target Asset',
        'Qty Gal',
        'Unit Price',
        'Amount',
        'Note',
        '',
        'Vehicle ID',
        'Morning Dip Gal',
        'Added from Tank',
        'Evening Dip Gal',
        'Actual Used Gal',
        'Trips / Hrs',
        'Remark',
      ],
      ...state.vehicles.map((v, idx) => {
        const used = Math.max(0, v.morningDipGal + v.addedGal - v.eveningDipGal);
        const tankAction = idx === 0 ? 'Purchase In' : 'Dispense out';
        const tankTarget = idx === 0 ? state.fuelTank.tankId : v.name;
        const tankQty = idx === 0 ? state.fuelTank.bulkInflowGal : v.addedGal;
        return [
          formatDateCellB2(state.fuelTank.date),
          state.fuelTank.tankId,
          tankAction,
          tankTarget,
          tankQty,
          state.fuelTank.unitCostPerGal,
          tankQty * state.fuelTank.unitCostPerGal,
          v.remark ?? '',
          '',
          v.name,
          v.morningDipGal,
          v.addedGal,
          v.eveningDipGal,
          used,
          v.outputUnits,
          v.remark ?? '',
        ];
      }),
    ];
    dataBatch.push({
      range: `'${tabs.fuelTab.replace(/'/g, "''")}'!A1`,
      values: fuelRows,
    });
  }

  const res = await fetch(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: dataBatch,
    }),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json?.error?.message || 'Failed to push operational ledger to Google Sheets.');
  }

  return { updatedCells: Number(json.totalUpdatedCells) || 0 };
}
