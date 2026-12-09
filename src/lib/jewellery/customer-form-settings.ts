export interface JewelleryCustomerFormSettings {
  showAlternatePhone: boolean;
  showEmail: boolean;
  showCustomerType: boolean;
  showGstin: boolean;
  showBusinessName: boolean;
  showAddress: boolean;
  showState: boolean;
  showPinCode: boolean;
  showPan: boolean;
  showNotes: boolean;
}

export const DEFAULT_CUSTOMER_FORM_SETTINGS: JewelleryCustomerFormSettings = {
  showAlternatePhone: false,
  showEmail: false,
  showCustomerType: true,
  showGstin: true,
  showBusinessName: true,
  showAddress: true,
  showState: true,
  showPinCode: true,
  showPan: false,
  showNotes: false,
};

const KEY = "kravy_jewellery_customer_form_settings_v1";

export function loadCustomerFormSettings(): JewelleryCustomerFormSettings {
  if (typeof window === "undefined") return DEFAULT_CUSTOMER_FORM_SETTINGS;
  try {
    const raw = localStorage.getItem(KEY);
    return raw
      ? { ...DEFAULT_CUSTOMER_FORM_SETTINGS, ...JSON.parse(raw) }
      : DEFAULT_CUSTOMER_FORM_SETTINGS;
  } catch {
    return DEFAULT_CUSTOMER_FORM_SETTINGS;
  }
}

export function saveCustomerFormSettings(s: JewelleryCustomerFormSettings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}
