"use client";

import React, { useEffect, useState } from "react";
import { Percent, Save, Search } from "lucide-react";
import { toast } from "sonner";
import {
  JewelleryTaxSettings,
  DEFAULT_JEWELLERY_TAX_SETTINGS,
  loadJewelleryTaxSettings,
  saveJewelleryTaxSettings,
} from "@/lib/jewellery/tax-settings";

export default function JewelleryTaxManagementPage() {
  const [settings, setSettings] = useState<JewelleryTaxSettings>(DEFAULT_JEWELLERY_TAX_SETTINGS);
  const [items, setItems] = useState<any[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    setSettings(loadJewelleryTaxSettings());
    fetch("/api/jewellery/items")
      .then((r) => r.json())
      .then((d) => setItems(Array.isArray(d?.items) ? d.items : Array.isArray(d) ? d : []))
      .catch(() => {});
  }, []);

  const handleSave = () => {
    saveJewelleryTaxSettings(settings);
    toast.success("Jewellery GST & Tax settings saved");
  };

  const setItemGst = (itemName: string, pct: number) => {
    const key = itemName.trim().toLowerCase();
    setSettings((prev) => ({
      ...prev,
      itemGstOverrides: {
        ...prev.itemGstOverrides,
        [key]: Math.max(0, Math.min(28, Number(pct) || 0)),
      },
    }));
  };

  const filteredItems = items.filter((it) =>
    !search.trim()
      ? true
      : (it.itemName || "").toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div data-jewellery-page="true" className="w-full min-w-0 p-0 md:p-6 pb-24 md:pb-8 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="pl-12 md:pl-0">
          <h1 className="text-xl md:text-2xl font-black text-slate-900 flex items-center gap-2">
            <Percent size={20} className="text-indigo-600" />
            Jewellery Tax &amp; GST Management
          </h1>
          <p className="text-xs text-slate-500">
            Enable/Disable GST, choose CGST+SGST or IGST, and set individual item GST %
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Save size={14} /> Save Tax Settings
        </button>
      </div>

      {/* Global GST Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-black text-slate-900">Enable GST on Jewellery Billing</div>
            <div className="text-xs text-slate-500">Turn OFF for Rough Estimates without GST</div>
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.gstEnabled}
              onChange={(e) => setSettings({ ...settings, gstEnabled: e.target.checked })}
              className="w-5 h-5 accent-indigo-600"
            />
            <span className="text-xs font-black">{settings.gstEnabled ? "ON" : "OFF"}</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Tax Mode</label>
            <select
              value={settings.gstMode}
              onChange={(e) => setSettings({ ...settings, gstMode: e.target.value as any })}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold bg-white"
            >
              <option value="CGST_SGST">CGST + SGST (Intra-State)</option>
              <option value="IGST">IGST (Inter-State)</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Default Jewellery GST (%)</label>
            <select
              value={settings.defaultGstPercent}
              onChange={(e) => setSettings({ ...settings, defaultGstPercent: Number(e.target.value) })}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold bg-white"
            >
              <option value={0}>0% (Exempt)</option>
              <option value={3}>3% (Standard Jewellery)</option>
              <option value={5}>5% (Making / Job Work)</option>
              <option value={12}>12%</option>
              <option value={18}>18%</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Default HSN Code</label>
            <input
              type="text"
              placeholder="e.g. 7113"
              value={settings.defaultHsnCode}
              onChange={(e) => setSettings({ ...settings, defaultHsnCode: e.target.value })}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono"
            />
          </div>
        </div>
      </div>

      {/* Bank Details for A4 GST Invoice */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div>
          <h2 className="text-sm font-black text-slate-900">Bank Details (Printed on A4 GST Invoice)</h2>
          <p className="text-[11px] text-slate-500">Add your shop bank account &amp; UPI details for invoice footer</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <input
            type="text"
            placeholder="Bank Name (e.g. HDFC Bank)"
            value={settings.bankName}
            onChange={(e) => setSettings({ ...settings, bankName: e.target.value })}
            className="h-10 px-3 rounded-xl border border-slate-200 text-xs"
          />
          <input
            type="text"
            placeholder="Account Number"
            value={settings.accountNumber}
            onChange={(e) => setSettings({ ...settings, accountNumber: e.target.value })}
            className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono"
          />
          <input
            type="text"
            placeholder="IFSC Code"
            value={settings.ifscCode}
            onChange={(e) => setSettings({ ...settings, ifscCode: e.target.value.toUpperCase() })}
            className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono"
          />
          <input
            type="text"
            placeholder="Branch Name"
            value={settings.branchName}
            onChange={(e) => setSettings({ ...settings, branchName: e.target.value })}
            className="h-10 px-3 rounded-xl border border-slate-200 text-xs"
          />
          <input
            type="text"
            placeholder="UPI ID (optional)"
            value={settings.upiId}
            onChange={(e) => setSettings({ ...settings, upiId: e.target.value })}
            className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono"
          />
        </div>
      </div>

      {/* Individual Item GST Overrides */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-slate-900">Individual Item GST %</h2>
            <p className="text-[11px] text-slate-500">
              Override GST % for specific Jewellery items (defaults to {settings.defaultGstPercent}%)
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search item..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        <div className="space-y-2">
          {filteredItems.map((it) => {
            const key = (it.itemName || "").trim().toLowerCase();
            const val = settings.itemGstOverrides[key] ?? settings.defaultGstPercent;
            return (
              <div
                key={it.id}
                className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50/60"
              >
                <div>
                  <div className="text-xs font-black text-slate-900">{it.itemName}</div>
                  <div className="text-[10px] text-slate-500">{it.metalType} • Tunch {it.defaultTunch}%</div>
                </div>
                <select
                  value={val}
                  onChange={(e) => setItemGst(it.itemName, Number(e.target.value))}
                  className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                >
                  <option value={0}>0%</option>
                  <option value={3}>3%</option>
                  <option value={5}>5%</option>
                  <option value={12}>12%</option>
                  <option value={18}>18%</option>
                </select>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
