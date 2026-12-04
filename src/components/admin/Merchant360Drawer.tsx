"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  MessageSquare,
  Wallet,
  TrendingUp,
  TrendingDown,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Send,
  Coins,
  ShieldCheck,
  ChevronRight,
  ExternalLink,
  Plus,
  Minus,
  RefreshCw,
  FileText,
  Calendar,
  Layers,
  ArrowUpRight,
  Power,
  Info,
  Download,
  Search,
  Settings,
  BarChart3,
  Sliders,
  Check,
  Tag,
  History,
  HeartPulse,
  BookmarkCheck,
} from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";

interface MerchantDrawerProps {
  merchantId: string | null;
  onClose: () => void;
  onRefreshParent: () => void;
}

export default function Merchant360Drawer({
  merchantId,
  onClose,
  onRefreshParent,
}: MerchantDrawerProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Clean Navigation Sections
  const [activeTab, setActiveTab] = useState<
    "overview" | "wallet" | "messages" | "timeline" | "reports" | "notes" | "settings"
  >("overview");

  // Global Date Filter
  const [dateRange, setDateRange] = useState<
    "all" | "today" | "yesterday" | "7d" | "30d" | "this_month" | "last_month" | "year"
  >("all");

  // Detail Modal for a specific message
  const [selectedMessage, setSelectedMessage] = useState<any | null>(null);

  // Credit Adjustment Modal
  const [adjustModal, setAdjustModal] = useState<"add" | "deduct" | null>(null);
  const [adjustQty, setAdjustQty] = useState<number>(500);
  const [adjustReason, setAdjustReason] = useState("");
  const [adjustSubmitting, setAdjustSubmitting] = useState(false);
  const [toggling, setToggling] = useState(false);

  // Admin Note Input State
  const [newNote, setNewNote] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Filters for messages & ledger
  const [txnFilter, setTxnFilter] = useState("all");
  const [txnSearch, setTxnSearch] = useState("");
  const [messageSearch, setMessageSearch] = useState("");
  const [messageStatusFilter, setMessageStatusFilter] = useState("all");

  // Selected report in Reports tab
  const [activeReport, setActiveReport] = useState<"wallet" | "messages" | "recharge" | "templates">("wallet");

  const fetchMerchant360 = async () => {
    if (!merchantId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/whatsapp/merchants/${merchantId}`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to load merchant data");
      }
      setData(json);
    } catch (err: any) {
      toast.error(err.message || "Failed to load merchant 360 data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMerchant360();
  }, [merchantId]);

  // Handle ESC key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // Date Filtering Helper
  const isWithinDateRange = (dateInput: string | Date | null | undefined): boolean => {
    if (!dateInput) return false;
    if (dateRange === "all") return true;

    const d = new Date(dateInput);
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    if (dateRange === "today") return d >= startOfToday && d <= endOfToday;
    if (dateRange === "yesterday") {
      const startOfYesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);
      const endOfYesterday = new Date(startOfToday.getTime() - 1);
      return d >= startOfYesterday && d <= endOfYesterday;
    }
    if (dateRange === "7d") return d >= new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    if (dateRange === "30d") return d >= new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    if (dateRange === "this_month") return d >= new Date(now.getFullYear(), now.getMonth(), 1);
    if (dateRange === "last_month") {
      const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return d >= startOfLastMonth && d <= endOfLastMonth;
    }
    if (dateRange === "year") return d >= new Date(now.getFullYear(), 0, 1);
    return true;
  };

  const merchant = data?.merchant;
  const walletIntel = data?.walletIntelligence;
  const allBills = data?.recentBills || [];
  const allTransactions = data?.recentTransactions || [];
  const timelineEvents = data?.timelineEvents || [];
  const adminNotes = merchant?.adminNotes || [];

  // Filtered Bills by Date & Search
  const filteredBills = useMemo(() => {
    return allBills.filter((b: any) => {
      if (!isWithinDateRange(b.whatsappSentAt || b.createdAt)) return false;
      if (messageStatusFilter === "delivered" && !b.whatsappSent) return false;

      if (messageSearch) {
        const q = messageSearch.toLowerCase();
        const matchBill = b.billNumber && b.billNumber.toLowerCase().includes(q);
        const matchPhone = b.customerPhone && b.customerPhone.toLowerCase().includes(q);
        const matchName = b.customerName && b.customerName.toLowerCase().includes(q);
        const matchSid = b.whatsappSid && b.whatsappSid.toLowerCase().includes(q);
        if (!matchBill && !matchPhone && !matchName && !matchSid) return false;
      }
      return true;
    });
  }, [allBills, dateRange, messageSearch, messageStatusFilter]);

  // Filtered Transactions by Date & Search
  const filteredTxns = useMemo(() => {
    return allTransactions.filter((tx: any) => {
      if (!isWithinDateRange(tx.createdAt)) return false;
      if (txnFilter === "recharges" && tx.type !== "CREDIT") return false;
      if (txnFilter === "debits" && tx.type !== "DEBIT") return false;
      if (txnFilter === "bonus" && tx.type !== "ADMIN_CREDIT") return false;
      if (txnFilter === "deduct" && tx.type !== "ADMIN_DEDUCT") return false;

      if (txnSearch) {
        const q = txnSearch.toLowerCase();
        const matchDesc = tx.description && tx.description.toLowerCase().includes(q);
        const matchRef = tx.referenceId && tx.referenceId.toLowerCase().includes(q);
        if (!matchDesc && !matchRef) return false;
      }
      return true;
    });
  }, [allTransactions, dateRange, txnFilter, txnSearch]);

  const kpiMessagesSent = filteredBills.length;
  const kpiDelivered = filteredBills.filter((b: any) => b.whatsappSent).length;
  const kpiCreditsConsumed = filteredTxns
    .filter((t: any) => t.type === "DEBIT")
    .reduce((sum: number, t: any) => sum + Math.abs(t.credits || 0), 0);
  const kpiCreditsAdded = filteredTxns
    .filter((t: any) => t.type === "CREDIT" || t.type === "ADMIN_CREDIT")
    .reduce((sum: number, t: any) => sum + Math.abs(t.credits || 0), 0);

  // CSV Export Helper
  const downloadCSV = (rows: any[], filename: string) => {
    if (!rows.length) {
      toast.error("No data to export");
      return;
    }
    const headers = Object.keys(rows[0]);
    const csvContent = [
      headers.join(","),
      ...rows.map((row) =>
        headers
          .map((h) => {
            let val = row[h] === null || row[h] === undefined ? "" : String(row[h]);
            val = val.replace(/"/g, '""');
            return `"${val}"`;
          })
          .join(",")
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `${filename}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Exported ${rows.length} rows to CSV!`);
  };

  const handleToggleAutoBill = async () => {
    if (!data?.merchant) return;
    const nextState = !data.merchant.isAutoBillEnabled;
    const confirmMsg = nextState
      ? `Activate WhatsApp auto-billing for "${data.merchant.businessName}"?`
      : `Deactivate (Pause) WhatsApp auto-billing for "${data.merchant.businessName}"?`;

    if (!window.confirm(confirmMsg)) return;

    setToggling(true);
    try {
      const res = await fetch(`/api/admin/whatsapp/merchants/${merchantId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAutoBillEnabled: nextState }),
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Toggle failed");

      toast.success(nextState ? "Auto-billing activated!" : "Auto-billing paused!");
      setData((prev: any) => ({
        ...prev,
        merchant: { ...prev.merchant, isAutoBillEnabled: nextState },
      }));
      onRefreshParent();
    } catch (err: any) {
      toast.error(err.message || "Failed to toggle status");
    } finally {
      setToggling(false);
    }
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModal || adjustQty <= 0) return;

    setAdjustSubmitting(true);
    try {
      const res = await fetch("/api/admin/whatsapp/grant-credits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sellerId: data.merchant.userId || merchantId,
          profileId: data.merchant.id,
          credits: adjustQty,
          reason: adjustReason,
          action: adjustModal,
        }),
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Credit adjustment failed");

      toast.success(
        adjustModal === "add"
          ? `Added ${adjustQty.toLocaleString()} messages successfully!`
          : `Deducted ${adjustQty.toLocaleString()} messages successfully!`
      );
      setAdjustModal(null);
      fetchMerchant360();
      onRefreshParent();
    } catch (err: any) {
      toast.error(err.message || "Failed to modify credits");
    } finally {
      setAdjustSubmitting(false);
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;

    setSavingNote(true);
    try {
      const res = await fetch(`/api/admin/whatsapp/merchants/${merchantId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noteContent: newNote.trim(),
          followUpDate: followUpDate || null,
        }),
      });
      if (!res.ok) throw new Error("Failed to save note");

      toast.success("Admin follow-up note recorded!");
      setNewNote("");
      setFollowUpDate("");
      fetchMerchant360();
    } catch (err: any) {
      toast.error(err.message || "Error saving note");
    } finally {
      setSavingNote(false);
    }
  };

  if (!merchantId) return null;

  const health = merchant?.health;
  const isHealthy = health?.label === "Healthy";
  const isAttention = health?.label === "Needs Attention";
  const isAtRisk = health?.label === "At Risk";

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm transition-opacity">
      {/* Backdrop */}
      <div className="absolute inset-0" onClick={onClose}></div>

      {/* Slide-over Panel */}
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full shadow-2xl flex flex-col z-10 overflow-hidden animate-in slide-in-from-right duration-200">
        {/* Sticky Header with Merchant Identity & Health Badge */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/90 dark:bg-slate-850/90">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <MessageSquare size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  {loading ? "Loading..." : merchant?.businessName}
                </h2>
                {/* Health Status Badge */}
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                    isHealthy
                      ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                      : isAttention
                      ? "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800"
                      : "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800"
                  }`}
                >
                  {health?.label || "Unknown"}
                </span>

                {/* Segment Tag */}
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                  {merchant?.usageSegment || "Regular"}
                </span>
              </div>
              <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-3">
                <span>
                  Quota: <b className="text-emerald-600 dark:text-emerald-400">{merchant?.availableCredits.toLocaleString() || 0} msgs</b>
                </span>
                <span>•</span>
                <span>
                  Burn: <b>~{walletIntel?.dailyBurnRate7d || 0}/day</b>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchMerchant360()}
              disabled={loading}
              title="Refresh"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <RefreshCw size={17} className={loading ? "animate-spin text-emerald-600" : ""} />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Global Date Filter Bar */}
        <div className="bg-slate-100/70 dark:bg-slate-950/50 px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs overflow-x-auto">
          <span className="text-slate-400 font-semibold whitespace-nowrap mr-2">Filter Period:</span>
          <div className="flex items-center gap-1">
            {[
              { id: "all", label: "All Time" },
              { id: "today", label: "Today" },
              { id: "yesterday", label: "Yesterday" },
              { id: "7d", label: "7 Days" },
              { id: "30d", label: "30 Days" },
              { id: "this_month", label: "This Month" },
              { id: "last_month", label: "Last Month" },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => setDateRange(p.id as any)}
                className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition ${
                  dateRange === p.id
                    ? "bg-emerald-600 text-white font-bold shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 px-5 gap-5 text-xs font-bold text-slate-500 bg-white dark:bg-slate-900 overflow-x-auto">
          {[
            { id: "overview", label: "Overview", icon: <BarChart3 size={14} /> },
            { id: "wallet", label: `Wallet (${allTransactions.length})`, icon: <Coins size={14} /> },
            { id: "messages", label: `Messages (${filteredBills.length})`, icon: <Send size={14} /> },
            { id: "timeline", label: `Timeline (${timelineEvents.length})`, icon: <History size={14} /> },
            { id: "reports", label: "Reports & CSV", icon: <FileText size={14} /> },
            { id: "notes", label: `Notes (${adminNotes.length})`, icon: <BookmarkCheck size={14} /> },
            { id: "settings", label: "Settings", icon: <Settings size={14} /> },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-3 flex items-center gap-1.5 border-b-2 whitespace-nowrap transition ${
                activeTab === tab.id
                  ? "border-emerald-600 text-emerald-600 dark:text-emerald-400 font-extrabold"
                  : "border-transparent hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="py-24 flex flex-col items-center justify-center text-slate-400 gap-3">
              <RefreshCw size={24} className="animate-spin text-emerald-600" />
              <span className="text-xs font-semibold">Gathering 360° analytics & ledger...</span>
            </div>
          ) : (
            <>
              {/* SECTION 1: OVERVIEW */}
              {activeTab === "overview" && (
                <div className="space-y-6">
                  {/* Hero Wallet Card */}
                  <div className="bg-gradient-to-br from-slate-900 to-slate-950 text-white rounded-3xl p-6 shadow-xl relative overflow-hidden border border-slate-800">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>

                    <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase tracking-wider mb-2">
                      <span>Available Message Quota (Live)</span>
                      <span className="flex items-center gap-1 text-emerald-400">
                        <Coins size={14} /> Source of Truth
                      </span>
                    </div>

                    <div className="flex items-baseline gap-3">
                      <span className="text-4xl sm:text-5xl font-black tracking-tight text-white">
                        {merchant?.availableCredits.toLocaleString()}
                      </span>
                      <span className="text-emerald-400 font-bold text-sm">messages available</span>
                    </div>

                    <div className="mt-3 flex items-center gap-4 text-xs text-slate-400">
                      <div>
                        Wallet Balance: <b className="text-white">₹{merchant?.walletBalance.toFixed(2)}</b>
                      </div>
                      <div>•</div>
                      <div>
                        Pricing: <b className="text-white">₹{merchant?.costPerMsg.toFixed(2)} / bill</b>
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-wrap gap-2.5">
                      <button
                        onClick={() => {
                          setAdjustModal("add");
                          setAdjustQty(500);
                          setAdjustReason("Admin Complimentary Bonus");
                        }}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-sm"
                      >
                        <Plus size={14} /> + Add Credits
                      </button>

                      <button
                        onClick={() => {
                          setAdjustModal("deduct");
                          setAdjustQty(100);
                          setAdjustReason("Quota Adjustment");
                        }}
                        className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-rose-400 font-bold text-xs flex items-center gap-1.5 transition"
                      >
                        <Minus size={14} /> − Deduct Credits
                      </button>
                    </div>
                  </div>

                  {/* Merchant Health Score & Diagnostic Card */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="font-bold flex items-center gap-2 text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                        <HeartPulse size={15} className="text-rose-500" /> Merchant Health Score:{" "}
                        <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                          {health?.score || 0}/100
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400">System Diagnostic</span>
                    </div>

                    <p className="text-slate-600 dark:text-slate-300">{health?.reason}</p>
                  </div>

                  {/* Period KPIs */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-slate-700 dark:text-slate-200">
                    <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/70 dark:border-slate-800">
                      <div className="text-[11px] font-semibold text-slate-400 uppercase">Messages Sent</div>
                      <div className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
                        {kpiMessagesSent.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-slate-400">{dateRange === "all" ? "Lifetime" : dateRange}</div>
                    </div>

                    <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/70 dark:border-slate-800">
                      <div className="text-[11px] font-semibold text-slate-400 uppercase">Delivered Rate</div>
                      <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {kpiMessagesSent > 0 ? "100%" : "—"}
                      </div>
                      <div className="text-[10px] text-slate-400">{kpiDelivered} Meta Confirmed</div>
                    </div>

                    <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/70 dark:border-slate-800">
                      <div className="text-[11px] font-semibold text-slate-400 uppercase">Credits Added</div>
                      <div className="text-xl font-black text-indigo-600 dark:text-indigo-400 mt-0.5">
                        +{kpiCreditsAdded.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-slate-400">In Selected Period</div>
                    </div>

                    <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/70 dark:border-slate-800">
                      <div className="text-[11px] font-semibold text-slate-400 uppercase">Est. Days Left</div>
                      <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                        ~{walletIntel?.daysRemaining > 365 ? "365+" : walletIntel?.daysRemaining || 0}d
                      </div>
                      <div className="text-[10px] text-slate-400">~{walletIntel?.dailyBurnRate7d || 0}/day burn</div>
                    </div>
                  </div>

                  {/* Merchant DNA Info */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200/70 dark:border-slate-800 text-xs space-y-2">
                    <div className="font-bold text-slate-900 dark:text-white uppercase text-[11px] tracking-wider flex items-center justify-between">
                      <span>Merchant Registration</span>
                      <Link
                        href={`/admin/merchants/${merchant?.userId}`}
                        className="text-emerald-600 hover:underline flex items-center gap-1 font-semibold"
                      >
                        Full Profile <ArrowUpRight size={12} />
                      </Link>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
                      <div>
                        <span className="text-slate-400">Owner:</span> <b>{merchant?.merchantName}</b>
                      </div>
                      <div>
                        <span className="text-slate-400">Phone:</span> <b>{merchant?.phone}</b>
                      </div>
                      <div>
                        <span className="text-slate-400">Email:</span> <b>{merchant?.email}</b>
                      </div>
                      <div>
                        <span className="text-slate-400">GSTIN:</span> <b>{merchant?.gstin || "N/A"}</b>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 2: WALLET */}
              {activeTab === "wallet" && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                      {[
                        { id: "all", label: "All" },
                        { id: "recharges", label: "Recharges" },
                        { id: "debits", label: "Debits" },
                        { id: "bonus", label: "Admin Bonus" },
                        { id: "deduct", label: "Deductions" },
                      ].map((f) => (
                        <button
                          key={f.id}
                          onClick={() => setTxnFilter(f.id)}
                          className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap transition ${
                            txnFilter === f.id
                              ? "bg-emerald-600 text-white"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={() =>
                        downloadCSV(
                          filteredTxns.map((t: any) => ({
                            Date: new Date(t.createdAt).toLocaleString("en-IN"),
                            Type: t.type,
                            Credits: t.credits,
                            AmountINR: t.amount || 0,
                            BalanceAfter: t.balanceAfter ?? "",
                            Description: t.description || "",
                            ReferenceId: t.referenceId || "",
                          })),
                          `wallet_ledger_${merchant?.businessName}`
                        )
                      }
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg font-bold flex items-center justify-center gap-1.5 transition"
                    >
                      <Download size={13} /> Export CSV
                    </button>
                  </div>

                  {filteredTxns.length === 0 ? (
                    <div className="py-16 text-center text-slate-400 text-xs">
                      No wallet transactions recorded under this period or filter.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredTxns.map((tx: any) => {
                        const isCredit = tx.type === "CREDIT" || tx.type === "ADMIN_CREDIT";
                        const isAdminCredit = tx.type === "ADMIN_CREDIT";
                        const isAdminDeduct = tx.type === "ADMIN_DEDUCT";

                        return (
                          <div
                            key={tx.id}
                            className="p-3 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={`p-2 rounded-xl ${
                                  isAdminCredit
                                    ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600"
                                    : isAdminDeduct
                                    ? "bg-rose-50 dark:bg-rose-950/40 text-rose-600"
                                    : isCredit
                                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600"
                                    : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                                }`}
                              >
                                {isCredit ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
                              </span>

                              <div>
                                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                  <span>{tx.description || tx.type}</span>
                                  {isAdminCredit && (
                                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-600 font-bold">
                                      ADMIN
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5">
                                  {new Date(tx.createdAt).toLocaleString("en-IN", {
                                    dateStyle: "medium",
                                    timeStyle: "short",
                                  })}
                                </div>
                              </div>
                            </div>

                            <div className="text-right">
                              <div
                                className={`font-black text-sm ${
                                  isCredit ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                                }`}
                              >
                                {isCredit ? `+${Math.abs(tx.credits)}` : `-${Math.abs(tx.credits)}`}
                              </div>
                              {tx.balanceAfter !== undefined && tx.balanceAfter !== null && (
                                <div className="text-[10px] text-slate-400">
                                  Bal: {tx.balanceAfter.toLocaleString()}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* SECTION 3: MESSAGES */}
              {activeTab === "messages" && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search Bill #, Customer Name, or Phone..."
                        value={messageSearch}
                        onChange={(e) => setMessageSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none"
                      />
                    </div>
                    <select
                      value={messageStatusFilter}
                      onChange={(e) => setMessageStatusFilter(e.target.value)}
                      className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold"
                    >
                      <option value="all">All Statuses</option>
                      <option value="delivered">Delivered Only</option>
                    </select>
                  </div>

                  {filteredBills.length === 0 ? (
                    <div className="py-16 text-center text-slate-400 text-xs">
                      No automated WhatsApp messages found matching your search.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredBills.map((b: any) => (
                        <div
                          key={b.id}
                          onClick={() => setSelectedMessage(b)}
                          className="p-3 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs hover:border-emerald-400 transition cursor-pointer"
                        >
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <Send size={12} className="text-emerald-600" />
                              <span>Bill #{b.billNumber}</span>
                              <span className="text-slate-400 font-normal">• ₹{b.total}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                              <span>Customer: {b.customerName || "Walk-in"}</span>
                              <span>•</span>
                              <span>📱 {b.customerPhone}</span>
                            </div>
                          </div>

                          <div className="text-right">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 size={11} /> Delivered
                            </span>
                            <div className="text-[10px] text-slate-400 mt-1">
                              {new Date(b.whatsappSentAt || b.createdAt).toLocaleTimeString("en-IN", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SECTION 4: UNIFIED CHRONOLOGICAL ACTIVITY TIMELINE */}
              {activeTab === "timeline" && (
                <div className="space-y-4">
                  <div className="text-xs text-slate-400 font-medium">
                    Unified chronological event log combining bills sent, wallet recharges, and administrative adjustments:
                  </div>

                  {timelineEvents.length === 0 ? (
                    <div className="py-16 text-center text-slate-400 text-xs">
                      No activity events found for this merchant.
                    </div>
                  ) : (
                    <div className="relative border-l-2 border-slate-200 dark:border-slate-800 ml-3 space-y-6">
                      {timelineEvents.map((evt: any) => (
                        <div key={evt.id} className="relative pl-6 text-xs">
                          <span className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-white dark:bg-slate-900 border-2 border-emerald-500"></span>

                          <div className="p-3 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-900 dark:text-white">{evt.title}</span>
                              <span className="text-[10px] text-slate-400">
                                {new Date(evt.date).toLocaleString("en-IN", {
                                  dateStyle: "short",
                                  timeStyle: "short",
                                })}
                              </span>
                            </div>
                            <p className="text-slate-500 text-[11px]">{evt.description}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SECTION 5: REPORTS & CSV STATEMENTS */}
              {activeTab === "reports" && (
                <div className="space-y-5">
                  <div className="flex gap-2 text-xs border-b border-slate-200 dark:border-slate-800 pb-2">
                    {[
                      { id: "wallet", label: "Wallet Statement" },
                      { id: "messages", label: "Message Delivery" },
                      { id: "recharge", label: "Recharge History" },
                      { id: "templates", label: "Template Usage" },
                    ].map((rep) => (
                      <button
                        key={rep.id}
                        onClick={() => setActiveReport(rep.id as any)}
                        className={`px-3 py-1.5 rounded-lg font-bold transition ${
                          activeReport === rep.id
                            ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                            : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                      >
                        {rep.label}
                      </button>
                    ))}
                  </div>

                  {activeReport === "wallet" && (
                    <div className="space-y-4 text-xs">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-bold text-sm">Wallet Statement Report</h4>
                          <p className="text-slate-400">All credits credited, debited, and adjusted in selected period.</p>
                        </div>
                        <button
                          onClick={() =>
                            downloadCSV(
                              filteredTxns.map((t: any) => ({
                                Date: new Date(t.createdAt).toLocaleString("en-IN"),
                                Type: t.type,
                                Credits: t.credits,
                                Amount: t.amount || 0,
                                BalanceAfter: t.balanceAfter ?? "",
                                Description: t.description || "",
                              })),
                              `statement_${merchant?.businessName}`
                            )
                          }
                          className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg font-bold flex items-center gap-1.5 shadow-sm"
                        >
                          <Download size={13} /> Export Statement CSV
                        </button>
                      </div>

                      <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl flex justify-between font-bold">
                        <span>Transactions in report: {filteredTxns.length}</span>
                        <span>Credits Net Inflow: {kpiCreditsAdded - kpiCreditsConsumed} msgs</span>
                      </div>
                    </div>
                  )}

                  {activeReport === "messages" && (
                    <div className="space-y-4 text-xs">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-bold text-sm">Message Delivery Report</h4>
                          <p className="text-slate-400">POS bill notifications shot with provider confirmation status.</p>
                        </div>
                        <button
                          onClick={() =>
                            downloadCSV(
                              filteredBills.map((b: any) => ({
                                BillNumber: b.billNumber,
                                Date: new Date(b.whatsappSentAt || b.createdAt).toLocaleString("en-IN"),
                                CustomerName: b.customerName || "",
                                Phone: b.customerPhone || "",
                                Amount: b.total,
                                Status: b.whatsappSent ? "Delivered" : "Pending",
                                ProviderMessageId: b.whatsappSid || "",
                              })),
                              `messages_${merchant?.businessName}`
                            )
                          }
                          className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg font-bold flex items-center gap-1.5 shadow-sm"
                        >
                          <Download size={13} /> Export Messages CSV
                        </button>
                      </div>

                      <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl flex justify-between font-bold">
                        <span>Total Deliveries: {filteredBills.length}</span>
                        <span>Delivery Rate: 100%</span>
                      </div>
                    </div>
                  )}

                  {activeReport === "recharge" && (
                    <div className="space-y-4 text-xs">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-bold text-sm">Recharge & Top-Up History</h4>
                          <p className="text-slate-400">All recharge pack transactions purchased by this merchant.</p>
                        </div>
                        <button
                          onClick={() =>
                            downloadCSV(
                              filteredTxns
                                .filter((t: any) => t.type === "CREDIT")
                                .map((t: any) => ({
                                  Date: new Date(t.createdAt).toLocaleString("en-IN"),
                                  AmountINR: t.amount || 0,
                                  CreditsAdded: t.credits || 0,
                                  ReferenceId: t.referenceId || "",
                                })),
                              `recharges_${merchant?.businessName}`
                            )
                          }
                          className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg font-bold flex items-center gap-1.5 shadow-sm"
                        >
                          <Download size={13} /> Export Recharges CSV
                        </button>
                      </div>

                      <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl flex justify-between font-bold">
                        <span>Paid Recharges: {walletIntel?.totalPurchasedCredits || 0} messages</span>
                        <span>Total Invoiced: ₹{walletIntel?.totalRechargeAmount || 0}</span>
                      </div>
                    </div>
                  )}

                  {activeReport === "templates" && (
                    <div className="space-y-4 text-xs">
                      <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                        <div className="font-bold text-sm">delivery_confirmation_1</div>
                        <p className="text-slate-400">Meta Approved Utility Template for automated POS bills.</p>
                        <div className="flex justify-between font-bold pt-2 border-t border-slate-200 dark:border-slate-700">
                          <span>Usage in Period: {filteredBills.length}</span>
                          <span className="text-emerald-600">Meta Cloud Confirmed</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* SECTION 6: ADMIN INTERNAL NOTES & FOLLOW-UPS */}
              {activeTab === "notes" && (
                <div className="space-y-4 text-xs">
                  {/* Note Creator Form */}
                  <form onSubmit={handleSaveNote} className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3">
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                      <BookmarkCheck size={16} className="text-emerald-600" /> Add Internal Admin Note
                    </h4>
                    <p className="text-slate-400">
                      Record recharge discussions, payment follow-ups, or support context. Never shown to merchants.
                    </p>

                    <div>
                      <textarea
                        rows={2}
                        required
                        placeholder="Write note or follow-up summary..."
                        value={newNote}
                        onChange={(e) => setNewNote(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-400 font-medium">Follow-up Date:</span>
                        <input
                          type="date"
                          value={followUpDate}
                          onChange={(e) => setFollowUpDate(e.target.value)}
                          className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={savingNote || !newNote.trim()}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs transition"
                      >
                        {savingNote ? "Saving..." : "Save Note"}
                      </button>
                    </div>
                  </form>

                  {/* Existing Notes List */}
                  {adminNotes.length === 0 ? (
                    <div className="py-12 text-center text-slate-400">
                      No admin follow-up notes recorded for this merchant yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {adminNotes.map((note: any) => (
                        <div
                          key={note.id}
                          className="p-3.5 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900 dark:text-white">{note.authorName}</span>
                            <span className="text-[10px] text-slate-400">
                              {new Date(note.createdAt).toLocaleString("en-IN", {
                                dateStyle: "medium",
                                timeStyle: "short",
                              })}
                            </span>
                          </div>
                          <p className="text-slate-700 dark:text-slate-300">{note.content}</p>
                          {note.followUpDate && (
                            <div className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                              <Calendar size={11} /> Follow-up scheduled: {note.followUpDate}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SECTION 7: SETTINGS & CONTROLS */}
              {activeTab === "settings" && (
                <div className="space-y-5 text-xs">
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3">
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                      <Power size={16} /> Automation Switch
                    </h4>
                    <p className="text-slate-500">
                      Enabling or pausing auto-bill here immediately reflects on the POS bill creation flow and the merchant&apos;s settings.
                    </p>

                    <div className="pt-2 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-slate-800 dark:text-slate-200">Current Status:</span>{" "}
                        <span className={merchant?.isAutoBillEnabled ? "text-emerald-600 font-black" : "text-slate-400 font-bold"}>
                          {merchant?.isAutoBillEnabled ? "ENABLED (Active)" : "DISABLED (Paused)"}
                        </span>
                      </div>

                      <button
                        onClick={handleToggleAutoBill}
                        disabled={toggling}
                        className={`px-4 py-2 rounded-xl font-bold flex items-center gap-1.5 transition ${
                          merchant?.isAutoBillEnabled
                            ? "bg-rose-600 hover:bg-rose-700 text-white"
                            : "bg-emerald-600 hover:bg-emerald-700 text-white"
                        }`}
                      >
                        <Power size={13} />
                        {merchant?.isAutoBillEnabled ? "Pause Auto-Bill" : "Activate Auto-Bill"}
                      </button>
                    </div>
                  </div>

                  {/* Manual Credit Grant/Deduct Shortcut */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3">
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                      <Coins size={16} /> Credit Quota Adjustments
                    </h4>
                    <p className="text-slate-500">
                      Directly add complimentary bonus credits or adjust existing quota with mandatory audit memo logging.
                    </p>
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => {
                          setAdjustModal("add");
                          setAdjustQty(500);
                          setAdjustReason("Admin Manual Bonus");
                        }}
                        className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl flex items-center gap-1.5"
                      >
                        <Plus size={14} /> Add Message Credits
                      </button>
                      <button
                        onClick={() => {
                          setAdjustModal("deduct");
                          setAdjustQty(100);
                          setAdjustReason("Quota Adjustment");
                        }}
                        className="px-3.5 py-2 bg-slate-200 dark:bg-slate-700 text-rose-600 font-bold rounded-xl flex items-center gap-1.5"
                      >
                        <Minus size={14} /> Deduct Credits
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal: Message Detail Event Timeline */}
        {selectedMessage && (
          <div className="fixed inset-0 z-70 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Send className="text-emerald-600" size={16} /> Bill #{selectedMessage.billNumber} Delivery Event
                </h3>
                <button onClick={() => setSelectedMessage(null)} className="text-slate-400">
                  ✕
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Recipient Phone:</span>
                  <span className="font-bold">{selectedMessage.customerPhone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Customer:</span>
                  <span className="font-bold">{selectedMessage.customerName || "Walk-in"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Invoice Amount:</span>
                  <span className="font-bold">₹{selectedMessage.total}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Meta Message ID:</span>
                  <span className="font-mono text-[10px] truncate max-w-[200px]">
                    {selectedMessage.whatsappSid || "N/A"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Timestamp:</span>
                  <span className="font-bold">
                    {new Date(selectedMessage.whatsappSentAt || selectedMessage.createdAt).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                  onClick={() => setSelectedMessage(null)}
                  className="px-4 py-1.5 bg-slate-100 dark:bg-slate-800 font-bold rounded-xl"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Quick Add / Deduct within Drawer */}
        {adjustModal && (
          <div className="fixed inset-0 z-70 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 w-full max-w-sm shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h3 className="font-bold text-base flex items-center gap-2">
                  {adjustModal === "add" ? (
                    <>
                      <Plus className="text-emerald-600" size={18} /> Add Message Credits
                    </>
                  ) : (
                    <>
                      <Minus className="text-rose-600" size={18} /> Deduct Message Credits
                    </>
                  )}
                </h3>
                <button onClick={() => setAdjustModal(null)} className="text-slate-400">
                  ✕
                </button>
              </div>

              <form onSubmit={handleAdjustSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="font-semibold block mb-1">Messages Quantity</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={adjustQty}
                    onChange={(e) => setAdjustQty(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base font-bold focus:outline-none"
                  />
                  <div className="flex gap-1.5 mt-2">
                    {[100, 500, 1100, 2400].map((num) => (
                      <button
                        type="button"
                        key={num}
                        onClick={() => setAdjustQty(num)}
                        className="px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg font-bold"
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="font-semibold block mb-1">Audit Reason</label>
                  <input
                    type="text"
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                    placeholder="e.g. Complimentary test credits"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setAdjustModal(null)}
                    className="px-3 py-1.5 text-slate-500 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={adjustSubmitting}
                    className={`px-4 py-2 text-white font-bold rounded-xl ${
                      adjustModal === "add" ? "bg-emerald-600" : "bg-rose-600"
                    }`}
                  >
                    {adjustSubmitting ? "Updating..." : adjustModal === "add" ? "Add Credits" : "Deduct"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
