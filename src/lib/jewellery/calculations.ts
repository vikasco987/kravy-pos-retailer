/**
 * Isolated Jewellery Calculation Engine
 * Decimal-safe weight, purity (tunch), rate, labour, Jama & Baki calculations.
 * Completely independent from Retail/Restaurant billing engines.
 */

export type MetalType = "GOLD" | "SILVER";
export type RateUnit = "PER_GRAM" | "PER_10G" | "PER_KG";
export type LabourType = "PER_GRAM" | "PER_10G" | "PER_KG" | "FIXED" | "PERCENT";

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export interface MetalOutstandingLot {
  lotId: string;
  metalType: MetalType;
  originalWeight: number;
  settledWeight: number;
  remainingWeight: number;
  historicalRate: number;
  rateUnit: RateUnit;
  originalHistoricalValue: number;
  remainingHistoricalValue: number;
  transactionDate: string;
  referenceBillNumber: string;
}

export function calculateMetalLotValuation(
  lot: MetalOutstandingLot,
  currentMarketRate: number,
  currentRateUnit: RateUnit,
  weightPrecision: number = 3
) {
  const remWeight = roundTo(Math.max(0, Number(lot.remainingWeight) || 0), weightPrecision);
  const histRatePerG = getRatePerGram(lot.historicalRate, lot.rateUnit);
  const currRatePerG = getRatePerGram(currentMarketRate, currentRateUnit);
  const historicalValue = roundTo(remWeight * histRatePerG, 2);
  const currentMarketValue = roundTo(remWeight * currRatePerG, 2);
  return {
    remainingWeight: remWeight,
    historicalRatePerGram: roundTo(histRatePerG, 2),
    historicalValue,
    currentRatePerGram: roundTo(currRatePerG, 2),
    currentMarketValue,
  };
}

export function settleMetalLotsFIFO(
  lots: MetalOutstandingLot[],
  settleWeight: number,
  weightPrecision: number = 3
) {
  let remainingToSettle = Math.max(0, Number(settleWeight) || 0);
  const updatedLots: MetalOutstandingLot[] = [];
  const settlements: { lotId: string; referenceBillNumber: string; settledWeight: number; historicalValueSettled: number }[] = [];

  for (const lot of lots) {
    const lotRem = Math.max(0, Number(lot.remainingWeight) || 0);
    if (remainingToSettle <= 0 || lotRem <= 0) {
      updatedLots.push(lot);
      continue;
    }
    const take = roundTo(Math.min(lotRem, remainingToSettle), weightPrecision);
    const nextRem = roundTo(Math.max(0, lotRem - take), weightPrecision);
    const histRatePerG = getRatePerGram(lot.historicalRate, lot.rateUnit);
    const histSettled = roundTo(take * histRatePerG, 2);
    const nextHistVal = roundTo(nextRem * histRatePerG, 2);

    updatedLots.push({
      ...lot,
      settledWeight: roundTo((lot.settledWeight || 0) + take, weightPrecision),
      remainingWeight: nextRem,
      remainingHistoricalValue: nextHistVal,
    });
    settlements.push({
      lotId: lot.lotId,
      referenceBillNumber: lot.referenceBillNumber,
      settledWeight: take,
      historicalValueSettled: histSettled,
    });
    remainingToSettle = roundTo(Math.max(0, remainingToSettle - take), weightPrecision);
  }

  return { updatedLots, settlements, unallocatedWeight: remainingToSettle };
}

export interface JewelleryRateConfig {
  goldRate: number;
  goldRateUnit: RateUnit;
  silverRate: number;
  silverRateUnit: RateUnit;
  weightPrecision: number;
}

export type JamaTransactionType = "GOLD_JAMA" | "SILVER_JAMA" | "JEWAR_WAPAS" | "KACHA_SONA";

export interface JewelleryJamaInput {
  jamaType: JamaTransactionType;
  metalType: MetalType;
  itemName?: string;
  grossWeight: number;
  lessWeight: number;
  tunch: number;
  transactionDate?: string;
}

export interface CalculatedJamaEntry extends JewelleryJamaInput {
  netWeight: number;
  fineWeight: number;
}

export function calculateJamaEntry(
  input: JewelleryJamaInput,
  precision: number = 3
): CalculatedJamaEntry {
  const gross = Math.max(0, Number(input.grossWeight) || 0);
  const less = Math.max(0, Number(input.lessWeight) || 0);
  const netWeight = roundTo(Math.max(0, gross - less), precision);
  const tunch = Math.max(0, Number(input.tunch) || 0);
  const fineWeight = roundTo(netWeight * (tunch / 100), precision);

  return {
    ...input,
    grossWeight: roundTo(gross, precision),
    lessWeight: roundTo(less, precision),
    netWeight,
    tunch,
    fineWeight,
  };
}

export interface JewelleryItemInput {
  itemName: string;
  metalType: MetalType;
  grossWeight: number;
  lessWeight: number;
  tunch: number;
  labourType: LabourType;
  labourRate: number;
  labCharge?: number;
  customAmount?: number;
  customRate?: number;
}

export interface CalculatedJewelleryItem extends JewelleryItemInput {
  netWeight: number;
  fineWeight: number;
  ratePerGram: number;
  metalAmount: number;
  labourAmount: number;
  itemAmount: number;
}

export function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Safely parses traditional jewellery Less weight expressions like "1.7*11+2*4" or "3.2x19 + 2.4x17"
 * without using eval(). Returns total numeric less weight.
 */
export function parseLessExpression(expr: string | number, precision: number = 3): number {
  if (typeof expr === "number") return roundTo(Math.max(0, expr), precision);
  const cleaned = String(expr || "").trim();
  if (!cleaned) return 0;
  // Allow only digits, dots, +, *, x, X, and whitespace
  if (!/^[0-9.+\-*xX\s]+$/.test(cleaned)) {
    const fallback = Number(cleaned);
    return Number.isFinite(fallback) ? roundTo(Math.max(0, fallback), precision) : 0;
  }
  const terms = cleaned.split("+");
  let total = 0;
  for (const term of terms) {
    const trimmed = term.trim();
    if (!trimmed) continue;
    const factors = trimmed.split(/[*xX]/);
    let product = 1;
    let valid = true;
    for (const f of factors) {
      const n = Number(f.trim());
      if (!Number.isFinite(n) || n < 0) {
        valid = false;
        break;
      }
      product *= n;
    }
    if (valid) total += product;
  }
  return roundTo(Math.max(0, total), precision);
}

export function getRatePerGram(rate: number, unit: RateUnit): number {
  if (!Number.isFinite(rate) || rate <= 0) return 0;
  if (unit === "PER_GRAM") return rate;
  return unit === "PER_KG" ? rate / 1000 : rate / 10;
}

export function validateJewelleryItemInput(input: JewelleryItemInput): string | null {
  const lRate = Number(input.labourRate);
  if (Number.isNaN(lRate) || lRate < 0) {
    return `Invalid labour rate (${input.labourRate}) for "${input.itemName || "item"}": cannot be negative.`;
  }
  if (input.labourType === "PERCENT" && lRate > 100) {
    return `Invalid labour percentage (${lRate}%) for "${input.itemName || "item"}": must be between 0% and 100%.`;
  }
  return null;
}

export function calculateJewelleryItem(
  input: JewelleryItemInput,
  rates: JewelleryRateConfig
): CalculatedJewelleryItem {
  const precision = rates.weightPrecision ?? 3;
  const gross = Math.max(0, Number(input.grossWeight) || 0);
  const less = Math.max(0, Number(input.lessWeight) || 0);
  const netWeight = roundTo(Math.max(0, gross - less), precision);
  const tunch = Math.max(0, Number(input.tunch) || 0);
  const fineWeight = roundTo(netWeight * (tunch / 100), precision);

  const activeRate =
    input.customRate !== undefined && input.customRate > 0
      ? input.customRate
      : input.metalType === "GOLD"
      ? rates.goldRate
      : rates.silverRate;

  const activeUnit =
    input.metalType === "GOLD" ? rates.goldRateUnit : rates.silverRateUnit;

  const ratePerGram = getRatePerGram(activeRate, activeUnit);
  const metalAmount = roundTo(fineWeight * ratePerGram, 2);

  let labourAmount = 0;
  const lRate = Math.max(0, Number(input.labourRate) || 0);
  if (input.labourType === "PER_GRAM") {
    labourAmount = roundTo(fineWeight * lRate, 2);
  } else if (input.labourType === "PER_10G") {
    labourAmount = roundTo((fineWeight / 10) * lRate, 2);
  } else if (input.labourType === "PER_KG") {
    labourAmount = roundTo((fineWeight / 1000) * lRate, 2);
  } else if (input.labourType === "FIXED") {
    labourAmount = roundTo(lRate, 2);
  } else if (input.labourType === "PERCENT") {
    labourAmount = roundTo(metalAmount * (lRate / 100), 2);
  }

  const extraLab = Math.max(0, Number(input.labCharge) || 0);
  const extraCustom = Math.max(0, Number(input.customAmount) || 0);
  const itemAmount = roundTo(metalAmount + labourAmount + extraLab + extraCustom, 2);

  return {
    ...input,
    grossWeight: roundTo(gross, precision),
    lessWeight: roundTo(less, precision),
    netWeight,
    tunch,
    fineWeight,
    ratePerGram: roundTo(ratePerGram, 2),
    metalAmount,
    labourAmount,
    itemAmount,
  };
}

export interface EstimateSummaryInput {
  items: CalculatedJewelleryItem[];
  oldGoldBalance: number;
  oldSilverBalance: number;
  oldCashBalance: number;
  jamaGoldWeight: number;
  jamaSilverWeight: number;
  cashJama: number;
  rates: JewelleryRateConfig;
}

export interface EstimateSummaryResult {
  totalGoldFine: number;
  totalSilverFine: number;
  totalLabour: number;
  totalMetalAmount: number;
  finalAmount: number;
  bakiGold: number;
  bakiSilver: number;
  bakiCash: number;
  optionalTotalValuationInRupees: number;
}

export function calculateEstimateSummary(
  input: EstimateSummaryInput
): EstimateSummaryResult {
  const precision = input.rates.weightPrecision ?? 3;

  let totalGoldFine = 0;
  let totalSilverFine = 0;
  let totalLabour = 0;
  let totalMetalAmount = 0;

  for (const item of input.items) {
    if (item.metalType === "GOLD") totalGoldFine += item.fineWeight;
    else totalSilverFine += item.fineWeight;
    totalLabour += item.labourAmount;
    totalMetalAmount += item.metalAmount;
  }

  totalGoldFine = roundTo(totalGoldFine, precision);
  totalSilverFine = roundTo(totalSilverFine, precision);
  totalLabour = roundTo(totalLabour, 2);
  totalMetalAmount = roundTo(totalMetalAmount, 2);

  // Independent 3-balance tracking (Gold g, Silver g, Cash ₹)
  const bakiGold = roundTo(
    (Number(input.oldGoldBalance) || 0) + totalGoldFine - (Number(input.jamaGoldWeight) || 0),
    precision
  );
  const bakiSilver = roundTo(
    (Number(input.oldSilverBalance) || 0) + totalSilverFine - (Number(input.jamaSilverWeight) || 0),
    precision
  );

  // Cash bill = Total Labour / Making + Lab / Custom Amounts (metal is tracked independently in grams)
  const finalAmount = roundTo(totalLabour, 2);
  const bakiCash = roundTo(
    (Number(input.oldCashBalance) || 0) + totalLabour - (Number(input.cashJama) || 0),
    2
  );

  const goldPerGram = getRatePerGram(input.rates.goldRate, input.rates.goldRateUnit);
  const silverPerGram = getRatePerGram(input.rates.silverRate, input.rates.silverRateUnit);
  const optionalTotalValuationInRupees = roundTo(
    bakiCash + bakiGold * goldPerGram + bakiSilver * silverPerGram,
    2
  );

  return {
    totalGoldFine,
    totalSilverFine,
    totalLabour,
    totalMetalAmount,
    finalAmount,
    bakiGold,
    bakiSilver,
    bakiCash,
    optionalTotalValuationInRupees,
  };
}

export type ExchangeRateUnit = "PER_GRAM" | "PER_10G" | "PER_KG";

export interface JewelleryExchangeInput {
  metalType: MetalType;
  itemName: string;
  grossWeight: number;
  lessWeight: number;
  tunch: number;
  rate: number;
  rateUnit: ExchangeRateUnit;
  deductionPercent?: number;
  deductionAmount?: number;
  notes?: string;
  receivedDate?: string;
}

export interface CalculatedExchangeItem extends JewelleryExchangeInput {
  netWeight: number;
  fineWeight: number;
  ratePerGram: number;
  grossExchangeValue: number;
  deductionApplied: number;
  exchangeValue: number;
}

export function normalizeExchangeRatePerGram(rate: number, unit: ExchangeRateUnit): number {
  const r = Math.max(0, Number(rate) || 0);
  if (unit === "PER_10G") return r / 10;
  if (unit === "PER_KG") return r / 1000;
  return r;
}

export function calculateExchangeItem(
  input: JewelleryExchangeInput,
  precision: number = 3
): CalculatedExchangeItem {
  const gross = Math.max(0, Number(input.grossWeight) || 0);
  const less = Math.max(0, Number(input.lessWeight) || 0);
  const netWeight = roundTo(Math.max(0, gross - less), precision);
  const tunch = Math.max(0, Math.min(100, Number(input.tunch) || 0));
  const fineWeight = roundTo(netWeight * (tunch / 100), precision);
  const ratePerGram = normalizeExchangeRatePerGram(input.rate, input.rateUnit);
  const grossExchangeValue = roundTo(fineWeight * ratePerGram, 2);

  const dedPct = Math.max(0, Number(input.deductionPercent) || 0);
  const dedAmt = Math.max(0, Number(input.deductionAmount) || 0);
  const deductionApplied =
    dedPct > 0
      ? roundTo(grossExchangeValue * (dedPct / 100), 2)
      : roundTo(dedAmt, 2);

  const exchangeValue = roundTo(Math.max(0, grossExchangeValue - deductionApplied), 2);

  return {
    ...input,
    grossWeight: roundTo(gross, precision),
    lessWeight: roundTo(less, precision),
    netWeight,
    tunch,
    fineWeight,
    ratePerGram: roundTo(ratePerGram, 4),
    grossExchangeValue,
    deductionApplied,
    exchangeValue,
  };
}
