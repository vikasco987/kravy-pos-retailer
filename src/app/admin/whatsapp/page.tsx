"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  MessageSquare,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Coins,
  Send,
  Users,
  Search,
  Filter,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  Plus,
  Minus,
  Sparkles,
  ArrowUpRight,
  ShieldCheck,
  Zap,
  Power,
} from "lucide-react";
import toast, { Toaster } from "react-hot-toast";
import Merchant360Drawer from "@/components/admin/Merchant360Drawer";

interface SummaryData {
  totalActiveAutomationMerchants: number;
  totalMessagesLifetime: number;
  totalMessagesInRange: number;
  totalMessagesToday: number;
  totalMessagesThisWeek: number;
  totalMessagesThisMonth: number;
  totalAvailableCredits: number;
  criticalCreditsCount: number;
  warningCreditsCount: number;
  financials: {
    totalRechargeRevenue: number;
    inRangeProviderCost: number;
    inRangeBilledRevenue: number;
    inRangeGrossMargin: number;
    grossMarginPct: number;
    providerCostPerMsg: number;
    kravyChargePerMsg: number;
  };
}

interface MerchantItem {
  userId: string;
  businessName: string;
  merchantName: string;
  email: string;
  phone: string;
  profileId: string | null;
  isAutoBillEnabled: boolean;
  availableCredits: number;
  walletBalance: number;
  creditTier: "critical" | "warning" | "low" | "normal";
  dailyBurnRate: number;
  daysRemaining: number;
  lifetimeSent: number;
  inRangeSent: number;
  sentToday: number;
  sentThisWeek: number;
  sentThisMonth: number;
  rechargeRevenue: number;
  providerCost: number;
  billedRevenue: number;
  grossMargin: number;
  grossMarginPct: number;
  lastSentAt: string | null;
}

export default function WhatsAppAnalyticsDashboard() {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [merchants, setMerchants] = useState<MerchantItem[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 25, totalPages: 1 });

  // Filters
  const [dateRange, setDateRange] = useState("all");
  const [volumePreset, setVolumePreset] = useState("all");
  const [creditAlert, setCreditAlert] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Merchant 360 Drawer State
  const [selectedDrawerMerchantId, setSelectedDrawerMerchantId] = useState<string | null>(null);

  // Modal State for Add / Deduct
  const [modalMerchant, setModalMerchant] = useState<MerchantItem | null>(null);
  const [modalAction, setModalAction] = useState<"add" | "deduct">("add");
  const [creditAmount, setCreditAmount] = useState<number>(500);
  const [creditReason, setCreditReason] = useState<string>("");
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [togglingMerchantId, setTogglingMerchantId] = useState<string | null>(null);

  const handleToggleAutomation = async (m: MerchantItem) => {
    const nextState = !m.isAutoBillEnabled;
    const confirmMsg = nextState
      ? `Activate WhatsApp auto-billing for "${m.businessName}"?`
      : `Deactivate (Pause) WhatsApp auto-billing for "${m.businessName}"?`;

    if (!window.confirm(confirmMsg)) return;

    setTogglingMerchantId(m.userId);
    try {
      const targetId = m.profileId || m.userId;
      const res = await fetch(`/api/admin/whatsapp/merchants/${targetId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAutoBillEnabled: nextState }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update status");
      }

      toast.success(
        nextState
          ? `WhatsApp auto-billing ACTIVATED for ${m.businessName}`
          : `WhatsApp auto-billing PAUSED for ${m.businessName}`
      );

      // Optimistically update list
      setMerchants((prev) =>
        prev.map((item) =>
          item.userId === m.userId ? { ...item, isAutoBillEnabled: nextState } : item
        )
      );
    } catch (err: any) {
      toast.error(err.message || "Could not toggle status");
    } finally {
      setTogglingMerchantId(null);
    }
  };

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        dateRange,
        volumePreset,
        creditAlert,
        status: statusFilter,
        search: searchQuery,
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
      });

      const res = await fetch(`/api/admin/whatsapp/analytics?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.details || data.error || "Failed to load WhatsApp automation analytics");
      }
      setSummary(data.summary);
      setMerchants(data.merchants);
      setPagination(data.pagination);
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to fetch analytics");
    } finally {
      setLoading(false);
    }
  }, [dateRange, volumePreset, creditAlert, statusFilter, searchQuery, pagination.page, pagination.limit]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleOpenModal = (m: MerchantItem, action: "add" | "deduct") => {
    setModalMerchant(m);
    setModalAction(action);
    setCreditAmount(action === "add" ? 500 : 100);
    setCreditReason("");
  };

  const handleGrantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalMerchant) return;
    if (creditAmount <= 0) {
      toast.error("Please enter a valid credit quantity");
      return;
    }

    setModalSubmitting(true);
    try {
      const res = await fetch("/api/admin/whatsapp/grant-credits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sellerId: modalMerchant.userId,
          profileId: modalMerchant.profileId,
          credits: creditAmount,
          reason: creditReason,
          action: modalAction,
        }),
      });

      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.error || "Failed to update credits");
      }

      toast.success(
        modalAction === "add"
          ? `Successfully added ${creditAmount.toLocaleString()} messages to ${modalMerchant.businessName}`
          : `Successfully deducted ${creditAmount.toLocaleString()} messages from ${modalMerchant.businessName}`
      );
      setModalMerchant(null);
      fetchAnalytics();
    } catch (err: any) {
      toast.error(err.message || "Error modifying credits");
    } finally {
      setModalSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6 sm:p-8 space-y-8 font-sans antialiased text-slate-800 dark:text-slate-100">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold text-xs tracking-wider uppercase mb-1">
            <ShieldCheck size={16} /> Admin Command Center
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-3">
            <span className="p-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <MessageSquare size={26} />
            </span>
            WhatsApp Automation Analytics
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Real-time live monitoring of merchants actively sending automated POS bills, credit burn rates, and provider margins.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => fetchAnalytics()}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-850 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 shadow-sm transition"
          >
            <RefreshCw size={15} className={loading ? "animate-spin text-emerald-600" : ""} />
            Refresh Data
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Active Automated Merchants */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Active Senders</span>
            <span className="p-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 rounded-lg">
              <Users size={18} />
            </span>
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-white">
            {loading ? "..." : (summary?.totalActiveAutomationMerchants || 0).toLocaleString()}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Verified senders with real bill delivery
          </p>
        </div>

        {/* Messages in Selected Filter */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Messages Sent</span>
            <span className="p-2 bg-blue-50 dark:bg-blue-950/40 text-blue-600 rounded-lg">
              <Send size={18} />
            </span>
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-white">
            {loading ? "..." : (summary?.totalMessagesInRange || 0).toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
            <span>Today: <b>{summary?.totalMessagesToday || 0}</b></span>
            <span>Week: <b>{summary?.totalMessagesThisWeek || 0}</b></span>
            <span>Month: <b>{summary?.totalMessagesThisMonth || 0}</b></span>
          </div>
        </div>

        {/* Critical Low Credit Merchants */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Low Credit Alert</span>
            <span className="p-2 bg-amber-50 dark:bg-amber-950/40 text-amber-600 rounded-lg">
              <AlertTriangle size={18} />
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-rose-600 dark:text-rose-400">
              {loading ? "..." : summary?.criticalCreditsCount || 0}
            </span>
            <span className="text-xs text-slate-400">critical (&lt;50)</span>
            <span className="text-lg font-bold text-amber-500 ml-2">
              {loading ? "..." : summary?.warningCreditsCount || 0}
            </span>
            <span className="text-xs text-slate-400">warning</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Merchants at imminent risk of auto-bill pause
          </p>
        </div>

        {/* Financial Margin Overview */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Gross Margin</span>
            <span className="p-2 bg-purple-50 dark:bg-purple-950/40 text-purple-600 rounded-lg">
              <Coins size={18} />
            </span>
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-white">
            ₹{loading ? "..." : (summary?.financials?.inRangeGrossMargin || 0).toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
            <span>Margin: <b className="text-emerald-600 dark:text-emerald-400">{summary?.financials?.grossMarginPct || 0}%</b></span>
            <span>Meta Cost: ₹{summary?.financials?.inRangeProviderCost || 0}</span>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          {/* Search Bar */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
            <input
              type="text"
              placeholder="Search by business name, merchant, phone, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Quick Date Range Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {[
              { id: "all", label: "All Time" },
              { id: "today", label: "Today" },
              { id: "yesterday", label: "Yesterday" },
              { id: "7d", label: "7 Days" },
              { id: "this_week", label: "This Week" },
              { id: "this_month", label: "This Month" },
              { id: "last_month", label: "Last Month" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setDateRange(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition ${
                  dateRange === tab.id
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Secondary Filters */}
        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs">
          {/* Volume Preset */}
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">Volume Preset:</span>
            <select
              value={volumePreset}
              onChange={(e) => setVolumePreset(e.target.value)}
              className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Message Volumes</option>
              <option value="50_plus">50+ Messages</option>
              <option value="100_plus">100+ Messages</option>
              <option value="250_plus">250+ Messages</option>
              <option value="500_plus">500+ Messages (High)</option>
              <option value="1000_plus">1000+ Messages (Enterprise)</option>
            </select>
          </div>

          {/* Credit Alert Level */}
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">Credit Status:</span>
            <select
              value={creditAlert}
              onChange={(e) => setCreditAlert(e.target.value)}
              className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Credit Levels</option>
              <option value="critical">Critical (&lt; 50 msgs)</option>
              <option value="warning">Warning (50 - 100 msgs)</option>
              <option value="low">Low (100 - 250 msgs)</option>
              <option value="normal">Normal (&gt; 250 msgs)</option>
            </select>
          </div>

          {/* Automation Switch */}
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">Auto-Bill Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Statuses</option>
              <option value="active">Enabled (Active)</option>
              <option value="paused">Disabled (Paused)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Merchants Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Active Automation Merchants</h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
              {merchants.length} merchants
            </span>
          </div>
          <span className="text-xs text-slate-400">
            Showing verified senders only
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50/70 dark:bg-slate-850/50 text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                <th className="py-3.5 px-4">Merchant & Business</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Available Quota</th>
                <th className="py-3.5 px-4 text-right">Burn Rate</th>
                <th className="py-3.5 px-4 text-right">Sent (Filter)</th>
                <th className="py-3.5 px-4 text-right">Lifetime</th>
                <th className="py-3.5 px-4 text-right">Margin (₹)</th>
                <th className="py-3.5 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <RefreshCw className="animate-spin inline-block mr-2" size={18} />
                    Loading verified WhatsApp automation data...
                  </td>
                </tr>
              ) : merchants.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No active automation merchants found matching the selected filters.
                  </td>
                </tr>
              ) : (
                merchants.map((m) => {
                  const isCrit = m.creditTier === "critical";
                  const isWarn = m.creditTier === "warning";

                  return (
                    <tr
                      key={m.userId}
                      onClick={() => setSelectedDrawerMerchantId(m.userId)}
                      className="hover:bg-emerald-50/40 dark:hover:bg-slate-800/60 transition group cursor-pointer"
                    >
                      {/* Merchant info */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 flex items-center gap-1.5 transition">
                          {m.businessName}
                          <ChevronRight size={13} className="opacity-0 group-hover:opacity-100 transition text-emerald-500" />
                        </div>
                        <div className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
                          <span>{m.phone}</span>
                          {m.email && m.email !== "N/A" && <span>• {m.email}</span>}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => handleToggleAutomation(m)}
                          disabled={togglingMerchantId === m.userId}
                          title={
                            m.isAutoBillEnabled
                              ? "Click to Deactivate / Pause auto-billing"
                              : "Click to Activate auto-billing"
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition hover:scale-105 active:scale-95 shadow-sm ${
                            m.isAutoBillEnabled
                              ? "bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800"
                              : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700"
                          }`}
                        >
                          {togglingMerchantId === m.userId ? (
                            <RefreshCw size={12} className="animate-spin text-slate-500" />
                          ) : m.isAutoBillEnabled ? (
                            <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <XCircle size={13} className="text-slate-400" />
                          )}
                          <span>{m.isAutoBillEnabled ? "Active" : "Paused"}</span>
                        </button>
                      </td>

                      {/* Quota */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {isCrit && <AlertTriangle size={14} className="text-rose-500 animate-pulse" />}
                          {isWarn && <AlertTriangle size={14} className="text-amber-500" />}
                          <span
                            className={`font-black ${
                              isCrit
                                ? "text-rose-600 dark:text-rose-400"
                                : isWarn
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-slate-900 dark:text-white"
                            }`}
                          >
                            {m.availableCredits.toLocaleString()} msgs
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">
                          ₹{m.walletBalance.toFixed(2)} balance
                        </div>
                      </td>

                      {/* Burn Rate */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {m.dailyBurnRate}/day
                        </div>
                        <div className="text-xs text-slate-400">
                          {m.daysRemaining > 365 ? "365+ days" : `~${m.daysRemaining} days left`}
                        </div>
                      </td>

                      {/* Sent in filter */}
                      <td className="py-3.5 px-4 text-right">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {m.inRangeSent.toLocaleString()}
                        </span>
                        <div className="text-xs text-slate-400">
                          Today: {m.sentToday}
                        </div>
                      </td>

                      {/* Lifetime */}
                      <td className="py-3.5 px-4 text-right">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {m.lifetimeSent.toLocaleString()}
                        </span>
                        <div className="text-xs text-slate-400">
                          Month: {m.sentThisMonth}
                        </div>
                      </td>

                      {/* Margin */}
                      <td className="py-3.5 px-4 text-right">
                        <span className="font-bold text-slate-900 dark:text-white">
                          ₹{m.grossMargin.toFixed(2)}
                        </span>
                        <div className="text-xs text-emerald-600 dark:text-emerald-400">
                          {m.grossMarginPct}% margin
                        </div>
                      </td>

                      {/* Quick Actions */}
                      <td className="py-3.5 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleAutomation(m)}
                            disabled={togglingMerchantId === m.userId}
                            title={
                              m.isAutoBillEnabled
                                ? "Deactivate (Pause) Auto-Billing"
                                : "Activate Auto-Billing"
                            }
                            className={`p-1.5 rounded-lg transition ${
                              m.isAutoBillEnabled
                                ? "bg-amber-50 dark:bg-amber-950/40 text-amber-600 hover:bg-amber-100 dark:hover:bg-amber-900/60"
                                : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
                            }`}
                          >
                            <Power size={14} />
                          </button>
                          <button
                            onClick={() => handleOpenModal(m, "add")}
                            title="Add Complimentary Credits"
                            className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-100 transition"
                          >
                            <Plus size={15} />
                          </button>
                          <button
                            onClick={() => handleOpenModal(m, "deduct")}
                            title="Deduct Credits"
                            className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 transition"
                          >
                            <Minus size={15} />
                          </button>
                          <Link
                            href={`/admin/merchants/${m.userId}`}
                            title="Open Merchant Full Detail"
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 hover:bg-slate-200 transition"
                          >
                            <ExternalLink size={14} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Credit Add / Deduct Modal */}
      {modalMerchant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-lg font-bold flex items-center gap-2">
                {modalAction === "add" ? (
                  <>
                    <span className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600">
                      <Plus size={18} />
                    </span>
                    Add WhatsApp Message Credits
                  </>
                ) : (
                  <>
                    <span className="p-1.5 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-600">
                      <Minus size={18} />
                    </span>
                    Deduct WhatsApp Message Credits
                  </>
                )}
              </h3>
              <button
                onClick={() => setModalMerchant(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">Target Merchant:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{modalMerchant.businessName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Current Balance:</span>
                <span className="font-black text-emerald-600 dark:text-emerald-400">
                  {modalMerchant.availableCredits.toLocaleString()} messages
                </span>
              </div>
            </div>

            <form onSubmit={handleGrantSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Number of Messages
                </label>
                <input
                  type="number"
                  min="1"
                  max="100000"
                  required
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <div className="flex gap-2 mt-2">
                  {[100, 200, 500, 1100, 2400].map((preset) => (
                    <button
                      type="button"
                      key={preset}
                      onClick={() => setCreditAmount(preset)}
                      className="px-2.5 py-1 text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-700 dark:text-slate-300 transition"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Reason / Audit Memo
                </label>
                <input
                  type="text"
                  placeholder={
                    modalAction === "add"
                      ? "e.g. Complimentary test package / Promotional grant"
                      : "e.g. Quota adjustment / Cancelled recharge refund"
                  }
                  value={creditReason}
                  onChange={(e) => setCreditReason(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalMerchant(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  className={`px-5 py-2.5 text-sm font-bold text-white rounded-xl shadow-md transition flex items-center gap-2 ${
                    modalAction === "add"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-rose-600 hover:bg-rose-700"
                  }`}
                >
                  {modalSubmitting ? (
                    <RefreshCw className="animate-spin" size={15} />
                  ) : modalAction === "add" ? (
                    <Plus size={15} />
                  ) : (
                    <Minus size={15} />
                  )}
                  {modalAction === "add" ? "Add Messages" : "Deduct Messages"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Right-Side Merchant 360 Drawer */}
      <Merchant360Drawer
        merchantId={selectedDrawerMerchantId}
        onClose={() => setSelectedDrawerMerchantId(null)}
        onRefreshParent={fetchAnalytics}
      />
    </div>
  );
}
