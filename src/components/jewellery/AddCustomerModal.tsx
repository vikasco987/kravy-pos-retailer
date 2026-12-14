"use client";

import React, { useState } from "react";
import { Settings, Plus, Eye, EyeOff, Copy, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { MobileBottomSheet } from "@/components/ui/MobileBottomSheet";
import { PartyGroupSelector } from "@/components/jewellery/PartyGroupSelector";

const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Delhi",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland",
  "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
];

interface DetailedAddress {
  summary: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  showDetailed: boolean;
}

const emptyAddress = (): DetailedAddress => ({
  summary: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  pincode: "",
  country: "India",
  showDetailed: false,
});

interface AddCustomerModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function AddCustomerModal({ open, onClose, onSaved }: AddCustomerModalProps) {
  const [activeTab, setActiveTab] = useState<"GST_ADDRESS" | "CREDIT_BALANCE" | "ADDITIONAL">("GST_ADDRESS");
  const [saving, setSaving] = useState(false);

  // Basic Info
  const [name, setName] = useState("");
  const [gstin, setGstin] = useState("");
  const [phone, setPhone] = useState("");
  const [partyGroup, setPartyGroup] = useState("General");

  // Tab 1: GST & Address
  const [gstType, setGstType] = useState("Unregistered/Consumer");
  const [state, setState] = useState("");
  const [email, setEmail] = useState("");
  const [billing, setBilling] = useState<DetailedAddress>(emptyAddress());
  const [shippingList, setShippingList] = useState<DetailedAddress[]>([]);

  // Tab 2: Credit & Balance
  const [openingBalance, setOpeningBalance] = useState("");
  const [balanceType, setBalanceType] = useState<"RECEIVABLE" | "PAYABLE">("RECEIVABLE");
  const [creditLimit, setCreditLimit] = useState("");
  const [creditDays, setCreditDays] = useState("");
  const [asOfDate, setAsOfDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Tab 3: Additional Fields
  const [panNumber, setPanNumber] = useState("");
  const [dob, setDob] = useState("");
  const [notes, setNotes] = useState("");

  const resetForm = () => {
    setActiveTab("GST_ADDRESS");
    setName("");
    setGstin("");
    setPhone("");
    setPartyGroup("General");
    setGstType("Unregistered/Consumer");
    setState("");
    setEmail("");
    setBilling(emptyAddress());
    setShippingList([]);
    setOpeningBalance("");
    setBalanceType("RECEIVABLE");
    setCreditLimit("");
    setCreditDays("");
    setAsOfDate(new Date().toISOString().slice(0, 10));
    setPanNumber("");
    setDob("");
    setNotes("");
  };

  const buildAddressString = (addr: DetailedAddress) => {
    if (addr.summary.trim()) return addr.summary.trim();
    return [addr.line1, addr.line2, addr.city, addr.state, addr.pincode, addr.country]
      .map((s) => s.trim())
      .filter(Boolean)
      .join(", ");
  };

  const handleSave = async (saveAndNew: boolean) => {
    if (!name.trim()) {
      toast.error("Customer Name is required");
      return;
    }
    setSaving(true);
    try {
      const fullAddress = buildAddressString(billing);
      const res = await fetch("/api/jewellery/parties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          address: fullAddress,
          gstin: gstin.trim() || undefined,
          email: email.trim() || undefined,
          gstType,
          state: state || undefined,
          partyGroup,
          openingBalance: Number(openingBalance) || 0,
          balanceType,
          creditLimit: Number(creditLimit) || 0,
          creditDays: Number(creditDays) || 0,
          asOfDate,
          panNumber: panNumber.trim() || undefined,
          dob: dob || undefined,
          notes: notes.trim() || undefined,
          shippingAddresses: shippingList.map(buildAddressString).filter(Boolean),
        }),
      });
      if (res.ok) {
        toast.success("Customer added");
        onSaved();
        if (saveAndNew) {
          resetForm();
        } else {
          resetForm();
          onClose();
        }
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to add customer");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <MobileBottomSheet
      open={open}
      onClose={onClose}
      maxWidthClass="md:max-w-[840px]"
      title={
        <div className="flex items-center justify-between w-full pr-2">
          <span>Add Customer</span>
          <Settings size={16} className="text-slate-400 hidden sm:block" />
        </div>
      }
      footer={
        <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(true)}
            className="flex-1 sm:flex-none px-4 py-2 rounded-xl border border-blue-500 text-blue-600 hover:bg-blue-50 text-xs font-bold disabled:opacity-50"
          >
            Save &amp; New
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="flex-1 sm:flex-none px-6 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      }
    >
      {/* Basic Customer Information */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] font-bold text-blue-600 mb-1">Customer Name *</label>
          <input
            type="text"
            placeholder="Enter customer name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-blue-400 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-500 mb-1">GSTIN</label>
          <input
            type="text"
            placeholder="e.g., 27ABCDE1234F1Z5"
            value={gstin}
            onChange={(e) => setGstin(e.target.value.toUpperCase())}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono uppercase focus:outline-none focus:border-blue-400"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-500 mb-1">Phone Number</label>
          <input
            type="tel"
            placeholder="10-digit mobile number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:border-blue-400"
          />
        </div>
        <PartyGroupSelector value={partyGroup} onChange={setPartyGroup} />
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-slate-200 overflow-x-auto">
        {[
          { id: "GST_ADDRESS" as const, label: "GST & Address" },
          { id: "CREDIT_BALANCE" as const, label: "Credit & Balance" },
          { id: "ADDITIONAL" as const, label: "Additional Fields" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`pb-2.5 text-xs font-bold whitespace-nowrap border-b-2 transition-colors ${
              activeTab === t.id
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: GST & ADDRESS */}
      {activeTab === "GST_ADDRESS" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Left Column */}
          <div className="space-y-3 md:border-r md:border-slate-100 md:pr-4">
            <div>
              <label className="block text-[11px] font-bold text-blue-600 mb-1">GST Type</label>
              <select
                value={gstType}
                onChange={(e) => setGstType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
              >
                <option value="Unregistered/Consumer">Unregistered/Consumer</option>
                <option value="Registered Business - Regular">Registered Business - Regular</option>
                <option value="Registered Business - Composition">Registered Business - Composition</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">State</label>
              <select
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
              >
                <option value="">Select State</option>
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Email ID</label>
              <input
                type="email"
                placeholder="customer@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
              />
            </div>
          </div>

          {/* Right Columns: Billing & Shipping Address */}
          <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Billing Address */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-800">Billing Address</h4>
              <textarea
                rows={3}
                placeholder="Billing Address"
                value={billing.summary}
                onChange={(e) => setBilling({ ...billing, summary: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs resize-none"
              />
              <button
                type="button"
                onClick={() => setBilling({ ...billing, showDetailed: !billing.showDetailed })}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1"
              >
                {billing.showDetailed ? <EyeOff size={13} /> : <Eye size={13} />}
                {billing.showDetailed ? "Hide Detailed Address" : "Show Detailed Address"}
              </button>

              {billing.showDetailed && (
                <div className="space-y-2 pt-1">
                  <input
                    type="text"
                    placeholder="Address Line 1"
                    value={billing.line1}
                    onChange={(e) => setBilling({ ...billing, line1: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Address Line 2"
                    value={billing.line2}
                    onChange={(e) => setBilling({ ...billing, line2: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="City"
                      value={billing.city}
                      onChange={(e) => setBilling({ ...billing, city: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Pincode"
                      value={billing.pincode}
                      onChange={(e) => setBilling({ ...billing, pincode: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={billing.state}
                      onChange={(e) => setBilling({ ...billing, state: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                    >
                      <option value="">Select State</option>
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="Country"
                      value={billing.country}
                      onChange={(e) => setBilling({ ...billing, country: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Shipping Address */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-800">Shipping Address</h4>
                {shippingList.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setShippingList([{ ...billing }])}
                    className="text-[11px] font-bold text-slate-500 hover:text-blue-600 flex items-center gap-1"
                  >
                    <Copy size={11} /> Copy Billing
                  </button>
                )}
              </div>

              {shippingList.map((ship, idx) => (
                <div key={idx} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-500">Address #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => setShippingList((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-rose-500 hover:text-rose-600"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Shipping Address"
                    value={ship.summary}
                    onChange={(e) =>
                      setShippingList((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, summary: e.target.value } : item))
                      )
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs resize-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShippingList((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, showDetailed: !item.showDetailed } : item))
                      )
                    }
                    className="text-[11px] font-bold text-blue-600 flex items-center gap-1"
                  >
                    {ship.showDetailed ? <EyeOff size={12} /> : <Eye size={12} />}
                    {ship.showDetailed ? "Hide Detailed Address" : "Show Detailed Address"}
                  </button>
                  {ship.showDetailed && (
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        placeholder="Address Line 1"
                        value={ship.line1}
                        onChange={(e) =>
                          setShippingList((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, line1: e.target.value } : item))
                          )
                        }
                        className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          placeholder="City"
                          value={ship.city}
                          onChange={(e) =>
                            setShippingList((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, city: e.target.value } : item))
                            )
                          }
                          className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                        <input
                          type="text"
                          placeholder="Pincode"
                          value={ship.pincode}
                          onChange={(e) =>
                            setShippingList((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, pincode: e.target.value } : item))
                            )
                          }
                          className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}

              <button
                type="button"
                onClick={() => setShippingList((prev) => [...prev, emptyAddress()])}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1"
              >
                <Plus size={14} /> Add New Address
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CREDIT & BALANCE */}
      {activeTab === "CREDIT_BALANCE" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Opening Balance (₹)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Balance Type</label>
            <select
              value={balanceType}
              onChange={(e) => setBalanceType(e.target.value as "RECEIVABLE" | "PAYABLE")}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold"
            >
              <option value="RECEIVABLE">To Receive (Receivable)</option>
              <option value="PAYABLE">To Pay (Payable)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Credit Limit (₹)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="No limit"
              value={creditLimit}
              onChange={(e) => setCreditLimit(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Credit Period / Due Days</label>
            <input
              type="number"
              min="0"
              step="1"
              placeholder="e.g., 30"
              value={creditDays}
              onChange={(e) => setCreditDays(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">As Of Date</label>
            <input
              type="date"
              value={asOfDate}
              onChange={(e) => setAsOfDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
            />
          </div>
        </div>
      )}

      {/* TAB 3: ADDITIONAL FIELDS */}
      {activeTab === "ADDITIONAL" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">PAN Number</label>
            <input
              type="text"
              placeholder="e.g., ABCDE1234F"
              value={panNumber}
              onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono uppercase"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Date of Birth / Anniversary</label>
            <input
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Additional Notes / Reference</label>
            <textarea
              rows={2}
              placeholder="Optional customer notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm resize-none"
            />
          </div>
        </div>
      )}
    </MobileBottomSheet>
  );
}
