"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Wallet,
  Package,
  RefreshCw,
  ArrowDownLeft,
  ArrowUpRight,
  ShoppingBag,
  Layers,
  AlertTriangle,
  Landmark,
  Calendar,
  Plus,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { formatINR } from "@/lib/jewellery/calculations";

export default function JewelleryDashboardPage() {
  const [range, setRange] = useState("TODAY");
  const [metal, setMetal] = useState("ALL");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ range, metal });
      if (range === "CUSTOM" && customFrom) qs.set("from", customFrom);
      if (range === "CUSTOM" && customTo) qs.set("to", customTo);
      const res = await fetch(`/api/jewellery/dashboard?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load dashboard");
      setData(json);
    } catch (e: any) {
      toast.error(e?.message || "Failed to load Jewellery Dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [range, metal, customFrom, customTo]);

  const s = data?.summary || {};
  const w = data?.weights || {};
  const inv = data?.inventory || {};
  const today = data?.today || {};
  const trend: any[] = Array.isArray(data?.dailyTrend) ? data.dailyTrend : [];
  const maxTrend = Math.max(1, ...trend.map((d) => Math.max(d.sales || 0, d.collections || 0)));

  const totalMetalSales = (w.goldValue || 0) + (w.silverValue || 0);
  const goldShare = totalMetalSales > 0 ? Math.round(((w.goldValue || 0) / totalMetalSales) * 100) : 0;
  const silverShare = totalMetalSales > 0 ? Math.round(((w.silverValue || 0) / totalMetalSales) * 100) : 0;

  return (
    <div className="p-4 md:p-6 w-full min-w-0 space-y-4 bg-slate-50/60 min-h-screen">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
          >
            <option value="TODAY">Today</option>
            <option value="YESTERDAY">Yesterday</option>
            <option value="THIS_WEEK">This Week</option>
            <option value="THIS_MONTH">This Month</option>
            <option value="LAST_MONTH">Last Month</option>
            <option value="THIS_YEAR">This Year</option>
            <option value="ALL">All Time</option>
            <option value="CUSTOM">Custom Range</option>
          </select>

          {range === "CUSTOM" && (
            <>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
            </>
          )}

          <select
            value={metal}
            onChange={(e) => setMetal(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
          >
            <option value="ALL">All Metals</option>
            <option value="GOLD">Gold</option>
            <option value="SILVER">Silver</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/jewellery/select"
            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1"
          >
            <Plus size={14} /> Add Sale
          </Link>
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </div>

      {/* Row 1: Main Summary (3 Cards matching Reference Image 2) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Link
          href="/dashboard/jewellery/reports"
          className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs hover:border-purple-300 transition flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                <TrendingUp size={15} className="text-amber-500" />
                Total Jewellery Sales
              </div>
              <div className="text-2xl font-black text-slate-900 mt-1">
                {formatINR(s.totalSales || 0)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {s.finalBillsCount || 0} Final Bills · {s.roughEstimatesCount || 0} Estimates
              </div>
            </div>
            <span className="text-[11px] font-bold text-purple-600 flex items-center gap-0.5">
              View <ChevronRight size={13} />
            </span>
          </div>

          {/* Mini Sales vs Collections Trend */}
          <div className="flex items-end gap-1.5 h-16 pt-2 border-t border-slate-100 overflow-x-auto">
            {trend.length === 0 ? (
              <div className="text-[11px] text-slate-400">No trend data</div>
            ) : (
              trend.map((d) => (
                <div key={d.date} className="flex items-end gap-0.5 flex-1 min-w-[18px] h-full justify-center">
                  <div
                    title={`Sales: ${formatINR(d.sales)}`}
                    style={{ height: `${Math.max(8, (d.sales / maxTrend) * 100)}%` }}
                    className="w-2 bg-purple-600 rounded-t-sm"
                  />
                  <div
                    title={`Collected: ${formatINR(d.collections)}`}
                    style={{ height: `${Math.max(8, (d.collections / maxTrend) * 100)}%` }}
                    className="w-2 bg-emerald-500 rounded-t-sm"
                  />
                </div>
              ))
            )}
          </div>
        </Link>

        <Link
          href="/dashboard/expenses"
          className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs hover:border-purple-300 transition flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
            <span className="flex items-center gap-1.5">
              <Wallet size={15} className="text-purple-600" /> Total Expenses
            </span>
            <ChevronRight size={14} className="text-slate-400" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            {formatINR(0)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">View Expense Report</div>
        </Link>

        <Link
          href="/dashboard/jewellery/inventory"
          className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs hover:border-purple-300 transition flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
            <span className="flex items-center gap-1.5">
              <Package size={15} className="text-purple-600" /> Stock Inventory
            </span>
            <ChevronRight size={14} className="text-slate-400" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Active Items / Units</div>
            <div className="text-xl font-black text-slate-900">
              {inv.totalItems || 0} / {inv.totalStockUnits || 0}
            </div>
          </div>
          <div className="px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold flex items-center justify-between">
            <span className="flex items-center gap-1">
              <AlertTriangle size={12} /> Low / Out: {inv.lowStockItems || 0} / {inv.outOfStockItems || 0}
            </span>
            <ChevronRight size={12} />
          </div>
        </Link>
      </div>

      {/* Row 2: Financial Summary (4 Compact Cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Link
          href="/dashboard/jewellery/payments"
          className="bg-white border border-slate-200 rounded-2xl p-3.5 hover:border-emerald-300 transition"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <ArrowDownLeft size={15} className="text-emerald-600" /> You&apos;ll Receive
          </div>
          <div className="text-lg font-black text-slate-900 mt-1">
            {formatINR(s.totalReceivables || 0)}
          </div>
        </Link>

        <Link
          href="/dashboard/jewellery/parties"
          className="bg-white border border-slate-200 rounded-2xl p-3.5 hover:border-rose-300 transition"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <ArrowUpRight size={15} className="text-rose-600" /> You&apos;ll Pay
          </div>
          <div className="text-lg font-black text-slate-900 mt-1">
            {formatINR(0)}
          </div>
        </Link>

        <Link
          href="/dashboard/jewellery/inventory"
          className="bg-white border border-slate-200 rounded-2xl p-3.5 hover:border-blue-300 transition"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <ShoppingBag size={15} className="text-blue-600" /> Total Purchase
          </div>
          <div className="text-lg font-black text-slate-900 mt-1">
            {formatINR(0)}
          </div>
        </Link>

        <Link
          href="/dashboard/jewellery/reports"
          className="bg-white border border-slate-200 rounded-2xl p-3.5 hover:border-purple-300 transition"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <Layers size={15} className="text-purple-600" /> Total Orders
          </div>
          <div className="text-lg font-black text-slate-900 mt-1">
            {s.totalTransactions || 0}
          </div>
        </Link>
      </div>

      {/* Row 3: Analytics (Sales by Metal, Top Selling Items, Today's Snapshot + Cash & Bank) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* A. Jewellery Sales by Metal */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black uppercase text-slate-800">Jewellery Sales by Metal</h2>
            <Link href="/dashboard/jewellery/reports" className="text-[11px] font-bold text-purple-600">
              View Details
            </Link>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-500 text-left">
                <th className="py-1.5">Metal</th>
                <th className="py-1.5 text-right">Orders</th>
                <th className="py-1.5 text-right">Total Sales</th>
                <th className="py-1.5 text-right">% Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-2 font-bold text-amber-700">Gold</td>
                <td className="py-2 text-right font-mono">{w.goldTxCount || 0}</td>
                <td className="py-2 text-right font-bold">{formatINR(w.goldValue || 0)}</td>
                <td className="py-2 text-right font-bold text-purple-600">{goldShare}%</td>
              </tr>
              <tr>
                <td className="py-2 font-bold text-slate-700">Silver</td>
                <td className="py-2 text-right font-mono">{w.silverTxCount || 0}</td>
                <td className="py-2 text-right font-bold">{formatINR(w.silverValue || 0)}</td>
                <td className="py-2 text-right font-bold text-purple-600">{silverShare}%</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* B. Top Selling Jewellery Items */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 overflow-x-auto">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black uppercase text-slate-800">Top Selling Items</h2>
            <Link href="/dashboard/jewellery/items" className="text-[11px] font-bold text-purple-600">
              View All
            </Link>
          </div>
          {(data?.topItems || []).length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">No items sold in this period.</div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 text-left">
                  <th className="py-1.5">Item</th>
                  <th className="py-1.5">Metal</th>
                  <th className="py-1.5 text-right">Qty</th>
                  <th className="py-1.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.topItems || []).slice(0, 5).map((it: any, i: number) => (
                  <tr key={i}>
                    <td className="py-2 font-bold text-slate-900 truncate max-w-[110px]">{it.itemName}</td>
                    <td className="py-2 text-[10px] font-black text-slate-500">{it.metalType}</td>
                    <td className="py-2 text-right font-mono">{it.qty}</td>
                    <td className="py-2 text-right font-black text-slate-900">{formatINR(it.totalAmount || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* C. Today's Snapshot + Cash & Bank */}
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
            <div className="font-black uppercase text-slate-800 flex items-center gap-1.5">
              <Calendar size={14} className="text-purple-600" /> Today&apos;s Snapshot
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Today&apos;s Sales</span>
              <strong className="text-emerald-700">{formatINR(today.sales || 0)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Today&apos;s Collections</span>
              <strong className="text-slate-900">{formatINR(today.collections || 0)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Today&apos;s Orders</span>
              <strong>{today.estimatesCount || 0}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Total Customers</span>
              <strong>{s.totalCustomers || 0}</strong>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
            <div className="font-black uppercase text-slate-800 flex items-center gap-1.5">
              <Landmark size={14} className="text-purple-600" /> Cash &amp; Bank
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Cash in Hand</span>
              <strong>{formatINR(s.cashCollected || 0)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Bank / UPI</span>
              <strong>{formatINR(s.bankUpiCollected || 0)}</strong>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-slate-100 font-black text-purple-700">
              <span>Total Collected</span>
              <span>{formatINR(s.totalCollected || 0)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
