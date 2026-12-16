"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AddCustomerModal } from "@/components/jewellery/AddCustomerModal";
import JewelleryBill360Modal from "@/components/jewellery/JewelleryBill360Modal";
import {
  Users,
  Search,
  Plus,
  RefreshCw,
  X,
  Phone,
  MapPin,
  ArrowDownLeft,
  ArrowUpRight,
  ExternalLink,
  Trash2,
} from "lucide-react";

type FilterKind = "ALL" | "GOLD_BAKI" | "SILVER_BAKI" | "CASH_BAKI" | "SETTLED";
type ProfileTab = "OVERVIEW" | "BILLS" | "EXCHANGE" | "LEDGER";

export default function JewelleryPartiesPage() {
  const [summary, setSummary] = useState<any>({});
  const [parties, setParties] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKind>("ALL");

  // Add Customer Modal
  const [showAdd, setShowAdd] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PartyRow | null>(null);
  const [deleteBills, setDeleteBills] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [creating, setCreating] = useState(false);

  // Selected Customer 360 Drawer
  const [selected, setSelected] = useState<any | null>(null);
  const [expandedBillId, setExpandedBillId] = useState<string | null>(null);
  const [bill360Target, setBill360Target] = useState<any | null>(null);
  const [tab, setTab] = useState<ProfileTab>("OVERVIEW");

  // Quick Jama / Payment inside Drawer
  const [txType, setTxType] = useState<"JAMA_CREDIT" | "CASH_PAYMENT">("JAMA_CREDIT");
  const [txMetal, setTxMetal] = useState<"GOLD" | "SILVER" | "CASH">("CASH");
  const [txValue, setTxValue] = useState("");
  const [txNotes, setTxNotes] = useState("");
  const [submittingTx, setSubmittingTx] = useState(false);

  const loadParties = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/jewellery/parties");
      if (res.ok) {
        const data = await res.json();
        setSummary(data.summary || {});
        setParties(data.parties || []);
        if (selected) {
          const updated = (data.parties || []).find((p: any) => p.id === selected.id);
          if (updated) setSelected(updated);
        }
      } else {
        toast.error("Failed to load jewellery customers");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setLoading(false);
    }
  };

  const [partyPayments, setPartyPayments] = useState<any[]>([]);

  useEffect(() => {
    loadParties();
  }, []);

  useEffect(() => {
    if (!selected?.id) {
      setPartyPayments([]);
      return;
    }
    fetch(`/api/jewellery/payments?partyId=${encodeURIComponent(selected.id)}`)
      .then((r) => (r.ok ? r.json() : { transactions: [] }))
      .then((d) => setPartyPayments(Array.isArray(d?.transactions) ? d.transactions : []))
      .catch(() => setPartyPayments([]));
  }, [selected?.id]);

  const filtered = useMemo(() => {
    return parties.filter((p) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!`${p.name} ${p.phone || ""} ${p.id}`.toLowerCase().includes(q)) return false;
      }
      if (filter === "GOLD_BAKI") return p.goldBaki > 0.001;
      if (filter === "SILVER_BAKI") return p.silverBaki > 0.001;
      if (filter === "CASH_BAKI") return p.cashBaki > 0.01;
      if (filter === "SETTLED") {
        return Math.abs(p.goldBaki) < 0.001 && Math.abs(p.silverBaki) < 0.001 && Math.abs(p.cashBaki) < 0.01;
      }
      return true;
    });
  }, [parties, search, filter]);

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return toast.error("Customer name is required");
    setCreating(true);
    try {
      const res = await fetch("/api/jewellery/parties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName, phone: newPhone, address: newAddress }),
      });
      if (res.ok) {
        toast.success("Customer added");
        setShowAdd(false);
        setNewName("");
        setNewPhone("");
        setNewAddress("");
        loadParties();
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to add customer");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setCreating(false);
    }
  };

  const handleQuickTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const val = Number(txValue) || 0;
    if (val <= 0) return toast.error("Enter a valid amount/weight");
    setSubmittingTx(true);
    try {
      const res = await fetch("/api/jewellery/ledger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partyId: selected.id,
          transactionId: `JWL_PTY_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          transactionType: txType,
          direction: txType === "JAMA_CREDIT" ? "CREDIT" : "DEBIT",
          goldWeight: txType === "JAMA_CREDIT" && txMetal === "GOLD" ? val : 0,
          silverWeight: txType === "JAMA_CREDIT" && txMetal === "SILVER" ? val : 0,
          cashAmount: txType === "CASH_PAYMENT" || txMetal === "CASH" ? val : 0,
          notes: txNotes || undefined,
        }),
      });
      if (res.ok) {
        toast.success("Transaction recorded");
        setTxValue("");
        setTxNotes("");
        loadParties();
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to record transaction");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSubmittingTx(false);
    }
  };

  return (
    <div data-jewellery-page="true" className="w-full min-w-0 p-0 md:p-6 pb-24 md:pb-8 space-y-3 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="pl-12 md:pl-0">
          <h1 className="text-xl md:text-2xl font-black text-slate-900">Jewellery Customers &amp; Parties</h1>
          <p className="text-xs text-slate-500">
            Independent Gold, Silver &amp; Cash Udhaar, Jama, Exchange &amp; Bill History
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadParties}
            className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" /> Add Customer
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
          <div className="text-[10px] font-bold uppercase text-slate-500">Customers</div>
          <div className="text-xl font-black text-slate-900 mt-1">{summary.totalCustomers || 0}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
          <div className="text-[10px] font-bold uppercase text-slate-500">Jewellery Sales</div>
          <div className="text-xl font-black text-slate-900 mt-1">₹{(summary.totalSales || 0).toFixed(2)}</div>
        </div>
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3.5">
          <div className="text-[10px] font-bold uppercase text-amber-800">Gold Baki</div>
          <div className="text-xl font-black text-slate-900 mt-1">{(summary.totalGoldBaki || 0).toFixed(3)} g</div>
          <div className="text-[11px] font-bold text-amber-800 mt-0.5">₹{(summary.totalGoldPendingValue || 0).toFixed(2)}</div>
        </div>
        <div className="bg-slate-100 border border-slate-200 rounded-2xl p-3.5">
          <div className="text-[10px] font-bold uppercase text-slate-600">Silver Baki</div>
          <div className="text-xl font-black text-slate-900 mt-1">{(summary.totalSilverBaki || 0).toFixed(3)} g</div>
          <div className="text-[11px] font-bold text-slate-600 mt-0.5">₹{(summary.totalSilverPendingValue || 0).toFixed(2)}</div>
        </div>
        <div className="bg-rose-50/60 border border-rose-200 rounded-2xl p-3.5">
          <div className="text-[10px] font-bold uppercase text-rose-700">Cash Baki</div>
          <div className="text-xl font-black text-rose-700 mt-1">₹{(summary.totalCashBaki || 0).toFixed(2)}</div>
        </div>
        <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-3.5">
          <div className="text-[10px] font-bold uppercase text-indigo-800">Total Pending</div>
          <div className="text-xl font-black text-indigo-700 mt-1">₹{(summary.totalPendingAmount || 0).toFixed(2)}</div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, mobile number, or ID..."
            className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              { id: "ALL", label: "All" },
              { id: "GOLD_BAKI", label: "Gold Baki" },
              { id: "SILVER_BAKI", label: "Silver Baki" },
              { id: "CASH_BAKI", label: "Cash Baki" },
              { id: "SETTLED", label: "Settled" },
            ] as { id: FilterKind; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${
                filter === f.id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Customer Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500">Loading jewellery customers...</div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">No customers match your filter.</div>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-left">
                <th className="py-2.5 pr-3">Customer</th>
                <th className="py-2.5 pr-3">Phone</th>
                <th className="py-2.5 pr-3 text-right">Bills</th>
                <th className="py-2.5 pr-3 text-right">Total Purchase</th>
                <th className="py-2.5 pr-3 text-right">Gold Baki</th>
                <th className="py-2.5 pr-3 text-right">Silver Baki</th>
                <th className="py-2.5 pr-3 text-right">Cash Baki</th>
                <th className="py-2.5 pr-3 text-right">Total Pending</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => setSelected(p)}
                  className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer"
                >
                  <td className="py-2.5 pr-3 font-bold text-slate-900">{p.name}</td>
                  <td className="py-2.5 pr-3 text-slate-500">{p.phone || "-"}</td>
                  <td className="py-2.5 pr-3 text-right">{p.totalBills}</td>
                  <td className="py-2.5 pr-3 text-right font-bold">₹{p.totalPurchases.toFixed(2)}</td>
                  <td className="py-2.5 pr-3 text-right font-bold text-amber-700">
                    <div>{Math.abs(p.goldBaki) < 0.001 ? "—" : `${p.goldBaki.toFixed(3)} g`}</div>
                    {Number((p as any).goldPendingValue || 0) > 0 && (
                      <div className="text-[10px] text-amber-600">₹{Number((p as any).goldPendingValue).toFixed(2)}</div>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-bold text-slate-700">
                    <div>{Math.abs(p.silverBaki) < 0.001 ? "—" : `${p.silverBaki.toFixed(3)} g`}</div>
                    {Number((p as any).silverPendingValue || 0) > 0 && (
                      <div className="text-[10px] text-slate-500">₹{Number((p as any).silverPendingValue).toFixed(2)}</div>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-bold text-rose-700">₹{p.cashBaki.toFixed(2)}</td>
                  <td className="py-2.5 pr-3 text-right font-black text-indigo-700">₹{Number((p as any).totalPendingValue || 0).toFixed(2)}</td>
                  <td className="py-2.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected(p);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold"
                      >
                        View 360°
                      </button>
                      <button
                        type="button"
                        title="Delete Customer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteBills(false);
                          setDeleteTarget(p);
                        }}
                        className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add Customer Modal */}
      <AddCustomerModal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        onSaved={loadParties}
      />

      {/* Customer 360° Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <div className="bg-white w-full max-w-3xl h-full flex flex-col shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-start justify-between bg-slate-50">
              <div>
                <h2 className="text-lg font-black text-slate-900">{selected.name}</h2>
                <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3 h-3" /> {selected.phone || "No mobile"}
                  </span>
                  {selected.address && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {selected.address}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/dashboard/jewellery/ledger"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-indigo-600"
                >
                  Full Ledger <ExternalLink className="w-3 h-3" />
                </Link>
                <button onClick={() => setSelected(null)} className="p-2 rounded-xl border border-slate-200 bg-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 border-b border-slate-200 grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-[10px] font-bold uppercase text-amber-800">Gold Baki</div>
                <div className="text-lg font-black text-slate-900">{selected.goldBaki.toFixed(3)} g</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-100 border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-600">Silver Baki</div>
                <div className="text-lg font-black text-slate-900">{selected.silverBaki.toFixed(3)} g</div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-[10px] font-bold uppercase text-emerald-800">Cash Baki</div>
                <div className="text-lg font-black text-slate-900">₹{selected.cashBaki.toFixed(2)}</div>
              </div>
            </div>

            <div className="px-4 pt-2 border-b border-slate-200 flex gap-3">
              {(
                [
                  { id: "OVERVIEW", label: "Overview" },
                  { id: "BILLS", label: `Bill History (${selected.estimates?.length || 0})` },
                  { id: "EXCHANGE", label: "Gold/Silver Exchange" },
                  { id: "LEDGER", label: `Money History (${selected.ledgerEntries?.length || 0})` },
                ] as { id: ProfileTab; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`py-2 text-xs font-bold border-b-2 ${
                    tab === t.id ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {tab === "OVERVIEW" ? (
                <form onSubmit={handleQuickTx} className="border border-slate-200 rounded-2xl p-4 space-y-3 bg-slate-50">
                  <div className="text-xs font-black uppercase text-slate-700">Quick Collect / Jama</div>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={txType}
                      onChange={(e) => setTxType(e.target.value as any)}
                      className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                    >
                      <option value="JAMA_CREDIT">Jama (Customer Gave)</option>
                      <option value="CASH_PAYMENT">Payment (To Customer)</option>
                    </select>
                    <select
                      value={txMetal}
                      onChange={(e) => setTxMetal(e.target.value as any)}
                      disabled={txType === "CASH_PAYMENT"}
                      className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                    >
                      <option value="CASH">Cash (₹)</option>
                      <option value="GOLD">Gold (g)</option>
                      <option value="SILVER">Silver (g)</option>
                    </select>
                    <input
                      type="number"
                      step="0.001"
                      required
                      value={txValue}
                      onChange={(e) => setTxValue(e.target.value)}
                      placeholder={txMetal === "CASH" ? "Amount (₹)" : "Weight (g)"}
                      className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={txNotes}
                      onChange={(e) => setTxNotes(e.target.value)}
                      placeholder="Optional note..."
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                    />
                    <button
                      type="submit"
                      disabled={submittingTx}
                      className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
                    >
                      {submittingTx ? "Saving..." : "Record"}
                    </button>
                  </div>
                </form>
              ) : tab === "BILLS" ? (
                <div className="space-y-2.5">
                  {(selected.estimates || []).map((est: any) => {
                    const itemsMetal = (est.items || []).reduce((s: number, it: any) => s + Number(it.metalAmount || 0), 0);
                    const itemsLabour = (est.items || []).reduce((s: number, it: any) => s + Number(it.labourAmount || 0), 0);
                    const total = Math.max(
                      Number(est.netPayableAmount || 0),
                      Number(est.finalAmount || 0),
                      Number(est.totalMetalValue || 0) + Number(est.totalLabour || 0),
                      itemsMetal + itemsLabour
                    );
                    const paid = Number(est.paidAmount || 0);
                    const due = Math.max(0, total - paid);
                    const status = due <= 0.5 ? "PAID" : paid > 0 ? "PARTIAL" : "UNPAID";
                    const isOpen = expandedBillId === est.id;
                    const badgeCls =
                      status === "PAID"
                        ? "bg-emerald-100 text-emerald-700"
                        : status === "PARTIAL"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-rose-100 text-rose-700";

                    return (
                      <div key={est.id} className="border border-slate-200 rounded-xl p-3 space-y-2 text-xs bg-white">
                        <button
                          type="button"
                          onClick={() => setExpandedBillId(isOpen ? null : est.id)}
                          className="w-full text-left flex justify-between items-start gap-2"
                        >
                          <div>
                            <div className="font-black text-slate-900 flex items-center gap-2 flex-wrap">
                              {est.billNumber}
                              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${badgeCls}`}>
                                {status === "PAID" ? "Paid" : status === "PARTIAL" ? "Partial" : "Due"}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {new Date(est.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} • {new Date(est.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} • {est.items?.length || 0} Item(s)
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-black text-slate-900">₹{total.toFixed(2)}</div>
                            <div className="text-[10px] text-emerald-700 font-bold">Paid: ₹{paid.toFixed(2)}</div>
                            {due > 0.5 && (
                              <div className="text-[10px] text-rose-700 font-black">Due: ₹{due.toFixed(2)}</div>
                            )}
                          </div>
                        </button>

                        {isOpen && (
                          <div className="pt-2 border-t border-slate-100 space-y-1.5 text-[11px]">
                            <div className="font-bold text-slate-600 uppercase text-[10px]">Items in this Bill</div>
                            {(est.items || []).length === 0 ? (
                              <div className="text-slate-400">No item details recorded</div>
                            ) : (
                              (est.items || []).map((it: any, idx: number) => (
                                <div key={idx} className="flex justify-between bg-slate-50 rounded-lg px-2.5 py-1.5">
                                  <span>
                                    <strong>{it.itemName}</strong> ({it.metalType}) • Net: {Number(it.netWeight || 0).toFixed(3)}g • Fine: {Number(it.fineWeight || 0).toFixed(3)}g
                                  </span>
                                  <span className="font-bold">₹{Number(it.labourAmount || 0).toFixed(0)}</span>
                                </div>
                              ))
                            )}
                            {Number(est.totalExchangeValue || 0) > 0 && (
                              <div className="text-emerald-700 font-bold pt-1">
                                Gold/Silver Exchange Credit: -₹{Number(est.totalExchangeValue).toFixed(2)}
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => setBill360Target(est)}
                              className="mt-2 w-full py-2 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-800"
                            >
                              View Complete Bill 360° History
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : tab === "EXCHANGE" ? (
                <div className="space-y-2">
                  {partyPayments.map((p: any) => (
                    <div key={p.id} className="border border-emerald-200 bg-emerald-50/40 rounded-xl p-3 flex justify-between items-center text-xs">
                      <div>
                        <div className="font-bold text-slate-900">
                          Payment Received ({String(p.paymentMode || "CASH").replace("_", " ")})
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {new Date(p.createdAt).toLocaleString("en-IN")} • {p.transactionNumber || p.referenceNo || ""}
                        </div>
                      </div>
                      <div className="font-black text-emerald-700">+₹{Number(p.amount || 0).toFixed(2)}</div>
                    </div>
                  ))}
                  {(selected.estimates || [])
                    .flatMap((e: any) =>
                      (e.exchangeItems || []).map((ex: any) => ({ ...ex, billNumber: e.billNumber, billDate: e.createdAt }))
                    )
                    .filter((ex: any) => Number(ex.netWeight || 0) > 0 || Number(ex.exchangeValue || 0) > 0)
                    .map((ex: any) => (
                      <div key={ex.id} className="border border-slate-200 rounded-xl p-3 flex justify-between text-xs bg-blue-50/40">
                        <div>
                          <div className="font-bold text-slate-900">{ex.itemName} ({ex.metalType})</div>
                          <div className="text-slate-500">
                            Net: {Number(ex.netWeight).toFixed(3)}g · Fine: {Number(ex.fineWeight).toFixed(3)}g
                            {ex.billNumber ? ` · Bill: ${ex.billNumber}` : ""}
                          </div>
                        </div>
                        <div className="font-black text-emerald-700">-₹{Number(ex.exchangeValue).toFixed(2)}</div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="space-y-2">
                  {partyPayments.map((p: any) => (
                    <div key={p.id} className="border border-emerald-200 bg-emerald-50/40 rounded-xl p-3 flex justify-between items-center text-xs">
                      <div>
                        <div className="font-bold text-slate-900">
                          Payment Received ({String(p.paymentMode || "CASH").replace("_", " ")})
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {new Date(p.createdAt).toLocaleString("en-IN")} • {p.transactionNumber || p.referenceNo || ""}
                        </div>
                      </div>
                      <div className="font-black text-emerald-700">+₹{Number(p.amount || 0).toFixed(2)}</div>
                    </div>
                  ))}
                  {(selected.ledgerEntries || []).map((le: any) => {
                    const label =
                      le.transactionType === "ESTIMATE_DEBIT"
                        ? "Bill Created (Amount Due Added)"
                        : le.direction === "CREDIT"
                        ? "Payment / Jama Received"
                        : le.direction === "DEBIT"
                        ? "Amount / Metal Given"
                        : "Balance Adjusted";
                    return (
                      <div key={le.id} className="border border-slate-200 rounded-xl p-3 flex justify-between text-xs bg-white">
                        <div>
                          <div className="font-bold text-slate-900">{label}</div>
                          <div className="text-slate-500">
                            {new Date(le.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} • {new Date(le.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                            {le.notes ? ` · ${le.notes}` : ""}
                          </div>
                        </div>
                        <div className="text-right font-bold">
                          {Number(le.goldWeight) > 0 && <div className="text-amber-700">{Number(le.goldWeight).toFixed(3)}g Gold</div>}
                          {Number(le.silverWeight) > 0 && <div className="text-slate-700">{Number(le.silverWeight).toFixed(3)}g Silver</div>}
                          {Number(le.cashAmount) > 0 && <div className="text-emerald-700">₹{Number(le.cashAmount).toFixed(2)}</div>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Delete Customer Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">Delete Customer</h3>
              <button type="button" onClick={() => setDeleteTarget(null)} className="p-1 rounded-lg hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="font-black text-slate-900">{deleteTarget.name}</div>
              <div className="text-slate-500">
                Bills: <strong>{deleteTarget.totalBills}</strong> • Total Purchase: <strong>₹{deleteTarget.totalPurchases.toFixed(2)}</strong>
              </div>
              <div className="text-rose-700 font-bold">
                Pending: ₹{Number((deleteTarget as any).totalPendingValue || 0).toFixed(2)}
              </div>
            </div>
            <div className="space-y-2 text-xs">
              <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                <input
                  type="radio"
                  name="delMode"
                  checked={!deleteBills}
                  onChange={() => setDeleteBills(false)}
                  className="mt-0.5"
                />
                <div>
                  <div className="font-bold text-slate-900">Delete Only Customer</div>
                  <div className="text-[11px] text-slate-500">Customer profile हटाएँ, पुराने bills और records सुरक्षित रहेंगे।</div>
                </div>
              </label>
              <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-rose-200 bg-rose-50/40 cursor-pointer hover:bg-rose-50">
                <input
                  type="radio"
                  name="delMode"
                  checked={deleteBills}
                  onChange={() => setDeleteBills(true)}
                  className="mt-0.5"
                />
                <div>
                  <div className="font-bold text-rose-700">Delete Customer + All Bills &amp; Ledger</div>
                  <div className="text-[11px] text-rose-600">Customer के साथ उसके सभी bills और ledger history हमेशा के लिए delete हो जाएँगे।</div>
                </div>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  try {
                    const res = await fetch("/api/jewellery/parties", {
                      method: "DELETE",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ partyId: deleteTarget.id, deleteBills }),
                    });
                    const d = await res.json();
                    if (!res.ok) throw new Error(d.error || "Failed to delete");
                    toast.success(deleteBills ? "Customer & all bills deleted" : "Customer deleted");
                    setDeleteTarget(null);
                    if (selected?.id === deleteTarget.id) setSelected(null);
                    loadData();
                  } catch (err: any) {
                    toast.error(err?.message || "Delete failed");
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      <JewelleryBill360Modal bill={bill360Target} onClose={() => setBill360Target(null)} />
    </div>
  );
}
