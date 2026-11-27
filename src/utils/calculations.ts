import type {
  ComputedOpsMetrics,
  ComputedVehiclePnL,
  LedgerEntry,
  OpsStoreState,
  TimeHorizon,
} from '../types/ops';

export function formatMmk(amount: number): string {
  return Math.round(amount).toLocaleString('en-US');
}

export function formatCompactMmk(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${(abs / 1_000).toFixed(0)}K`;
  }
  return `${sign}${Math.round(abs)}`;
}

export function formatDateCellB2(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${Number(d)}.${Number(m)}.${y}`;
}

export function addDays(isoDate: string, deltaDays: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + deltaDays);
  return date.toISOString().slice(0, 10);
}

export function diffDays(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00Z`).getTime();
  const b = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

export function isDateInHorizon(
  entryDate: string,
  activeDate: string,
  horizon: TimeHorizon,
): boolean {
  if (horizon === 'today') return entryDate === activeDate;
  if (horizon === 'yesterday') return entryDate === addDays(activeDate, -1);
  if (horizon === 'week') {
    const start = addDays(activeDate, -6);
    return entryDate >= start && entryDate <= activeDate;
  }
  const start = addDays(activeDate, -29);
  return entryDate >= start && entryDate <= activeDate;
}

export function getOutstandingAmount(entry: LedgerEntry): number {
  if (entry.category !== 'Income') return 0;
  return Math.max(0, entry.amount - entry.paidAmount);
}

export function getHorizonLabel(horizon: TimeHorizon): string {
  switch (horizon) {
    case 'today':
      return 'Today / ယနေ့';
    case 'yesterday':
      return 'Yesterday / မနေ့က';
    case 'week':
      return '7 Days / ၇ ရက်';
    case 'month':
      return 'This Month / ယခုလ';
  }
}

export function isOperatingCashOutCategory(category: LedgerEntry['category']): boolean {
  return (
    category === 'Expense' ||
    category === 'Labour' ||
    category === 'Maintenance' ||
    category === 'Loan Repayment' ||
    category === 'Office Use' ||
    category === 'Other' ||
    category === 'Refund Adjustment'
  );
}

export function computeVehiclePnLs(
  state: OpsStoreState,
  horizonMultiplier = 1,
): ComputedVehiclePnL[] {
  const unitCost = state.fuelTank.unitCostPerGal;
  return state.vehicles.map((v) => {
    const actualUsedGal = Math.max(0, v.morningDipGal + v.addedGal - v.eveningDipGal);
    const burnPerUnit = v.outputUnits > 0 ? actualUsedGal / v.outputUnits : 0;
    const isFlagged = burnPerUnit > v.baselineMaxBurnPerUnit;
    const fuelCostMmk = Math.round(actualUsedGal * unitCost * horizonMultiplier);
    const attributedRev = Math.round(v.attributedRevenue * horizonMultiplier);
    const maint = Math.round(
      v.maintenanceCost * (horizonMultiplier > 1 ? Math.min(horizonMultiplier, 2.5) : 1),
    );
    const netProfitMmk = attributedRev - fuelCostMmk - maint;
    const marginPercent = attributedRev > 0 ? (netProfitMmk / attributedRev) * 100 : 0;

    return {
      vehicle: {
        ...v,
        attributedRevenue: attributedRev,
        maintenanceCost: maint,
      },
      actualUsedGal: Math.round(actualUsedGal * horizonMultiplier * 10) / 10,
      burnPerUnit,
      isFlagged,
      fuelCostMmk,
      netProfitMmk,
      marginPercent,
    };
  });
}

export function computeOpsMetrics(
  state: OpsStoreState,
  horizon: TimeHorizon,
): ComputedOpsMetrics {
  const { activeDate, openingBalance, pumpingCostMmk, pumpingKyinUnit } = state.settings;
  const horizonEntries = state.ledger.filter((e) =>
    isDateInHorizon(e.date, activeDate, horizon),
  );

  // Revenue metrics within selected horizon (Daily Sales K)
  const incomeEntries = horizonEntries.filter((e) => e.category === 'Income');
  const totalRevenue = incomeEntries.reduce((sum, e) => sum + e.amount, 0);
  const totalVolumeKyin =
    Math.round(incomeEntries.reduce((sum, e) => sum + (e.qtyKyin ?? 0), 0) * 100) / 100;
  const totalTransportCharge = incomeEntries.reduce(
    (sum, e) => sum + (e.transportCharge ?? 0),
    0,
  );
  const paidRevenue = incomeEntries.reduce((sum, e) => sum + e.paidAmount, 0);
  const unpaidRevenue = Math.max(0, totalRevenue - paidRevenue);
  const paidPercent = totalRevenue > 0 ? Math.round((paidRevenue / totalRevenue) * 100) : 0;
  const creditPercent = totalRevenue > 0 ? 100 - paidPercent : 0;

  // Fuel telemetry
  const dayMultiplier =
    horizon === 'today' ? 1 : horizon === 'yesterday' ? 0.9 : horizon === 'week' ? 4.5 : 14;

  const baseVehiclePnLs = computeVehiclePnLs(state, 1);
  const displayVehiclePnLs = computeVehiclePnLs(state, dayMultiplier);

  const fleetFuelAddedTotal = state.vehicles.reduce((sum, v) => sum + v.addedGal, 0);
  const tankDispensedVarianceGal =
    Math.round((state.fuelTank.dispensedToFleetGal - fleetFuelAddedTotal) * 100) / 100;
  const expectedEveningTank =
    state.fuelTank.morningDipGal +
    state.fuelTank.bulkInflowGal -
    state.fuelTank.dispensedToFleetGal;
  const tankPhysicalVarianceGal =
    Math.round((state.fuelTank.eveningDipGal - expectedEveningTank) * 100) / 100;
  const isTankBalanced =
    Math.abs(tankDispensedVarianceGal) < 0.01 && Math.abs(tankPhysicalVarianceGal) < 0.01;

  const fuelBurnGal =
    Math.round(displayVehiclePnLs.reduce((sum, v) => sum + v.actualUsedGal, 0) * 10) / 10;
  const dipFuelBurnCost = Math.round(fuelBurnGal * state.fuelTank.unitCostPerGal);

  // Direct Refill fuel buys (e.g. Office Car / Sand Boat direct station refills) count in operating burn,
  // whereas Main Tank Purchase In (tank_purchase) is strictly Inventory Capital!
  const directFuelCost = horizonEntries
    .filter((e) => e.category === 'Fuel Buy' && e.fuelBuyMode === 'direct_refill')
    .reduce((sum, e) => sum + e.amount, 0);

  const fuelBurnCost = dipFuelBurnCost + directFuelCost;

  // Dynamic pumping labor rate adjusts pond pumping labour entries carrying qtyKyin
  const baseRatePerKyin = 12000 / 5;
  const currentRatePerKyin =
    pumpingKyinUnit > 0 ? pumpingCostMmk / pumpingKyinUnit : baseRatePerKyin;
  const laborRateScale = currentRatePerKyin / baseRatePerKyin;

  const laborExpense = Math.round(
    horizonEntries
      .filter((e) => e.category === 'Labour')
      .reduce((sum, e) => sum + (e.qtyKyin ? e.amount * laborRateScale : e.amount), 0),
  );

  const siteMaintExpense = horizonEntries
    .filter(
      (e) =>
        e.category === 'Maintenance' ||
        (e.category === 'Expense' && e.node === 'Site Maint'),
    )
    .reduce((sum, e) => sum + e.amount, 0);

  const otherOpExpense = horizonEntries
    .filter(
      (e) =>
        (e.category === 'Expense' && e.node !== 'Site Maint') ||
        e.category === 'Loan Repayment' ||
        e.category === 'Office Use' ||
        e.category === 'Other' ||
        e.category === 'Refund Adjustment',
    )
    .reduce((sum, e) => sum + e.amount, 0);

  const trueBusinessExpense = fuelBurnCost + laborExpense + siteMaintExpense + otherOpExpense;
  const trueNetProfit = totalRevenue - trueBusinessExpense;
  const netMarginPercent = totalRevenue > 0 ? (trueNetProfit / totalRevenue) * 100 : 0;

  // Strictly isolated personal expense
  const personalExpense = horizonEntries
    .filter((e) => e.category === 'Personal')
    .reduce((sum, e) => sum + e.amount, 0);

  // All-time unpaid receivables & aging buckets
  const allUnpaidSales = state.ledger.filter(
    (e) => e.category === 'Income' && getOutstandingAmount(e) > 0,
  );
  const allTimeReceivables = allUnpaidSales.reduce(
    (sum, e) => sum + getOutstandingAmount(e),
    0,
  );
  const overdue14Count = allUnpaidSales.filter(
    (e) => diffDays(e.date, activeDate) > 14,
  ).length;
  const overdue7to14Count = allUnpaidSales.filter((e) => {
    const age = diffDays(e.date, activeDate);
    return age >= 7 && age <= 14;
  }).length;

  // Cash flow reconciliation for the selected operating day (matches Daily income and expense sheet!)
  const cashDate = horizon === 'yesterday' ? addDays(activeDate, -1) : activeDate;
  const cashDayEntries = state.ledger.filter((e) => e.date === cashDate);

  const todayPaidSalesCash = cashDayEntries
    .filter((e) => e.category === 'Income')
    .reduce((sum, e) => sum + e.paidAmount, 0);

  const todayCreditCollected = cashDayEntries
    .filter((e) => e.category === 'Credit Collection')
    .reduce((sum, e) => sum + e.amount, 0);

  const todayCashIn = todayPaidSalesCash + todayCreditCollected;

  const todayOpsCashOut = Math.round(
    cashDayEntries
      .filter((e) => isOperatingCashOutCategory(e.category))
      .reduce((sum, e) => {
        if (e.category === 'Labour' && e.qtyKyin) return sum + e.amount * laborRateScale;
        return sum + e.amount;
      }, 0),
  );

  const todayFuelBuyCashOut = cashDayEntries
    .filter((e) => e.category === 'Fuel Buy')
    .reduce((sum, e) => sum + e.amount, 0);

  const todayCashOut = todayOpsCashOut + todayFuelBuyCashOut;
  const dayNetCashDelta = todayCashIn - todayCashOut;
  const endingCashBalance = openingBalance + dayNetCashDelta;

  // 7-day chart series ending on activeDate
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const todayBaseFuelCost = Math.round(
    baseVehiclePnLs.reduce((sum, v) => sum + v.actualUsedGal, 0) * state.fuelTank.unitCostPerGal,
  );

  const dailyChartSeries = Array.from({ length: 7 }, (_, i) => {
    const offset = i - 6;
    const date = addDays(activeDate, offset);
    const dObj = new Date(`${date}T00:00:00Z`);
    const label =
      offset === 0 ? 'Today' : offset === -1 ? 'Yesterday' : dayNames[dObj.getUTCDay()];
    const dayTx = state.ledger.filter((e) => e.date === date);
    const rev = dayTx
      .filter((e) => e.category === 'Income')
      .reduce((s, e) => s + e.amount, 0);
    const opBurn = dayTx
      .filter(
        (e) =>
          isOperatingCashOutCategory(e.category) ||
          (e.category === 'Fuel Buy' && e.fuelBuyMode === 'direct_refill'),
      )
      .reduce((s, e) => s + e.amount, 0);
    const estFuelBurn = offset === 0 ? todayBaseFuelCost : rev > 0 ? Math.round(todayBaseFuelCost * 0.7) : 0;
    return {
      date,
      label,
      revenue: rev,
      burn: opBurn + estFuelBurn,
      isToday: offset === 0,
    };
  });

  return {
    horizonLabel: getHorizonLabel(horizon),
    totalRevenue,
    totalVolumeKyin,
    totalTransportCharge,
    paidRevenue,
    unpaidRevenue,
    paidPercent,
    creditPercent,
    fuelBurnGal,
    fuelBurnCost,
    directFuelCost,
    laborExpense,
    siteMaintExpense,
    otherOpExpense,
    trueBusinessExpense,
    trueNetProfit,
    netMarginPercent,
    allTimeReceivables,
    overdue14Count,
    overdue7to14Count,
    personalExpense,
    openingBalance,
    todayPaidSalesCash,
    todayCreditCollected,
    todayCashIn,
    todayOpsCashOut,
    todayFuelBuyCashOut,
    todayCashOut,
    endingCashBalance,
    dayNetCashDelta,
    fleetFuelAddedTotal,
    tankDispensedVarianceGal,
    tankPhysicalVarianceGal,
    isTankBalanced,
    flaggedVehicles: baseVehiclePnLs.filter((v) => v.isFlagged),
    vehiclePnLs: displayVehiclePnLs,
    dailyChartSeries,
  };
}

export function buildLiveBriefingFallbackText(
  state: OpsStoreState,
  metrics: ComputedOpsMetrics,
): string {
  const dateDisplay = formatDateCellB2(state.settings.activeDate);
  const sellingPond = state.ponds.find((p) => p.status === 'Selling') ?? state.ponds[0];
  const fillingPond = state.ponds.find((p) => p.status === 'Filling') ?? state.ponds[1];
  const overdueClients = state.ledger
    .filter(
      (e) =>
        e.category === 'Income' &&
        getOutstandingAmount(e) > 0 &&
        diffDays(e.date, state.settings.activeDate) > 14,
    )
    .map(
      (e) =>
        `${e.clientOrVendor} (${formatMmk(getOutstandingAmount(e))} MMK, ${diffDays(e.date, state.settings.activeDate)}d)`,
    );

  const fuelStatusLine =
    metrics.flaggedVehicles.length > 0
      ? metrics.flaggedVehicles
          .map(
            (v) =>
              `${v.vehicle.name} burned ${v.actualUsedGal} Gal over ${v.vehicle.outputUnits} ${v.vehicle.outputUnitLabel} (${v.burnPerUnit.toFixed(1)} vs ${v.vehicle.baselineMaxBurnPerUnit} baseline)`,
          )
          .join('; ')
      : 'All fleet vehicles operating within normal fuel burn baselines.';

  const tankLine = metrics.isTankBalanced
    ? `Main Tank dispense (${state.fuelTank.dispensedToFleetGal} Gal) balanced (0.00 Gal variance)`
    : `Main Tank variance ALERT: ${metrics.tankDispensedVarianceGal.toFixed(2)} Gal dispense delta`;

  return `မင်္ဂလာပါ ဆရာ။ ယနေ့ (${dateDisplay}) ညနေခင်း Smart Ledger Ops လုပ်ငန်းအကျဉ်းချုပ် ဖြစ်ပါသည်-

• Daily Sales K: ${formatMmk(metrics.totalRevenue)} MMK (${metrics.totalVolumeKyin} Kyin · Transport ${formatMmk(metrics.totalTransportCharge)} MMK) — Paid ${formatMmk(metrics.paidRevenue)} / Unpaid ${formatMmk(metrics.unpaidRevenue)}
• Cash Drawer Reconciliation: Opening ${formatMmk(metrics.openingBalance)} + Cash In ${formatMmk(metrics.todayCashIn)} - Cash Out ${formatMmk(metrics.todayCashOut)} = Ending ${formatMmk(metrics.endingCashBalance)} MMK (Day Net ${metrics.dayNetCashDelta >= 0 ? '+' : ''}${formatMmk(metrics.dayNetCashDelta)})
• True Operating Burn: ${formatMmk(metrics.trueBusinessExpense)} MMK (Main Tank bulk refills excluded as inventory capital)
• Personal Draw (Isolated): ${formatMmk(metrics.personalExpense)} MMK

Fuel Audit: ${tankLine}. ${fuelStatusLine}
Sand Ponds: ${sellingPond.name} (${sellingPond.burmeseName}) active selling at ${sellingPond.stockKyin} Kyin; ${fillingPond.name} filling at ${fillingPond.stockKyin} Kyin (+${fillingPond.todayInflowKyin} Kyin today).
Receivables: All-Time Open ${formatMmk(metrics.allTimeReceivables)} MMK${overdueClients.length > 0 ? ` · Overdue >14d: ${overdueClients.join(', ')}` : ' · No accounts overdue >14 days.'}`;
}

export function buildAiContextSnapshot(
  state: OpsStoreState,
  metrics: ComputedOpsMetrics,
  horizon: TimeHorizon,
) {
  const unpaidAccounts = state.ledger
    .filter((e) => e.category === 'Income' && getOutstandingAmount(e) > 0)
    .map((e) => ({
      voucher: e.voucher,
      date: e.date,
      client: e.clientOrVendor,
      vehicleNo: e.vehicleNo,
      destination: e.destination,
      outstandingMmk: getOutstandingAmount(e),
      daysAging: diffDays(e.date, state.settings.activeDate),
    }));

  return {
    activeDate: state.settings.activeDate,
    selectedHorizon: horizon,
    pumpingFormula: `${state.settings.pumpingCostMmk} MMK per ${state.settings.pumpingKyinUnit} Kyin`,
    kpis: {
      totalRevenueMmk: metrics.totalRevenue,
      totalVolumeKyin: metrics.totalVolumeKyin,
      totalTransportChargeMmk: metrics.totalTransportCharge,
      paidRevenueMmk: metrics.paidRevenue,
      unpaidRevenueMmk: metrics.unpaidRevenue,
      fuelBurnGal: metrics.fuelBurnGal,
      fuelBurnCostMmk: metrics.fuelBurnCost,
      laborExpenseMmk: metrics.laborExpense,
      siteMaintExpenseMmk: metrics.siteMaintExpense,
      otherOpExpenseMmk: metrics.otherOpExpense,
      trueBusinessExpenseMmk: metrics.trueBusinessExpense,
      trueNetProfitMmk: metrics.trueNetProfit,
      netMarginPercent: Number(metrics.netMarginPercent.toFixed(1)),
      personalExpenseIsolatedMmk: metrics.personalExpense,
      allTimeReceivablesMmk: metrics.allTimeReceivables,
    },
    cashFlow: {
      openingBalanceMmk: metrics.openingBalance,
      todayCashInMmk: metrics.todayCashIn,
      todayPaidSalesCashMmk: metrics.todayPaidSalesCash,
      todayCreditCollectedMmk: metrics.todayCreditCollected,
      todayCashOutMmk: metrics.todayCashOut,
      endingCashBalanceMmk: metrics.endingCashBalance,
      dayNetDeltaMmk: metrics.dayNetCashDelta,
    },
    sandPonds: state.ponds.map((p) => ({
      name: p.name,
      status: p.status,
      stockKyin: p.stockKyin,
      capacityKyin: p.capacityKyin,
      todayInflowKyin: p.todayInflowKyin,
      todayDispatchedKyin: p.todayDispatchedKyin,
      lowStockAlert: p.status === 'Selling' && p.stockKyin < p.lowStockThreshold,
    })),
    fuelAudit: {
      mainTank: state.fuelTank,
      fleetFuelAddedTotalGal: metrics.fleetFuelAddedTotal,
      dispensedVarianceGal: metrics.tankDispensedVarianceGal,
      physicalDipVarianceGal: metrics.tankPhysicalVarianceGal,
      isBalanced: metrics.isTankBalanced,
      vehicles: metrics.vehiclePnLs.map((v) => ({
        name: v.vehicle.name,
        driver: v.vehicle.driver,
        actualUsedGal: v.actualUsedGal,
        output: `${v.vehicle.outputUnits} ${v.vehicle.outputUnitLabel}`,
        burnPerUnit: Number(v.burnPerUnit.toFixed(2)),
        baselineMaxBurnPerUnit: v.vehicle.baselineMaxBurnPerUnit,
        flagged: v.isFlagged,
        attributedRevenueMmk: v.vehicle.attributedRevenue,
        fuelCostMmk: v.fuelCostMmk,
        maintenanceCostMmk: v.vehicle.maintenanceCost,
        netProfitMmk: v.netProfitMmk,
        marginPercent: Number(v.marginPercent.toFixed(1)),
      })),
    },
    unpaidReceivables: unpaidAccounts,
    recentLedgerEntries: state.ledger.slice(0, 20).map((e) => ({
      date: e.date,
      voucher: e.voucher,
      category: e.category,
      description: e.description,
      clientOrVendor: e.clientOrVendor,
      vehicleNo: e.vehicleNo,
      destination: e.destination,
      node: e.node,
      amountMmk: e.amount,
      transportChargeMmk: e.transportCharge,
      paidAmountMmk: e.paidAmount,
      status: e.status,
    })),
  };
}
