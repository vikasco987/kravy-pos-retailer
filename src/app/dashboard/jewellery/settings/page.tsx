"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Settings, MessageSquare, Package, Percent, Printer, ExternalLink } from "lucide-react";

type SettingsTab = "WHATSAPP" | "INVENTORY" | "TAX" | "PRINTING";

export default function JewellerySettingsHubPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>("WHATSAPP");

  const tabs = [
    {
      id: "WHATSAPP" as const,
      label: "WhatsApp Connect",
      icon: MessageSquare,
      href: "/dashboard/settings/whatsapp",
      description: "Scan QR code to link your WhatsApp & enable automatic invoice sharing.",
    },
    {
      id: "INVENTORY" as const,
      label: "Inventory Settings",
      icon: Package,
      href: "/dashboard/jewellery/inventory",
      description: "Configure low stock warnings, zero-stock billing, and stock adjustments.",
    },
    {
      id: "TAX" as const,
      label: "Tax Management",
      icon: Percent,
      href: "/dashboard/jewellery/tax-management",
      description: "Enable or disable GST, CGST/SGST, and IGST rates for Jewellery.",
    },
    {
      id: "PRINTING" as const,
      label: "Printing Settings",
      icon: Printer,
      href: "/dashboard/jewellery/print-settings",
      description: "Configure A4, A5, and 3-inch / 2-inch Bluetooth thermal printing.",
    },
  ];

  const current = tabs.find((t) => t.id === activeTab) || tabs[0];

  return (
    <div className="w-full max-w-5xl mx-auto p-4 md:p-6 space-y-6 pb-24">
      <div>
        <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center">
            <Settings size={18} />
          </div>
          Jewellery Settings
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Manage WhatsApp Connect, Inventory, Tax Management, and Printing settings in one place.
        </p>
      </div>

      {/* Horizontal Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2.5 rounded-t-xl text-xs font-bold whitespace-nowrap flex items-center gap-2 border-b-2 transition-colors ${
                active
                  ? "border-slate-900 text-slate-900 bg-slate-50"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon size={15} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Active Tab Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-black text-slate-900">{current.label}</h2>
            <p className="text-xs text-slate-500">{current.description}</p>
          </div>
          <Link
            href={current.href}
            className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
          >
            Open {current.label} <ExternalLink size={13} />
          </Link>
        </div>
      </div>
    </div>
  );
}
