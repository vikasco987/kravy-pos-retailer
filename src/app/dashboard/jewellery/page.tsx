"use client";

import React, { useEffect, useState, useMemo } from "react";
import { createPortal } from "react-dom";
import { Plus, Trash2, Printer, Settings, Save, RefreshCw, Download, ChevronDown, Wallet, Coins, Bluetooth, ScanLine, Minus, CheckCircle2, ArrowLeft, MessageSquare } from "lucide-react";
import {
  ensurePrinterConnected,
  disconnectPrinter,
  isPrinterConnected,
  getConnectedPrinterName,
} from "@/lib/web-bluetooth";
import { printJewelleryBluetooth } from "@/lib/jewellery/bluetooth-print";
import { loadJewelleryPrintSettings } from "@/lib/jewellery/print-settings";
import { loadJewelleryTaxSettings, calculateJewelleryGst } from "@/lib/jewellery/tax-settings";
import { loadCustomerFormSettings, saveCustomerFormSettings, JewelleryCustomerFormSettings } from "@/lib/jewellery/customer-form-settings";
import { parseGstinDetails, INDIAN_STATE_CODES } from "@/lib/jewellery/gstin-utils";
import { toast } from "sonner";
import { useBarcodeScanner } from "@/hooks/useBarcodeScanner";
import { generateJewelleryA4Pdf } from "@/lib/jewellery/pdf-generator";
import {
  calculateJewelleryItem,
  calculateEstimateSummary,
  calculateExchangeItem,
  parseLessExpression,
  validateJewelleryItemInput,
  formatINR,
  JewelleryItemInput,
  JewelleryExchangeInput,
  JewelleryRateConfig,
  MetalType,
  LabourType,
  ExchangeRateUnit,
} from "@/lib/jewellery/calculations";
import JewelleryPrintTemplate from "@/components/jewellery/JewelleryPrintTemplate";
import type { PaymentEntryDraft } from "@/components/jewellery/JewelleryPaymentModal";
import JewelleryInlinePayment, { InlinePaymentMode } from "@/components/jewellery/JewelleryInlinePayment";
import JewelleryBillSuccessModal, { JewelleryBillSuccessData } from "@/components/jewellery/JewelleryBillSuccessModal";
import { useProfileCache } from "@/hooks/useProfileCache";

export default function JewelleryEstimatePage() {
  const { profile } = useProfileCache();
  const [rates, setRates] = useState<JewelleryRateConfig>({
    goldRate: 75000,
    goldRateUnit: "PER_10G",
    silverRate: 90000,
    silverRateUnit: "PER_KG",
    weightPrecision: 3,
  });

  const [partyId, setPartyId] = useState("");
  const [parties, setParties] = useState<any[]>([]);
  const [refreshingPage, setRefreshingPage] = useState(false);
  const [isNewMobileItem, setIsNewMobileItem] = useState(false);
  const [allowZeroStockBilling, setAllowZeroStockBilling] = useState(true);
  const [showLowStockWarning, setShowLowStockWarning] = useState(true);
  const [loadingPartyBalance, setLoadingPartyBalance] = useState(false);
  const [partySearch, setPartySearch] = useState("");
  const [savedItems, setSavedItems] = useState<any[]>([]);
  const [exchangeItems, setExchangeItems] = useState<JewelleryExchangeInput[]>([]);
  const [showPastBills, setShowPastBills] = useState(false);
  const [pastBills, setPastBills] = useState<any[]>([]);
  const [pastBillsLoading, setPastBillsLoading] = useState(false);
  const [pastBillsSearch, setPastBillsSearch] = useState("");
  const [showRatesModal, setShowRatesModal] = useState(false);
  const [showPaymentSetupModal, setShowPaymentSetupModal] = useState(false);
  const [showPrintSuccessModal, setShowPrintSuccessModal] = useState(false);
  const [selectedPaymentMode, setSelectedPaymentMode] = useState<InlinePaymentMode>("CASH");
  const [inlineReceivedAmount, setInlineReceivedAmount] = useState<number>(0);
  const [splitEntries, setSplitEntries] = useState<PaymentEntryDraft[]>([]);
  const [finalizingBill, setFinalizingBill] = useState(false);
  const [retryingPrint, setRetryingPrint] = useState(false);
  const [billSuccessData, setBillSuccessData] = useState<JewelleryBillSuccessData | null>(null);
  const [billIdempotencyKey, setBillIdempotencyKey] = useState(
    () => `jwl-bill-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
  const [custFormSettings, setCustFormSettings] = useState<JewelleryCustomerFormSettings>(() => loadCustomerFormSettings());
  const [showCustSettings, setShowCustSettings] = useState(false);
  const [newCustType, setNewCustType] = useState<"INDIVIDUAL" | "BUSINESS">("INDIVIDUAL");
  const [newCustGstin, setNewCustGstin] = useState("");
  const [newCustBizName, setNewCustBizName] = useState("");
  const [newCustAddress, setNewCustAddress] = useState("");
  const [newCustState, setNewCustState] = useState("");
  const [newCustCity, setNewCustCity] = useState("");
  const [pinCityOptions, setPinCityOptions] = useState<string[]>([]);
  const [newCustPin, setNewCustPin] = useState("");
  const [newCustEmail, setNewCustEmail] = useState("");
  const [newCustPan, setNewCustPan] = useState("");
  const [newCustNotes, setNewCustNotes] = useState("");
  const [gstVerifyStatus, setGstVerifyStatus] = useState<string | null>(null);
  const [taxSettings, setTaxSettings] = useState(() => loadJewelleryTaxSettings());

  useEffect(() => {
    setTaxSettings(loadJewelleryTaxSettings());
  }, []);
  const [barcodeInput, setBarcodeInput] = useState("");
  const [btConnected, setBtConnected] = useState(false);
  const [btPrinterName, setBtPrinterName] = useState<string | null>(null);
  const [btConnecting, setBtConnecting] = useState(false);

  // Auto-connect to saved Bluetooth printer on mount (silent, no prompt)
  useEffect(() => {
    let mounted = true;
    const syncBtStatus = () => {
      if (!mounted) return;
      setBtConnected(isPrinterConnected("bill"));
      setBtPrinterName(getConnectedPrinterName("bill"));
    };
    syncBtStatus();
    ensurePrinterConnected(false, "bill")
      .then(syncBtStatus)
      .catch(() => syncBtStatus());
    const timer = setInterval(syncBtStatus, 3000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [newCustName, setNewCustName] = useState("");
  const [newCustPhone, setNewCustPhone] = useState("");
  const [creatingCust, setCreatingCust] = useState(false);
  const [mobileEditIdx, setMobileEditIdx] = useState<number | null>(null);
  const [mobileExchangeEditIdx, setMobileExchangeEditIdx] = useState<number | null>(null);
  const [showOldBalanceModal, setShowOldBalanceModal] = useState(false);
  const [showJamaModal, setShowJamaModal] = useState(false);
  const [expandedMobileCards, setExpandedMobileCards] = useState<Record<number, boolean>>({});
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [items, setItems] = useState<JewelleryItemInput[]>([
    {
      itemName: "",
      metalType: "GOLD",
      grossWeight: 0,
      lessWeight: 0,
      tunch: 91.6,
      labourType: "PER_GRAM",
      labourRate: 500,
    },
  ]);

  const [oldGoldBalance, setOldGoldBalance] = useState(0);
  const [oldSilverBalance, setOldSilverBalance] = useState(0);
  const [oldCashBalance, setOldCashBalance] = useState(0);
  const [jamaGoldWeight, setJamaGoldWeight] = useState(0);
  const [jamaSilverWeight, setJamaSilverWeight] = useState(0);
  const [cashJama, setCashJama] = useState(0);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedEstimate, setSavedEstimate] = useState<any>(null);
  const [paperSize, setPaperSize] = useState<"58mm" | "80mm" | "A5" | "A4">("A5");

  useEffect(() => {
    fetch("/api/jewellery/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setRates({
            goldRate: data.goldRate || 0,
            goldRateUnit: data.goldRateUnit || "PER_10G",
            silverRate: data.silverRate || 0,
            silverRateUnit: data.silverRateUnit || "PER_KG",
            weightPrecision: data.weightPrecision || 3,
          });
          if (data.defaultPaper) setPaperSize(data.defaultPaper);
          if (typeof data.allowZeroStockBilling === "boolean") setAllowZeroStockBilling(data.allowZeroStockBilling);
          if (typeof data.showLowStockWarning === "boolean") setShowLowStockWarning(data.showLowStockWarning);
        }
      })
      .catch(() => {});

    fetch("/api/jewellery/parties")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setParties(Array.isArray(data) ? data : data?.parties || []))
      .catch(() => {});

    fetch("/api/jewellery/items")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setSavedItems(Array.isArray(data) ? data.filter((i: any) => i.isActive !== false) : []))
      .catch(() => {});

    try {
      const selectedRaw = sessionStorage.getItem("jewellery_selected_items");
      if (selectedRaw) {
        const parsed = JSON.parse(selectedRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setItems(
            parsed.map((si: any) => ({
              itemName: si.itemName || "",
              metalType: si.metalType === "SILVER" ? "SILVER" : "GOLD",
              quantity: Math.max(1, Math.floor(Number(si.quantity) || 1)),
              grossWeight: 0,
              lessWeight: 0,
              tunch: Number(si.defaultTunch) || 91.6,
              labourType: si.defaultLabourType || "PER_GRAM",
              labourRate: Number(si.defaultLabourRate) || 0,
            }))
          );
          sessionStorage.removeItem("jewellery_selected_items");
        }
      }
    } catch {}
  }, []);

  const refreshParties = async () => {
    try {
      const r = await fetch(`/api/jewellery/parties?_t=${Date.now()}`);
      if (r.ok) {
        const data = await r.json();
        setParties(Array.isArray(data) ? data : data?.parties || []);
      }
    } catch {}
  };

  const handleRefreshAll = async () => {
    setRefreshingPage(true);
    try {
      await refreshParties();
      if (partyId) {
        await handleSelectParty(partyId);
      }
      toast.success("Refreshed latest balances & items");
    } finally {
      setRefreshingPage(false);
    }
  };

  useEffect(() => {
    if (showCustomerModal) {
      refreshParties();
    }
  }, [showCustomerModal]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        refreshParties();
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);

    let bc: BroadcastChannel | null = null;
    if ("BroadcastChannel" in window) {
      bc = new BroadcastChannel("kravy-jewellery-sync");
      bc.onmessage = () => {
        refreshParties();
      };
    }
    return () => {
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      bc?.close();
    };
  }, []);

  const handleSelectParty = async (pid: string) => {
    setPartyId(pid);
    setJamaGoldWeight(0);
    setJamaSilverWeight(0);
    setCashJama(0);
    if (!pid) {
      setOldGoldBalance(0);
      setOldSilverBalance(0);
      setOldCashBalance(0);
      return;
    }
    const found = parties.find((p) => p.id === pid);
    if (found) {
      setCustomerName(found.name || "");
      setCustomerPhone(found.phone || "");
      const hasUnpaid = Number(found.totalDue ?? 0) > 0.5;
      setOldGoldBalance(hasUnpaid ? Number(found.goldBaki ?? 0) : 0);
      setOldSilverBalance(hasUnpaid ? Number(found.silverBaki ?? 0) : 0);
      setOldCashBalance(hasUnpaid ? Number(found.totalDue ?? 0) : 0);
      if (!hasUnpaid) return;
    }
    setLoadingPartyBalance(true);
    try {
      const res = await fetch(`/api/jewellery/ledger?partyId=${pid}`);
      if (!res.ok) {
        throw new Error("Failed to fetch customer balance");
      }
      const data = await res.json();
      setOldGoldBalance(Number(data.balances?.goldBalance ?? 0));
      setOldSilverBalance(Number(data.balances?.silverBalance ?? 0));
      setOldCashBalance(Number(data.balances?.cashBalance ?? 0));
    } catch {
      toast.error("Could not refresh latest customer balance");
    } finally {
      setLoadingPartyBalance(false);
    }
  };

  const handleSaveMasterItem = async (it: JewelleryItemInput) => {
    if (!it.itemName.trim()) {
      toast.error("Enter item name first");
      return;
    }
    try {
      const res = await fetch("/api/jewellery/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemName: it.itemName,
          metalType: it.metalType,
          defaultTunch: it.tunch,
          defaultLabourType: it.labourType,
          defaultLabourRate: it.labourRate,
        }),
      });
      if (res.ok) {
        const created = await res.json();
        setSavedItems((prev) => [...prev, created]);
        toast.success(`Saved "${created.itemName}" to Item Master`);
      }
    } catch {
      toast.error("Failed to save item");
    }
  };

  const calculatedItems = useMemo(
    () => items.map((it) => calculateJewelleryItem(it, rates)),
    [items, rates]
  );

  const calculatedExchangeItems = useMemo(
    () => exchangeItems.map((ex) => calculateExchangeItem(ex, rates.weightPrecision)),
    [exchangeItems, rates.weightPrecision]
  );

  const totalExchangeValue = useMemo(
    () => Number(calculatedExchangeItems.reduce((s, e) => s + e.exchangeValue, 0).toFixed(2)),
    [calculatedExchangeItems]
  );

  const handleAddExchangeItem = () => {
    setExchangeItems((prev) => [
      ...prev,
      {
        metalType: "GOLD",
        itemName: "Old Gold Ornament",
        grossWeight: 0,
        lessWeight: 0,
        tunch: 91.6,
        rate: rates.goldRate,
        rateUnit: rates.goldRateUnit as ExchangeRateUnit,
        deductionPercent: 0,
        deductionAmount: 0,
      },
    ]);
  };

  const summary = useMemo(
    () =>
      calculateEstimateSummary({
        items: calculatedItems,
        oldGoldBalance,
        oldSilverBalance,
        oldCashBalance,
        jamaGoldWeight,
        jamaSilverWeight,
        cashJama,
        rates,
      }),
    [calculatedItems, oldGoldBalance, oldSilverBalance, oldCashBalance, jamaGoldWeight, jamaSilverWeight, cashJama, rates]
  );

  const netPayableAmount = useMemo(
    () => Math.max(0, Number((summary.finalAmount - totalExchangeValue).toFixed(2))),
    [summary.finalAmount, totalExchangeValue]
  );

  const excessExchangeCredit = useMemo(
    () => Math.max(0, Number((totalExchangeValue - summary.finalAmount).toFixed(2))),
    [summary.finalAmount, totalExchangeValue]
  );

  const handleSaveRates = async () => {
    try {
      const res = await fetch("/api/jewellery/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...rates, defaultPaper: paperSize }),
      });
      if (res.ok) toast.success("Jewellery rates saved");
    } catch {
      toast.error("Failed to save rates");
    }
  };

  const handleSaveEstimate = async () => {
    if (!customerName.trim()) {
      toast.error("Customer name is required");
      return;
    }
    for (const it of items) {
      const err = validateJewelleryItemInput(it);
      if (err) {
        toast.error(err);
        return;
      }
      if (!allowZeroStockBilling) {
        const match = savedItems.find(
          (si) => si.itemName?.trim().toLowerCase() === it.itemName?.trim().toLowerCase()
        );
        const reqQty = Math.max(1, Math.floor(Number((it as any).quantity) || 1));
        if (match && Number(match.stockQty ?? 0) < reqQty) {
          toast.error(
            `Billing blocked: "${match.itemName}" is out of stock (Available: ${match.stockQty ?? 0}, Requested: ${reqQty}).`
          );
          return;
        }
      }
    }
    setSaving(true);
    try {
      const res = await fetch("/api/jewellery/estimates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partyId: partyId || null,
          customerName,
          customerPhone,
          ...rates,
          oldGoldBalance,
          oldSilverBalance,
          oldCashBalance,
          jamaGoldWeight,
          jamaSilverWeight,
          cashJama,
          exchangeItems,
          notes,
          items,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSavedEstimate(data);
        toast.success(`Rough Estimate ${data.billNumber} saved!`);
        if (typeof window !== "undefined" && "BroadcastChannel" in window) {
          const bc = new BroadcastChannel("kravy-jewellery-sync");
          bc.postMessage("refresh");
          bc.close();
        }
      } else {
        toast.error(data.error || "Failed to save estimate");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  };

  const handleResetForNewBill = () => {
    setItems([
      {
        itemName: "",
        metalType: "GOLD",
        grossWeight: 0,
        lessWeight: 0,
        tunch: 91.6,
        labourType: "PER_GRAM",
        labourRate: 0,
        labCharge: 0,
        customAmount: 0,
      },
    ]);
    setExchangeItems([]);
    setPartyId("");
    setCustomerName("");
    setCustomerPhone("");
    setOldGoldBalance(0);
    setOldSilverBalance(0);
    setOldCashBalance(0);
    setJamaGoldWeight(0);
    setJamaSilverWeight(0);
    setCashJama(0);
    setNotes("");
    setSavedEstimate(null);
    setSelectedPaymentMode("CASH");
    setInlineReceivedAmount(0);
    setSplitEntries([]);
    setBillSuccessData(null);
    setBillIdempotencyKey(`jwl-bill-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  };

  const attemptFinalBillPrint = async (estimateObj: any): Promise<{ status: "SUCCESS" | "FAILED" | "SKIPPED"; error?: string }> => {
    const savedPrintCfg = loadJewelleryPrintSettings();
    const rawPaper = String(savedPrintCfg?.defaultPaperSize || (savedPrintCfg as any)?.paperWidth || "").toLowerCase();
    const isExplicit2Inch = rawPaper.includes("58") || rawPaper.includes("2") || paperSize === "58mm";
    const btWidth = isExplicit2Inch && paperSize !== "80mm" ? "58mm" : "80mm";
    if (!isPrinterConnected("bill")) {
      return {
        status: "FAILED",
        error: `Bluetooth printer not connected for ${btWidth === "80mm" ? "3-Inch (80mm)" : "2-Inch (58mm)"} print. Please connect your printer and click Retry Print.`,
      };
    }
    try {
      await printJewelleryBluetooth({
        shopName: profile?.businessName || "Jewellery Store",
        shopAddress: [profile?.businessAddress || profile?.address, profile?.city, profile?.state, profile?.pincode].filter(Boolean).join(", "),
        shopPhone: profile?.contactPersonPhone || profile?.phone || profile?.phoneNumber || profile?.mobile,
        paperWidth: btWidth,
        isFinalBill: true,
        billNumber: estimateObj?.billNumber || "JWL/BILL",
        createdAt: estimateObj?.createdAt,
        customerName: customerName || "Walk-in Customer",
        customerPhone,
        ...rates,
        ...summary,
        items: calculatedItems,
        oldGoldBalance,
        oldSilverBalance,
        oldCashBalance,
        jamaGoldWeight,
        jamaSilverWeight,
        cashJama,
        paidAmount: estimateObj?.paidAmount,
        remainingDue: estimateObj?.remainingDue,
        paymentStatus: estimateObj?.paymentStatus,
      });
      return { status: "SUCCESS" };
    } catch (err: any) {
      return { status: "FAILED", error: err?.message || "Bluetooth print failed" };
    }
  };

  const handleCreateAndPrintFinalBill = async (shouldPrint: boolean = true) => {
    if (finalizingBill) return;
    if (!customerName.trim()) {
      toast.error("Customer name is required");
      return;
    }
    const hasValidItem = items.some((it) => it.itemName.trim() !== "" || Number(it.grossWeight) > 0);
    if (!hasValidItem) {
      toast.error("Please add at least one jewellery item");
      return;
    }
    for (const it of items) {
      const err = validateJewelleryItemInput(it);
      if (err) {
        toast.error(err);
        return;
      }
      if (!allowZeroStockBilling) {
        const match = savedItems.find(
          (si) => si.itemName?.trim().toLowerCase() === it.itemName?.trim().toLowerCase()
        );
        const reqQty = Math.max(1, Math.floor(Number((it as any).quantity) || 1));
        if (match && Number(match.stockQty ?? 0) < reqQty) {
          toast.error(
            `Billing blocked: "${match.itemName}" is out of stock (Available: ${match.stockQty ?? 0}, Requested: ${reqQty}).`
          );
          return;
        }
      }
    }

    const basePayable = summary.optionalTotalValuationInRupees > 0 ? summary.optionalTotalValuationInRupees : summary.bakiCash;
    const payable = Math.max(0, Math.round(Number(savedEstimate?.netPayableAmount || basePayable || 0) * 100) / 100);
    let paymentsToSave: PaymentEntryDraft[] = [];
    let paymentModeLabel = "Due";

    if (selectedPaymentMode === "DUE") {
      paymentsToSave = [];
      paymentModeLabel = "Due (Unpaid)";
    } else if (selectedPaymentMode === "SPLIT") {
      paymentsToSave = splitEntries.filter((e) => Number(e.amount) > 0);
      if (paymentsToSave.length === 0) {
        toast.error("Please configure split payment amounts");
        return;
      }
      paymentModeLabel = "Split Payment";
    } else {
      const amt = Math.max(0, Number(inlineReceivedAmount) || 0);
      if (amt < 0) {
        toast.error("Payment amount cannot be negative");
        return;
      }
      if (amt > payable + 0.5 && payable > 0) {
        toast.error(`Received amount (₹${amt.toLocaleString("en-IN")}) cannot exceed Final Bill (₹${payable.toLocaleString("en-IN")})`);
        return;
      }
      if (amt > 0) {
        paymentsToSave = [
          {
            paymentMode: selectedPaymentMode,
            amount: amt,
            referenceNumber: "",
            bankName: "",
            chequeNumber: "",
            notes: "",
          },
        ];
      }
      paymentModeLabel = selectedPaymentMode.replace("_", " ");
    }

    setFinalizingBill(true);
    try {
      let currentEstimate = savedEstimate;
      if (!currentEstimate?.id) {
        const estRes = await fetch("/api/jewellery/estimates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            partyId: partyId || null,
            customerName,
            customerPhone,
            ...rates,
            oldGoldBalance,
            oldSilverBalance,
            oldCashBalance,
            jamaGoldWeight,
            jamaSilverWeight,
            cashJama,
            exchangeItems,
            notes,
            items,
          }),
        });
        const estData = await estRes.json();
        if (!estRes.ok) {
          throw new Error(estData.error || "Failed to create invoice");
        }
        currentEstimate = estData;
        setSavedEstimate(estData);
        if (typeof window !== "undefined" && "BroadcastChannel" in window) {
          const bc = new BroadcastChannel("kravy-jewellery-sync");
          bc.postMessage("refresh");
          bc.close();
        }
      }

      if (paymentsToSave.length > 0) {
        const payRes = await fetch("/api/jewellery/payments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            estimateId: currentEstimate.id,
            partyId: partyId || null,
            customerName,
            customerPhone,
            transactionType: "PAYMENT",
            payments: paymentsToSave,
            markAsFinalBill: true,
            idempotencyKey: billIdempotencyKey,
          }),
        });
        const payData = await payRes.json();
        if (!payRes.ok) {
          throw new Error(payData.error || "Failed to save payment");
        }
        if (payData?.estimate) {
          currentEstimate = payData.estimate;
          setSavedEstimate(payData.estimate);
        }
      }

      const printResult = shouldPrint
        ? await attemptFinalBillPrint(currentEstimate)
        : { status: "SKIPPED" as const };
      const totalPaid = paymentsToSave.reduce((s, e) => s + (Number(e.amount) || 0), 0);
      const finalAmt = Math.max(payable, Number(currentEstimate?.netPayableAmount ?? 0));
      const remDue = Math.max(0, Math.round((finalAmt - totalPaid) * 100) / 100);

      setBillSuccessData({
        estimate: currentEstimate,
        customerName: customerName || "Walk-in Customer",
        finalBillAmount: finalAmt,
        amountReceived: totalPaid,
        remainingDue: remDue,
        paymentModeLabel,
        splitBreakdown: selectedPaymentMode === "SPLIT" ? paymentsToSave : undefined,
        printStatus: printResult.status,
        printError: printResult.error,
      });
    } catch (err: any) {
      toast.error(err?.message || "Failed to create final bill");
    } finally {
      setFinalizingBill(false);
    }
  };

  const updateItem = (idx: number, patch: Partial<JewelleryItemInput>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const handleBarcodeScan = async (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) return;
    try {
      const res = await fetch(`/api/jewellery/items?search=${encodeURIComponent(code)}`);
      const data = await res.json();
      const list = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      const match = list.find(
        (it: any) =>
          (it.barcode && it.barcode.toLowerCase() === code.toLowerCase()) ||
          (it.sku && it.sku.toLowerCase() === code.toLowerCase())
      );
      if (!match) {
        toast.error(`Product not found for barcode: ${code}`);
        setBarcodeInput("");
        return;
      }
      if (match.isActive === false) {
        toast.error(`Item "${match.itemName}" is inactive`);
        setBarcodeInput("");
        return;
      }
      const avail = Number(match.stockQty ?? 0);
      if (avail <= 0) {
        if (!allowZeroStockBilling) {
          toast.error(`Billing blocked: "${match.itemName}" is out of stock.`);
          setBarcodeInput("");
          return;
        }
        toast.warning(`Out of Stock — Available Quantity: 0 (${match.itemName})`);
      } else if (showLowStockWarning && avail <= Number(match.lowStockThreshold ?? 5)) {
        toast.warning(`Low Stock — Only ${avail} units remaining (${match.itemName})`);
      }
      setItems((prev) => {
        const existingIdx = prev.findIndex(
          (it) => it.itemName.trim().toLowerCase() === String(match.itemName || "").trim().toLowerCase()
        );
        if (existingIdx >= 0) {
          return prev.map((it, idx) =>
            idx === existingIdx ? { ...it, qty: (Number((it as any).qty) || 1) + 1 } : it
          );
        }
        const newRow = {
          itemName: match.itemName || "Unnamed Item",
          metalType: (match.metalType === "SILVER" ? "SILVER" : "GOLD") as "GOLD" | "SILVER",
          qty: 1,
          grossWeight: Number(match.grossWeight ?? 0),
          lessWeight: Number(match.lessWeight ?? 0),
          tunch: Number(match.defaultTunch ?? 91.6),
          labourType: match.defaultLabourType || "PER_GRAM",
          labourRate: Number(match.defaultLabourRate ?? 0),
          labCharge: 0,
          customAmount: 0,
        };
        if (prev.length === 1 && !prev[0].itemName.trim() && Number(prev[0].grossWeight || 0) === 0) {
          return [newRow];
        }
        return [...prev, newRow];
      });
      toast.success(`Added ${match.itemName} (${code})`);
      setBarcodeInput("");
    } catch {
      toast.error("Failed to lookup barcode");
    }
  };

  useBarcodeScanner((code) => {
    handleBarcodeScan(code);
  });

  const handleConnectBluetooth = async () => {
    setBtConnecting(true);
    try {
      // Try silent reconnect first, then prompt if needed
      try {
        await ensurePrinterConnected(false, "bill");
      } catch {
        await ensurePrinterConnected(true, "bill");
      }
      setBtConnected(isPrinterConnected("bill"));
      setBtPrinterName(getConnectedPrinterName("bill"));
      toast.success("Bluetooth printer connected");
    } catch (err: any) {
      toast.error(err?.message || "Failed to connect Bluetooth printer");
    } finally {
      setBtConnecting(false);
    }
  };

  const handleDisconnectBluetooth = async () => {
    await disconnectPrinter(false, "bill");
    setBtConnected(false);
    setBtPrinterName(null);
    toast.success("Bluetooth printer disconnected");
  };

  const handleBluetoothPrint = async () => {
    if (!isPrinterConnected("bill")) {
      toast.error("Printer not connected. Please connect your Bluetooth printer.");
      return;
    }
    try {
      await printJewelleryBluetooth({
        shopName: profile?.businessName || "Jewellery Store",
        shopAddress: [profile?.businessAddress || profile?.address, profile?.city, profile?.state, profile?.pincode].filter(Boolean).join(", "),
        shopPhone: profile?.contactPersonPhone || profile?.phone || profile?.phoneNumber || profile?.mobile,
        paperWidth: paperSize === "80mm" ? "80mm" : "58mm",
        isFinalBill: Boolean(savedEstimate?.isFinalBill),
        billNumber: savedEstimate?.billNumber || "JWL/PREVIEW",
        createdAt: savedEstimate?.createdAt,
        customerName: customerName || "Walk-in Customer",
        customerPhone,
        ...rates,
        ...summary,
        items: calculatedItems,
        oldGoldBalance,
        oldSilverBalance,
        oldCashBalance,
        jamaGoldWeight,
        jamaSilverWeight,
        cashJama,
        paidAmount: savedEstimate?.paidAmount,
        remainingDue: savedEstimate?.remainingDue,
        paymentStatus: savedEstimate?.paymentStatus,
      });
      toast.success("Printed via Bluetooth!");
    } catch (err: any) {
      toast.error(err?.message || "Bluetooth print failed");
    }
  };

  return (
    <div id="jewellery-page-root" className="p-0 md:p-6 pb-24 md:pb-8 w-full min-w-0 space-y-3 md:space-y-5 print:p-0 print:pb-0 print:max-w-none print:space-y-0">
      <div className="space-y-3 md:space-y-5 print:hidden">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="pl-12 md:pl-0 flex items-center gap-2">
          <button
            type="button"
            title="Back to Menu"
            aria-label="Back to Menu"
            onClick={() => {
              const hasUnsaved =
                !savedEstimate &&
                (items.some((it) => it.itemName.trim() !== "" || it.grossWeight > 0) ||
                  customerName.trim() !== "");
              if (hasUnsaved && !window.confirm("You have unsaved changes. Are you sure you want to leave?")) {
                return;
              }
              window.location.href = "/dashboard/jewellery/select";
            }}
            className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 shrink-0"
          >
            <ArrowLeft size={16} />
          </button>
          <h1 className="text-xl md:text-2xl font-black text-slate-900">Jewellery Rough Estimate</h1>
        </div>
        <a
          href="/dashboard/jewellery/settings"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 self-start md:self-auto"
        >
          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={refreshingPage}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
          >
            <RefreshCw size={13} className={refreshingPage ? "animate-spin" : ""} /> Refresh
          </button>
          <Settings size={13} /> Field Settings
        </a>
      </div>

      {/* Compact Daily Rates Preview Bar */}
      <div className="bg-amber-50/80 border border-amber-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-800">
          <span>
            Gold: <strong className="text-amber-800">₹{rates.goldRate}</strong>{" "}
            <span className="text-[11px] text-slate-500">({rates.goldRateUnit === "PER_10G" ? "/10g" : "/g"})</span>
          </span>
          <span className="text-slate-300">|</span>
          <span>
            Silver: <strong className="text-slate-900">₹{rates.silverRate}</strong>{" "}
            <span className="text-[11px] text-slate-500">({rates.silverRateUnit === "PER_KG" ? "/kg" : "/g"})</span>
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowRatesModal(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700"
        >
          <Settings size={13} /> Edit Rates
        </button>
      </div>

      {/* Customer Card + Popup Trigger */}
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase text-slate-400">Customer</div>
          <div className="text-sm font-black text-slate-900 truncate">
            {customerName || "Walk-in / New Customer"}
          </div>
          {customerPhone && (
            <div className="text-xs text-slate-500">{customerPhone}</div>
          )}
          {partyId && (
            <div className="flex flex-wrap gap-1.5 mt-1.5 text-[10px] font-bold">
              {loadingPartyBalance ? (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 animate-pulse">
                  Loading balance...
                </span>
              ) : Math.abs(oldGoldBalance) > 0.0005 || Math.abs(oldSilverBalance) > 0.0005 || Math.abs(oldCashBalance) > 0.5 ? (
                <>
                  {Math.abs(oldGoldBalance) > 0.0005 && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                      Gold Baki: {oldGoldBalance.toFixed(3)} g
                    </span>
                  )}
                  {Math.abs(oldSilverBalance) > 0.0005 && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                      Silver Baki: {oldSilverBalance.toFixed(3)} g
                    </span>
                  )}
                  {Math.abs(oldCashBalance) > 0.5 && (
                    <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                      Cash Baki: ₹{oldCashBalance.toLocaleString("en-IN")}
                    </span>
                  )}
                </>
              ) : (
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                  No Pending Balance
                </span>
              )}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowCustomerModal(true)}
          className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 shrink-0"
        >
          {customerName ? "Change / Edit" : "+ Add Customer"}
        </button>
      </div>

      {/* Barcode Scanner Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="relative flex-1">
          <ScanLine size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-indigo-600" />
          <input
            type="text"
            value={barcodeInput}
            onChange={(e) => setBarcodeInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleBarcodeScan(barcodeInput);
              }
            }}
            placeholder="Scan or enter Jewellery Barcode / SKU (press Enter)..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>
        <button
          type="button"
          onClick={() => handleBarcodeScan(barcodeInput)}
          className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
        >
          <ScanLine size={14} /> Scan Barcode
        </button>
      </div>

      {/* Items Section: Desktop Table + Mobile Cards */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-700">
            Estimate Items ({items.length})
          </h2>
          <button
            type="button"
            onClick={() => {
              const nextIdx = items.length;
              setItems((prev) => [
                ...prev,
                {
                  itemName: "",
                  metalType: "GOLD",
                  grossWeight: 0,
                  lessWeight: 0,
                  tunch: 91.6,
                  labourType: "PER_GRAM",
                  labourRate: 500,
                },
              ]);
              if (typeof window !== "undefined" && window.innerWidth < 768) {
                setIsNewMobileItem(true);
                setMobileEditIdx(nextIdx);
              }
            }}
            className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold flex items-center gap-1"
          >
            <Plus size={14} /> Add Item
          </button>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden space-y-3">
          {calculatedItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">
              No items added yet. Tap <strong>+ Add Item</strong> above.
            </div>
          ) : (
            <>
              {calculatedItems.map((it, idx) => {
                const isExpanded = !!expandedMobileCards[idx];
                return (
                  <div key={idx} className="border border-slate-200 rounded-2xl p-3.5 space-y-2.5 bg-white shadow-2xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <span className="text-xs font-black text-slate-400 mt-0.5">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <div className="min-w-0">
                          <div className={`text-sm font-black break-words leading-snug ${!it.itemName?.trim() ? "text-amber-700 italic" : "text-slate-900"}`}>
                            {it.itemName?.trim() || "Unnamed Item"}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${
                                it.metalType === "GOLD"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {it.metalType}
                            </span>
                            {!it.itemName?.trim() && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                Incomplete
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setIsNewMobileItem(false);
                            setMobileEditIdx(idx);
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Remove "${it.itemName || `Item #${idx + 1}`}"?`)) {
                              setItems((prev) => prev.filter((_, i) => i !== idx));
                            }
                          }}
                          className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                      <div className="flex justify-between px-2 py-1 rounded-lg bg-slate-50">
                        <span className="text-slate-500">Gross</span>
                        <span className="font-semibold">{it.grossWeight.toFixed(3)} g</span>
                      </div>
                      <div className="flex justify-between px-2 py-1 rounded-lg bg-slate-50">
                        <span className="text-slate-500">Less</span>
                        <span className="font-semibold">{it.lessWeight.toFixed(3)} g</span>
                      </div>
                      <div className="flex justify-between px-2 py-1 rounded-lg bg-slate-100">
                        <span className="text-slate-600 font-bold">Net</span>
                        <span className="font-black text-slate-900">{it.netWeight.toFixed(3)} g</span>
                      </div>
                      <div className="flex justify-between px-2 py-1 rounded-lg bg-slate-50">
                        <span className="text-slate-500">Tunch</span>
                        <span className="font-bold">{it.tunch}%</span>
                      </div>
                      <div className="flex justify-between px-2 py-1.5 rounded-lg bg-amber-50 border border-amber-200/80">
                        <span className="text-amber-800 font-bold">Fine</span>
                        <span className="font-black text-amber-900">{it.fineWeight.toFixed(3)} g</span>
                      </div>
                      <div className="flex justify-between px-2 py-1.5 rounded-lg bg-slate-50">
                        <span className="text-slate-600 font-bold">Labour</span>
                        <span className="font-black text-slate-900">{formatINR(it.labourAmount)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedMobileCards((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600"
                    >
                      <span>{isExpanded ? "Hide Details" : "More Details"}</span>
                      <ChevronDown
                        size={13}
                        className={`transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                      />
                    </button>

                    {isExpanded && (
                      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 text-[11px] text-slate-600">
                        <div>Type: <strong className="text-slate-900">{it.labourType}</strong></div>
                        <div>Rate: <strong className="text-slate-900">₹{it.labourRate}</strong></div>
                        <div>Lab. Charge: <strong className="text-slate-900">₹{(it.labCharge || 0).toFixed(2)}</strong></div>
                        <div>Custom Amt: <strong className="text-slate-900">₹{(it.customAmount || 0).toFixed(2)}</strong></div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Mobile Estimate Items Amount Breakdown */}
              <div className="bg-slate-900 text-white rounded-2xl p-3.5 grid grid-cols-3 gap-2 text-center text-xs">
                <div>
                  <div className="text-[10px] text-amber-300 uppercase">Metal Value</div>
                  <div className="font-black text-amber-300">
                    {formatINR(calculatedItems.reduce((s, i) => s + i.metalAmount, 0))}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400 uppercase">Labour</div>
                  <div className="font-black">
                    {formatINR(
                      calculatedItems.reduce(
                        (s, i) => s + i.labourAmount + (Number(i.labCharge) || 0) + (Number(i.customAmount) || 0),
                        0
                      )
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-emerald-400 uppercase">Total Payable</div>
                  <div className="font-black text-emerald-400">
                    {formatINR(calculatedItems.reduce((s, i) => s + i.itemAmount, 0))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <datalist id="jewellery-item-master-list">
          {savedItems.map((si) => (
            <option key={si.id} value={si.itemName} />
          ))}
        </datalist>

        <div className="hidden md:block overflow-x-auto">

        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px] leading-tight">
              <th className="py-2 text-left">Item Name</th>
              <th className="py-2 text-center">Metal</th>
              <th className="py-2 text-center">Qty</th>
              <th className="py-2 text-center">Gross<br />Wt. (g)</th>
              <th className="py-2 text-center">Less<br />Wt. (g)</th>
              <th className="py-2 text-center">Net<br />Wt. (g)</th>
              <th className="py-2 text-center">Tunch<br />(%)</th>
              <th className="py-2 text-center">Fine<br />Wt. (g)</th>
              <th className="py-2 text-center">Labour</th>
              <th className="py-2 text-center">Amount</th>
              <th className="py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((it, idx) => {
              const calc = calculatedItems[idx];
              const lowerName = (it.itemName || "").toLowerCase();
              const metalMismatch =
                (lowerName.includes("silver") && it.metalType === "GOLD") ||
                (lowerName.includes("gold") && it.metalType === "SILVER");
              const isDuplicate =
                it.itemName.trim() !== "" &&
                items.filter((x) => x.itemName.trim().toLowerCase() === lowerName.trim() && x.metalType === it.metalType).length > 1;
              return (
                <tr key={idx}>
                  <td className="py-2 pr-2">
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        list="jewellery-item-master-list"
                        placeholder="Ring / Chain / Payal"
                        value={it.itemName}
                        onChange={(e) => {
                          const val = e.target.value;
                          const matched = savedItems.find((si) => si.itemName.toLowerCase() === val.toLowerCase());
                          if (matched) {
                            updateItem(idx, {
                              itemName: matched.itemName,
                              metalType: matched.metalType,
                              tunch: matched.defaultTunch,
                              labourType: matched.defaultLabourType,
                              labourRate: matched.defaultLabourRate,
                            });
                          } else {
                            updateItem(idx, { itemName: val });
                          }
                        }}
                        className="w-32 px-2 py-1.5 rounded-lg border border-slate-200 font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveMasterItem(it)}
                        title="Save to Jewellery Item Master"
                        className="px-1.5 py-1 rounded bg-slate-100 hover:bg-amber-100 text-[10px] font-bold text-slate-700"
                      >
                        +Save
                      </button>
                    </div>
                    {metalMismatch && (
                      <div className="text-[9px] font-bold text-amber-600 mt-0.5">
                        ⚠ Name/Metal mismatch ({it.metalType})
                      </div>
                    )}
                    {isDuplicate && (
                      <div className="text-[9px] font-bold text-blue-600 mt-0.5">
                        ℹ Duplicate item row
                      </div>
                    )}
                  </td>
                  <td className="py-2 px-1">
                    <select
                      value={it.metalType}
                      onChange={(e) => updateItem(idx, { metalType: e.target.value as MetalType })}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 font-bold"
                    >
                      <option value="GOLD">Gold</option>
                      <option value="SILVER">Silver</option>
                    </select>
                  </td>
                  <td className="py-2 px-1 text-center">
                    <input
                      type="number"
                      min="1"
                      value={(it as any).quantity ?? 1}
                      onChange={(e) => updateItem(idx, { quantity: Math.max(1, Math.floor(Number(e.target.value) || 1)) } as any)}
                      className="w-12 px-1.5 py-1.5 rounded-lg border border-slate-200 text-center text-xs font-bold"
                    />
                  </td>
                  <td className="py-2 px-1">
                    <input
                      type="number"
                      step="0.001"
                      value={it.grossWeight}
                      onChange={(e) => updateItem(idx, { grossWeight: Number(e.target.value) })}
                      className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 text-right font-mono"
                    />
                  </td>
                  <td className="py-2 px-1">
                    <input
                      type="text"
                      inputMode="decimal"
                      defaultValue={it.lessWeight}
                      key={`less-${idx}-${it.lessWeight}`}
                      onBlur={(e) => {
                        const parsed = parseLessExpression(e.target.value, rates.weightPrecision);
                        updateItem(idx, { lessWeight: parsed });
                      }}
                      title="Supports numbers or expressions like 1.7*11+2*4"
                      placeholder="0 or 1.7*11"
                      className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 text-right font-mono"
                    />
                  </td>
                  <td className="py-2 px-2 text-right font-mono font-bold">{calc.netWeight.toFixed(rates.weightPrecision)}</td>
                  <td className="py-2 px-1">
                    <input
                      type="number"
                      step="0.1"
                      value={it.tunch}
                      onChange={(e) => updateItem(idx, { tunch: Number(e.target.value) })}
                      className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 text-right font-mono"
                    />
                  </td>
                  <td className="py-2 px-2 text-right font-mono font-black text-amber-700">
                    {calc.fineWeight.toFixed(rates.weightPrecision)}
                  </td>
                  <td className="py-2 px-1 flex items-center gap-1">
                    <select
                      value={it.labourType}
                      onChange={(e) => {
                        const nextType = e.target.value as LabourType;
                        if (nextType === "PERCENT" && Number(it.labourRate) > 100) {
                          toast.error("Labour percentage cannot exceed 100%.");
                          updateItem(idx, { labourType: nextType, labourRate: 100 });
                        } else {
                          updateItem(idx, { labourType: nextType });
                        }
                      }}
                      className="px-1.5 py-1.5 rounded-lg border border-slate-200 text-[10px] font-bold"
                    >
                      <option value="PER_GRAM">/g</option>
                      <option value="PER_10G">/10g</option>
                      <option value="FIXED">₹</option>
                      <option value="PERCENT">%</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={it.labourType === "PERCENT" ? 100 : undefined}
                      value={it.labourRate}
                      onChange={(e) => {
                        let val = Math.max(0, Number(e.target.value) || 0);
                        if (it.labourType === "PERCENT" && val > 100) {
                          toast.error("Labour percentage cannot exceed 100%.");
                          val = 100;
                        }
                        updateItem(idx, { labourRate: val });
                      }}
                      className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 text-right font-mono"
                    />
                  </td>
                  <td className="py-2 px-2 text-right font-mono font-bold">
                    {formatINR(calc.itemAmount)}
                  </td>
                  <td className="py-2 pl-1">
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </div>

      {/* Old Gold / Silver Exchange Section */}
      <div className="bg-white border border-amber-200 rounded-2xl p-4 space-y-3 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider text-amber-800">
              Old Gold / Silver Exchange (Submitted Metal)
            </h2>
            <p className="text-[11px] text-slate-500">
              Submitted old metal is valued at the selected rate and deducted from the final bill.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const nextIdx = exchangeItems.length;
              handleAddExchangeItem();
              setMobileExchangeEditIdx(nextIdx);
            }}
            className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 shrink-0"
          >
            <Plus size={14} /> Add Old Gold / Silver
          </button>
        </div>

        {calculatedExchangeItems.length > 0 && (
          <div className="space-y-3">
            {/* Desktop Single-Row Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-amber-200 text-[10px] uppercase text-amber-800 text-left">
                    <th className="py-1.5 pr-2">#</th>
                    <th className="py-1.5 pr-2">Description</th>
                    <th className="py-1.5 pr-2">Metal</th>
                    <th className="py-1.5 pr-2 text-right">Gross</th>
                    <th className="py-1.5 pr-2 text-right">Less</th>
                    <th className="py-1.5 pr-2 text-right">Net</th>
                    <th className="py-1.5 pr-2 text-right">Tunch</th>
                    <th className="py-1.5 pr-2 text-right">Fine</th>
                    <th className="py-1.5 pr-2 text-right">Credit</th>
                    <th className="py-1.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {calculatedExchangeItems.map((ex, idx) => (
                    <tr key={`desk-ex-${idx}`} className="border-b border-amber-100 hover:bg-amber-50/40">
                      <td className="py-2 pr-2 font-black text-amber-700">{String(idx + 1).padStart(2, "0")}</td>
                      <td className="py-2 pr-2 font-bold text-slate-900">{ex.itemName || "Old Metal"}</td>
                      <td className="py-2 pr-2 font-bold">{ex.metalType}</td>
                      <td className="py-2 pr-2 text-right">{ex.grossWeight.toFixed(3)}g</td>
                      <td className="py-2 pr-2 text-right">{ex.lessWeight.toFixed(3)}g</td>
                      <td className="py-2 pr-2 text-right font-bold">{ex.netWeight.toFixed(3)}g</td>
                      <td className="py-2 pr-2 text-right">{ex.tunch}%</td>
                      <td className="py-2 pr-2 text-right font-black text-amber-800">{ex.fineWeight.toFixed(3)}g</td>
                      <td className="py-2 pr-2 text-right font-black text-emerald-700">₹{ex.exchangeValue.toFixed(2)}</td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setMobileExchangeEditIdx(idx)}
                          className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700 mr-1"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Remove "${ex.itemName || `Exchange #${idx + 1}`}"?`)) {
                              setExchangeItems((prev) => prev.filter((_, i) => i !== idx));
                            }
                          }}
                          className="p-1 rounded-lg text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Exchange Cards */}
            <div className="md:hidden space-y-3">
            {calculatedExchangeItems.map((ex, idx) => (
              <div
                key={idx}
                className="border border-amber-200 rounded-2xl p-3 space-y-2 bg-amber-50/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="text-xs font-black text-amber-700 mt-0.5">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-black text-slate-900 break-words leading-snug">
                        {ex.itemName || "Old Metal"}
                      </div>
                      <span
                        className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-black ${
                          ex.metalType === "GOLD"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {ex.metalType}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setMobileExchangeEditIdx(idx)}
                      className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-slate-700"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Remove "${ex.itemName || `Exchange #${idx + 1}`}"?`)) {
                          setExchangeItems((prev) => prev.filter((_, i) => i !== idx));
                        }
                      }}
                      className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  <div className="flex justify-between px-2 py-1 rounded-lg bg-white">
                    <span className="text-slate-500">Gross</span>
                    <span className="font-semibold">{ex.grossWeight.toFixed(3)} g</span>
                  </div>
                  <div className="flex justify-between px-2 py-1 rounded-lg bg-white">
                    <span className="text-slate-500">Less</span>
                    <span className="font-semibold">{ex.lessWeight.toFixed(3)} g</span>
                  </div>
                  <div className="flex justify-between px-2 py-1 rounded-lg bg-white">
                    <span className="text-slate-500">Net</span>
                    <span className="font-bold">{ex.netWeight.toFixed(3)} g</span>
                  </div>
                  <div className="flex justify-between px-2 py-1 rounded-lg bg-white">
                    <span className="text-slate-500">Tunch</span>
                    <span className="font-bold">{ex.tunch}%</span>
                  </div>
                  <div className="flex justify-between px-2 py-1.5 rounded-lg bg-amber-100/70 border border-amber-200">
                    <span className="text-amber-800 font-bold">Fine</span>
                    <span className="font-black text-amber-900">{ex.fineWeight.toFixed(3)} g</span>
                  </div>
                  <div className="flex justify-between px-2 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200">
                    <span className="text-emerald-800 font-bold">Credit</span>
                    <span className="font-black text-emerald-700">₹{ex.exchangeValue.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            ))}
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-amber-200 text-xs font-black">
              <span className="text-slate-700">Total Old Gold/Silver Exchange Credit:</span>
              <span className="text-emerald-700">-₹{totalExchangeValue.toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-center text-sm font-black">
              <span className="text-slate-900">Net Payable After Exchange:</span>
              <span className="text-slate-900">₹{netPayableAmount.toFixed(2)}</span>
            </div>
            {excessExchangeCredit > 0 && (
              <div className="flex justify-between items-center text-xs font-black text-emerald-700">
                <span>Excess Exchange Credit (Customer Advance):</span>
                <span>₹{excessExchangeCredit.toFixed(2)}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Old Balance & Jama */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-center gap-3">
          <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">
            Balance &amp; Jama Adjustments
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setShowOldBalanceModal(true)}
              className="flex flex-col items-start gap-1.5 p-3.5 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left transition"
            >
              <div className="flex items-center justify-between w-full">
                <span className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                  <Wallet size={16} />
                </span>
                {loadingPartyBalance ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700 animate-pulse">
                    Loading...
                  </span>
                ) : (oldGoldBalance !== 0 || oldSilverBalance !== 0 || oldCashBalance !== 0) && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                    Pending
                  </span>
                )}
              </div>
              <div className="text-xs font-black text-slate-900">Old Balance</div>
              <div className="text-[10px] text-slate-500">
                {oldGoldBalance !== 0 || oldSilverBalance !== 0 || oldCashBalance !== 0
                  ? `G:${oldGoldBalance}g · S:${oldSilverBalance}g · ₹${oldCashBalance}`
                  : "Tap to enter old dues"}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setShowJamaModal(true)}
              className="flex flex-col items-start gap-1.5 p-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50 text-left transition"
            >
              <div className="flex items-center justify-between w-full">
                <span className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                  <Coins size={16} />
                </span>
                {(jamaGoldWeight !== 0 || jamaSilverWeight !== 0 || cashJama !== 0) && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                    Saved
                  </span>
                )}
              </div>
              <div className="text-xs font-black text-slate-900">Jama Details</div>
              <div className="text-[10px] text-slate-500">
                {jamaGoldWeight !== 0 || jamaSilverWeight !== 0 || cashJama !== 0
                  ? `G:${jamaGoldWeight}g · S:${jamaSilverWeight}g · ₹${cashJama}`
                  : "Tap to record Jama"}
              </div>
            </button>
          </div>
        </div>

        {/* Remaining Baki Summary */}
        <div className="bg-slate-900 text-white rounded-2xl p-5 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="text-xs font-black uppercase tracking-wider text-amber-400">Remaining Baki (3 Independent Balances)</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
              <div className="bg-white/10 rounded-xl p-3 flex sm:block items-center justify-between">
                <div className="text-[11px] sm:text-[10px] text-slate-300">Gold Baki</div>
                <div className="text-right sm:text-left">
                  <div className="text-base sm:text-lg font-black font-mono tabular-nums text-amber-300">
                    {summary.bakiGold.toFixed(rates.weightPrecision)} g
                  </div>
                  <div className="text-[10px] text-amber-200/80 font-mono">
                    {formatINR(calculatedItems.reduce((s, i) => (i.metalType === "GOLD" ? s + i.metalAmount : s), 0))}
                  </div>
                </div>
              </div>
              <div className="bg-white/10 rounded-xl p-3 flex sm:block items-center justify-between">
                <div className="text-[11px] sm:text-[10px] text-slate-300">Silver Baki</div>
                <div className="text-right sm:text-left">
                  <div className="text-base sm:text-lg font-black font-mono tabular-nums text-slate-200">
                    {summary.bakiSilver.toFixed(rates.weightPrecision)} g
                  </div>
                  <div className="text-[10px] text-slate-300/80 font-mono">
                    {formatINR(calculatedItems.reduce((s, i) => (i.metalType === "SILVER" ? s + i.metalAmount : s), 0))}
                  </div>
                </div>
              </div>
              <div className="bg-white/10 rounded-xl p-3 flex sm:block items-center justify-between">
                <div className="text-[11px] sm:text-[10px] text-slate-300">Labour / Cash Baki</div>
                <div className="text-base sm:text-lg font-black font-mono tabular-nums text-emerald-300">
                  {formatINR(summary.bakiCash)}
                </div>
              </div>
            </div>
            <div className="bg-white/10 border border-white/15 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs mt-2">
              <span className="text-slate-300 font-bold">Total Amount Baki</span>
              <strong className="text-base font-black text-white">
                {formatINR(
                  Math.max(
                    0,
                    calculatedItems.reduce((s, i) => s + i.itemAmount, 0) -
                      (selectedPaymentMode === "DUE"
                        ? 0
                        : selectedPaymentMode === "SPLIT"
                        ? splitEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0)
                        : Number(inlineReceivedAmount) || 0)
                  )
                )}
              </strong>
            </div>
            {taxSettings.gstEnabled && (() => {
              const gst = calculateJewelleryGst(summary.bakiCash, taxSettings.defaultGstPercent, taxSettings.gstMode);
              return (
                <div className="mt-2 p-2.5 rounded-xl bg-white/10 text-xs space-y-1">
                  <div className="flex justify-between text-slate-300">
                    <span>{taxSettings.gstMode === "IGST" ? `IGST (${gst.igstPercent}%)` : `CGST (${gst.cgstPercent}%) + SGST (${gst.sgstPercent}%)`}</span>
                    <strong className="text-amber-300">+₹{gst.totalGst.toFixed(2)}</strong>
                  </div>
                  <div className="flex justify-between font-black text-white border-t border-white/10 pt-1">
                    <span>Grand Total (with GST)</span>
                    <span className="text-emerald-300">₹{gst.grandTotal.toFixed(2)}</span>
                  </div>
                </div>
              );
            })()}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveEstimate}
            className="mt-4 w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-sm flex items-center justify-center gap-2"
          >
            {saving ? <RefreshCw size={16} className="animate-spin" /> : <Save size={16} />}
            Save Rough Estimate
          </button>
          {/* Compact Payment Mode Trigger */}
          <div className="mt-4 pt-4 border-t border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                Payment Mode
              </span>
              <span className="text-[11px] font-bold text-emerald-400">
                {selectedPaymentMode === "DUE"
                  ? "Due (₹0 Paid)"
                  : selectedPaymentMode === "SPLIT"
                  ? `Split (₹${splitEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0).toLocaleString("en-IN")})`
                  : `${selectedPaymentMode.replace("_", " ")} (₹${(Number(inlineReceivedAmount) || 0).toLocaleString("en-IN")})`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowPaymentSetupModal(true)}
              className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-bold flex items-center justify-between transition"
            >
              <span className="flex items-center gap-2">
                <Wallet size={14} className="text-emerald-400" />
                Select Payment Mode &amp; Amount
              </span>
              <span className="text-[11px] text-emerald-400 font-black">Change</span>
            </button>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={finalizingBill || saving}
              onClick={() => handleCreateAndPrintFinalBill(false)}
              className="col-span-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Save size={15} />
              Save
            </button>
            <button
              type="button"
              disabled={finalizingBill || saving}
              onClick={() => handleCreateAndPrintFinalBill(true)}
              className="col-span-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 disabled:opacity-60 shadow-lg shadow-emerald-950/30"
            >
              {finalizingBill ? <RefreshCw size={16} className="animate-spin" /> : <Bluetooth size={16} />}
              {finalizingBill ? "Saving..." : "Create & Print Final Bill"}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Print & Download Actions */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 print:hidden">
        <div className="text-xs font-black uppercase tracking-wider text-slate-600">
          Print &amp; Download Options
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <select
            value={paperSize}
            onChange={(e) => setPaperSize(e.target.value as any)}
            className="col-span-2 sm:col-span-1 px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
          >
            <option value="58mm">58mm Thermal</option>
            <option value="80mm">80mm Thermal</option>
            <option value="A5">A5 Estimate</option>
            <option value="A4">A4 Page</option>
          </select>
          <button
            type="button"
            onClick={() => {
              generateJewelleryA4Pdf({
                shopName: profile?.businessName || "Jewellery Store",
                shopAddress: profile?.businessAddress,
                shopPhone: profile?.contactPersonPhone,
                estimate: {
                  billNumber: savedEstimate?.billNumber || "JWL/PREVIEW",
                  createdAt: savedEstimate?.createdAt,
                  customerName: customerName || "Walk-in Customer",
                  customerPhone,
                  ...rates,
                  ...summary,
                  oldGoldBalance,
                  oldSilverBalance,
                  oldCashBalance,
                  jamaGoldWeight,
                  jamaSilverWeight,
                  cashJama,
                  totalExchangeValue,
                  netPayableAmount,
                  notes,
                  items: calculatedItems,
                  exchangeItems: calculatedExchangeItems,
                },
              });
              toast.success("A4 PDF downloaded");
            }}
            className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
          >
            <Download size={14} /> Download PDF (A4)
          </button>
          <button
            type="button"
            onClick={async () => {
              const rawPhone = String(customerPhone || savedEstimate?.customerPhone || "").replace(/\D/g, "");
              const billNo = savedEstimate?.billNumber || "JWL/PREVIEW";
              const totalAmt = formatINR(Number(savedEstimate?.netPayableAmount ?? basePayable ?? 0));
              const custName = customerName || savedEstimate?.customerName || "Customer";

              try {
                const cRes = await fetch("/api/whatsapp/connection");
                const cData = cRes.ok ? await cRes.json() : null;
                if (cData?.status === "CONNECTED" && rawPhone.length >= 10) {
                  const mRes = await fetch("/api/whatsapp/messages", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      invoiceId: billNo,
                      recipientNumber: rawPhone,
                      messageType: "INVOICE_PDF",
                    }),
                  });
                  if (mRes.ok) {
                    toast.success("WhatsApp message queued automatically!");
                    return;
                  }
                }
              } catch {
                // Fallback to wa.me chat
              }

              const msg = `Hello ${custName},\n\nYour Jewellery Invoice ${billNo} is ready.\nTotal Amount: ${totalAmt}\n\nThank you for your business!`;
              const waPhone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
              const url = waPhone
                ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
                : `https://wa.me/?text=${encodeURIComponent(msg)}`;
              window.open(url, "_blank", "noopener,noreferrer");
            }}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-green-600 text-white text-xs font-bold hover:bg-green-700"
          >
            <MessageSquare size={14} /> WhatsApp
          </button>
          <button
            type="button"
            onClick={() => {
              setPaperSize("A4");
              setTimeout(() => window.print(), 100);
            }}
            className="hidden sm:flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
          >
            <Printer size={14} /> Print A4
          </button>
          <button
            type="button"
            onClick={() => {
              setPaperSize("80mm");
              setTimeout(() => window.print(), 100);
            }}
            className="hidden sm:flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700"
          >
            <Printer size={14} /> Print 3 Inch
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="hidden sm:flex col-span-2 sm:col-span-1 items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
          >
            <Printer size={14} /> Print Estimate
          </button>
          <button
            type="button"
            onClick={btConnected ? handleBluetoothPrint : handleConnectBluetooth}
            disabled={btConnecting}
            className={`col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white ${
              btConnected ? "bg-blue-600 hover:bg-blue-700" : "bg-sky-600 hover:bg-sky-700"
            }`}
          >
            <Bluetooth size={14} />
            {btConnecting ? "Connecting..." : btConnected ? `Print Estimate BT (${btPrinterName || "Connected"})` : "Connect Bluetooth"}
          </button>
          {btConnected && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await printJewelleryBluetooth({
                    shopName: profile?.businessName || "Jewellery Store",
                    shopAddress: [profile?.businessAddress || profile?.address, profile?.city, profile?.state, profile?.pincode].filter(Boolean).join(", "),
                    shopPhone: profile?.contactPersonPhone || profile?.phone || profile?.phoneNumber || profile?.mobile,
                    paperWidth: "80mm",
                    isFinalBill: Boolean(savedEstimate?.isFinalBill),
                    billNumber: savedEstimate?.billNumber || "JWL/PREVIEW",
                    createdAt: savedEstimate?.createdAt,
                    customerName: customerName || "Walk-in Customer",
                    customerPhone,
                    ...rates,
                    ...summary,
                    items: calculatedItems,
                    oldGoldBalance,
                    oldSilverBalance,
                    oldCashBalance,
                    jamaGoldWeight,
                    jamaSilverWeight,
                    cashJama,
                    paidAmount: savedEstimate?.paidAmount,
                    remainingDue: savedEstimate?.remainingDue,
                    paymentStatus: savedEstimate?.paymentStatus,
                  });
                  toast.success("3-Inch (80mm) printed via Bluetooth!");
                } catch (err: any) {
                  toast.error(err?.message || "3-Inch Bluetooth print failed");
                }
              }}
              className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
            >
              <Bluetooth size={14} /> Print 3 Inch (BT)
            </button>
          )}
          {btConnected && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await printJewelleryBluetooth({
                    shopName: profile?.businessName || "Jewellery Store",
                    shopAddress: [profile?.businessAddress || profile?.address, profile?.city, profile?.state, profile?.pincode].filter(Boolean).join(", "),
                    shopPhone: profile?.contactPersonPhone || profile?.phone || profile?.phoneNumber || profile?.mobile,
                    paperWidth: paperSize === "80mm" ? "80mm" : "58mm",
                    isFinalBill: true,
                    billNumber: savedEstimate?.billNumber || `JWL-INV-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}`,
                    createdAt: savedEstimate?.createdAt,
                    customerName: customerName || "Walk-in Customer",
                    customerPhone,
                    ...rates,
                    ...summary,
                    items: calculatedItems,
                    oldGoldBalance,
                    oldSilverBalance,
                    oldCashBalance,
                    jamaGoldWeight,
                    jamaSilverWeight,
                    cashJama,
                    paidAmount: savedEstimate?.paidAmount ?? summary.bakiCash,
                    remainingDue: savedEstimate?.remainingDue ?? 0,
                    paymentStatus: savedEstimate?.paymentStatus || "PAID",
                  });
                  toast.success("Final Bill printed via Bluetooth!");
                  setShowPrintSuccessModal(true);
                } catch (err: any) {
                  toast.error(err?.message || "Bluetooth print failed");
                }
              }}
              className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              <Bluetooth size={14} /> Print Final Bill (BT)
            </button>
          )}
          {btConnected && (
            <button
              type="button"
              onClick={handleDisconnectBluetooth}
              className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50"
            >
              Disconnect BT
            </button>
          )}
          <a
            href="/dashboard/jewellery/print-settings"
            className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50"
          >
            <Settings size={13} /> Print Settings
          </a>
        </div>
      </div>

      </div>

      {/* Live Print Preview */}
      <div id="jewellery-print-area" className="pt-4 print:pt-0">
        <JewelleryPrintTemplate
          shopName={profile?.businessName || "Jewellery Store"}
          shopAddress={profile?.businessAddress}
          shopPhone={profile?.contactPersonPhone}
          paperSize={paperSize}
          estimate={{
            billNumber: savedEstimate?.billNumber || "JWL/PREVIEW",
            createdAt: savedEstimate?.createdAt,
            customerName: customerName || "Walk-in Customer",
            customerPhone,
            ...rates,
            ...summary,
            oldGoldBalance,
            oldSilverBalance,
            oldCashBalance,
            jamaGoldWeight,
            jamaSilverWeight,
            cashJama,
            notes,
            items: calculatedItems,
            exchangeItems: calculatedExchangeItems,
            totalExchangeValue,
            netPayableAmount,
            paidAmount:
              savedEstimate?.paidAmount ??
              (selectedPaymentMode === "DUE"
                ? 0
                : selectedPaymentMode === "SPLIT"
                ? splitEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0)
                : Number(inlineReceivedAmount) || 0),
            remainingDue:
              savedEstimate?.remainingDue ??
              Math.max(
                0,
                Math.round(
                  ((Number(summary.optionalTotalValuationInRupees > 0 ? summary.optionalTotalValuationInRupees : netPayableAmount) || 0) -
                    (selectedPaymentMode === "DUE"
                      ? 0
                      : selectedPaymentMode === "SPLIT"
                      ? splitEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0)
                      : Number(inlineReceivedAmount) || 0)) *
                    100
                ) / 100
              ),
            paymentStatus:
              savedEstimate?.paymentStatus ??
              (selectedPaymentMode === "DUE"
                ? "UNPAID"
                : (() => {
                    const paid =
                      selectedPaymentMode === "SPLIT"
                        ? splitEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0)
                        : Number(inlineReceivedAmount) || 0;
                    const totalBill = Number(summary.optionalTotalValuationInRupees > 0 ? summary.optionalTotalValuationInRupees : netPayableAmount) || 0;
                    const rem = totalBill - paid;
                    if (rem <= 0.5 && totalBill > 0) return "PAID";
                    if (paid > 0) return "PARTIAL";
                    return "UNPAID";
                  })()),
            payments:
              savedEstimate?.payments ??
              (selectedPaymentMode === "DUE"
                ? []
                : selectedPaymentMode === "SPLIT"
                ? splitEntries
                : (Number(inlineReceivedAmount) || 0) > 0
                ? [{ paymentMode: selectedPaymentMode, amount: Number(inlineReceivedAmount) || 0 }]
                : []),
          }}
        />
      </div>

      {/* Payment Mode & Amount Pop-up */}
      {showPaymentSetupModal && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[10001] bg-black/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPaymentSetupModal(false);
          }}
        >
          <div className="bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-2xl w-full sm:max-w-md max-h-[90dvh] sm:max-h-[88vh] flex flex-col shadow-2xl overflow-hidden animate-in slide-in-from-bottom sm:zoom-in-95 duration-200">
            <div className="pt-2.5 pb-1 sm:hidden shrink-0">
              <div className="w-10 h-1 bg-slate-700 rounded-full mx-auto" />
            </div>
            <div className="flex items-center justify-between px-5 pt-3 sm:pt-4 pb-3 border-b border-slate-800 shrink-0">
              <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                <Wallet size={16} className="text-emerald-400" />
                Payment Mode &amp; Amount
              </h3>
              <button
                type="button"
                onClick={() => setShowPaymentSetupModal(false)}
                className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-800"
              >
                ✕
              </button>
            </div>
            <div className="px-5 pb-4 flex-1 min-h-0 overflow-y-auto">
              <JewelleryInlinePayment
                payableAmount={Number(
                  savedEstimate?.netPayableAmount ||
                    (summary.optionalTotalValuationInRupees > 0 ? summary.optionalTotalValuationInRupees : summary.bakiCash) ||
                    0
                )}
                selectedMode={selectedPaymentMode}
                onSelectMode={setSelectedPaymentMode}
                receivedAmount={inlineReceivedAmount}
                onChangeReceivedAmount={setInlineReceivedAmount}
                splitEntries={splitEntries}
                onChangeSplitEntries={setSplitEntries}
              />
            </div>
            <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-900 flex items-center justify-end gap-2 shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => setShowPaymentSetupModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setShowPaymentSetupModal(false)}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black"
              >
                Save
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      <JewelleryBillSuccessModal
        data={billSuccessData}
        retryingPrint={retryingPrint}
        onCreateNewBill={handleResetForNewBill}
        onEditBill={() => setBillSuccessData(null)}
        onViewInvoice={() => {
          setBillSuccessData(null);
          if (typeof window !== "undefined") {
            window.print();
          }
        }}
        onRetryPrint={async () => {
          if (!billSuccessData?.estimate || retryingPrint) return;
          setRetryingPrint(true);
          const res = await attemptFinalBillPrint(billSuccessData.estimate);
          setBillSuccessData((prev) =>
            prev
              ? {
                  ...prev,
                  printStatus: res.status,
                  printError: res.error,
                }
              : null
          );
          setRetryingPrint(false);
        }}
      />

      {/* Final Bill Print Success Modal */}
      {showPrintSuccessModal && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm p-6 text-center space-y-4 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto animate-bounce">
              <CheckCircle2 size={36} />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900">Final Bill Printed!</h3>
              <p className="text-xs text-slate-500 mt-1">
                Receipt sent to Bluetooth printer ({btPrinterName || "Connected"}).
              </p>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={async () => {
                  await handleBluetoothPrint();
                }}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Printer size={14} /> Re-Print
              </button>
              <button
                type="button"
                onClick={() => setShowPrintSuccessModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
              >
                Done
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Edit Rates Modal */}
      {showRatesModal && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-[1px] flex items-end sm:items-start sm:pt-[10vh] justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRatesModal(false);
          }}
        >
          <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full sm:max-w-[500px] max-h-[88dvh] sm:max-h-[80vh] flex flex-col shadow-2xl animate-in slide-in-from-bottom sm:fade-in sm:zoom-in-95 duration-200 overflow-hidden">
            {/* Mobile drag handle */}
            <div className="pt-2.5 pb-1 sm:hidden shrink-0">
              <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto" />
            </div>

            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-5 pt-3 sm:pt-5 pb-3 border-b border-slate-100 shrink-0">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">Edit Gold &amp; Silver Rates</h3>
                <p className="text-xs text-slate-500 mt-0.5">Update current jewellery market rates</p>
              </div>
              <button
                type="button"
                onClick={() => setShowRatesModal(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4 overflow-y-auto">
              {/* Gold Rate Section */}
              <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-3.5 space-y-2.5">
                <div className="text-[11px] font-black uppercase tracking-wider text-amber-800">Gold Rate</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Gold Rate (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={rates.goldRate}
                      onChange={(e) => setRates({ ...rates, goldRate: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-full h-11 px-3 rounded-xl border border-amber-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Rate Unit</label>
                    <select
                      value={rates.goldRateUnit}
                      onChange={(e) => setRates({ ...rates, goldRateUnit: e.target.value as any })}
                      className="w-full h-11 px-3 rounded-xl border border-amber-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                    >
                      <option value="PER_10G">Per 10 Gram</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Silver Rate Section */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
                <div className="text-[11px] font-black uppercase tracking-wider text-slate-700">Silver Rate</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Silver Rate (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={rates.silverRate}
                      onChange={(e) => setRates({ ...rates, silverRate: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Rate Unit</label>
                    <select
                      value={rates.silverRateUnit}
                      onChange={(e) => setRates({ ...rates, silverRateUnit: e.target.value as any })}
                      className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                    >
                      <option value="PER_KG">Per 1 KG</option>
                      <option value="PER_10G">Per 10 Gram</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-4 border-t border-slate-100 bg-white flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowRatesModal(false)}
                className="flex-1 sm:flex-none h-11 sm:h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await handleSaveRates();
                  setShowRatesModal(false);
                }}
                className="flex-1 sm:flex-none h-11 sm:h-10 px-5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition-colors shadow-sm"
              >
                Save Rates
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Mobile Full-Screen Item Editor (Portal) */}
      {mobileEditIdx !== null && items[mobileEditIdx] && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[9999] bg-white flex flex-col h-[100dvh]">
          <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between bg-white shrink-0">
            <div>
              <h3 className="text-base font-black text-slate-900">Edit Item #{mobileEditIdx + 1}</h3>
              <p className="text-[11px] text-slate-500">Enter weight, purity &amp; labour details</p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (isNewMobileItem && mobileEditIdx !== null) {
                  setItems((prev) => prev.filter((_, i) => i !== mobileEditIdx));
                }
                setIsNewMobileItem(false);
                setMobileEditIdx(null);
              }}
              className="p-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
            >
              ✕
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            <div className="space-y-3">
              <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">Basic Details</div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Item Name</label>
                <input
                  type="text"
                  value={items[mobileEditIdx].itemName}
                  onChange={(e) => updateItem(mobileEditIdx, { itemName: e.target.value })}
                  placeholder="Ring / Chain / Payal..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Metal Type</label>
                <select
                  value={items[mobileEditIdx].metalType}
                  onChange={(e) => updateItem(mobileEditIdx, { metalType: e.target.value as MetalType })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold bg-white"
                >
                  <option value="GOLD">Gold</option>
                  <option value="SILVER">Silver</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Metal Rate (₹/{items[mobileEditIdx].metalType === "GOLD" ? (rates.goldRateUnit === "PER_10G" ? "10g" : "g") : (rates.silverRateUnit === "PER_KG" ? "kg" : rates.silverRateUnit === "PER_10G" ? "10g" : "g")})
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={
                    items[mobileEditIdx].customRate !== undefined && items[mobileEditIdx].customRate > 0
                      ? items[mobileEditIdx].customRate
                      : items[mobileEditIdx].metalType === "GOLD"
                      ? rates.goldRate
                      : rates.silverRate
                  }
                  onChange={(e) => updateItem(mobileEditIdx, { customRate: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">Weight &amp; Purity</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Gross Weight (g)</label>
                  <input
                    type="number"
                    step="0.001"
                    value={items[mobileEditIdx].grossWeight}
                    onChange={(e) => updateItem(mobileEditIdx, { grossWeight: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Less Weight (g)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    defaultValue={items[mobileEditIdx].lessWeight}
                    key={`mob-less-${mobileEditIdx}-${items[mobileEditIdx].lessWeight}`}
                    onBlur={(e) => updateItem(mobileEditIdx, { lessWeight: parseLessExpression(e.target.value, rates.weightPrecision) })}
                    placeholder="0 or 1.7*11"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tunch (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={items[mobileEditIdx].tunch}
                    onChange={(e) => updateItem(mobileEditIdx, { tunch: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                  />
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 flex flex-col justify-center">
                  <span className="text-[10px] font-bold text-amber-800 uppercase">Fine Weight</span>
                  <span className="text-base font-black text-amber-900">
                    {(calculatedItems[mobileEditIdx]?.fineWeight || 0).toFixed(3)} g
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">Labour &amp; Charges</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Labour Type</label>
                  <select
                    value={items[mobileEditIdx].labourType}
                    onChange={(e) => {
                      const nextType = e.target.value as LabourType;
                      if (nextType === "PERCENT" && Number(items[mobileEditIdx].labourRate) > 100) {
                        toast.error("Labour percentage cannot exceed 100%.");
                        updateItem(mobileEditIdx, { labourType: nextType, labourRate: 100 });
                      } else {
                        updateItem(mobileEditIdx, { labourType: nextType });
                      }
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold bg-white"
                  >
                    <option value="PER_GRAM">Per Gram (₹/g)</option>
                    <option value="PER_10G">Per 10 Gram (₹/10g)</option>
                    <option value="FIXED">Fixed (₹)</option>
                    <option value="PERCENT">Percent (%)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {items[mobileEditIdx].labourType === "PERCENT"
                      ? "Labour Percentage (%)"
                      : items[mobileEditIdx].labourType === "PER_10G"
                      ? "Labour Rate (₹/10g)"
                      : items[mobileEditIdx].labourType === "FIXED"
                      ? "Fixed Labour (₹)"
                      : "Labour Rate (₹/g)"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={items[mobileEditIdx].labourType === "PERCENT" ? 100 : undefined}
                    step="0.01"
                    value={items[mobileEditIdx].labourRate}
                    onChange={(e) => {
                      let val = Math.max(0, Number(e.target.value) || 0);
                      if (items[mobileEditIdx].labourType === "PERCENT" && val > 100) {
                        toast.error("Labour percentage cannot exceed 100%");
                        val = 100;
                      }
                      updateItem(mobileEditIdx, { labourRate: val });
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Lab. Charge (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={items[mobileEditIdx].labCharge || 0}
                    onChange={(e) => updateItem(mobileEditIdx, { labCharge: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Custom Amt (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={items[mobileEditIdx].customAmount || 0}
                    onChange={(e) => updateItem(mobileEditIdx, { customAmount: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <div className="bg-slate-100 rounded-xl p-3 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Net Weight / Fine Weight</span>
                  <span className="font-bold text-slate-800">
                    {(calculatedItems[mobileEditIdx]?.netWeight || 0).toFixed(3)} g / {(calculatedItems[mobileEditIdx]?.fineWeight || 0).toFixed(3)} g
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Metal Value (@ ₹{(calculatedItems[mobileEditIdx]?.ratePerGram || 0).toFixed(2)}/g)</span>
                  <span className="font-bold text-slate-800">
                    ₹{(calculatedItems[mobileEditIdx]?.metalAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-1.5 border-t border-slate-200">
                  <span className="font-bold text-slate-700">Calculated Labour Amount</span>
                  <span className="text-sm font-black text-slate-900">
                    {formatINR(calculatedItems[mobileEditIdx]?.labourAmount || 0)}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-slate-200">
                  <span className="font-black text-slate-800">Final Item Amount</span>
                  <span className="text-base font-black text-emerald-700">
                    {formatINR(calculatedItems[mobileEditIdx]?.itemAmount || 0)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 bg-white px-4 pt-3 pb-6 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsNewMobileItem(false);
                setMobileEditIdx(null);
              }}
              className="w-full py-3 rounded-xl bg-slate-900 text-white text-sm font-black"
            >
              Done &amp; Save Item
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* Full-Screen Mobile / Centered Desktop Old Gold / Silver Exchange Editor (Portal) */}
      {mobileExchangeEditIdx !== null && Boolean(exchangeItems[mobileExchangeEditIdx]) && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-[1px] flex items-end md:items-center justify-center p-0 md:p-4"
          onClick={() => setMobileExchangeEditIdx(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full md:max-w-xl h-[100dvh] md:h-auto md:max-h-[90vh] md:rounded-2xl flex flex-col shadow-2xl overflow-hidden"
          >
          <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between bg-white shrink-0">
            <div>
              <h3 className="text-base font-black text-slate-900">
                Edit Exchange #{mobileExchangeEditIdx + 1}
              </h3>
              <p className="text-[11px] text-slate-500">Enter old gold / silver weight, tunch &amp; rate</p>
            </div>
            <button
              type="button"
              onClick={() => setMobileExchangeEditIdx(null)}
              className="p-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
            >
              ✕
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            <div className="space-y-3">
              <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">Basic Details</div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  value={exchangeItems[mobileExchangeEditIdx].itemName}
                  onChange={(e) => {
                    const next = [...exchangeItems];
                    next[mobileExchangeEditIdx] = { ...next[mobileExchangeEditIdx], itemName: e.target.value };
                    setExchangeItems(next);
                  }}
                  placeholder="Old Gold Ornament"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Metal Type</label>
                <select
                  value={exchangeItems[mobileExchangeEditIdx].metalType}
                  onChange={(e) => {
                    const metal = e.target.value as MetalType;
                    const next = [...exchangeItems];
                    next[mobileExchangeEditIdx] = {
                      ...next[mobileExchangeEditIdx],
                      metalType: metal,
                      rate: metal === "GOLD" ? rates.goldRate : rates.silverRate,
                      rateUnit: (metal === "GOLD" ? rates.goldRateUnit : rates.silverRateUnit) as ExchangeRateUnit,
                    };
                    setExchangeItems(next);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold bg-white"
                >
                  <option value="GOLD">Gold</option>
                  <option value="SILVER">Silver</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Metal Rate (₹/{items[mobileEditIdx].metalType === "GOLD" ? (rates.goldRateUnit === "PER_10G" ? "10g" : "g") : (rates.silverRateUnit === "PER_KG" ? "kg" : rates.silverRateUnit === "PER_10G" ? "10g" : "g")})
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={
                    items[mobileEditIdx].customRate !== undefined && items[mobileEditIdx].customRate > 0
                      ? items[mobileEditIdx].customRate
                      : items[mobileEditIdx].metalType === "GOLD"
                      ? rates.goldRate
                      : rates.silverRate
                  }
                  onChange={(e) => updateItem(mobileEditIdx, { customRate: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">Weight &amp; Purity</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Gross Weight (g)</label>
                  <input
                    type="number"
                    step="0.001"
                    value={exchangeItems[mobileExchangeEditIdx].grossWeight}
                    onChange={(e) => {
                      const next = [...exchangeItems];
                      next[mobileExchangeEditIdx] = { ...next[mobileExchangeEditIdx], grossWeight: Number(e.target.value) };
                      setExchangeItems(next);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Less Weight (g)</label>
                  <input
                    type="number"
                    step="0.001"
                    value={exchangeItems[mobileExchangeEditIdx].lessWeight}
                    onChange={(e) => {
                      const next = [...exchangeItems];
                      next[mobileExchangeEditIdx] = { ...next[mobileExchangeEditIdx], lessWeight: Number(e.target.value) };
                      setExchangeItems(next);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tunch (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={exchangeItems[mobileExchangeEditIdx].tunch}
                    onChange={(e) => {
                      const next = [...exchangeItems];
                      next[mobileExchangeEditIdx] = { ...next[mobileExchangeEditIdx], tunch: Number(e.target.value) };
                      setExchangeItems(next);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                  />
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 flex flex-col justify-center">
                  <span className="text-[10px] font-bold text-amber-800 uppercase">Fine Weight</span>
                  <span className="text-base font-black text-amber-900">
                    {(calculatedExchangeItems[mobileExchangeEditIdx]?.fineWeight || 0).toFixed(3)} g
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">Exchange Rate</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Rate (₹)</label>
                  <input
                    type="number"
                    value={exchangeItems[mobileExchangeEditIdx].rate}
                    onChange={(e) => {
                      const next = [...exchangeItems];
                      next[mobileExchangeEditIdx] = { ...next[mobileExchangeEditIdx], rate: Number(e.target.value) };
                      setExchangeItems(next);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Rate Unit</label>
                  <select
                    value={exchangeItems[mobileExchangeEditIdx].rateUnit}
                    onChange={(e) => {
                      const next = [...exchangeItems];
                      next[mobileExchangeEditIdx] = { ...next[mobileExchangeEditIdx], rateUnit: e.target.value as ExchangeRateUnit };
                      setExchangeItems(next);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold bg-white"
                  >
                    <option value="PER_GRAM">Per Gram (/g)</option>
                    <option value="PER_10G">Per 10 Gram (/10g)</option>
                    <option value="PER_KG">Per 1 KG (/kg)</option>
                  </select>
                </div>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex justify-between items-center">
                <span className="text-xs font-bold text-emerald-800">Calculated Exchange Credit</span>
                <span className="text-base font-black text-emerald-700">
                  ₹{(calculatedExchangeItems[mobileExchangeEditIdx]?.exchangeValue || 0).toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 bg-white px-4 pt-3 pb-6 shrink-0">
            <button
              type="button"
              onClick={() => setMobileExchangeEditIdx(null)}
              className="w-full py-3 rounded-xl bg-amber-600 text-white text-sm font-black hover:bg-amber-700"
            >
              Done &amp; Save Exchange
            </button>
          </div>
          </div>
        </div>,
        document.body
      )}

      {/* Old Balance Popup (Mobile Bottom Sheet / Desktop Centered Modal) */}
      {showOldBalanceModal && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-[1px] flex items-end md:items-center justify-center p-0 md:p-4"
          onClick={() => setShowOldBalanceModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full md:max-w-lg rounded-t-3xl md:rounded-2xl p-5 pb-7 md:pb-5 space-y-4 shadow-2xl"
          >
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto md:hidden" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">Old Customer Balance</h3>
              <button type="button" onClick={() => setShowOldBalanceModal(false)} className="p-1.5 rounded-lg bg-slate-100 text-xs font-bold">✕</button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Old Gold (g)</label>
                <input type="number" step="0.001" value={oldGoldBalance} onChange={(e) => setOldGoldBalance(Number(e.target.value))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Old Silver (g)</label>
                <input type="number" step="0.001" value={oldSilverBalance} onChange={(e) => setOldSilverBalance(Number(e.target.value))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Old Cash (₹)</label>
                <input type="number" step="0.01" value={oldCashBalance} onChange={(e) => setOldCashBalance(Number(e.target.value))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button type="button" onClick={() => setShowOldBalanceModal(false)} className="py-2.5 rounded-xl border border-slate-200 text-xs font-bold">Cancel</button>
              <button type="button" onClick={() => setShowOldBalanceModal(false)} className="py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black">Save Old Balance</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Jama Details Popup (Mobile Bottom Sheet / Desktop Centered Modal) */}
      {showJamaModal && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-[1px] flex items-end md:items-center justify-center p-0 md:p-4"
          onClick={() => setShowJamaModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full md:max-w-lg rounded-t-3xl md:rounded-2xl p-5 pb-7 md:pb-5 space-y-4 shadow-2xl"
          >
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto md:hidden" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-emerald-800">Jama Details</h3>
              <button type="button" onClick={() => setShowJamaModal(false)} className="p-1.5 rounded-lg bg-slate-100 text-xs font-bold">✕</button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Jama Gold (g)</label>
                <input type="number" step="0.001" value={jamaGoldWeight} onChange={(e) => setJamaGoldWeight(Number(e.target.value))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Jama Silver (g)</label>
                <input type="number" step="0.001" value={jamaSilverWeight} onChange={(e) => setJamaSilverWeight(Number(e.target.value))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Cash Jama (₹)</label>
                <input type="number" step="0.01" value={cashJama} onChange={(e) => setCashJama(Number(e.target.value))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button type="button" onClick={() => setShowJamaModal(false)} className="py-2.5 rounded-xl border border-slate-200 text-xs font-bold">Cancel</button>
              <button type="button" onClick={() => setShowJamaModal(false)} className="py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-black">Save Jama Details</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Select / Add Customer Bottom Sheet (Rendered via Portal to document.body) */}
      {showCustomerModal && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-[1px] flex items-end md:items-center justify-center p-0 md:p-4"
          onClick={() => setShowCustomerModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full md:max-w-2xl max-h-[90dvh] md:max-h-[85vh] rounded-t-3xl md:rounded-2xl flex flex-col shadow-2xl overflow-hidden"
          >
            {/* Sticky Header */}
            <div className="px-5 pt-3 pb-3 border-b border-slate-200 bg-white shrink-0">
              <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-3 md:hidden" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-black text-slate-900">Select Customer</h3>
                  <p className="text-xs text-slate-500">Search an existing customer or add a new one.</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowCustSettings((v) => !v)}
                    title="Customize Customer Form Fields"
                    className={`p-2 rounded-xl text-xs font-bold ${showCustSettings ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-600 hover:text-slate-900"}`}
                  >
                    <Settings size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCustomerModal(false)}
                    className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:text-slate-900 text-xs font-bold"
                  >
                    ✕
                  </button>
                </div>
              </div>
              {showCustSettings && (
                <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="text-[11px] font-black uppercase text-slate-700">Customer Form Field Settings</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px]">
                    {(
                      [
                        ["showCustomerType", "Customer Type"],
                        ["showGstin", "GSTIN + Verify"],
                        ["showBusinessName", "Business Name"],
                        ["showAddress", "Billing Address"],
                        ["showState", "State"],
                        ["showPinCode", "PIN Code"],
                        ["showEmail", "Email"],
                        ["showPan", "PAN Number"],
                        ["showNotes", "Notes"],
                      ] as [keyof JewelleryCustomerFormSettings, string][]
                    ).map(([key, label]) => (
                      <label key={key} className="flex items-center gap-1.5 cursor-pointer font-bold text-slate-700">
                        <input
                          type="checkbox"
                          checked={custFormSettings[key]}
                          onChange={(e) => {
                            const next = { ...custFormSettings, [key]: e.target.checked };
                            setCustFormSettings(next);
                            saveCustomerFormSettings(next);
                          }}
                          className="accent-indigo-600"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Scrollable Body: Section 1 (Search) + Section 2 (Add New) */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* SECTION 1: SEARCH EXISTING CUSTOMER */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-black uppercase tracking-wider text-slate-600">
                  Search Existing Customer
                </div>
                <input
                  type="text"
                  value={partySearch}
                  onChange={(e) => setPartySearch(e.target.value)}
                  placeholder="Search by customer name or mobile number..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {parties
                    .filter((p) => `${p.name} ${p.phone || ""}`.toLowerCase().includes(partySearch.toLowerCase()))
                    .slice(0, 25)
                    .map((p) => {
                      const isSelected = partyId === p.id;
                      const cBaki = Number(p.totalDue ?? 0);
                      const gBaki = cBaki > 0.5 ? Number(p.goldBaki ?? p.goldBalance ?? 0) : 0;
                      const sBaki = cBaki > 0.5 ? Number(p.silverBaki ?? p.silverBalance ?? 0) : 0;
                      const hasPending = Math.abs(gBaki) > 0.0005 || Math.abs(sBaki) > 0.0005 || Math.abs(cBaki) > 0.5;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            handleSelectParty(p.id);
                            setShowCustomerModal(false);
                          }}
                          className={`w-full flex flex-col gap-1.5 px-4 py-3 rounded-2xl border text-left transition ${
                            isSelected
                              ? "border-slate-900 bg-slate-50"
                              : "border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="text-sm font-black text-slate-900">{p.name}</div>
                              <div className="text-xs text-slate-500">{p.phone || "No mobile"}</div>
                            </div>
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                              {isSelected ? "Selected" : "Saved Customer"}
                            </span>
                          </div>
                          {hasPending ? (
                            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100 text-[11px] font-bold">
                              {Math.abs(gBaki) > 0.0005 && (
                                <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                                  Gold Baki: {gBaki.toFixed(3)} g
                                </span>
                              )}
                              {Math.abs(sBaki) > 0.0005 && (
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                                  Silver Baki: {sBaki.toFixed(3)} g
                                </span>
                              )}
                              {Math.abs(cBaki) > 0.5 && (
                                <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                                  Cash Baki: ₹{cBaki.toLocaleString("en-IN")}
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="text-[11px] font-semibold text-emerald-600 pt-0.5">
                              No Pending Balance
                            </div>
                          )}
                        </button>
                      );
                    })}
                  {parties.filter((p) => `${p.name} ${p.phone || ""}`.toLowerCase().includes(partySearch.toLowerCase())).length === 0 && (
                    <div className="py-4 text-center space-y-1">
                      <div className="text-xs font-bold text-slate-700">No existing customer found.</div>
                      <div className="text-[11px] text-slate-500">You can add this customer below.</div>
                    </div>
                  )}
                </div>
              </div>

              <hr className="border-slate-200" />

              {/* SECTION 2: ADD NEW CUSTOMER */}
              <form
                id="jewellery-add-customer-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const name = newCustName.trim();
                  const phone = newCustPhone.trim();
                  if (!name) return toast.error("Customer name is required");
                  const dup = parties.find(
                    (p) =>
                      (phone && p.phone === phone) ||
                      p.name.toLowerCase() === name.toLowerCase()
                  );
                  if (dup) {
                    toast.error(`Customer already exists: ${dup.name}`);
                    return;
                  }
                  setCreatingCust(true);
                  try {
                    const res = await fetch("/api/jewellery/parties", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ name, phone }),
                    });
                    const data = await res.json();
                    if (res.ok && data.party) {
                      setParties((prev) => [data.party, ...prev]);
                      handleSelectParty(data.party.id);
                      setShowCustomerModal(false);
                      setNewCustName("");
                      setNewCustPhone("");
                      toast.success(`Added ${data.party.name}`);
                    } else {
                      toast.error(data.error || "Failed to add customer");
                    }
                  } catch {
                    toast.error("Network error");
                  } finally {
                    setCreatingCust(false);
                  }
                }}
                className="space-y-3"
              >
                <div className="text-[11px] font-black uppercase tracking-wider text-slate-600">
                  Add New Customer
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Customer Name *</label>
                  <input
                    type="text"
                    value={newCustName}
                    onChange={(e) => setNewCustName(e.target.value)}
                    placeholder="Enter customer name"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Mobile Number</label>
                  <input
                    type="text"
                    value={newCustPhone}
                    onChange={(e) => setNewCustPhone(e.target.value)}
                    placeholder="Enter mobile number"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                  />
                </div>
                {custFormSettings.showCustomerType && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Customer Type</label>
                    <select
                      value={newCustType}
                      onChange={(e) => setNewCustType(e.target.value as any)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold"
                    >
                      <option value="INDIVIDUAL">Individual (Unregistered)</option>
                      <option value="BUSINESS">Business (GST Registered)</option>
                    </select>
                  </div>
                )}
                {custFormSettings.showGstin && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">GSTIN (Optional)</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={15}
                        value={newCustGstin}
                        onChange={(e) => {
                          setNewCustGstin(e.target.value.toUpperCase());
                          setGstVerifyStatus(null);
                        }}
                        placeholder="15-digit GSTIN (e.g. 09AAACH7409R1ZZ)"
                        className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono uppercase"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const parsed = parseGstinDetails(newCustGstin);
                          if (!parsed.valid) {
                            setGstVerifyStatus(parsed.error);
                            return;
                          }
                          if (parsed.state) setNewCustState(`${parsed.state} (${parsed.stateCode})`);
                          if (parsed.pan) setNewCustPan(parsed.pan);
                          setNewCustType("BUSINESS");
                          setGstVerifyStatus(`Verified format • State: ${parsed.state || parsed.stateCode} • PAN: ${parsed.pan}`);
                        }}
                        className="px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 shrink-0"
                      >
                        Verify GSTIN
                      </button>
                    </div>
                    {gstVerifyStatus && (
                      <div className={`text-[11px] font-bold mt-1 ${gstVerifyStatus.startsWith("Invalid") ? "text-rose-600" : "text-emerald-700"}`}>
                        {gstVerifyStatus}
                      </div>
                    )}
                  </div>
                )}
                {custFormSettings.showBusinessName && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Business / Trade Name (Optional)</label>
                    <input
                      type="text"
                      value={newCustBizName}
                      onChange={(e) => setNewCustBizName(e.target.value)}
                      placeholder="Enter legal / trade name"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                )}
                {custFormSettings.showAddress && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Billing Address (Optional)</label>
                    <input
                      type="text"
                      value={newCustAddress}
                      onChange={(e) => setNewCustAddress(e.target.value)}
                      placeholder="Street, Area, City"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                )}
                {(custFormSettings.showState || custFormSettings.showPinCode) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {custFormSettings.showPinCode && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">PIN Code (Optional)</label>
                        <input
                          type="text"
                          maxLength={6}
                          value={newCustPin}
                          onChange={(e) => {
                            const pin = e.target.value.replace(/\D/g, "").slice(0, 6);
                            setNewCustPin(pin);
                            if (pin.length === 6) {
                              fetch(`https://api.postalpincode.in/pincode/${pin}`)
                                .then((r) => r.json())
                                .then((res) => {
                                  const list = res?.[0]?.PostOffice || [];
                                  const po = list[0];
                                  if (po) {
                                    if (po.State) setNewCustState(po.State);
                                    const cities = Array.from(
                                      new Set(
                                        list
                                          .flatMap((x: any) => [x.District, x.Name])
                                          .filter(Boolean)
                                      )
                                    ) as string[];
                                    setPinCityOptions(cities);
                                    if (po.District) setNewCustCity(po.District);
                                  }
                                })
                                .catch(() => {});
                            } else {
                              setPinCityOptions([]);
                            }
                          }}
                          placeholder="6-digit PIN"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono"
                        />
                      </div>
                    )}
                    {custFormSettings.showState && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">State (Optional)</label>
                        <select
                          value={newCustState}
                          onChange={(e) => setNewCustState(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold"
                        >
                          <option value="">Select State</option>
                          {Object.entries(INDIAN_STATE_CODES).map(([code, name]) => (
                            <option key={code} value={name}>
                              {name} ({code})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    {custFormSettings.showAddress && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">City / District</label>
                        {pinCityOptions.length > 0 ? (
                          <select
                            value={newCustCity}
                            onChange={(e) => setNewCustCity(e.target.value)}
                            className="w-full max-w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold"
                          >
                            <option value="">Select City / Area</option>
                            {pinCityOptions.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={newCustCity}
                            onChange={(e) => setNewCustCity(e.target.value)}
                            placeholder="City / District"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                          />
                        )}
                      </div>
                    )}
                  </div>
                )}
                {custFormSettings.showEmail && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Email (Optional)</label>
                    <input
                      type="email"
                      value={newCustEmail}
                      onChange={(e) => setNewCustEmail(e.target.value)}
                      placeholder="customer@email.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                )}
                {custFormSettings.showPan && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">PAN Number (Optional)</label>
                    <input
                      type="text"
                      maxLength={10}
                      value={newCustPan}
                      onChange={(e) => setNewCustPan(e.target.value.toUpperCase())}
                      placeholder="10-character PAN"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono uppercase"
                    />
                  </div>
                )}
                {custFormSettings.showNotes && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Notes (Optional)</label>
                    <input
                      type="text"
                      value={newCustNotes}
                      onChange={(e) => setNewCustNotes(e.target.value)}
                      placeholder="Optional customer notes"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>
                )}
              </form>
            </div>

            {/* Sticky Bottom Footer */}
            <div className="border-t border-slate-200 bg-white px-5 pt-3 pb-6 md:pb-4 shrink-0">
              <button
                type="submit"
                form="jewellery-add-customer-form"
                disabled={creatingCust}
                className="w-full py-3 rounded-xl bg-slate-900 text-white text-sm font-black hover:bg-slate-800 disabled:opacity-50"
              >
                {creatingCust ? "Saving..." : "Create & Select Customer"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Past Bills Modal */}
      {showPastBills && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">Past Jewellery Bills &amp; Estimates</h3>
              <button
                type="button"
                onClick={() => setShowPastBills(false)}
                className="px-3 py-1 rounded-lg border border-slate-200 text-xs font-bold"
              >
                Close
              </button>
            </div>
            <input
              type="text"
              value={pastBillsSearch}
              onChange={(e) => setPastBillsSearch(e.target.value)}
              placeholder="Search by bill number, customer name, or phone..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <div className="overflow-y-auto flex-1 space-y-2">
              {pastBillsLoading ? (
                <div className="py-8 text-center text-xs text-slate-500">Loading past bills...</div>
              ) : (
                pastBills
                  .filter((b) =>
                    `${b.billNumber} ${b.customerName} ${b.customerPhone || ""}`
                      .toLowerCase()
                      .includes(pastBillsSearch.toLowerCase())
                  )
                  .map((b) => (
                    <div
                      key={b.id}
                      className="border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {b.billNumber} — {b.customerName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {new Date(b.createdAt).toLocaleString("en-IN")} · {b.customerPhone || "No phone"}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right text-xs">
                          <div className="font-bold text-slate-900">Total: ₹{Number(b.finalAmount || 0).toFixed(2)}</div>
                          {Number(b.totalExchangeValue || 0) > 0 && (
                            <div className="text-emerald-700 font-bold">
                              Exchange: -₹{Number(b.totalExchangeValue).toFixed(2)}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSavedEstimate(b);
                            setCustomerName(b.customerName || "");
                            setCustomerPhone(b.customerPhone || "");
                            setShowPastBills(false);
                            toast.success(`Loaded ${b.billNumber} for preview/print`);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
                        >
                          Load / Print
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
