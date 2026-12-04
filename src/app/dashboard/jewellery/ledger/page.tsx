"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { Search, PlusCircle, RefreshCw, ArrowDownLeft, ArrowUpRight } from "lucide-react";

export default function JewelleryLedgerPage() {
  const [parties, setParties] = useState<any[]>([]);
  const [partySearch, setPartySearch] = useState("");
  const [selectedPartyId, setSelectedPartyId] = useState("");
  const [balances, setBalances] = useState({ goldBalance: 0, silverBalance: 0, cashBalance: 0 });
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [txType, setTxType] = useState<"JAMA_CREDIT" | "CASH_PAYMENT" | "ADJUSTMENT">("JAMA_CREDIT");
  const [direction, setDirection] = useState<"CREDIT" | "DEBIT">("CREDIT");
  const [goldWeight, setGoldWeight] = useState(0);
  const [silverWeight, setSilverWeight] = useState(0);
  const [cashAmount, setCashAmount] = useState(0);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/parties")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setParties(Array.isArray(data) ? data : data?.parties || []))
      .catch(() => {});
  }, []);

  const loadLedger = async (pid: string) => {
    if (!pid) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/jewellery/ledger?partyId=${pid}`);
      if (res.ok) {
        const data = await res.json();
        setBalances(data.balances || { goldBalance: 0, silverBalance: 0, cashBalance: 0 });
        setEntries(data.entries || []);
      }
    } catch {
      toast.error("Failed to load ledger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedPartyId) loadLedger(selectedPartyId);
  }, [selectedPartyId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPartyId) {
      toast.error("Select a customer first");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/jewellery/ledger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partyId: selectedPartyId,
          transactionId: `JWL_TX_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          transactionType: txType,
          direction,
          goldWeight,
          silverWeight,
          cashAmount,
          notes,
        }),
      });
      if (res.ok) {
        toast.success("Ledger entry recorded");
        setGoldWeight(0);
        setSilverWeight(0);
        setCashAmount(0);
        setNotes("");
        loadLedger(selectedPartyId);
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to save entry");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredParties = parties.filter((p) =>
    `${p.name} ${p.phone}`.toLowerCase().includes(partySearch.toLowerCase())
  );

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">Jewellery Customer Ledger</h1>
        <p className="text-xs text-slate-500">Independent Gold, Silver &amp; Cash balances with Jama &amp; Adjustment tracking</p>
      </div>

      {/* Customer Selector */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            placeholder="Search customer by name or phone..."
            value={partySearch}
            onChange={(e) => setPartySearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <select
          value={selectedPartyId}
          onChange={(e) => setSelectedPartyId(e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold bg-white"
        >
          <option value="">-- Select Customer --</option>
          {filteredParties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.phone})
            </option>
          ))}
        </select>
      </div>

      {selectedPartyId && (
        <>
          {/* 3 Independent Balance Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
              <div className="text-xs font-bold uppercase text-amber-800">Gold Balance</div>
              <div className="text-2xl font-black font-mono text-amber-900 mt-1">{balances.goldBalance.toFixed(3)} g</div>
            </div>
            <div className="bg-slate-100 border border-slate-300 rounded-2xl p-4">
              <div className="text-xs font-bold uppercase text-slate-700">Silver Balance</div>
              <div className="text-2xl font-black font-mono text-slate-900 mt-1">{balances.silverBalance.toFixed(3)} g</div>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
              <div className="text-xs font-bold uppercase text-emerald-800">Cash Balance</div>
              <div className="text-2xl font-black font-mono text-emerald-900 mt-1">₹{balances.cashBalance.toFixed(2)}</div>
            </div>
          </div>

          {/* Record Jama / Payment / Adjustment */}
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <h2 className="text-xs font-black uppercase text-slate-700">Record Jama / Payment / Adjustment</h2>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              <select value={txType} onChange={(e) => setTxType(e.target.value as any)} className="px-2 py-2 rounded-xl border border-slate-200 text-xs font-bold">
                <option value="JAMA_CREDIT">Jama</option>
                <option value="CASH_PAYMENT">Cash Payment</option>
                <option value="ADJUSTMENT">Adjustment</option>
              </select>
              <select value={direction} onChange={(e) => setDirection(e.target.value as any)} className="px-2 py-2 rounded-xl border border-slate-200 text-xs font-bold">
                <option value="CREDIT">Credit (- Baki)</option>
                <option value="DEBIT">Debit (+ Baki)</option>
              </select>
              <input type="number" step="0.001" placeholder="Gold (g)" value={goldWeight} onChange={(e) => setGoldWeight(Number(e.target.value))} className="px-2 py-2 rounded-xl border border-slate-200 text-xs font-mono" />
              <input type="number" step="0.001" placeholder="Silver (g)" value={silverWeight} onChange={(e) => setSilverWeight(Number(e.target.value))} className="px-2 py-2 rounded-xl border border-slate-200 text-xs font-mono" />
              <input type="number" step="0.01" placeholder="Cash (₹)" value={cashAmount} onChange={(e) => setCashAmount(Number(e.target.value))} className="px-2 py-2 rounded-xl border border-slate-200 text-xs font-mono" />
              <button type="submit" disabled={submitting} className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center justify-center gap-1">
                {submitting ? <RefreshCw size={14} className="animate-spin" /> : <PlusCircle size={14} />} Save
              </button>
            </div>
            <input type="text" placeholder="Optional note..." value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </form>

          {/* Transaction History */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 overflow-x-auto">
            <h2 className="text-xs font-black uppercase text-slate-700 mb-3">Transaction History {loading && "(Loading...)"}</h2>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                  <th className="py-2 text-left">Date</th>
                  <th className="py-2 text-left">Type</th>
                  <th className="py-2 text-right">Gold (g)</th>
                  <th className="py-2 text-right">Silver (g)</th>
                  <th className="py-2 text-right">Cash (₹)</th>
                  <th className="py-2 text-left pl-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((en) => (
                  <tr key={en.id}>
                    <td className="py-2">{new Date(en.createdAt).toLocaleString("en-IN")}</td>
                    <td className="py-2 font-bold flex items-center gap-1">
                      {en.direction === "CREDIT" ? <ArrowDownLeft size={12} className="text-emerald-600" /> : <ArrowUpRight size={12} className="text-rose-600" />}
                      {en.transactionType}
                    </td>
                    <td className="py-2 text-right font-mono">{Number(en.goldWeight).toFixed(3)}</td>
                    <td className="py-2 text-right font-mono">{Number(en.silverWeight).toFixed(3)}</td>
                    <td className="py-2 text-right font-mono">₹{Number(en.cashAmount).toFixed(2)}</td>
                    <td className="py-2 pl-3 text-slate-500">{en.notes || "-"}</td>
                  </tr>
                ))}
                {entries.length === 0 && (
                  <tr><td colSpan={6} className="py-6 text-center text-slate-400">No ledger transactions yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
