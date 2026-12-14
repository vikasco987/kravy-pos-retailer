"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Download, Search, RefreshCw, Package } from "lucide-react";
import { toast } from "sonner";

export default function JewelleryItemLedgerPage() {
  const params = useParams();
  const router = useRouter();
  const itemId = String(params?.id || "");

  const [loading, setLoading] = useState(true);
  const [item, setItem] = useState<any | null>(null);
  const [summary, setSummary] = useState<any>({});
  const [movements, setMovements] = useState<any[]>([]);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const loadLedger = async () => {
    if (!itemId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/jewellery/items/${itemId}/movements`);
      if (res.ok) {
        const data = await res.json();
        setItem(data.item || null);
        setSummary(data.summary || {});
        setMovements(Array.isArray(data.movements) ? data.movements : []);
      } else {
        toast.error("Failed to load item stock ledger");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLedger();
  }, [itemId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movements.filter((m) => {
      if (typeFilter !== "ALL" && m.movementType !== typeFilter) return false;
      if (fromDate && new Date(m.createdAt) < new Date(fromDate)) return false;
      if (toDate && new Date(m.createdAt) > new Date(`${toDate}T23:59:59`)) return false;
      if (q) {
        const hay = `${m.billNumber || ""} ${m.partyName || ""} ${m.reason || ""} ${m.movementType || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [movements, search, typeFilter, fromDate, toDate]);

  const handleExportCsv = () => {
    const headers = [
      "Date & Time",
      "Transaction Type",
      "Reference / Invoice",
      "Customer / Supplier",
      "Stock In",
      "Stock Out",
      "Running Balance",
      "Created By",
      "Notes",
    ];
    const rows = filtered.map((m) => {
      const chg = Number(m.quantityChanged || 0);
      return [
        new Date(m.createdAt).toLocaleString("en-IN"),
        m.movementType || "",
        m.billNumber || "",
        m.partyName || "",
        chg > 0 ? chg : 0,
        chg < 0 ? Math.abs(chg) : 0,
        m.stockAfter ?? "",
        m.createdBy || "",
        (m.reason || "").replace(/"/g, '""'),
      ]
        .map((v) => `"${v}"`)
        .join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(item?.itemName || "item").replace(/\s+/g, "_")}_stock_ledger.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stockValue =
    (Number(item?.stockQty ?? 0) || 0) * (Number(item?.openingPrice || item?.purchasePrice || 0) || 0);

  return (
    <div className="w-full max-w-6xl mx-auto p-4 md:p-6 pb-24 space-y-5">
      {/* Top Nav */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => router.push("/dashboard/jewellery/inventory")}
          className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
        >
          <ArrowLeft size={14} /> Back to Inventory
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadLedger}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
          >
            <RefreshCw size={13} /> Refresh
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Download size={13} /> Export Excel (CSV)
          </button>
        </div>
      </div>

      {/* Item Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {item?.imageUrl ? (
              <img src={item.imageUrl} alt={item.itemName} className="w-14 h-14 rounded-xl object-cover border border-slate-200" />
            ) : (
              <div className="w-14 h-14 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">
                <Package size={24} />
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-black text-slate-900">{item?.itemName || "Loading..."}</h1>
                {item?.metalType && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800">
                    {item.metalType} • {item.defaultTunch}%
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5 font-mono">
                Category: {item?.category || "-"} • SKU: {item?.sku || "-"} • Barcode: {item?.barcode || "-"}
              </p>
            </div>
          </div>

          <div className="text-right">
            <div className="text-[10px] font-black uppercase text-slate-400">Current Stock</div>
            <div className="text-2xl font-black text-emerald-600">
              {item?.stockQty ?? summary?.currentStock ?? 0} <span className="text-xs font-bold text-slate-500">{item?.unit || "PCS"}</span>
            </div>
            {stockValue > 0 && (
              <div className="text-[11px] font-semibold text-slate-500">
                Stock Value: ₹{stockValue.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
            <div className="text-[10px] font-bold uppercase text-slate-400">Opening Stock</div>
            <div className="text-base font-black text-slate-800">{item?.openingQty ?? summary?.openingStock ?? 0}</div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100">
            <div className="text-[10px] font-bold uppercase text-emerald-700">Total Stock In</div>
            <div className="text-base font-black text-emerald-700">+{summary?.totalStockIn ?? 0}</div>
          </div>
          <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-100">
            <div className="text-[10px] font-bold uppercase text-rose-700">Total Stock Out</div>
            <div className="text-base font-black text-rose-700">-{summary?.totalStockOut ?? 0}</div>
          </div>
          <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100">
            <div className="text-[10px] font-bold uppercase text-blue-700">Total Sold</div>
            <div className="text-base font-black text-blue-700">{summary?.totalSold ?? 0}</div>
          </div>
        </div>
      </div>

      {/* Transactions / Stock Ledger */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-800">Transactions / Stock Ledger</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search invoice, party, notes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
            >
              <option value="ALL">All Types</option>
              <option value="OPENING_STOCK">Opening Stock</option>
              <option value="SALE">Sale</option>
              <option value="PURCHASE">Purchase</option>
              <option value="MANUAL_STOCK_IN">Manual Stock In</option>
              <option value="MANUAL_STOCK_OUT">Manual Stock Out</option>
            </select>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400">Loading stock movements...</div>
        ) : filtered.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">No stock movements found for this item.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-black uppercase text-slate-400">
                  <th className="py-2.5 px-3">Date &amp; Time</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Invoice / Ref</th>
                  <th className="py-2.5 px-3">Party</th>
                  <th className="py-2.5 px-3 text-right">Stock In</th>
                  <th className="py-2.5 px-3 text-right">Stock Out</th>
                  <th className="py-2.5 px-3 text-right">Balance</th>
                  <th className="py-2.5 px-3">By</th>
                  <th className="py-2.5 px-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((m) => {
                  const chg = Number(m.quantityChanged || 0);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                        {new Date(m.createdAt).toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-800">{m.movementType}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-600">{m.billNumber || "-"}</td>
                      <td className="py-2.5 px-3 text-slate-700">{m.partyName || "-"}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-emerald-600">
                        {chg > 0 ? `+${chg}` : "-"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-rose-600">
                        {chg < 0 ? `-${Math.abs(chg)}` : "-"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-black text-slate-900">
                        {m.stockAfter ?? "-"}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500">{m.createdBy || "-"}</td>
                      <td className="py-2.5 px-3 text-slate-500 max-w-[220px] truncate" title={m.reason || ""}>
                        {m.reason || "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
