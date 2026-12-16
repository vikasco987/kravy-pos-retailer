"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Search,
  X,
  User,
  Phone,
  ArrowDownLeft,
  ArrowUpRight,
  SlidersHorizontal,
  Printer,
  Eye,
  Clock,
  RefreshCw,
  ChevronDown,
  ExternalLink,
  Plus,
} from "lucide-react";

type ModalKind = "JAMA" | "PAYMENT" | "ADJUSTMENT" | null;
type JamaSubType = "GOLD_JAMA" | "SILVER_JAMA" | "CASH_JAMA" | "JEWAR_WAPAS" | "KACHA_SONA";
type HistoryFilter = "ALL" | "JAMA" | "PAYMENT" | "ADJUSTMENT" | "JEWAR_WAPAS" | "KACHA_SONA";

function formatBalanceLabel(val: number, unit: "g" | "₹") {
  if (Math.abs(val) < 0.001) return { text: "Settled", cls: "bg-slate-100 text-slate-600" };
  if (val > 0) return { text: unit === "₹" ? "Baki (Receivable)" : "Baki (Due)", cls: "bg-rose-100 text-rose-700" };
  return { text: "Jama (Advance)", cls: "bg-emerald-100 text-emerald-700" };
}

function getTxSummary(entry: any) {
  const isCredit = entry.direction === "CREDIT";
  switch (entry.transactionType) {
    case "JEWAR_WAPAS":
      return {
        title: "Jewar Wapas",
        subtitle: "Customer returned jewellery",
        badge: isCredit ? "Credit (- Baki)" : "Debit (+ Baki)",
        badgeCls: isCredit ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200",
      };
    case "KACHA_SONA":
      return {
        title: "Kacha Sona",
        subtitle: "Raw gold deposited by customer",
        badge: isCredit ? "Credit (- Baki)" : "Debit (+ Baki)",
        badgeCls: isCredit ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200",
      };
    case "CASH_PAYMENT":
      return {
        title: "Cash Payment",
        subtitle: isCredit ? "Cash received from customer" : "Cash paid to customer",
        badge: isCredit ? "Credit (- Baki)" : "Debit (+ Baki)",
        badgeCls: isCredit ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200",
      };
    case "ADJUSTMENT":
      return {
        title: "Balance Adjustment",
        subtitle: isCredit ? "Manual credit adjustment" : "Manual debit adjustment",
        badge: isCredit ? "Credit (- Baki)" : "Debit (+ Baki)",
        badgeCls: "bg-amber-50 text-amber-800 border-amber-200",
      };
    default:
      return {
        title:
          Number(entry.goldWeight) > 0
            ? "Gold Jama"
            : Number(entry.silverWeight) > 0
              ? "Silver Jama"
              : "Cash Jama",
        subtitle: isCredit ? "Customer deposited" : "Debited to customer",
        badge: isCredit ? "Credit (- Baki)" : "Debit (+ Baki)",
        badgeCls: isCredit ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200",
      };
  }
}

export default function JewelleryLedgerPage() {
  const [parties, setParties] = useState<any[]>([]);
  const [partiesLoading, setPartiesLoading] = useState(true);
  const [partiesError, setPartiesError] = useState("");

  // Unified searchable customer selector
  const [searchQuery, setSearchQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [selectedParty, setSelectedParty] = useState<any | null>(null);
  const selectorRef = useRef<HTMLDivElement>(null);

  // Ledger state
  const [balances, setBalances] = useState({ goldBalance: 0, silverBalance: 0, cashBalance: 0 });
  const [entries, setEntries] = useState<any[]>([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // Modals
  const [activeModal, setActiveModal] = useState<ModalKind>(null);
  const [detailEntry, setDetailEntry] = useState<any | null>(null);
  const [relatedInvoice, setRelatedInvoice] = useState<any | null>(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);

  useEffect(() => {
    if (!detailEntry) {
      setRelatedInvoice(null);
      return;
    }
    const text = `${detailEntry.notes || ""} ${detailEntry.referenceNo || ""}`;
    const match = text.match(/JWL\/[A-Za-z0-9-]+/);
    if (!match) {
      setRelatedInvoice(null);
      return;
    }
    const billNo = match[0];
    setLoadingInvoice(true);
    fetch(`/api/jewellery/estimates?search=${encodeURIComponent(billNo)}&limit=5`)
      .then((r) => r.json())
      .then((d) => {
        const list = Array.isArray(d?.estimates) ? d.estimates : Array.isArray(d) ? d : [];
        const found = list.find((e: any) => e.billNumber === billNo) || list[0] || null;
        setRelatedInvoice(found);
      })
      .catch(() => setRelatedInvoice(null))
      .finally(() => setLoadingInvoice(false));
  }, [detailEntry]);

  // Jama Form State
  const [jamaType, setJamaType] = useState<JamaSubType>("GOLD_JAMA");
  const [jamaMetal, setJamaMetal] = useState<"GOLD" | "SILVER">("GOLD");
  const [grossWeight, setGrossWeight] = useState<string>("");
  const [lessWeight, setLessWeight] = useState<string>("");
  const [tunch, setTunch] = useState<string>("91.6");
  const [jamaCash, setJamaCash] = useState<string>("");
  const [jamaMethod, setJamaMethod] = useState<string>("Cash");
  const [jamaNotes, setJamaNotes] = useState<string>("");

  // Payment Form State
  const [paymentAmount, setPaymentAmount] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<string>("Cash");
  const [paymentNotes, setPaymentNotes] = useState<string>("");

  // Adjustment Form State
  const [adjBalanceType, setAdjBalanceType] = useState<"GOLD" | "SILVER" | "CASH">("GOLD");
  const [adjDirection, setAdjDirection] = useState<"CREDIT" | "DEBIT">("CREDIT");
  const [adjValue, setAdjValue] = useState<string>("");
  const [adjReason, setAdjReason] = useState<string>("");
  const [adjNotes, setAdjNotes] = useState<string>("");

  const [submitting, setSubmitting] = useState(false);

  // History Filters
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("ALL");
  const [historySearch, setHistorySearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  useEffect(() => {
    setPartiesLoading(true);
    fetch("/api/parties")
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load customers");
        return r.json();
      })
      .then((data) => {
        setParties(Array.isArray(data) ? data : data?.parties || []);
        setPartiesError("");
      })
      .catch(() => setPartiesError("Could not load customers"))
      .finally(() => setPartiesLoading(false));
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (selectorRef.current && !selectorRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredParties = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return parties.slice(0, 25);
    return parties
      .filter((p) => `${p.name || ""} ${p.phone || ""}`.toLowerCase().includes(q))
      .slice(0, 25);
  }, [parties, searchQuery]);

  const loadLedger = async (pid: string) => {
    if (!pid) return;
    setLedgerLoading(true);
    try {
      const res = await fetch(`/api/jewellery/ledger?partyId=${pid}`);
      if (res.ok) {
        const data = await res.json();
        setBalances(data.balances || { goldBalance: 0, silverBalance: 0, cashBalance: 0 });
        setEntries(data.entries || []);
      } else {
        toast.error("Failed to load customer ledger");
      }
    } catch {
      toast.error("Network error loading ledger");
    } finally {
      setLedgerLoading(false);
    }
  };

  const handleSelectParty = (party: any) => {
    setSelectedParty(party);
    setSearchQuery(`${party.name}${party.phone ? ` (${party.phone})` : ""}`);
    setDropdownOpen(false);
    loadLedger(party.id);
  };

  const handleClearParty = () => {
    setSelectedParty(null);
    setSearchQuery("");
    setBalances({ goldBalance: 0, silverBalance: 0, cashBalance: 0 });
    setEntries([]);
    setDropdownOpen(true);
  };

  const handleSelectorKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!dropdownOpen) {
      if (e.key === "ArrowDown") setDropdownOpen(true);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.min(prev + 1, Math.max(filteredParties.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter" && filteredParties[highlightedIndex]) {
      e.preventDefault();
      handleSelectParty(filteredParties[highlightedIndex]);
    } else if (e.key === "Escape") {
      setDropdownOpen(false);
    }
  };

  // Metal calculations for Jama
  const netWeight = Math.max(0, (Number(grossWeight) || 0) - (Number(lessWeight) || 0));
  const fineWeight = Number(((netWeight * (Number(tunch) || 0)) / 100).toFixed(3));

  const submitLedgerEntry = async (payload: {
    transactionType: string;
    direction: "CREDIT" | "DEBIT";
    goldWeight?: number;
    silverWeight?: number;
    cashAmount?: number;
    notes?: string;
  }) => {
    if (!selectedParty) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/jewellery/ledger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partyId: selectedParty.id,
          transactionId: `JWL_TX_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          ...payload,
        }),
      });
      if (res.ok) {
        toast.success("Ledger entry recorded");
        setActiveModal(null);
        loadLedger(selectedParty.id);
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

  const handleJamaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (jamaType === "CASH_JAMA") {
      const amt = Number(jamaCash) || 0;
      if (amt <= 0) return toast.error("Enter a valid cash amount");
      submitLedgerEntry({
        transactionType: "JAMA_CREDIT",
        direction: "CREDIT",
        cashAmount: amt,
        notes: `[${jamaMethod}] ${jamaNotes}`.trim(),
      });
      return;
    }

    if (fineWeight <= 0) return toast.error("Calculated fine weight must be greater than 0");
    const isSilver = jamaType === "SILVER_JAMA" || (jamaType === "JEWAR_WAPAS" && jamaMetal === "SILVER");
    const txType =
      jamaType === "JEWAR_WAPAS"
        ? "JEWAR_WAPAS"
        : jamaType === "KACHA_SONA"
          ? "KACHA_SONA"
          : "JAMA_CREDIT";

    const meta = `Gross ${Number(grossWeight) || 0}g, Less ${Number(lessWeight) || 0}g, Net ${netWeight.toFixed(3)}g, Tunch ${Number(tunch) || 0}%`;
    submitLedgerEntry({
      transactionType: txType,
      direction: "CREDIT",
      goldWeight: isSilver ? 0 : fineWeight,
      silverWeight: isSilver ? fineWeight : 0,
      notes: jamaNotes ? `${meta} — ${jamaNotes}` : meta,
    });
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(paymentAmount) || 0;
    if (amt <= 0) return toast.error("Enter a valid payment amount");
    submitLedgerEntry({
      transactionType: "CASH_PAYMENT",
      direction: "DEBIT",
      cashAmount: amt,
      notes: `[${paymentMethod}] ${paymentNotes}`.trim(),
    });
  };

  const handleAdjustmentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(adjValue) || 0;
    if (val <= 0) return toast.error("Enter a valid adjustment value");
    if (!adjReason.trim()) return toast.error("Reason is required for adjustments");
    submitLedgerEntry({
      transactionType: "ADJUSTMENT",
      direction: adjDirection,
      goldWeight: adjBalanceType === "GOLD" ? val : 0,
      silverWeight: adjBalanceType === "SILVER" ? val : 0,
      cashAmount: adjBalanceType === "CASH" ? val : 0,
      notes: `${adjReason.trim()}${adjNotes.trim() ? ` — ${adjNotes.trim()}` : ""}`,
    });
  };

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (historyFilter === "JAMA" && entry.transactionType !== "JAMA_CREDIT") return false;
      if (historyFilter === "PAYMENT" && entry.transactionType !== "CASH_PAYMENT") return false;
      if (historyFilter === "ADJUSTMENT" && entry.transactionType !== "ADJUSTMENT") return false;
      if (historyFilter === "JEWAR_WAPAS" && entry.transactionType !== "JEWAR_WAPAS") return false;
      if (historyFilter === "KACHA_SONA" && entry.transactionType !== "KACHA_SONA") return false;
      if (dateFilter) {
        const entryDate = new Date(entry.createdAt).toISOString().slice(0, 10);
        if (entryDate !== dateFilter) return false;
      }
      if (historySearch.trim()) {
        const q = historySearch.toLowerCase();
        const hay = `${entry.transactionType} ${entry.notes || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, historyFilter, dateFilter, historySearch]);

  const goldStatus = formatBalanceLabel(balances.goldBalance, "g");
  const silverStatus = formatBalanceLabel(balances.silverBalance, "g");
  const cashStatus = formatBalanceLabel(balances.cashBalance, "₹");

  return (
    <div data-jewellery-page="true" className="w-full min-w-0 p-0 md:p-6 pb-24 md:pb-8 space-y-3 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="pl-12 md:pl-0">
          <h1 className="text-xl md:text-2xl font-black text-slate-900">Jewellery Customer 360° Ledger</h1>
          <p className="text-xs text-slate-500">
            Independent Gold, Silver &amp; Cash balances with Jama, Payment &amp; Adjustment tracking
          </p>
        </div>
        {selectedParty && (
          <button
            onClick={() => loadLedger(selectedParty.id)}
            disabled={ledgerLoading}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 self-start"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${ledgerLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        )}
      </div>

      {/* 1. Unified Searchable Customer Selector */}
      <div ref={selectorRef} className="relative bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
          Select Customer
        </label>
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setDropdownOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setDropdownOpen(true);
              setHighlightedIndex(0);
            }}
            onKeyDown={handleSelectorKeyDown}
            placeholder="Search customer by name or mobile number..."
            className="w-full pl-10 pr-20 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
          <div className="absolute right-2.5 flex items-center gap-1">
            {(searchQuery || selectedParty) && (
              <button
                type="button"
                onClick={handleClearParty}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                title="Clear selection"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setDropdownOpen((v) => !v)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>

        {dropdownOpen && (
          <div className="absolute left-4 right-4 top-[calc(100%-6px)] z-30 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-72 overflow-y-auto">
            {partiesLoading ? (
              <div className="p-4 text-xs text-slate-500 text-center">Loading customers...</div>
            ) : partiesError ? (
              <div className="p-4 text-xs text-rose-600 text-center">{partiesError}</div>
            ) : filteredParties.length === 0 ? (
              <div className="p-4 text-xs text-slate-500 text-center">No matching customers found.</div>
            ) : (
              filteredParties.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectParty(p)}
                  className={`w-full flex items-center justify-between px-4 py-2.5 text-left border-b border-slate-100 last:border-0 transition ${
                    idx === highlightedIndex ? "bg-slate-100" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-bold shrink-0">
                      {(p.name || "?").charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">{p.name}</div>
                      <div className="text-xs text-slate-500">{p.phone || "No mobile"}</div>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 shrink-0">View Ledger →</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Empty State when no customer selected */}
      {!selectedParty ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <User className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900">Select a customer to view their Jewellery Ledger.</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Search by customer name or mobile number above to inspect Gold, Silver, and Cash balances or record Jama, Payment, and Adjustments.
          </p>
        </div>
      ) : (
        <>
          {/* 2. Customer Profile Header */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center text-lg font-black shrink-0">
                {(selectedParty.name || "?").charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-black text-slate-900">{selectedParty.name}</h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                    Active
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5 flex-wrap">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3 h-3" /> {selectedParty.phone || "No mobile"}
                  </span>
                  <span>•</span>
                  <span>ID: {selectedParty.id.slice(-6).toUpperCase()}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard/parties"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                View Customer Details <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* 3. Three Prominent Balance Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-800">Gold Balance</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${goldStatus.cls}`}>
                  {goldStatus.text}
                </span>
              </div>
              <div className="text-3xl font-black text-slate-900">{balances.goldBalance.toFixed(3)} g</div>
            </div>

            <div className="bg-slate-100/80 border border-slate-200 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Silver Balance</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${silverStatus.cls}`}>
                  {silverStatus.text}
                </span>
              </div>
              <div className="text-3xl font-black text-slate-900">{balances.silverBalance.toFixed(3)} g</div>
            </div>

            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">Cash Balance</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${cashStatus.cls}`}>
                  {cashStatus.text}
                </span>
              </div>
              <div className="text-3xl font-black text-slate-900">₹{balances.cashBalance.toFixed(2)}</div>
            </div>
          </div>

          {/* 4. Quick Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setActiveModal("JAMA")}
              className="flex items-center gap-3 p-4 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 transition text-left shadow-sm"
            >
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                <ArrowDownLeft className="w-5 h-5 text-emerald-300" />
              </div>
              <div>
                <div className="text-sm font-bold">Record Jama</div>
                <div className="text-[11px] text-slate-300">Gold, Silver, Cash, Jewar Wapas, Kacha Sona</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal("PAYMENT")}
              className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 transition text-left shadow-sm"
            >
              <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900">Record Payment</div>
                <div className="text-[11px] text-slate-500">Cash payment or settlement to customer</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal("ADJUSTMENT")}
              className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 transition text-left shadow-sm"
            >
              <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-5 h-5 text-amber-700" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900">Balance Adjustment</div>
                <div className="text-[11px] text-slate-500">Credit / Debit correction with reason</div>
              </div>
            </button>
          </div>

          {/* 5. Transaction History Timeline */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 md:p-5 shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-700">
                Transaction History ({filteredEntries.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search notes..."
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none"
                />
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none"
                />
                {dateFilter && (
                  <button
                    type="button"
                    onClick={() => setDateFilter("")}
                    className="text-xs text-slate-500 hover:text-slate-900"
                  >
                    Clear Date
                  </button>
                )}
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { id: "ALL", label: "All" },
                  { id: "JAMA", label: "Jama" },
                  { id: "PAYMENT", label: "Payment" },
                  { id: "ADJUSTMENT", label: "Adjustment" },
                  { id: "JEWAR_WAPAS", label: "Jewar Wapas" },
                  { id: "KACHA_SONA", label: "Kacha Sona" },
                ] as { id: HistoryFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHistoryFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                    historyFilter === tab.id
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {ledgerLoading ? (
              <div className="py-10 text-center text-xs text-slate-500">Loading transaction history...</div>
            ) : filteredEntries.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-700">No transactions recorded yet.</p>
                <button
                  type="button"
                  onClick={() => setActiveModal("JAMA")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                >
                  <Plus className="w-3.5 h-3.5" /> Record First Jama
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredEntries.map((entry) => {
                  const meta = getTxSummary(entry);
                  const isCredit = entry.direction === "CREDIT";
                  const sign = isCredit ? "-" : "+";
                  return (
                    <div
                      key={entry.id}
                      className="border border-slate-200 rounded-xl p-3.5 hover:bg-slate-50/70 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-slate-900">{meta.title}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.badgeCls}`}>
                            {meta.badge}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(entry.createdAt).toLocaleString("en-IN")}
                          </span>
                          <span>•</span>
                          <span>{meta.subtitle}</span>
                        </div>
                        {entry.notes && (
                          <p className="text-xs text-slate-600 truncate">{entry.notes}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                        <div className="text-right space-y-0.5">
                          {Number(entry.goldWeight) > 0 && (
                            <div className="text-sm font-black text-amber-700">
                              {sign}{Number(entry.goldWeight).toFixed(3)} g Gold
                            </div>
                          )}
                          {Number(entry.silverWeight) > 0 && (
                            <div className="text-sm font-black text-slate-700">
                              {sign}{Number(entry.silverWeight).toFixed(3)} g Silver
                            </div>
                          )}
                          {Number(entry.cashAmount) > 0 && (
                            <div className="text-sm font-black text-emerald-700">
                              {sign}₹{Number(entry.cashAmount).toFixed(2)}
                            </div>
                          )}
                          <div className="text-[10px] text-slate-400">
                            Bal: {Number(entry.runningGoldBalance).toFixed(3)}g Au · {Number(entry.runningSilverBalance).toFixed(3)}g Ag · ₹{Number(entry.runningCashBalance).toFixed(2)}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setDetailEntry(entry)}
                          className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-white hover:text-slate-900"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* JAMA MODAL */}
      {activeModal === "JAMA" && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">Record Jama</h3>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleJamaSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Transaction Type</label>
                <select
                  value={jamaType}
                  onChange={(e) => setJamaType(e.target.value as JamaSubType)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-medium"
                >
                  <option value="GOLD_JAMA">Gold Jama</option>
                  <option value="SILVER_JAMA">Silver Jama</option>
                  <option value="CASH_JAMA">Cash Jama</option>
                  <option value="JEWAR_WAPAS">Jewar Wapas</option>
                  <option value="KACHA_SONA">Kacha Sona</option>
                </select>
              </div>

              {jamaType === "JEWAR_WAPAS" && (
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Metal</label>
                  <select
                    value={jamaMetal}
                    onChange={(e) => setJamaMetal(e.target.value as "GOLD" | "SILVER")}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                  >
                    <option value="GOLD">Gold</option>
                    <option value="SILVER">Silver</option>
                  </select>
                </div>
              )}

              {jamaType === "CASH_JAMA" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Amount (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={jamaCash}
                      onChange={(e) => setJamaCash(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      placeholder="0.00"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Payment Method</label>
                    <select
                      value={jamaMethod}
                      onChange={(e) => setJamaMethod(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Gross Weight (g)</label>
                      <input
                        type="number"
                        step="0.001"
                        min="0"
                        required
                        value={grossWeight}
                        onChange={(e) => setGrossWeight(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                        placeholder="0.000"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Less Weight (g)</label>
                      <input
                        type="number"
                        step="0.001"
                        min="0"
                        value={lessWeight}
                        onChange={(e) => setLessWeight(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                        placeholder="0.000"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Net Weight (g)</label>
                      <input
                        type="text"
                        readOnly
                        value={netWeight.toFixed(3)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Tunch (%)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        required
                        value={tunch}
                        onChange={(e) => setTunch(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-800">Calculated Fine Weight</span>
                    <span className="text-lg font-black text-slate-900">{fineWeight.toFixed(3)} g</span>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Notes</label>
                <input
                  type="text"
                  value={jamaNotes}
                  onChange={(e) => setJamaNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  placeholder="Optional note..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save Jama"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PAYMENT MODAL */}
      {activeModal === "PAYMENT" && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">Record Cash Payment</h3>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handlePaymentSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Notes</label>
                <input
                  type="text"
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  placeholder="Optional note..."
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADJUSTMENT MODAL */}
      {activeModal === "ADJUSTMENT" && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">Balance Adjustment</h3>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAdjustmentSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Balance Type</label>
                  <select
                    value={adjBalanceType}
                    onChange={(e) => setAdjBalanceType(e.target.value as "GOLD" | "SILVER" | "CASH")}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  >
                    <option value="GOLD">Gold (g)</option>
                    <option value="SILVER">Silver (g)</option>
                    <option value="CASH">Cash (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Direction</label>
                  <select
                    value={adjDirection}
                    onChange={(e) => setAdjDirection(e.target.value as "CREDIT" | "DEBIT")}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  >
                    <option value="CREDIT">Credit (- Baki)</option>
                    <option value="DEBIT">Debit (+ Baki)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {adjBalanceType === "CASH" ? "Amount (₹)" : "Weight (g)"}
                </label>
                <input
                  type="number"
                  step={adjBalanceType === "CASH" ? "0.01" : "0.001"}
                  min="0"
                  required
                  value={adjValue}
                  onChange={(e) => setAdjValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  placeholder="0"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Reason *</label>
                <input
                  type="text"
                  required
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  placeholder="e.g., Rounding difference, Weight correction"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Notes</label>
                <input
                  type="text"
                  value={adjNotes}
                  onChange={(e) => setAdjNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  placeholder="Optional note..."
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save Adjustment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TRANSACTION DETAILS MODAL */}
      {detailEntry && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">Transaction Details</h3>
              <button onClick={() => setDetailEntry(null)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Transaction ID</span>
                <span className="font-mono font-bold text-slate-900">{detailEntry.transactionId}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Type</span>
                <span className="font-bold text-slate-900">{detailEntry.transactionType}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Direction</span>
                <span className="font-bold text-slate-900">{detailEntry.direction}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Date &amp; Time</span>
                <span className="font-semibold text-slate-900">
                  {new Date(detailEntry.createdAt).toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Gold / Silver / Cash</span>
                <span className="font-bold text-slate-900">
                  {Number(detailEntry.goldWeight).toFixed(3)}g / {Number(detailEntry.silverWeight).toFixed(3)}g / ₹{Number(detailEntry.cashAmount).toFixed(2)}
                </span>
              </div>
              {detailEntry.notes && (
                <div className="py-1">
                  <span className="text-slate-500 block mb-1">Notes</span>
                  <p className="p-2 rounded-lg bg-slate-50 text-slate-700">{detailEntry.notes}</p>
                </div>
              )}
              {loadingInvoice && (
                <div className="p-3 rounded-xl bg-slate-50 text-center text-slate-500 font-semibold">
                  Loading related invoice details...
                </div>
              )}
              {relatedInvoice && (
                <div className="mt-2 p-3 rounded-xl border border-blue-200 bg-blue-50/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-blue-900 text-xs">
                      {relatedInvoice.isFinalBill ? "Final Invoice" : "Rough Estimate"}: {relatedInvoice.billNumber}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">
                      {new Date(relatedInvoice.createdAt).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                  {Array.isArray(relatedInvoice.items) && relatedInvoice.items.length > 0 && (
                    <div className="bg-white rounded-lg border border-slate-200 divide-y divide-slate-100">
                      {relatedInvoice.items.map((it: any, idx: number) => (
                        <div key={idx} className="p-2 flex items-center justify-between gap-2 text-[11px]">
                          <div>
                            <div className="font-bold text-slate-900">{it.itemName} ({it.metalType})</div>
                            <div className="text-slate-500">
                              Gross {Number(it.grossWeight || 0).toFixed(3)}g · Net {Number(it.netWeight || 0).toFixed(3)}g · Fine {Number(it.fineWeight || 0).toFixed(3)}g
                            </div>
                          </div>
                          <div className="text-right font-black text-slate-900">
                            ₹{Number(it.totalAmount || 0).toFixed(2)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                    <div className="bg-white p-2 rounded-lg border border-slate-200">
                      <div className="text-slate-500">Net Payable</div>
                      <div className="font-black text-slate-900">₹{Number(relatedInvoice.netPayableAmount || 0).toFixed(2)}</div>
                    </div>
                    <div className="bg-white p-2 rounded-lg border border-slate-200">
                      <div className="text-slate-500">Paid</div>
                      <div className="font-black text-emerald-600">₹{Number(relatedInvoice.paidAmount || 0).toFixed(2)}</div>
                    </div>
                    <div className="bg-white p-2 rounded-lg border border-slate-200">
                      <div className="text-slate-500">Due</div>
                      <div className="font-black text-rose-600">₹{Number(relatedInvoice.remainingDue || 0).toFixed(2)}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
              <button
                type="button"
                onClick={() => setDetailEntry(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
