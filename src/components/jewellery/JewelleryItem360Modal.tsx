"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, History, AlertTriangle, ArrowUpRight, ArrowDownLeft, Search } from "lucide-react";
import { toast } from "sonner";
import JewelleryInvoiceDetailsDrawer from "./JewelleryInvoiceDetailsDrawer";

interface JewelleryItem360ModalProps {
  itemId: string | null;
  onClose: () => void;
}

export default function JewelleryItem360Modal({ itemId, onClose }: JewelleryItem360ModalProps) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);
  const [filter, setFilter] = useState<"ALL" | "SALE_OUT" | "STOCK_IN" | "NEGATIVE">("ALL");
  const [search, setSearch] = useState("");
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);

  useEffect(() => {
    if (!itemId) return;
    setLoading(true);
    fetch(`/api/jewellery/items/${itemId}/movements`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.error) throw new Error(d.error);
        setData(d);
      })
      .catch((e) => toast.error(e?.message || "Failed to load Item 360°"))
      .finally(() => setLoading(false));
  }, [itemId]);

  if (!itemId || typeof document === "undefined") return null;

  const movements: any[] = Array.isArray(data?.movements) ? data.movements : [];
  const filtered = movements.filter((m) => {
    if (filter === "SALE_OUT" && m.movementType !== "SALE_OUT") return false;
    if (filter === "STOCK_IN" && m.quantityChanged <= 0) return false;
    if (filter === "NEGATIVE" && m.stockAfter >= 0 && m.stockBefore >= 0) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        String(m.billNumber || "").toLowerCase().includes(q) ||
        String(m.customerName || "").toLowerCase().includes(q) ||
        String(m.reason || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full sm:max-w-3xl max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <History size={18} />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900">
                {data?.item?.itemName || "Item"} — Stock 360°
              </h3>
              <p className="text-[11px] text-slate-500">
                {data?.item?.metalType || ""} · SKU: {data?.item?.sku || "—"} · Tunch: {data?.item?.defaultTunch ?? 91.6}%
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">Loading Item 360° history...</div>
          ) : (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Current Stock</div>
                  <div className={`text-lg font-black ${(data?.summary?.currentStock ?? 0) < 0 ? "text-rose-600" : "text-slate-900"}`}>
                    {data?.summary?.currentStock ?? 0}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-emerald-50/50">
                  <div className="text-[10px] font-bold uppercase text-emerald-700">Total Stock In</div>
                  <div className="text-lg font-black text-emerald-700">+{data?.summary?.totalIn ?? 0}</div>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-amber-50/50">
                  <div className="text-[10px] font-bold uppercase text-amber-700">Total Sold</div>
                  <div className="text-lg font-black text-amber-800">{data?.summary?.totalSold ?? 0}</div>
                </div>
                <div className="p-3 rounded-xl border border-rose-200 bg-rose-50/60">
                  <div className="text-[10px] font-bold uppercase text-rose-700">Negative Stock</div>
                  <div className="text-lg font-black text-rose-700">
                    {data?.summary?.negativeStockQty ? `-${data.summary.negativeStockQty}` : "0"}
                  </div>
                </div>
              </div>

              {/* Zero / Negative Stock Tracking Banner */}
              {(data?.summary?.firstNegativeBill || (data?.summary?.negativeBillCount ?? 0) > 0) && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-900">
                  <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-black">Zero / Negative Stock Activity: </span>
                    First negative bill: <strong>{data.summary.firstNegativeBill || "—"}</strong> ·{" "}
                    Bills after zero stock: <strong>{data.summary.negativeBillCount}</strong>
                  </div>
                </div>
              )}

              {/* Filters & Search */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search Bill Number or Customer..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: "ALL", label: "All" },
                    { key: "SALE_OUT", label: "Sales" },
                    { key: "STOCK_IN", label: "Stock In" },
                    { key: "NEGATIVE", label: "Negative Stock" },
                  ].map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setFilter(f.key as any)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold ${
                        filter === f.key
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Movements Table */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                {filtered.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No stock movements recorded yet for this item.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filtered.map((m) => {
                      const isOut = m.quantityChanged < 0;
                      return (
                        <div key={m.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black ${
                                  isOut ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
                                }`}
                              >
                                {isOut ? <ArrowUpRight size={11} /> : <ArrowDownLeft size={11} />}
                                {m.movementType} ({m.quantityChanged > 0 ? `+${m.quantityChanged}` : m.quantityChanged})
                              </span>
                              {m.billNumber && m.billId && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedBillId(m.billId)}
                                  className="font-black text-indigo-600 hover:underline"
                                >
                                  {m.billNumber}
                                </button>
                              )}
                              {m.customerName && <span className="text-slate-600 font-semibold">· {m.customerName}</span>}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {new Date(m.createdAt).toLocaleString("en-IN")} · {m.reason || "—"}
                            </div>
                          </div>
                          <div className="flex items-center gap-3 text-[11px] font-mono shrink-0">
                            <span className="text-slate-500">Before: <strong>{m.stockBefore}</strong></span>
                            <span className={m.stockAfter < 0 ? "text-rose-600 font-black" : "text-slate-900 font-black"}>
                              After: {m.stockAfter}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {selectedBillId && (
        <JewelleryInvoiceDetailsDrawer
          estimateId={selectedBillId}
          onClose={() => setSelectedBillId(null)}
        />
      )}
    </div>,
    document.body
  );
}
