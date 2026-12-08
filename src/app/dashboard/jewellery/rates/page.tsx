"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save, Settings } from "lucide-react";
import { toast } from "sonner";

export default function JewelleryRatesPage() {
  const router = useRouter();
  const [goldRate, setGoldRate] = useState(75000);
  const [goldRateUnit, setGoldRateUnit] = useState<"PER_10G">("PER_10G");
  const [silverRate, setSilverRate] = useState(90000);
  const [silverRateUnit, setSilverRateUnit] = useState<"PER_KG" | "PER_10G">("PER_KG");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/jewellery/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (s) {
          setGoldRate(s.goldRate ?? 75000);
          setGoldRateUnit(s.goldRateUnit || "PER_10G");
          setSilverRate(s.silverRate ?? 90000);
          setSilverRateUnit(s.silverRateUnit || "PER_KG");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/jewellery/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goldRate: Number(goldRate) || 0,
          goldRateUnit,
          silverRate: Number(silverRate) || 0,
          silverRateUnit,
        }),
      });
      if (res.ok) {
        toast.success("Gold & Silver rates saved");
        router.push("/dashboard/jewellery");
      } else {
        toast.error("Failed to save rates");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-jewellery-page="true" className="w-full min-w-0 p-0 md:p-6 pb-24 md:pb-8 space-y-3 md:space-y-5">
      <div className="flex items-center justify-between gap-3 pl-12 md:pl-0">
        <div>
          <h1 className="text-lg md:text-xl font-black text-slate-900 flex items-center gap-2">
            <Settings size={18} className="text-amber-600" /> Gold &amp; Silver Rates
          </h1>
          <p className="text-xs text-slate-500">Save today&apos;s bhav &amp; return to Estimate</p>
        </div>
        <Link
          href="/dashboard/jewellery"
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 shrink-0"
        >
          <ArrowLeft size={14} /> Back
        </Link>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
          Loading saved rates...
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          {/* Gold Card */}
          <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-3">
            <div className="text-xs font-black uppercase tracking-wider text-amber-800">Gold Bhav</div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-amber-900 block mb-1">Rate (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={goldRate}
                  onChange={(e) => setGoldRate(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-amber-300 bg-white text-sm font-black"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-amber-900 block mb-1">Unit</label>
                <select
                  value={goldRateUnit}
                  onChange={(e) => setGoldRateUnit(e.target.value as any)}
                  className="w-full px-3 py-2.5 rounded-xl border border-amber-300 bg-white text-xs font-bold"
                >
                  <option value="PER_10G">Per 10 Gram</option>
                </select>
              </div>
            </div>
          </div>

          {/* Silver Card */}
          <div className="bg-slate-100/80 border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="text-xs font-black uppercase tracking-wider text-slate-700">Silver Bhav</div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Rate (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={silverRate}
                  onChange={(e) => setSilverRate(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-black"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Unit</label>
                <select
                  value={silverRateUnit}
                  onChange={(e) => setSilverRateUnit(e.target.value as any)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                >
                  <option value="PER_KG">Per 1 KG</option>
                  <option value="PER_10G">Per 10 Gram</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <Link
              href="/dashboard/jewellery"
              className="text-center px-4 py-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl bg-amber-600 text-white text-xs font-black hover:bg-amber-700 disabled:opacity-50"
            >
              <Save size={14} /> {saving ? "Saving..." : "Save & Back"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
