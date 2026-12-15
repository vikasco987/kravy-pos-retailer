"use client";

import React, { useEffect, useState } from "react";
import { Bluetooth, Printer, CheckCircle2, RefreshCw, Tag, Power } from "lucide-react";
import { toast } from "sonner";
import {
  ensurePrinterConnected,
  disconnectPrinter,
  isPrinterConnected,
  getConnectedPrinterName,
} from "@/lib/web-bluetooth";
import {
  DEFAULT_LABEL_CONFIG,
  LabelPrintConfig,
  loadLabelConfig,
  saveLabelConfig,
  printBluetoothLabels,
} from "@/lib/bluetooth-label-print";

const PRESET_SIZES = [
  { label: "50 × 25 mm (Jewellery)", w: 50, h: 25 },
  { label: "40 × 30 mm", w: 40, h: 30 },
  { label: "58 × 40 mm", w: 58, h: 40 },
  { label: "38 × 25 mm", w: 38, h: 25 },
];

export default function BluetoothLabelPrintPage() {
  const [connected, setConnected] = useState(false);
  const [printerName, setPrinterName] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [printing, setPrinting] = useState(false);

  const [cfg, setCfg] = useState<LabelPrintConfig>(DEFAULT_LABEL_CONFIG);
  const [items, setItems] = useState<any[]>([]);
  const [selectedMap, setSelectedMap] = useState<Record<string, number>>({});

  useEffect(() => {
    setCfg(loadLabelConfig());
    setConnected(isPrinterConnected("bill"));
    setPrinterName(getConnectedPrinterName("bill"));
    fetch("/api/jewellery/items")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setItems(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, []);

  const updateCfg = (patch: Partial<LabelPrintConfig>) => {
    const next = { ...cfg, ...patch };
    setCfg(next);
    saveLabelConfig(next);
  };

  const handleConnect = async () => {
    setConnecting(true);
    try {
      await ensurePrinterConnected(true, "bill");
      setConnected(isPrinterConnected("bill"));
      setPrinterName(getConnectedPrinterName("bill"));
      toast.success("PeriPeri Bluetooth printer connected");
    } catch (err: any) {
      toast.error(err?.message || "Failed to connect Bluetooth printer");
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    await disconnectPrinter();
    setConnected(false);
    setPrinterName(null);
    toast.success("Printer disconnected");
  };

  const selectedItems = items.filter((it) => (selectedMap[it.id] || 0) > 0);

  const handlePrintBatch = async () => {
    if (selectedItems.length === 0) {
      toast.error("Select at least one product to print labels");
      return;
    }
    setPrinting(true);
    try {
      await printBluetoothLabels(
        selectedItems.map((it) => ({
          itemName: it.itemName,
          sku: it.sku,
          barcode: it.barcode,
          price: it.salePrice,
          metalType: it.metalType,
          defaultTunch: it.defaultTunch,
          copies: selectedMap[it.id] || 1,
        })),
        cfg
      );
      toast.success(`Printed labels for ${selectedItems.length} product(s)`);
    } catch (err: any) {
      toast.error(err?.message || "Bluetooth label print failed");
    } finally {
      setPrinting(false);
    }
  };

  const previewItem = selectedItems[0] || items[0] || {
    itemName: "22K Gold Ring",
    sku: "JWL-001",
    barcode: "JWL10001",
    salePrice: 48500,
    metalType: "GOLD",
    defaultTunch: 91.6,
  };

  return (
    <div className="w-full max-w-6xl mx-auto p-4 md:p-6 pb-24 space-y-5">
      {/* Header & Bluetooth Status */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
            <Tag size={20} />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900">Bluetooth Label Printing (PeriPeri)</h1>
            <p className="text-xs text-slate-500">
              Tip: On PeriPeri printer, press <strong>FEED 3 times in 1 second</strong> to switch to Label Mode.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={`px-3 py-1 rounded-full text-xs font-black flex items-center gap-1.5 ${
              connected ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
            }`}
          >
            <Bluetooth size={13} />
            {connected ? `Connected: ${printerName || "PeriPeri"}` : "Disconnected"}
          </span>
          {!connected ? (
            <button
              type="button"
              disabled={connecting}
              onClick={handleConnect}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Bluetooth size={14} /> {connecting ? "Connecting..." : "Connect PeriPeri"}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDisconnect}
              className="px-3.5 py-2 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold flex items-center gap-1.5"
            >
              <Power size={13} /> Disconnect
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Size & Fields Config */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-700">1. Label Size &amp; Mode</h2>

          <div className="grid grid-cols-2 gap-2">
            {PRESET_SIZES.map((s) => {
              const active = cfg.widthMm === s.w && cfg.heightMm === s.h;
              return (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => updateCfg({ widthMm: s.w, heightMm: s.h })}
                  className={`p-2 rounded-xl border text-xs font-bold text-left ${
                    active ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-700"
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">Width (mm)</label>
              <input
                type="number"
                value={cfg.widthMm}
                onChange={(e) => updateCfg({ widthMm: Number(e.target.value) || 50 })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">Height (mm)</label>
              <input
                type="number"
                value={cfg.heightMm}
                onChange={(e) => updateCfg({ heightMm: Number(e.target.value) || 25 })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">Command</label>
              <select
                value={cfg.commandMode}
                onChange={(e) => updateCfg({ commandMode: e.target.value as any })}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
              >
                <option value="TSPL">TSPL (Label)</option>
                <option value="ESCPOS">ESC/POS</option>
              </select>
            </div>
          </div>

          <h2 className="text-xs font-black uppercase tracking-wider text-slate-700 pt-2 border-t border-slate-100">
            2. Fields to Print
          </h2>
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-slate-700">
            {[
              { key: "showName", label: "Product Name" },
              { key: "showPurity", label: "Metal & Tunch" },
              { key: "showSku", label: "SKU / Code" },
              { key: "showBarcode", label: "Barcode" },
              { key: "showQr", label: "QR Code" },
              { key: "showPrice", label: "Price (₹)" },
            ].map((f) => (
              <label key={f.key} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={(cfg as any)[f.key]}
                  onChange={(e) => updateCfg({ [f.key]: e.target.checked } as any)}
                />
                <span>{f.label}</span>
              </label>
            ))}
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 block mb-1">Custom Text (Optional)</label>
            <input
              type="text"
              placeholder="e.g., Hallmarked 916"
              value={cfg.customText}
              onChange={(e) => updateCfg({ customText: e.target.value })}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
          </div>
        </div>

        {/* Middle: Live Label Preview */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between space-y-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-700">3. Live Label Preview</h2>

          <div className="flex-1 flex items-center justify-center bg-slate-100 rounded-xl p-6">
            <div
              style={{
                width: `${Math.min(280, cfg.widthMm * 4.2)}px`,
                minHeight: `${Math.min(180, cfg.heightMm * 4.2)}px`,
              }}
              className="bg-white border-2 border-dashed border-slate-300 rounded-lg p-3 flex flex-col justify-center text-center shadow-xs space-y-1 font-mono"
            >
              {cfg.showName && <div className="text-xs font-black text-slate-900 truncate">{previewItem.itemName}</div>}
              {cfg.showPurity && (
                <div className="text-[10px] text-slate-600">
                  {previewItem.metalType || "GOLD"} • Tunch {previewItem.defaultTunch ?? 91.6}%
                </div>
              )}
              {cfg.showPrice && Number(previewItem.salePrice || 0) > 0 && (
                <div className="text-xs font-black text-slate-900">
                  ₹{Number(previewItem.salePrice).toLocaleString("en-IN")}
                </div>
              )}
              {cfg.showBarcode && (
                <div className="py-1">
                  <div className="h-6 bg-repeating-linear-gradient(90deg,#000_0,#000_2px,#fff_2px,#fff_4px) border-y border-slate-900/20" />
                  <div className="text-[9px] font-bold mt-0.5">{previewItem.barcode || previewItem.sku || "JWL001"}</div>
                </div>
              )}
              {cfg.customText && <div className="text-[9px] text-slate-500">{cfg.customText}</div>}
            </div>
          </div>

          <button
            type="button"
            disabled={printing || selectedItems.length === 0}
            onClick={handlePrintBatch}
            className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Printer size={15} />
            {printing ? "Printing..." : `Print ${selectedItems.length} Selected Label(s)`}
          </button>
        </div>

        {/* Right: Product Batch Selection */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-700">4. Select Products</h2>
            <span className="text-xs font-bold text-blue-600">{selectedItems.length} selected</span>
          </div>

          <div className="flex-1 max-h-[380px] overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl">
            {items.map((it) => {
              const copies = selectedMap[it.id] || 0;
              return (
                <div key={it.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={copies > 0}
                      onChange={(e) =>
                        setSelectedMap((prev) => ({ ...prev, [it.id]: e.target.checked ? 1 : 0 }))
                      }
                    />
                    <span className="font-semibold text-slate-800 truncate">{it.itemName}</span>
                  </label>
                  {copies > 0 && (
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={copies}
                      onChange={(e) =>
                        setSelectedMap((prev) => ({
                          ...prev,
                          [it.id]: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className="w-14 px-2 py-1 rounded-lg border border-slate-200 text-center font-mono text-xs"
                      title="Copies"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
