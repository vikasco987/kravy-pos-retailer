"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { toast } from "sonner";
import JewelleryInvoiceDetailsDrawer from "@/components/jewellery/JewelleryInvoiceDetailsDrawer";
import { useProfileCache } from "@/hooks/useProfileCache";
import { SlidersHorizontal, X,
  Download,
  Printer,
  RefreshCw,
  Search,
  TrendingUp,
  Coins,
  Users,
  Hammer,
  History,
  ArrowLeftRight,
} from "lucide-react";

type ReportTab = "SALES" | "EXCHANGE" | "CUSTOMERS" | "LABOUR" | "HISTORY";

export default function JewelleryReportsPage() {
  const { profile } = useProfileCache();
  const [activeTab, setActiveTab] = useState<ReportTab>("SALES");
  const [selectedEstimate, setSelectedEstimate] = useState<any | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [metal, setMetal] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [data, setData] = useState<any>({
    summary: {},
    salesRows: [],
    exchangeRows: [],
    labourRows: [],
    customerRows: [],
    auditHistory: [],
  });

  const fetchReports = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      if (search.trim()) params.set("search", search.trim());
      if (metal !== "ALL") params.set("metal", metal);

      const res = await fetch(`/api/jewellery/reports?${params.toString()}`);
      if (res.ok) {
        setData(await res.json());
      } else {
        toast.error("Failed to load jewellery reports");
      }
    } catch {
      toast.error("Network error loading reports");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [from, to, metal]);

  const applyDatePreset = (preset: "TODAY" | "YESTERDAY" | "WEEK" | "MONTH" | "ALL") => {
    const now = new Date();
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    if (preset === "ALL") {
      setFrom("");
      setTo("");
    } else if (preset === "TODAY") {
      setFrom(fmt(now));
      setTo(fmt(now));
    } else if (preset === "YESTERDAY") {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      setFrom(fmt(y));
      setTo(fmt(y));
    } else if (preset === "WEEK") {
      const w = new Date(now);
      w.setDate(w.getDate() - 7);
      setFrom(fmt(w));
      setTo(fmt(now));
    } else if (preset === "MONTH") {
      const m = new Date(now.getFullYear(), now.getMonth(), 1);
      setFrom(fmt(m));
      setTo(fmt(now));
    }
  };

  const exportCsv = () => {
    let headers: string[] = [];
    let rows: string[][] = [];

    if (activeTab === "SALES") {
      headers = ["Bill No", "Date", "Customer", "Phone", "Gold Fine(g)", "Silver Fine(g)", "Labour(Rs)", "Exchange(Rs)", "Final(Rs)", "Status"];
      rows = (data.salesRows || []).map((r: any) => [
        r.billNumber,
        new Date(r.createdAt).toLocaleDateString("en-IN"),
        r.customerName,
        r.customerPhone || "",
        String(r.totalGoldFine || 0),
        String(r.totalSilverFine || 0),
        String(r.totalLabour || 0),
        String(r.totalExchangeValue || 0),
        String(r.finalAmount || 0),
        r.paymentStatus || r.status,
      ]);
    } else if (activeTab === "EXCHANGE") {
      headers = ["Bill No", "Date", "Customer", "Item", "Metal", "Net(g)", "Tunch%", "Fine(g)", "Value(Rs)", "Status"];
      rows = (data.exchangeRows || []).map((r: any) => [
        r.billNumber,
        new Date(r.receivedDate).toLocaleDateString("en-IN"),
        r.customerName,
        r.itemName,
        r.metalType,
        String(r.netWeight),
        String(r.tunch),
        String(r.fineWeight),
        String(r.exchangeValue),
        r.status,
      ]);
    } else if (activeTab === "CUSTOMERS") {
      headers = ["Customer", "Phone", "Bills", "Purchases(Rs)", "Gold Fine(g)", "Silver Fine(g)", "Exch Gold(g)", "Exch Silver(g)", "Exch Value(Rs)", "Due(Rs)"];
      rows = (data.customerRows || []).map((r: any) => [
        r.customerName,
        r.customerPhone || "",
        String(r.totalBills),
        String(r.totalPurchases),
        String(r.totalGoldFine),
        String(r.totalSilverFine),
        String(r.totalExchangeGold),
        String(r.totalExchangeSilver),
        String(r.totalExchangeValue),
        String(r.totalDue),
      ]);
    } else if (activeTab === "LABOUR") {
      headers = ["Bill No", "Date", "Customer", "Item", "Metal", "Net(g)", "Labour Type", "Labour(Rs)", "Lab Charge(Rs)"];
      rows = (data.labourRows || []).map((r: any) => [
        r.billNumber,
        new Date(r.createdAt).toLocaleDateString("en-IN"),
        r.customerName,
        r.itemName,
        r.metalType,
        String(r.netWeight),
        r.labourType,
        String(r.labourAmount),
        String(r.labCharge || 0),
      ]);
    } else {
      headers = ["Date", "Event", "Reference", "Customer", "Summary", "Status"];
      rows = (data.auditHistory || []).map((r: any) => [
        new Date(r.date).toLocaleString("en-IN"),
        r.eventType,
        r.reference,
        r.customerName,
        r.summary,
        r.status,
      ]);
    }

    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jewellery-${activeTab.toLowerCase()}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exported");
  };

  const s = data.summary || {};

  return (
    <div data-jewellery-page="true" className="w-full min-w-0 p-0 md:p-6 pb-24 md:pb-8 space-y-3 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 print:hidden">
        <div className="pl-12 md:pl-0">
          <h1 className="text-xl md:text-2xl font-black text-slate-900">Jewellery Reports &amp; History</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
          >
            <Printer className="w-3.5 h-3.5" /> Print A4
          </button>
          <button
            type="button"
            onClick={fetchReports}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Compact Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2.5 md:p-3 space-y-2 shadow-sm print:hidden">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchReports()}
              placeholder="Search customer, phone, bill..."
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilterSheet(true)}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1.5 shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {(from || to || metal !== "ALL") && (
              <span className="w-2 h-2 rounded-full bg-indigo-600" />
            )}
          </button>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {[
            { id: "ALL", label: "All Time" },
            { id: "TODAY", label: "Today" },
            { id: "YESTERDAY", label: "Yesterday" },
            { id: "WEEK", label: "Last 7 Days" },
            { id: "MONTH", label: "This Month" },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyDatePreset(p.id as any)}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 shrink-0"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filter Bottom Sheet (Mobile) / Modal (Desktop) */}
      {showFilterSheet && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowFilterSheet(false);
          }}
        >
          <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full sm:max-w-md p-5 space-y-4 shadow-2xl animate-in slide-in-from-bottom sm:zoom-in-95 duration-200">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto sm:hidden" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">Filter Reports</h3>
              <button
                type="button"
                onClick={() => setShowFilterSheet(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">From Date</label>
                  <input
                    type="date"
                    value={from}
                    onChange={(e) => setFrom(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">To Date</label>
                  <input
                    type="date"
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Metal</label>
                <select
                  value={metal}
                  onChange={(e) => setMetal(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                >
                  <option value="ALL">All Metals (Gold &amp; Silver)</option>
                  <option value="GOLD">Gold Only</option>
                  <option value="SILVER">Silver Only</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setFrom("");
                  setTo("");
                  setSearch("");
                  setMetal("ALL");
                  setShowFilterSheet(false);
                }}
                className="flex-1 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowFilterSheet(false);
                  fetchReports();
                }}
                className="flex-1 h-10 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* KPI Summary Cards */}
      <div className="flex md:grid md:grid-cols-3 lg:grid-cols-6 gap-2.5 overflow-x-auto pb-1 snap-x">
        <button onClick={() => setActiveTab("SALES")} className="min-w-[155px] md:min-w-0 snap-start shrink-0 text-left bg-white border border-slate-200 rounded-2xl p-3 hover:border-slate-400 transition">
          <div className="text-[10px] font-bold uppercase text-slate-500">Total Sales</div>
          <div className="text-lg font-black text-slate-900 mt-1">₹{(s.totalSales || 0).toFixed(2)}</div>
          <div className="text-[10px] text-slate-400">{s.totalBills || 0} bills</div>
        </button>
        <button onClick={() => setActiveTab("SALES")} className="min-w-[155px] md:min-w-0 snap-start shrink-0 text-left bg-amber-50/70 border border-amber-200 rounded-2xl p-3 hover:border-amber-400 transition">
          <div className="text-[10px] font-bold uppercase text-amber-800">Gold Sold (Fine)</div>
          <div className="text-lg font-black text-slate-900 mt-1">{(s.totalGoldSoldFine || 0).toFixed(3)} g</div>
          <div className="text-[10px] text-amber-700">Baki: {(s.totalGoldBaki || 0).toFixed(3)} g</div>
        </button>
        <button onClick={() => setActiveTab("SALES")} className="min-w-[155px] md:min-w-0 snap-start shrink-0 text-left bg-slate-100 border border-slate-200 rounded-2xl p-3 hover:border-slate-400 transition">
          <div className="text-[10px] font-bold uppercase text-slate-600">Silver Sold (Fine)</div>
          <div className="text-lg font-black text-slate-900 mt-1">{(s.totalSilverSoldFine || 0).toFixed(3)} g</div>
          <div className="text-[10px] text-slate-500">Baki: {(s.totalSilverBaki || 0).toFixed(3)} g</div>
        </button>
        <button onClick={() => setActiveTab("EXCHANGE")} className="min-w-[155px] md:min-w-0 snap-start shrink-0 text-left bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3 hover:border-emerald-400 transition">
          <div className="text-[10px] font-bold uppercase text-emerald-800">Exchange Credit</div>
          <div className="text-lg font-black text-emerald-700 mt-1">₹{(s.totalExchangeCredit || 0).toFixed(2)}</div>
          <div className="text-[10px] text-emerald-700">Au: {(s.totalExchangeGoldFine || 0).toFixed(3)}g · Ag: {(s.totalExchangeSilverFine || 0).toFixed(3)}g</div>
        </button>
        <button onClick={() => setActiveTab("LABOUR")} className="min-w-[155px] md:min-w-0 snap-start shrink-0 text-left bg-white border border-slate-200 rounded-2xl p-3 hover:border-slate-400 transition">
          <div className="text-[10px] font-bold uppercase text-slate-500">Labour Income</div>
          <div className="text-lg font-black text-slate-900 mt-1">₹{(s.totalLabourIncome || 0).toFixed(2)}</div>
        </button>
        <button onClick={() => setActiveTab("CUSTOMERS")} className="min-w-[155px] md:min-w-0 snap-start shrink-0 text-left bg-rose-50/60 border border-rose-200 rounded-2xl p-3 hover:border-rose-400 transition">
          <div className="text-[10px] font-bold uppercase text-rose-700">Cash Baki / Due</div>
          <div className="text-lg font-black text-rose-700 mt-1">₹{(s.totalCashBaki || 0).toFixed(2)}</div>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 print:hidden">
        {(
          [
            { id: "SALES", label: "Sales Report", icon: TrendingUp },
            { id: "EXCHANGE", label: "Gold & Silver Exchange", icon: ArrowLeftRight },
            { id: "CUSTOMERS", label: "Customer Financial", icon: Users },
            { id: "LABOUR", label: "Labour Report", icon: Hammer },
            { id: "HISTORY", label: "Audit History", icon: History },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                activeTab === t.id ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* Report Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500">Loading report data...</div>
        ) : activeTab === "SALES" ? (
          <>
          {/* Mobile Compact Cards */}
          <div className="md:hidden space-y-2.5">
            {(data.salesRows || []).map((r: any) => (
              <div key={r.id} className="border border-slate-200 rounded-xl p-3 space-y-2 bg-slate-50/50">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-black text-slate-900">{r.billNumber}</div>
                    <div className="text-[11px] text-slate-500">
                      {new Date(r.createdAt).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    (r.paymentStatus || r.status) === "PAID"
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-rose-100 text-rose-700"
                  }`}>
                    {r.paymentStatus || r.status}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-slate-800">{r.customerName || "Walk-in"}</div>
                    {r.customerPhone && <div className="text-[11px] text-slate-500">{r.customerPhone}</div>}
                  </div>
                  <div className="text-right font-mono text-[11px] text-slate-600">
                    <div>G: {(r.totalGoldFine || 0).toFixed(3)}g</div>
                    <div>S: {(r.totalSilverFine || 0).toFixed(3)}g</div>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t border-slate-200">
                  {(() => {
                    const gRate = r.goldRateUnit === "PER_10G" ? Number(r.goldRate || 0) / 10 : r.goldRateUnit === "PER_KG" ? Number(r.goldRate || 0) / 1000 : Number(r.goldRate || 0);
                    const sRate = r.silverRateUnit === "PER_10G" ? Number(r.silverRate || 0) / 10 : r.silverRateUnit === "PER_KG" ? Number(r.silverRate || 0) / 1000 : Number(r.silverRate || 0);
                    const metalVal = Number(r.totalGoldFine || 0) * gRate + Number(r.totalSilverFine || 0) * sRate;
                    const labourVal = Number(r.totalLabour || 0);
                    const combinedTotal = metalVal + labourVal - Number(r.totalExchangeValue || 0);
                    return (
                      <div>
                        <div className="text-[10px] text-slate-500">
                          Metal: ₹{metalVal.toFixed(2)} + Labour: ₹{labourVal.toFixed(2)}
                        </div>
                        <div className="text-sm font-black text-slate-900">₹{combinedTotal.toFixed(2)}</div>
                      </div>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => setSelectedEstimate(r)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold"
                  >
                    View Details
                  </button>
                </div>
              </div>
            ))}
          </div>

          <table className="hidden md:table w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-left">
                <th className="py-2 pr-3">Bill No</th>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3 text-right">Gold Fine</th>
                <th className="py-2 pr-3 text-right">Silver Fine</th>
                <th className="py-2 pr-3 text-right">Labour</th>
                <th className="py-2 pr-3 text-right">Exchange (-)</th>
                <th className="py-2 pr-3 text-right">Final Amt</th>
                <th className="py-2 pr-3 text-right">Status</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(data.salesRows || []).map((r: any) => (
                <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-2 pr-3 font-bold text-slate-900">{r.billNumber}</td>
                  <td className="py-2 pr-3 text-slate-500">{new Date(r.createdAt).toLocaleDateString("en-IN")}</td>
                  <td className="py-2 pr-3">{r.customerName}</td>
                  <td className="py-2 pr-3 text-right">{(r.totalGoldFine || 0).toFixed(3)}g</td>
                  <td className="py-2 pr-3 text-right">{(r.totalSilverFine || 0).toFixed(3)}g</td>
                  <td className="py-2 pr-3 text-right">₹{(r.totalLabour || 0).toFixed(2)}</td>
                  <td className="py-2 pr-3 text-right text-emerald-700 font-bold">-₹{(r.totalExchangeValue || 0).toFixed(2)}</td>
                  <td className="py-2 pr-3 text-right font-black">₹{(r.finalAmount || 0).toFixed(2)}</td>
                  <td className="py-2 pr-3 text-right font-bold">{r.paymentStatus || r.status}</td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedEstimate(r)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-800"
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </>
        ) : activeTab === "EXCHANGE" ? (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-left">
                <th className="py-2 pr-3">Bill No</th>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Item</th>
                <th className="py-2 pr-3">Metal</th>
                <th className="py-2 pr-3 text-right">Net(g)</th>
                <th className="py-2 pr-3 text-right">Tunch</th>
                <th className="py-2 pr-3 text-right">Fine(g)</th>
                <th className="py-2 text-right">Exchange Value</th>
              </tr>
            </thead>
            <tbody>
              {(data.exchangeRows || []).map((r: any) => (
                <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-2 pr-3 font-bold">{r.billNumber}</td>
                  <td className="py-2 pr-3 text-slate-500">{new Date(r.receivedDate).toLocaleDateString("en-IN")}</td>
                  <td className="py-2 pr-3">{r.customerName}</td>
                  <td className="py-2 pr-3">{r.itemName}</td>
                  <td className="py-2 pr-3 font-bold">{r.metalType}</td>
                  <td className="py-2 pr-3 text-right">{Number(r.netWeight).toFixed(3)}</td>
                  <td className="py-2 pr-3 text-right">{r.tunch}%</td>
                  <td className="py-2 pr-3 text-right font-bold">{Number(r.fineWeight).toFixed(3)}</td>
                  <td className="py-2 text-right font-black text-emerald-700">₹{Number(r.exchangeValue).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : activeTab === "CUSTOMERS" ? (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-left">
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Phone</th>
                <th className="py-2 pr-3 text-right">Bills</th>
                <th className="py-2 pr-3 text-right">Purchases</th>
                <th className="py-2 pr-3 text-right">Gold Fine</th>
                <th className="py-2 pr-3 text-right">Exch Value</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {(data.customerRows || []).map((r: any, idx: number) => (
                <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-2 pr-3 font-bold">{r.customerName}</td>
                  <td className="py-2 pr-3 text-slate-500">{r.customerPhone || "-"}</td>
                  <td className="py-2 pr-3 text-right">{r.totalBills}</td>
                  <td className="py-2 pr-3 text-right font-bold">₹{Number(r.totalPurchases).toFixed(2)}</td>
                  <td className="py-2 pr-3 text-right">{Number(r.totalGoldFine).toFixed(3)}g</td>
                  <td className="py-2 pr-3 text-right text-emerald-700 font-bold">₹{Number(r.totalExchangeValue).toFixed(2)}</td>
                  <td className="py-2 text-right">
                    <Link href="/dashboard/jewellery/ledger" className="text-indigo-600 font-bold hover:underline">
                      Open 360° Ledger →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : activeTab === "LABOUR" ? (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-left">
                <th className="py-2 pr-3">Bill No</th>
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Item</th>
                <th className="py-2 pr-3">Metal</th>
                <th className="py-2 pr-3 text-right">Net(g)</th>
                <th className="py-2 pr-3 text-right">Labour Amt</th>
                <th className="py-2 text-right">Lab Charge</th>
              </tr>
            </thead>
            <tbody>
              {(data.labourRows || []).map((r: any) => (
                <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-2 pr-3 font-bold">{r.billNumber}</td>
                  <td className="py-2 pr-3">{r.customerName}</td>
                  <td className="py-2 pr-3">{r.itemName}</td>
                  <td className="py-2 pr-3">{r.metalType}</td>
                  <td className="py-2 pr-3 text-right">{Number(r.netWeight).toFixed(3)}</td>
                  <td className="py-2 pr-3 text-right font-bold">₹{Number(r.labourAmount).toFixed(2)}</td>
                  <td className="py-2 text-right">₹{Number(r.labCharge || 0).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-left">
                <th className="py-2 pr-3">Date &amp; Time</th>
                <th className="py-2 pr-3">Event</th>
                <th className="py-2 pr-3">Reference</th>
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Summary</th>
                <th className="py-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {(data.auditHistory || []).map((r: any) => (
                <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-2 pr-3 text-slate-500">{new Date(r.date).toLocaleString("en-IN")}</td>
                  <td className="py-2 pr-3 font-bold">{r.eventType}</td>
                  <td className="py-2 pr-3 font-mono">{r.reference}</td>
                  <td className="py-2 pr-3">{r.customerName}</td>
                  <td className="py-2 pr-3 text-slate-600">{r.summary}</td>
                  <td className="py-2 text-right font-bold">{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selectedEstimate && (
        <JewelleryInvoiceDetailsDrawer
          estimate={selectedEstimate}
          shopName={profile?.businessName || "Jewellery Store"}
          shopAddress={profile?.businessAddress}
          shopPhone={profile?.contactPersonPhone}
          onClose={() => setSelectedEstimate(null)}
          onUpdated={() => {
            setSelectedEstimate(null);
            fetchReports();
          }}
        />
      )}
    </div>
  );
}
