"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ChevronDown, Plus, Search, Check, Pencil, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { MobileBottomSheet } from "@/components/ui/MobileBottomSheet";

const DEFAULT_GROUPS = ["General"];

interface PartyGroupItem {
  id?: string;
  name: string;
}

interface PartyGroupSelectorProps {
  value: string;
  onChange: (value: string) => void;
}

export function PartyGroupSelector({ value, onChange }: PartyGroupSelectorProps) {
  const [groups, setGroups] = useState<PartyGroupItem[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [newGroupModalOpen, setNewGroupModalOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [savingGroup, setSavingGroup] = useState(false);
  const [editingGroup, setEditingGroup] = useState<PartyGroupItem | null>(null);

  const loadGroups = async () => {
    try {
      const res = await fetch("/api/jewellery/party-groups");
      if (res.ok) {
        const data = await res.json();
        setGroups(Array.isArray(data) ? data : []);
      }
    } catch {
      // Fallback to default group silently
    }
  };

  useEffect(() => {
    loadGroups();
  }, []);

  const allGroups = useMemo(() => {
    const merged: PartyGroupItem[] = DEFAULT_GROUPS.map((name) => ({ name }));
    for (const g of groups) {
      if (!merged.some((m) => m.name.toLowerCase() === g.name.toLowerCase())) {
        merged.push(g);
      }
    }
    return merged;
  }, [groups]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allGroups;
    return allGroups.filter((g) => g.name.toLowerCase().includes(q));
  }, [allGroups, search]);

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newGroupName.trim();
    if (!clean) {
      toast.error("Group name is required");
      return;
    }
    setSavingGroup(true);
    try {
      const isEdit = Boolean(editingGroup?.id);
      const res = await fetch("/api/jewellery/party-groups", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isEdit ? { id: editingGroup?.id, name: clean } : { name: clean }
        ),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(isEdit ? "Group renamed" : `Group "${data.name}" created`);
        await loadGroups();
        onChange(data.name);
        setNewGroupName("");
        setEditingGroup(null);
        setNewGroupModalOpen(false);
        setDropdownOpen(false);
      } else {
        toast.error(data?.error || "Failed to save group");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSavingGroup(false);
    }
  };

  const handleDeleteGroup = async (g: PartyGroupItem) => {
    if (!g.id) return;
    if (!window.confirm(`Delete party group "${g.name}"?`)) return;
    try {
      const res = await fetch(`/api/jewellery/party-groups?id=${encodeURIComponent(g.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast.success("Group deleted");
        if (value === g.name) onChange("General");
        loadGroups();
      } else {
        const err = await res.json();
        toast.error(err?.error || "Failed to delete group");
      }
    } catch {
      toast.error("Network error");
    }
  };

  return (
    <div className="relative">
      <label className="block text-[11px] font-bold text-slate-500 mb-1">Customer Group</label>
      <button
        type="button"
        onClick={() => setDropdownOpen((o) => !o)}
        className={`w-full px-3 py-2 rounded-xl border bg-white text-sm font-semibold text-slate-700 flex items-center justify-between text-left transition-colors ${
          dropdownOpen ? "border-blue-500 ring-2 ring-blue-100" : "border-slate-200"
        }`}
      >
        <span className="truncate">{value || "General"}</span>
        <ChevronDown
          size={15}
          className={`text-slate-400 shrink-0 transition-transform ${dropdownOpen ? "rotate-180" : ""}`}
        />
      </button>

      {dropdownOpen && (
        <div className="absolute z-40 mt-1.5 w-full min-w-[220px] bg-white border border-slate-200 rounded-xl shadow-xl p-2 space-y-1.5">
          {/* + New Group at top */}
          <button
            type="button"
            onClick={() => {
              setEditingGroup(null);
              setNewGroupName("");
              setNewGroupModalOpen(true);
            }}
            className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-black text-blue-600 hover:bg-blue-50 flex items-center gap-1.5"
          >
            <Plus size={14} /> New Group
          </button>

          {/* Search */}
          <div className="relative flex items-center">
            <Search size={13} className="absolute left-2.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search groups..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-7 pr-6 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold focus:outline-none focus:border-blue-400"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 text-slate-400 hover:text-slate-600"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Group List */}
          <div className="max-h-40 overflow-y-auto divide-y divide-slate-50">
            {filteredGroups.map((g) => {
              const selected = value === g.name;
              return (
                <div
                  key={g.id || g.name}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                    selected ? "bg-blue-50 text-blue-800" : "hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onChange(g.name);
                      setDropdownOpen(false);
                      setSearch("");
                    }}
                    className="flex-1 text-left flex items-center gap-2 truncate"
                  >
                    {selected && <Check size={12} className="text-blue-600 shrink-0" />}
                    <span className="truncate">{g.name}</span>
                  </button>
                  {g.id && (
                    <div className="flex items-center gap-1 shrink-0 ml-1">
                      <button
                        type="button"
                        title="Rename group"
                        onClick={() => {
                          setEditingGroup(g);
                          setNewGroupName(g.name);
                          setNewGroupModalOpen(true);
                        }}
                        className="p-1 text-slate-400 hover:text-blue-600"
                      >
                        <Pencil size={11} />
                      </button>
                      <button
                        type="button"
                        title="Delete group"
                        onClick={() => handleDeleteGroup(g)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            {filteredGroups.length === 0 && (
              <div className="py-2 text-center text-[11px] text-slate-400">No groups found</div>
            )}
          </div>
        </div>
      )}

      {/* Create / Rename Group Modal */}
      <MobileBottomSheet
        open={newGroupModalOpen}
        onClose={() => {
          setNewGroupModalOpen(false);
          setEditingGroup(null);
        }}
        asForm
        onSubmit={handleSaveGroup}
        zIndexClass="z-[10001]"
        maxWidthClass="md:max-w-[400px]"
        title={editingGroup ? "Rename Party Group" : "Add New Group"}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setNewGroupModalOpen(false);
                setEditingGroup(null);
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingGroup}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
            >
              {savingGroup ? "Saving..." : "Save"}
            </button>
          </>
        }
      >
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">Group Name *</label>
          <input
            type="text"
            required
            placeholder="e.g., VIP Customers, Wholesale, Karigar"
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:border-blue-500"
            autoFocus
          />
        </div>
      </MobileBottomSheet>
    </div>
  );
}
