export interface JewelleryFieldSettings {
  showLessWeight: boolean;
  showNetWeight: boolean;
  showTunch: boolean;
  showFineWeight: boolean;
  showLabour: boolean;
  showLabourAmt: boolean;
  showLabourRate: boolean;
  showAmount: boolean;
}

export const DEFAULT_JEWELLERY_FIELD_SETTINGS: JewelleryFieldSettings = {
  showLessWeight: true,
  showNetWeight: true,
  showTunch: true,
  showFineWeight: true,
  showLabour: true,
  showLabourAmt: true,
  showLabourRate: true,
  showAmount: true,
};

const KEY = "kravy_jewellery_field_settings_v1";

export function loadJewelleryFieldSettings(): JewelleryFieldSettings {
  if (typeof window === "undefined") return DEFAULT_JEWELLERY_FIELD_SETTINGS;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_JEWELLERY_FIELD_SETTINGS, ...JSON.parse(raw) } : DEFAULT_JEWELLERY_FIELD_SETTINGS;
  } catch {
    return DEFAULT_JEWELLERY_FIELD_SETTINGS;
  }
}

export function saveJewelleryFieldSettings(s: JewelleryFieldSettings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}
