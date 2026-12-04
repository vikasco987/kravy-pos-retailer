export interface CustomChargeConfig {
  id: string;
  name: string;
  type: "PERCENT" | "FLAT";
  value: number;
  isActive: boolean;
  applyOn?: "SUBTOTAL" | "TOTAL";
}

export interface AppliedCustomCharge {
  id?: string;
  name: string;
  type: "PERCENT" | "FLAT";
  value: number;
  amount: number;
}

/**
 * Calculates the exact amount for a given charge on a taxable/base subtotal
 */
export function calculateChargeAmount(charge: { type: "PERCENT" | "FLAT"; value: number }, baseAmount: number): number {
  if (!charge || typeof charge.value !== "number") return 0;
  if (charge.type === "PERCENT") {
    return Number(((baseAmount * charge.value) / 100).toFixed(2));
  }
  return Number(Number(charge.value).toFixed(2));
}
