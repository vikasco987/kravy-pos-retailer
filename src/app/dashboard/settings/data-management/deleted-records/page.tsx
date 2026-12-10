"use client";

import React, { useEffect, useState } from "react";
import { RotateCcw, ShieldCheck, History, Clock, Check, X, ArrowLeft, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ALL_DELETE_PERMISSIONS } from "@/lib/tenant-delete-rbac";

export default function DeletedRecordsRecoveryPage() {
  const [tab, setTab] = useState<"DELETED" | "APPROVALS" | "AUDIT" | "PERMISSIONS">("DELETED");
  const [records, setRecords] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [recRes, polRes] = await Promise.all([
        fetch("/api/settings/deleted-records"),
        fetch("/api/settings/delete-policies"),
      ]);
      const recData = await recRes.json();
      const polData = await polRes.json();
      setRecords(Array.isArray(recData?.records) ? recData.records : []);
      setPolicies(Array.isArray(polData?.policies) ? polData.policies : []);
    } catch {
      toast.error("Failed to load Recovery Center");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRestore = async (auditId: string) => {
    try {
      const res = await fetch("/api/settings/deleted-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operation: "RESTORE", auditId }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to restore");
        return;
      }
      toast.success("Record restored successfully");
      loadData();
    } catch {
      toast.error("Network error");
    }
  };

  const handleApproval = async (auditId: string, approve: boolean) => {
    try {
      const res = await fetch("/api/settings/deleted-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operation: approve ? "APPROVE_REQUEST" : "REJECT_REQUEST",
          auditId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to process approval");
        return;
      }
      toast.success(approve ? "Request approved" : "Request rejected");
      loadData();
    } catch {
      toast.error("Network error");
    }
  };

  const togglePolicyPermission = async (roleName: string, permKey: string) => {
    const target = policies.find((p) => p.roleName === roleName);
    if (!target) return;
    const has = target.permissions.includes(permKey);
    const nextPerms = has
      ? target.permissions.filter((k: string) => k !== permKey)
      : [...target.permissions, permKey];

    try {
      const res = await fetch("/api/settings/delete-policies", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roleName,
          permissions: nextPerms,
          requireApprovalForFinalCancel: target.requireApprovalForFinalCancel,
        }),
      });
      if (!res.ok) throw new Error();
      setPolicies((prev) =>
        prev.map((p) => (p.roleName === roleName ? { ...p, permissions: nextPerms } : p))
      );
      toast.success(`Updated ${roleName} permissions`);
    } catch {
      toast.error("Failed to save permission");
    }
  };

  const pendingApprovals = records.filter((r) => r.approvalStatus === "PENDING");
  const deletedOrArchived = records.filter(
    (r) => r.action === "SOFT_DELETE" || r.action === "ARCHIVE" || r.action === "CANCEL_VOID"
  );

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => window.history.back()}
            className="w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <h1 className="text-lg md:text-xl font-black text-slate-900">
              Data Management &amp; Recovery Center
            </h1>
            <p className="text-xs text-slate-500">
              Manage deleted/archived records, cancellation approvals, audit history, and role permissions
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { key: "DELETED", label: "Deleted Records", icon: Trash2, count: deletedOrArchived.length },
          { key: "APPROVALS", label: "Pending Approvals", icon: Clock, count: pendingApprovals.length },
          { key: "AUDIT", label: "Audit History", icon: History, count: records.length },
          { key: "PERMISSIONS", label: "Role Permissions", icon: ShieldCheck },
        ].map(({ key, label, icon: Icon, count }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key as any)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              tab === key
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Icon size={14} />
            <span>{label}</span>
            {count !== undefined && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-700/20">
                {count}
              </span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-500">Loading Recovery Center...</div>
      ) : tab === "DELETED" ? (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          {deletedOrArchived.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No deleted or archived records found.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {deletedOrArchived.map((rec) => (
                <div key={rec.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-black text-slate-900">{rec.recordName}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                        {rec.recordType}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700">
                        {rec.newStatus}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      By <strong>{rec.userName || rec.userRole}</strong> · {new Date(rec.createdAt).toLocaleString("en-IN")} · Reason: <em>{rec.reason}</em>
                    </div>
                  </div>
                  {rec.recordType === "FINAL_BILL" ? (
                    <span className="text-[11px] font-bold text-slate-400">
                      Voided (Cannot Restore)
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRestore(rec.id)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 self-start sm:self-center"
                    >
                      <RotateCcw size={13} /> Restore
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === "APPROVALS" ? (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          {pendingApprovals.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No pending cancellation or delete approvals.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingApprovals.map((rec) => (
                <div key={rec.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-black text-slate-900">{rec.recordName} ({rec.recordType})</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Requested by <strong>{rec.userName || rec.userRole}</strong> · Reason: <em>{rec.reason}</em>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleApproval(rec.id, false)}
                      className="px-3 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-1 hover:bg-rose-50"
                    >
                      <X size={13} /> Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApproval(rec.id, true)}
                      className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 hover:bg-emerald-700"
                    >
                      <Check size={13} /> Approve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === "AUDIT" ? (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {records.map((rec) => (
            <div key={rec.id} className="p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-black text-slate-900">{rec.action}</span> ·{" "}
                <span className="font-bold text-slate-700">{rec.recordName}</span> ({rec.recordType})
                <div className="text-slate-500 mt-0.5">
                  {rec.userName || rec.userRole} ({rec.userRole}) · {rec.reason}
                </div>
              </div>
              <div className="text-slate-400 shrink-0">
                {new Date(rec.createdAt).toLocaleString("en-IN")}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {policies.map((pol) => (
            <div key={pol.roleName} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-black text-slate-900">{pol.roleName}</span>
                {pol.roleName === "OWNER" && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                    Full Access
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {ALL_DELETE_PERMISSIONS.map((perm) => {
                  const checked = pol.permissions.includes(perm.key);
                  return (
                    <label
                      key={perm.key}
                      className="flex items-start gap-2 p-2.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50 text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={pol.roleName === "OWNER"}
                        onChange={() => togglePolicyPermission(pol.roleName, perm.key)}
                        className="mt-0.5 accent-emerald-600"
                      />
                      <div>
                        <div className="font-bold text-slate-800">{perm.label}</div>
                        <div className="text-[10px] text-slate-500">{perm.description}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
