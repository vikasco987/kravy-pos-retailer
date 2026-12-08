export type JewelleryGstMode = "CGST_SGST" | "IGST";

export interface JewelleryTaxSettings {
  gstEnabled: boolean;
  gstMode: JewelleryGstMode;
  defaultGstPercent: number; // Standard Indian Jewellery GST is 3%
  defaultHsnCode: string; // Standard Indian Jewellery HSN is 7113
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branchName: string;
  upiId: string;
  itemGstOverrides: Record<string, number>; // key = itemName.toLowerCase(), value = %
}

export const DEFAULT_JEWELLERY_TAX_SETTINGS: JewelleryTaxSettings = {
  gstEnabled: false,
  gstMode: "CGST_SGST",
  defaultGstPercent: 3,
  defaultHsnCode: "7113",
  bankName: "",
  accountNumber: "",
  ifscCode: "",
  branchName: "",
  upiId: "",
  itemGstOverrides: {},
};

const STORAGE_KEY = "kravy_jewellery_tax_settings_v1";

export function loadJewelleryTaxSettings(): JewelleryTaxSettings {
  if (typeof window === "undefined") return DEFAULT_JEWELLERY_TAX_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_JEWELLERY_TAX_SETTINGS;
    return { ...DEFAULT_JEWELLERY_TAX_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_JEWELLERY_TAX_SETTINGS;
  }
}

export function saveJewelleryTaxSettings(settings: JewelleryTaxSettings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {}
}

export function calculateJewelleryGst(
  taxableAmount: number,
  gstPercent: number,
  mode: JewelleryGstMode
) {
  const base = Math.max(0, Number(taxableAmount) || 0);
  const pct = Math.max(0, Number(gstPercent) || 0);
  const totalGst = Math.round(((base * pct) / 100) * 100) / 100;

  if (mode === "IGST") {
    return {
      gstPercent: pct,
      cgstPercent: 0,
      sgstPercent: 0,
      igstPercent: pct,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: totalGst,
      totalGst,
      grandTotal: Math.round((base + totalGst) * 100) / 100,
    };
  }

  const halfPct = pct / 2;
  const halfAmt = Math.round((totalGst / 2) * 100) / 100;
  return {
    gstPercent: pct,
    cgstPercent: halfPct,
    sgstPercent: halfPct,
    igstPercent: 0,
    cgstAmount: halfAmt,
    sgstAmount: Math.round((totalGst - halfAmt) * 100) / 100,
    igstAmount: 0,
    totalGst,
    grandTotal: Math.round((base + totalGst) * 100) / 100,
  };
}
