"use client";

import React, { useEffect, useState, useMemo } from "react";
import { Wallet, RefreshCw, Search, IndianRupee, ArrowDownLeft, Plus } from "lucide-react";
import JewelleryPaymentModal from "@/components/jewellery/JewelleryPaymentModal";

export default function JewelleryPaymentsPage() {
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [estimates, setEstimates] = useState<any[]>([]);
  const [modeTotals, setModeTotals] = useState<Record<string, number>>({});
  const [totalCollected, setTotalCollected] = useState(0);
  const [range, setRange] = useState<"TODAY" | "WEEK" | "MONTH" | "ALL">("TODAY");
  const [search, setSearch] = useState("");
  const [payTarget, setPayTarget] = useState<any | null>(null);
  const [advanceOpen, setAdvanceOpen] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const now = new Date();
      let from = "";
      if (range === "TODAY") {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        from = d.toISOString();
      } else if (range === "WEEK") {
        const d = new Date(now);
        d.setDate(d.getDate() - 7);
        from = d.toISOString();
      } else if (range === "MONTH") {
        const d = new Date(now.getFullYear(), now.getMonth(), 1);
        from = d.toISOString();
      }

      const [payRes, estRes] = await Promise.all([
        fetch(`/api/jewellery/payments${from ? `?from=${encodeURIComponent(from)}` : ""}`),
        fetch("/api/jewellery/estimates?limit=200"),
      ]);
      const payData = await payRes.json();
      const estData = await estRes.json();

      setTransactions(payData.transactions || []);
      setModeTotals(payData.summary?.modeTotals || {});
      setTotalCollected(payData.summary?.totalCollected || 0);
      setEstimates(estData.estimates || estData || []);
    } catch (err) {
      console.error("Failed to load jewellery payments:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [range]);

  const dueBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (Array.isArray(estimates) ? estimates : [])
      .filter((e: any) => Number(e.remainingDue || 0) > 0.5 || (e.isFinalBill && Number(e.bakiCash || 0) > 0.5))
      .filter((e: any) =>
        !q
          ? true
          : (e.customerName || "").toLowerCase().includes(q) ||
            (e.customerPhone || "").toLowerCase().includes(q) ||
            (e.billNumber || "").toLowerCase().includes(q)
      );
  }, [estimates, search]);

  const totalOutstanding = useMemo(
    () => dueBills.reduce((s, e) => s + Math.max(Number(e.remainingDue || 0), e.isFinalBill ? Number(e.bakiCash || 0) : 0), 0),
    [dueBills]
  );

  return (
    <div data-jewellery-page="true" className="w-full min-w-0 p-0 md:p-6 pb-24 md:pb-8 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="pl-12 md:pl-0">
          <h1 className="text-xl md:text-2xl font-black text-slate-900 flex items-center gap-2">
            <Wallet size={20} className="text-emerald-600" />
            Payments, Udhaar &amp; Collection
          </h1>
          <p className="text-xs text-slate-500">
            Track Cash, UPI, Bank collections and Customer Remaining Due (Udhaar)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAdvanceOpen(true)}
            className="px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 flex items-center gap-1.5"
          >
            <Plus size={14} /> Record Advance
          </button>
          <button
            type="button"
            onClick={loadData}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold hover:bg-slate-50 flex items-center gap-1.5"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </div>

      {/* Date Range Filter */}
      <div className="flex flex-wrap gap-2">
        {(["TODAY", "WEEK", "MONTH", "ALL"] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRange(r)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
              range === r
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {r === "TODAY" ? "Today" : r === "WEEK" ? "Last 7 Days" : r === "MONTH" ? "This Month" : "All Time"}
          </button>
        ))}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase text-slate-500">Total Collected</div>
          <div className="text-xl font-black text-emerald-600 tabular-nums mt-1">₹{totalCollected.toFixed(2)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase text-slate-500">Cash Received</div>
          <div className="text-xl font-black text-slate-900 tabular-nums mt-1">₹{(modeTotals.CASH || 0).toFixed(2)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase text-slate-500">UPI Received</div>
          <div className="text-xl font-black text-indigo-600 tabular-nums mt-1">₹{(modeTotals.UPI || 0).toFixed(2)}</div>
        </div>
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase text-rose-700">Total Udhaar (Due)</div>
          <div className="text-xl font-black text-rose-700 tabular-nums mt-1">₹{totalOutstanding.toFixed(2)}</div>
        </div>
      </div>

      {/* Payment Mode Breakdown */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <h2 className="text-xs font-black uppercase tracking-wider text-slate-700">Payment Mode Wise Collection</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {Object.entries(modeTotals).map(([mode, amt]) => (
            <div key={mode} className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
              <div className="text-[10px] font-bold text-slate-500">{mode.replace("_", " ")}</div>
              <div className="text-sm font-black text-slate-900 tabular-nums mt-0.5">₹{Number(amt || 0).toFixed(2)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Customer Due / Udhaar List */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-slate-900">Customer Udhaar / Remaining Due ({dueBills.length})</h2>
            <p className="text-[11px] text-slate-500">Customer se kitna paisa lena hai</p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search customer, phone, bill..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        {dueBills.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-400">No pending customer dues found.</div>
        ) : (
          <div className="space-y-2">
            {dueBills.map((b: any) => {
              const gRate =
                b.goldRateUnit === "PER_10G"
                  ? Number(b.goldRate || 0) / 10
                  : b.goldRateUnit === "PER_KG"
                  ? Number(b.goldRate || 0) / 1000
                  : Number(b.goldRate || 0);
              const sRate =
                b.silverRateUnit === "PER_10G"
                  ? Number(b.silverRate || 0) / 10
                  : b.silverRateUnit === "PER_KG"
                  ? Number(b.silverRate || 0) / 1000
                  : Number(b.silverRate || 0);
              const goldWt = Number(b.bakiGold ?? b.totalGoldFine ?? 0);
              const silverWt = Number(b.bakiSilver ?? b.totalSilverFine ?? 0);
              const goldVal = goldWt * gRate;
              const silverVal = silverWt * sRate;
              const labourDue = Number(b.remainingDue || 0);
              const totalDueDisp = goldVal + silverVal + labourDue;
              const cleanPhone =
                b.customerPhone && !String(b.customerPhone).startsWith("NO-MOBILE-") ? b.customerPhone : "";
              return (
              <div
                key={b.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-slate-100 bg-slate-50/60"
              >
                <div className="space-y-1">
                  <div className="font-black text-sm text-slate-900">
                    {b.customerName || "Walk-in Customer"}
                    <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      {labourDue <= 0.5 && (goldWt > 0.0001 || silverWt > 0.0001)
                        ? "CASH SETTLED – METAL PENDING"
                        : labourDue > 0.5 && (goldWt > 0.0001 || silverWt > 0.0001)
                        ? "CASH & METAL PENDING"
                        : labourDue > 0.5
                        ? Number(b.paidAmount || 0) > 0
                          ? "PARTIALLY PAID"
                          : "CASH DUE"
                        : "FULLY SETTLED"}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Bill: {b.billNumber} {cleanPhone ? `• ${cleanPhone}` : ""} • Paid: ₹{Number(b.paidAmount || 0).toFixed(2)}
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                    {goldWt > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                        Gold: {goldWt.toFixed(3)} g (₹{goldVal.toFixed(2)})
                      </span>
                    )}
                    {silverWt > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                        Silver: {silverWt.toFixed(3)} g (₹{silverVal.toFixed(2)})
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                      Labour/Cash: ₹{labourDue.toFixed(2)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <div className="text-right">
                    <div className="text-[10px] font-bold uppercase text-rose-600">Total Outstanding</div>
                    <div className="text-base font-black text-rose-700 tabular-nums">₹{totalDueDisp.toFixed(2)}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={labourDue <= 0.5}
                      onClick={() => setPayTarget(b)}
                      title={labourDue <= 0.5 ? "Cash already settled" : "Receive cash payment"}
                      className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                    >
                      <IndianRupee size={13} /> Receive
                    </button>
                    {(goldWt > 0.0001 || silverWt > 0.0001) && (
                      <button
                        type="button"
                        onClick={() => setPayTarget(b)}
                        className="px-3 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 whitespace-nowrap"
                      >
                        Settle Metal
                      </button>
                    )}
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Payment Transactions */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <h2 className="text-sm font-black text-slate-900">Recent Payment History ({transactions.length})</h2>
        {transactions.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-400">No payments recorded in this period.</div>
        ) : (
          <div className="space-y-2">
            {transactions.map((tx: any) => (
              <div key={tx.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <ArrowDownLeft size={15} />
                  </div>
                  <div>
                    <div className="font-bold text-slate-900">
                      {tx.customerName || "Walk-in"} • <span className="text-indigo-600">{tx.paymentMode}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {tx.receiptNumber} • {new Date(tx.transactionDate).toLocaleString("en-IN")}
                      {tx.referenceNumber ? ` • Ref: ${tx.referenceNumber}` : ""}
                    </div>
                  </div>
                </div>
                <div className="font-black text-emerald-700 tabular-nums text-sm">
                  +₹{Number(tx.amount || 0).toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Receive Due Modal */}
      {payTarget && (
        <JewelleryPaymentModal
          open={!!payTarget}
          onClose={() => setPayTarget(null)}
          estimateId={payTarget.id}
          partyId={payTarget.partyId}
          customerName={payTarget.customerName || "Walk-in Customer"}
          customerPhone={payTarget.customerPhone}
          billAmount={Math.max(
            Number(payTarget.netPayableAmount || 0),
            Number(payTarget.finalAmount || 0),
            Number(payTarget.totalMetalValue || 0) + Number(payTarget.totalLabour || 0)
          )}
          alreadyPaid={Number(payTarget.paidAmount || 0)}
          title={`Receive Due – ${payTarget.billNumber}`}
          onSuccess={loadData}
        />
      )}

      {/* Record Advance Modal */}
      {advanceOpen && (
        <JewelleryPaymentModal
          open={advanceOpen}
          onClose={() => setAdvanceOpen(false)}
          customerName="Customer Advance"
          billAmount={0}
          alreadyPaid={0}
          transactionType="ADVANCE"
          title="Record Customer Advance"
          onSuccess={loadData}
        />
      )}
    </div>
  );
}
