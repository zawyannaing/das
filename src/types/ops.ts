export type TimeHorizon = 'today' | 'yesterday' | 'week' | 'month';

export type UserRole = 'director' | 'clerk';

export type LedgerCategory =
  | 'Income'
  | 'Expense'
  | 'Credit Collection'
  | 'Fuel Buy'
  | 'Labour'
  | 'Maintenance'
  | 'Loan Repayment'
  | 'Office Use'
  | 'Other'
  | 'Refund Adjustment'
  | 'Personal';

export type SheetTarget = 'Daily Sales K' | 'Daily income and expense';

export type PaymentStatus = 'Paid' | 'Unpaid' | 'Partial';

export type LedgerFilterTab =
  | 'all'
  | 'Income'
  | 'Expense'
  | 'Unpaid'
  | 'Pond 1'
  | 'Pond 2'
  | 'Fuel'
  | 'Personal';

export interface LedgerEntry {
  id: string;
  date: string; // YYYY-MM-DD
  voucher: string;
  sheetTarget: SheetTarget;
  category: LedgerCategory;
  visibility?: 'team' | 'director_only';
  description: string;
  clientOrVendor: string;
  node: string; // 'Pond 1' | 'Pond 2' | '1P-7978' | '2R-8945' | 'Sand Boat' | 'Office Car' | 'Main Tank' | 'None' | 'Personal'
  vehicleId?: string;
  vehicleNo?: string; // ယာဉ်အမှတ် (e.g. 9E-9825, 1P-7978, 2R-8945)
  destination?: string; // ပေးပို့မည့်နေရာ (MLD, SPT, S N T)
  itemCode?: string; // 0001
  itemName?: string; // sand
  unitRate?: number; // နှုန်း (35,000 / 30,000)
  materialAmount?: number; // ပမာဏ ရရှိငွေ
  transportCharge?: number; // ပို့ဆောင်ခ ကားဈေးနှုန်း
  fuelBuyMode?: 'tank_purchase' | 'direct_refill';
  note?: string;
  volumeLabel: string;
  qtyKyin?: number;
  qtyGal?: number;
  amount: number; // Total Amount
  paidAmount: number;
  status: PaymentStatus;
  auditNote: string;
  linkedSaleId?: string;
  receiptUrl?: string;
  receiptCaption?: string;
  staffId?: string;
  createdBy?: string;
}

export interface PondState {
  id: 1 | 2;
  name: string;
  burmeseName: string;
  status: 'Selling' | 'Filling';
  stockKyin: number;
  capacityKyin: number;
  todayInflowKyin: number;
  todayDispatchedKyin: number;
  activeVessel: string;
  lowStockThreshold: number;
}

export interface FuelTankSnapshot {
  date: string;
  tankId: string;
  capacityGal: number;
  morningDipGal: number;
  bulkInflowGal: number;
  dispensedToFleetGal: number;
  eveningDipGal: number;
  unitCostPerGal: number; // MMK per gallon
}

export interface VehicleTelemetry {
  id: string;
  name: string;
  burmeseName: string;
  driver: string;
  type: 'truck' | 'boat' | 'dozer' | 'car';
  morningDipGal: number;
  addedGal: number;
  eveningDipGal: number;
  outputUnits: number;
  outputUnitLabel: 'Trips' | 'Engine Hrs';
  baselineMaxBurnPerUnit: number;
  attributedRevenue: number;
  maintenanceCost: number;
  maintenanceNote: string;
  remark?: string;
}

export interface StaffMember {
  id: string;
  name: string;
  burmeseName: string;
  roleTitle: string; // Driver, Mechanic, Dozer Operator, Boat Crew
  assignedVehicle?: string;
  wageType: 'daily' | 'trip';
  baseRateMmk: number;
  loanBalanceMmk: number;
  totalAdvancesMmk: number;
  totalRepaidMmk: number;
  totalWagesPaidMmk: number;
  unitsWorked: number;
  lastPaidDate?: string;
  notes?: string;
}

export interface WorkspaceMember {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  addedBy: string;
}

export interface WorkspaceInvite {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  addedBy: string;
}

export interface OpsSettings {
  activeDate: string; // YYYY-MM-DD (Cell B2)
  openingBalance: number; // Previous day carry-forward cash float
  pumpingCostMmk: number;
  pumpingKyinUnit: number;
  spreadsheetId?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  content: string;
  timestamp: string;
}

export interface OpsStoreState {
  version: number;
  settings: OpsSettings;
  ponds: [PondState, PondState];
  fuelTank: FuelTankSnapshot;
  vehicles: VehicleTelemetry[];
  staff: StaffMember[];
  ledger: LedgerEntry[];
  telegramBriefing: {
    content: string;
    generatedAt: string;
    isAiGenerated: boolean;
  };
}

export interface ComputedVehiclePnL {
  vehicle: VehicleTelemetry;
  actualUsedGal: number;
  burnPerUnit: number;
  isFlagged: boolean;
  fuelCostMmk: number;
  netProfitMmk: number;
  marginPercent: number;
}

export interface ComputedOpsMetrics {
  horizonLabel: string;
  totalRevenue: number;
  totalVolumeKyin: number;
  totalTransportCharge: number;
  paidRevenue: number;
  unpaidRevenue: number;
  paidPercent: number;
  creditPercent: number;
  fuelBurnGal: number;
  fuelBurnCost: number;
  directFuelCost: number;
  laborExpense: number;
  siteMaintExpense: number;
  otherOpExpense: number;
  trueBusinessExpense: number;
  trueNetProfit: number;
  netMarginPercent: number;
  allTimeReceivables: number;
  overdue14Count: number;
  overdue7to14Count: number;
  personalExpense: number;
  // Cash flow reconciliation (for active operating date)
  openingBalance: number;
  todayPaidSalesCash: number;
  todayCreditCollected: number;
  todayCashIn: number;
  todayOpsCashOut: number;
  todayFuelBuyCashOut: number;
  todayCashOut: number;
  endingCashBalance: number;
  dayNetCashDelta: number;
  // Fuel audit
  fleetFuelAddedTotal: number;
  tankDispensedVarianceGal: number;
  tankPhysicalVarianceGal: number;
  isTankBalanced: boolean;
  flaggedVehicles: ComputedVehiclePnL[];
  vehiclePnLs: ComputedVehiclePnL[];
  // 7-day chart series ending on activeDate
  dailyChartSeries: Array<{
    date: string;
    label: string;
    revenue: number;
    burn: number;
    isToday: boolean;
  }>;
}
