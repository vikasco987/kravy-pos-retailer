"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Send, Users, CheckCircle2, AlertTriangle, Phone, Sparkles, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import DashboardBackButton from "@/components/DashboardBackButton";

export default function AdminWhatsAppBroadcastPage() {
  const [accessState, setAccessState] = useState<"checking" | "allowed" | "denied">("checking");
  const [recipients, setRecipients] = useState<any[]>([]);
  const [templateName, setTemplateName] = useState("kravy_marketing_template");
  const [languageCode, setLanguageCode] = useState("en");
  const [mode, setMode] = useState<"ALL" | "NON_PREMIUM" | "CUSTOM">("ALL");
  const [customNumbers, setCustomNumbers] = useState("");
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState<{ processed: number; total: number } | null>(null);
  const [result, setResult] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("kravy_whatsapp_broadcast_history");
      if (saved) setHistory(JSON.parse(saved));
    } catch {}
  }, []);

  useEffect(() => {
    fetch("/api/admin/whatsapp/broadcast")
      .then(async (r) => {
        if (r.status === 401 || r.status === 403) {
          setAccessState("denied");
          return;
        }
        const d = await r.json();
        setRecipients(d.recipients || []);
        setAccessState("allowed");
      })
      .catch(() => setAccessState("denied"));
  }, []);

  const targetPhones = useMemo(() => {
    if (mode === "CUSTOM") {
      return customNumbers
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    if (mode === "NON_PREMIUM") {
      return recipients.filter((r) => !r.isPremium).map((r) => r.phone);
    }
    return recipients.map((r) => r.phone);
  }, [mode, customNumbers, recipients]);

  if (accessState === "checking") {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm font-bold text-slate-500">
        Checking admin access...
      </div>
    );
  }

  if (accessState === "denied") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-6 text-center">
        <AlertTriangle className="w-10 h-10 text-rose-500" />
        <h1 className="text-xl font-black text-slate-900">Admin Access Only</h1>
        <p className="text-sm text-slate-500 max-w-md">
          You do not have permission to access WhatsApp Marketing Broadcast.
        </p>
      </div>
    );
  }

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateName.trim()) {
      toast.error("Please enter your Meta-approved Template Name");
      return;
    }
    if (targetPhones.length === 0) {
      toast.error("No recipient phone numbers selected");
      return;
    }
    if (!confirm(`Send WhatsApp template "${templateName}" to ${targetPhones.length} numbers?`)) {
      return;
    }

    try {
      setSending(true);
      const BATCH_SIZE = 50;
      const total = targetPhones.length;
      let totalSent = 0;
      let totalFailed = 0;
      const allSentPhones: string[] = [];
      const allErrors: Array<{ phone: string; error: string }> = [];

      setProgress({ processed: 0, total });
      setResult({ sent: 0, failed: 0, sentPhones: [], errors: [] });

      for (let i = 0; i < total; i += BATCH_SIZE) {
        const batch = targetPhones.slice(i, i + BATCH_SIZE);
        const res = await fetch("/api/admin/whatsapp/broadcast", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            templateName: templateName.trim(),
            languageCode: languageCode.trim(),
            phones: batch,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Broadcast failed");

        totalSent += data.sent || 0;
        totalFailed += data.failed || 0;
        if (Array.isArray(data.sentPhones)) allSentPhones.push(...data.sentPhones);
        if (Array.isArray(data.errors)) allErrors.push(...data.errors);

        const processed = Math.min(i + batch.length, total);
        setProgress({ processed, total });
        setResult({
          sent: totalSent,
          failed: totalFailed,
          sentPhones: [...allSentPhones],
          errors: [...allErrors],
        });
      }

      const finalEntry = {
        id: Date.now().toString(),
        date: new Date().toLocaleString("en-IN"),
        templateName: templateName.trim(),
        languageCode: languageCode.trim(),
        total,
        sent: totalSent,
        failed: totalFailed,
        sentPhones: allSentPhones,
        errors: allErrors,
      };
      setHistory((prev) => {
        const next = [finalEntry, ...prev].slice(0, 20);
        try {
          localStorage.setItem("kravy_whatsapp_broadcast_history", JSON.stringify(next));
        } catch {}
        return next;
      });

      toast.success(`Broadcast complete: ${totalSent} sent, ${totalFailed} failed`);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--kravy-bg)] p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-[var(--kravy-surface)] border border-[var(--kravy-border)] rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <DashboardBackButton fallbackHref="/admin/whatsapp" />
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 bg-emerald-500/10 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
              <Sparkles size={11} /> Meta Cloud API Verified
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-[var(--kravy-text-primary)] mt-1">
              WhatsApp Marketing Broadcast
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-[var(--kravy-text-muted)] bg-[var(--kravy-bg-2)] px-4 py-2 rounded-2xl border border-[var(--kravy-border)]">
          <Users size={15} className="text-emerald-600" />
          <span>{recipients.length} Merchants Available</span>
        </div>
      </div>

      {/* 2-Column Layout: Controls Left, Live WhatsApp Preview Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleBroadcast} className="lg:col-span-7 bg-[var(--kravy-surface)] border border-[var(--kravy-border)] rounded-3xl p-6 space-y-5 shadow-sm h-fit">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[var(--kravy-text-muted)] mb-1.5">
                Meta Approved Template Name *
              </label>
              <input
                required
                type="text"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="e.g. kravy_lifetime_offer"
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--kravy-border)] bg-[var(--kravy-bg-2)] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--kravy-text-muted)] mb-1.5">
                Template Language Code
              </label>
              <input
                type="text"
                value={languageCode}
                onChange={(e) => setLanguageCode(e.target.value)}
                placeholder="en or en_US"
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--kravy-border)] bg-[var(--kravy-bg-2)] text-sm font-mono"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-[var(--kravy-text-muted)]">Select Recipients</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "ALL", label: `All (${recipients.length})` },
                  { id: "NON_PREMIUM", label: `Non-Premium (${recipients.filter((r) => !r.isPremium).length})` },
                  { id: "CUSTOM", label: "Custom Numbers" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                    mode === opt.id
                      ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                      : "bg-[var(--kravy-bg-2)] border-[var(--kravy-border)] text-[var(--kravy-text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {mode === "CUSTOM" && (
              <textarea
                rows={5}
                placeholder="Enter 10-digit numbers separated by comma or newline (e.g. 7838491780, 9355673625)"
                value={customNumbers}
                onChange={(e) => setCustomNumbers(e.target.value)}
                className="w-full p-3.5 rounded-xl border border-[var(--kravy-border)] bg-[var(--kravy-bg-2)] text-xs font-mono mt-2"
              />
            )}
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-[var(--kravy-border)]">
            <span className="text-xs font-bold text-[var(--kravy-text-muted)] flex items-center gap-1.5">
              <Users size={14} /> {targetPhones.length} recipients selected
            </span>
            <button
              type="submit"
              disabled={sending}
              className="px-6 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-xs shadow-md flex items-center gap-2 transition-all active:scale-95"
            >
              <Send size={14} />
              <span>
                {sending && progress
                  ? `Sending ${progress.processed}/${progress.total}...`
                  : sending
                    ? "Sending Broadcast..."
                    : "Send Broadcast"}
              </span>
            </button>
          </div>

          {result && (
            <div className="p-4 rounded-2xl bg-[var(--kravy-bg-2)] border border-[var(--kravy-border)] space-y-3 text-xs">
              <div className="flex items-center justify-between gap-4 font-black">
                <div className="flex items-center gap-4">
                  <span className="text-emerald-600 flex items-center gap-1"><CheckCircle2 size={15} /> Sent: {result.sent}</span>
                  <span className="text-rose-600 flex items-center gap-1"><AlertTriangle size={15} /> Failed: {result.failed}</span>
                </div>
                {progress && (
                  <span className="text-[11px] font-bold text-[var(--kravy-text-muted)]">
                    {progress.processed} / {progress.total} processed
                  </span>
                )}
              </div>
              {Array.isArray(result.sentPhones) && result.sentPhones.length > 0 && (
                <div className="space-y-1">
                  <div className="font-bold text-emerald-700">Sent Numbers ({result.sentPhones.length}):</div>
                  <div className="max-h-28 overflow-y-auto p-2 rounded-xl bg-white border border-emerald-200 font-mono text-[11px] text-emerald-800 break-all">
                    {result.sentPhones.join(", ")}
                  </div>
                </div>
              )}
              {result.errors?.length > 0 && (
                <div className="text-[11px] text-rose-500 font-mono space-y-1 pt-2 max-h-32 overflow-y-auto">
                  {result.errors.map((er: any, i: number) => (
                    <div key={i}>{er.phone}: {er.error}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </form>

        {/* Right: Live WhatsApp Preview */}
        <div className="lg:col-span-5 bg-[#EFEAE2] dark:bg-[#0B141A] border border-[var(--kravy-border)] rounded-3xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between text-xs font-black text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-1.5"><MessageSquare size={14} className="text-emerald-600" /> Live WhatsApp Preview</span>
            <span className="text-[10px] font-mono bg-white/80 dark:bg-white/10 px-2 py-0.5 rounded-md">{templateName || "template"}</span>
          </div>
          <div className="bg-white dark:bg-[#202C33] rounded-2xl p-4 shadow-sm text-xs text-slate-800 dark:text-slate-100 space-y-2.5 leading-relaxed">
            <div className="font-black text-sm">KRAVY BILLING SOFTWARE – LIFETIME OFFER!</div>
            <div>🔥 FLAT 70% OFF – SPECIAL LAUNCH OFFER!</div>
            <div>💰 Lifetime Access Starting at ₹5,999 Only!</div>
            <div>एक बार Payment करें और जिंदगीभर इस्तेमाल करें! <br />No Monthly Subscription • No Recurring Charges</div>
            <div className="pt-1 font-bold">FEATURES INCLUDED:</div>
            <div className="text-[11px] space-y-0.5 text-slate-600 dark:text-slate-300">
              <div>1. Smart Billing &amp; POS Software</div>
              <div>2. GST Billing &amp; Invoicing</div>
              <div>3. Inventory &amp; Stock Management</div>
              <div>4. Table &amp; Order Management</div>
              <div>5. Kitchen Order Management</div>
              <div>6. Sales &amp; Profit Reports</div>
              <div>7. Customer Management</div>
              <div>8. Digital Payment Support</div>
              <div>9. Easy Business Management</div>
            </div>
            <div>🎉 GET KRAVY LIFETIME ACCESS AT JUST ₹5,999!</div>
            <div>📞 CALL / WHATSAPP: 7838491780</div>
            <div className="font-bold">KRAVY – PAY ONCE, USE FOR A LIFETIME!</div>
            <div className="pt-2 border-t border-slate-100 dark:border-white/10 text-center text-emerald-600 font-bold flex items-center justify-center gap-1.5">
              <Phone size={13} /> Call Now
            </div>
          </div>
        </div>
      </div>

      {/* Broadcast History */}
      {history.length > 0 && (
        <div className="bg-[var(--kravy-surface)] border border-[var(--kravy-border)] rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black text-[var(--kravy-text-primary)]">Broadcast History</h2>
            <button
              type="button"
              onClick={() => {
                setHistory([]);
                try { localStorage.removeItem("kravy_whatsapp_broadcast_history"); } catch {}
              }}
              className="text-xs font-bold text-rose-600 hover:underline"
            >
              Clear History
            </button>
          </div>
          <div className="space-y-2.5">
            {history.map((h) => (
              <div key={h.id} className="p-4 rounded-2xl bg-[var(--kravy-bg-2)] border border-[var(--kravy-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-black text-[var(--kravy-text-primary)]">{h.templateName} <span className="font-mono text-[10px] text-[var(--kravy-text-muted)]">({h.languageCode})</span></div>
                  <div className="text-[11px] text-[var(--kravy-text-muted)]">{h.date} · Total: {h.total}</div>
                </div>
                <div className="flex items-center gap-3 font-black">
                  <span className="text-emerald-600">Sent: {h.sent}</span>
                  <span className="text-rose-600">Failed: {h.failed}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
