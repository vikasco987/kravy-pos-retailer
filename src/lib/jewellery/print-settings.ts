export interface JewelleryPrintSettings {
  // Business Header
  showBusinessName: boolean;
  showBusinessAddress: boolean;
  showMobile: boolean;
  // Document Info
  showDocumentTitle: boolean;
  showBillNumber: boolean;
  showDate: boolean;
  showCustomerName: boolean;
  showCustomerPhone: boolean;
  // Metal Rates
  showGoldRate: boolean;
  showSilverRate: boolean;
  // Item Details
  showItemName: boolean;
  showMetal: boolean;
  showGrossWeight: boolean;
  showLessWeight: boolean;
  showNetWeight: boolean;
  showTunch: boolean;
  showFineWeight: boolean;
  showMetalRate: boolean;
  showLabourAmount: boolean;
  showLabourRate: boolean;
  showItemAmount: boolean;
  // Totals & Balances
  showTotalFine: boolean;
  showTotalLabour: boolean;
  showOldBalance: boolean;
  showJamaDetails: boolean;
  showRemainingBaki: boolean;
  // Payment
  showPaymentDetails: boolean;
  // Footer
  showThankYou: boolean;
  customFooterText: string;
  // Design
  paperSize: "58mm" | "80mm" | "A5" | "A4";
}

export const DEFAULT_JEWELLERY_PRINT_SETTINGS: JewelleryPrintSettings = {
  showBusinessName: true,
  showBusinessAddress: true,
  showMobile: true,
  showDocumentTitle: true,
  showBillNumber: true,
  showDate: true,
  showCustomerName: true,
  showCustomerPhone: true,
  showGoldRate: true,
  showSilverRate: true,
  showItemName: true,
  showMetal: true,
  showGrossWeight: true,
  showLessWeight: true,
  showNetWeight: true,
  showTunch: true,
  showFineWeight: true,
  showMetalRate: true,
  showLabourAmount: true,
  showLabourRate: true,
  showItemAmount: true,
  showTotalFine: true,
  showTotalLabour: true,
  showOldBalance: true,
  showJamaDetails: true,
  showRemainingBaki: true,
  showPaymentDetails: true,
  showThankYou: true,
  customFooterText: "Thank You! Visit Again",
  paperSize: "58mm",
};

const STORAGE_KEY = "kravy_jewellery_print_settings_v1";

export function loadJewelleryPrintSettings(): JewelleryPrintSettings {
  if (typeof window === "undefined") return DEFAULT_JEWELLERY_PRINT_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_JEWELLERY_PRINT_SETTINGS;
    return { ...DEFAULT_JEWELLERY_PRINT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_JEWELLERY_PRINT_SETTINGS;
  }
}

export function saveJewelleryPrintSettings(settings: JewelleryPrintSettings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {}
}
