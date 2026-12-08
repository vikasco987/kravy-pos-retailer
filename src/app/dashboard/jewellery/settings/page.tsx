"use client";

import React, { useEffect, useState } from "react";
import { Settings, Save, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import {
  JewelleryFieldSettings,
  DEFAULT_JEWELLERY_FIELD_SETTINGS,
  loadJewelleryFieldSettings,
  saveJewelleryFieldSettings,
} from "@/lib/jewellery/field-settings";

const FIELDS: { key: keyof JewelleryFieldSettings; label: string }[] = [
  { key: "showLessWeight", label: "Less Wt. (g)" },
  { key: "showNetWeight", label: "Net Wt. (g)" },
  { key: "showTunch", label: "Tunch (%)" },
  { key: "showFineWeight", label: "Fine Wt. (g)" },
  { key: "showLabour", label: "Labour Input" },
  { key: "showLabourAmt", label: "Labour Amt." },
  { key: "showLabourRate", label: "Labour Rate" },
  { key: "showAmount", label: "Amount" },
];

export default function JewelleryFieldSettingsPage() {
  const [settings, setSettings] = useState<JewelleryFieldSettings>(DEFAULT_JEWELLERY_FIELD_SETTINGS);

  useEffect(() => {
    setSettings(loadJewelleryFieldSettings());
  }, []);

  const toggle = (k: keyof JewelleryFieldSettings) =>
    setSettings((prev) => ({ ...prev, [k]: !prev[k] }));

  return (
    <div data-jewellery-page="true" className="w-full min-w-0 p-0 md:p-6 pb-24 md:pb-8 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="pl-12 md:pl-0">
          <h1 className="text-xl md:text-2xl font-black text-slate-900 flex items-center gap-2">
            <Settings size={20} className="text-amber-600" />
            Jewellery Field Settings
          </h1>
          <p className="text-xs text-slate-500">
            Select which columns &amp; fields appear in your Jewellery Estimate &amp; Billing table
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSettings(DEFAULT_JEWELLERY_FIELD_SETTINGS);
              saveJewelleryFieldSettings(DEFAULT_JEWELLERY_FIELD_SETTINGS);
              toast.success("Reset to default");
            }}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold flex items-center gap-1.5"
          >
            <RotateCcw size={13} /> Reset
          </button>
          <button
            type="button"
            onClick={() => {
              saveJewelleryFieldSettings(settings);
              toast.success("Field settings saved");
            }}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Save size={14} /> Save Settings
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {FIELDS.map((f) => (
          <label
            key={f.key}
            className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50/70 cursor-pointer hover:bg-slate-100/70"
          >
            <span className="text-xs font-bold text-slate-800">{f.label}</span>
            <input
              type="checkbox"
              checked={settings[f.key]}
              onChange={() => toggle(f.key)}
              className="w-4 h-4 accent-amber-600"
            />
          </label>
        ))}
      </div>
    </div>
  );
}
