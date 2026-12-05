"use client";

import { useCurrency } from '@/lib/currency-context';
import { getTaxConfig } from '@/lib/tax-config';
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Clock, Trash2, Play, X, Search, ChevronDown, User, Printer, ArrowLeft,
  Save, PauseCircle, RefreshCw, Eye, ZoomIn, ZoomOut, Plus,
  LayoutGrid, Columns, StickyNote, Layers, Utensils, ShoppingBag, Truck, Star, Zap, Pencil, Settings, Check, Mic, MicOff, Split, Menu,
  AlertOctagon, AlertTriangle, ExternalLink, PackageX, Keyboard, ChevronRight, ShoppingCart, CreditCard, Tag,
  MessageCircle, Banknote, Smartphone, Wallet, Store, Sparkles, Info, PanelLeftClose, Bluetooth, ChevronUp, QrCode, Copy, CheckCircle2
} from "lucide-react";
import KeyboardShortcutsModal from "@/app/dashboard/billing/components/KeyboardShortcutsModal";
import { calculateDiscount } from "@/lib/discount-utils";
import { toast } from "sonner";
import { kravy } from "@/lib/sounds";
import { WhatsAppBillButton } from "@/components/WhatsAppBillButton";
import { useAuthContext } from "@/components/AuthContext";
import PrintTemplates from "@/components/printing/PrintTemplates";
import BillPreview from "@/components/printing/BillPreview";
import { QuickPrinterStatus } from "@/components/printing/QuickPrinterStatus";
import { useTerminalContext } from "@/components/TerminalContext";
import { motion, AnimatePresence, animate, useReducedMotion } from "framer-motion";
import { useMemo } from "react";
import { useConfirm } from "@/components/ConfirmContext";
import ItemModal from "@/components/MenuEditor/ItemModal";
import { useBarcodeScanner } from "@/hooks/useBarcodeScanner";
import { getQRCodeDataUrl, getCachedQRCodeDataUrl } from "@/lib/qrHelper";
import { v4 as uuidv4 } from "uuid";
import { formatCurrency } from "@/lib/currency";
import { Capacitor } from "@capacitor/core";
import { SpeechRecognition as NativeSpeechRecognition } from "@capacitor-community/speech-recognition";
import { getInventorySettings } from "@/lib/inventory-utils";
import { devanagariToHinglish } from "@/lib/transliterate";
import { useOffline } from "@/components/OfflineContext";
import { useSidebar } from "@/components/SidebarContext";
import { CustomChargeConfig, AppliedCustomCharge, calculateChargeAmount } from "@/types/custom-charges";
import { getBusinessMode } from "@/config/business-mode";

const BILL_FX_CSS = `
@keyframes kv-pop{
  0%{opacity:0;transform:scale(0.5)}
  60%{transform:scale(1.15)}
  100%{opacity:1;transform:scale(1)}
}
@keyframes kv-draw-loop{
  0%{stroke-dashoffset:48;opacity:0}
  15%{opacity:1}
  35%{stroke-dashoffset:0;transform:scale(1)}
  45%{transform:scale(1.15)}
  55%{stroke-dashoffset:0;transform:scale(1)}
  85%{stroke-dashoffset:0;opacity:1}
  95%{opacity:0.3}
  100%{stroke-dashoffset:48;opacity:0}
}
@keyframes kv-circle-pulse{
  0%, 100%{
    transform:scale(1);
    box-shadow:0 10px 30px -5px rgba(16,185,129,0.5), 0 0 0 0 rgba(16,185,129,0.4);
  }
  50%{
    transform:scale(1.08);
    box-shadow:0 25px 45px -5px rgba(16,185,129,0.7), 0 0 35px 8px rgba(52,211,153,0.5);
  }
}
@keyframes kv-ring-sonar{
  0%{transform:scale(0.85);opacity:0.85}
  50%{opacity:0.45}
  100%{transform:scale(2.2);opacity:0}
}
@keyframes kv-ring-sonar2{
  0%{transform:scale(0.85);opacity:0.65}
  50%{opacity:0.3}
  100%{transform:scale(2.6);opacity:0}
}
@keyframes kv-fall-infinite{
  0%{
    transform:translate3d(0, -8vh, 0) rotate(0deg);
    opacity:1;
  }
  85%{
    opacity:0.9;
  }
  100%{
    transform:translate3d(35px, 108vh, 0) rotate(720deg);
    opacity:0;
  }
}
.kv-pop-continuous{animation:kv-circle-pulse 2s cubic-bezier(0.4,0,0.2,1) infinite}
.kv-draw-continuous{
  stroke-dasharray:48;
  animation:kv-draw-loop 2s cubic-bezier(0.4,0,0.2,1) infinite;
  transform-origin:center;
}
.kv-ring-continuous{animation:kv-ring-sonar 2s cubic-bezier(0.2,0.8,0.2,1) infinite}
.kv-ring-continuous2{animation:kv-ring-sonar2 2s cubic-bezier(0.2,0.8,0.2,1) 0.65s infinite}
.kv-conf-infinite{
  position:absolute;
  top:-5vh;
  animation:kv-fall-infinite linear infinite;
  will-change:transform, opacity;
}
@keyframes kv-toast-timer{
  from{width:100%}
  to{width:0%}
}
@media (prefers-reduced-motion:reduce){
  .kv-conf-infinite,.kv-ring-continuous,.kv-ring-continuous2,.kv-pop-continuous,.kv-draw-continuous{display:none}
}
`;
const COLORS = ["#6366f1", "#a855f7", "#ec4899", "#f59e0b", "#10b981", "#06b6d4"];

function Confetti() {
  const H = typeof window !== "undefined" ? window.innerHeight + 40 : 900;
  const pieces = useMemo(
    () =>
      Array.from({ length: 42 }, (_, i) => ({
        left: (i * 37 + 7) % 100,
        w: 6 + (i % 4) * 2,
        h: 8 + (i % 3) * 4,
        color: COLORS[i % COLORS.length],
        delay: (i % 8) * 0.06,
        dur: 2 + (i % 5) * 0.35,
        sway: (i % 2 ? 1 : -1) * (20 + (i % 5) * 10),
        rot: 360 + (i % 4) * 180,
        round: i % 3 === 0,
      })),
    []
  );
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[1000000] overflow-hidden">
      {pieces.map((p, i) => (
        <motion.span
          key={i}
          className="absolute top-0 block"
          style={{ left: `${p.left}%`, width: p.w, height: p.round ? p.w : p.h, background: p.color, borderRadius: p.round ? 999 : 2 }}
          initial={{ y: -24, x: 0, opacity: 1, rotate: 0 }}
          animate={{ y: H, x: p.sway, opacity: [1, 1, 0], rotate: p.rot }}
          transition={{ duration: p.dur, delay: p.delay, ease: "easeIn" }}
        />
      ))}
    </div>
  );
}

function CountUp({ value, prefix, still }: { value: number; prefix: string; still: boolean }) {
  const [v, setV] = useState(still ? value : 0);
  useEffect(() => {
    if (still) { setV(value); return; }
    const c = animate(0, value, { duration: 0.9, delay: 0.45, ease: "easeOut", onUpdate: setV });
    return () => c.stop();
  }, [value, still]);
  return <>{prefix}{v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</>;
}

function modeMeta(mode?: string) {
  const m = (mode || "").toLowerCase();
  if (m.includes("split")) return { icon: <Split size={13} />, label: "Split" };
  if (m.includes("upi")) return { icon: <Smartphone size={13} />, label: "UPI" };
  if (m.includes("card")) return { icon: <CreditCard size={13} />, label: "Card" };
  if (m.includes("wallet")) return { icon: <Wallet size={13} />, label: "Wallet" };
  if (m.includes("counter")) return { icon: <Store size={13} />, label: "Counter" };
  return { icon: <Banknote size={13} />, label: mode || "Cash" };
}

const Kbd = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <kbd className={`inline-flex items-center justify-center rounded border px-1 py-0.2 font-mono text-[9px] font-bold sm:text-[10px] sm:px-1.5 sm:py-0.5 leading-none shrink-0 ${className}`}>{children}</kbd>
);

export interface BillSaveSuccessProps {
  isOpen?: boolean;
  title?: string;
  subtitle?: string;
  billId?: string;
  billNumber?: string;
  total?: number;
  amountPaid?: number;
  balanceDue?: number;
  itemsCount?: number;
  customerPhone?: string;
  paymentMode?: string;
  currencySymbol?: string;
  businessName?: string;
  isMobileDevice?: boolean;
  onClose: () => void;
  onReprint?: () => void;
  onReprintKOT?: () => void;
  onPrintTokenTicket?: () => void;
  onNewBill: () => void;
  onShareWhatsApp?: () => void;
  onEditBill?: () => void;
}

function BillSaveSuccess({
  title = "Payment Collected",
  subtitle = "Invoice settled & recorded",
  billId,
  billNumber,
  total,
  amountPaid,
  balanceDue,
  itemsCount,
  customerPhone,
  paymentMode,
  currencySymbol = "₹",
  businessName,
  isMobileDevice = false,
  onClose,
  onReprint,
  onReprintKOT,
  onPrintTokenTicket,
  onNewBill,
  onShareWhatsApp,
  onEditBill,
}: BillSaveSuccessProps) {
  const reduced = !!useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [sending, setSending] = useState(false);
  const [stamp] = useState(() =>
    new Date().toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: true })
  );
  const newBtnRef = useRef<HTMLButtonElement>(null);

  const isDue = typeof balanceDue === "number" && balanceDue > 0.01;
  const isZeroPaid = isDue && (amountPaid === undefined || amountPaid <= 0.01);

  const handleWhatsApp = () => {
    if (onShareWhatsApp) return onShareWhatsApp();
    if (!billId) return toast.error("Bill ID not available for WhatsApp sharing");
    setSending(true);
    try {
      const url = `${window.location.origin}/api/bill-manager/${billId}/pdf`;
      const text = `Hello! Here is your bill from ${businessName || "us"}: ${url}`;
      let phone = "";
      if (customerPhone) {
        const cp = customerPhone.replace(/[^\d+]/g, "");
        phone = cp.startsWith("+") ? cp.slice(1) : cp.length === 10 ? `91${cp}` : cp;
      }
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, "_blank");
      toast.success("Opening WhatsApp...");
    } catch (e: any) {
      toast.error(e?.message || "WhatsApp Send Failed!");
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    setMounted(true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    try { navigator.vibrate?.(30); } catch {}
    const t = setTimeout(() => newBtnRef.current?.focus(), 350);
    return () => { document.body.style.overflow = prev; clearTimeout(t); };
  }, []);

  /* POS shortcuts: N new bill · P reprint · W whatsapp · Esc close */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const k = e.key.toLowerCase();
      if (k === "escape") onClose();
      else if (k === "n") onNewBill();
      else if (k === "p" && onReprint) onReprint();
      else if (k === "k" && onReprintKOT) onReprintKOT();
      else if (k === "t" && onPrintTokenTicket) onPrintTokenTicket();
      else if (k === "w") handleWhatsApp();
      else if (k === "e" && onEditBill) onEditBill();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!mounted || typeof document === "undefined") return null;
  const pm = modeMeta(paymentMode);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[999999] flex items-end justify-center sm:items-center sm:p-4">
      <motion.div className="absolute inset-0 bg-slate-950/65 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose} />
      {!reduced && <Confetti />}

      <motion.div
        className="relative z-10 max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 text-slate-900 shadow-2xl dark:bg-slate-900 dark:text-white sm:max-w-md sm:rounded-[28px] sm:p-6"
        initial={reduced ? false : { opacity: 0, y: 60, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", damping: 26, stiffness: 300 }}
      >
        <div className="mx-auto mb-2 h-1.5 w-11 rounded-full bg-slate-300 dark:bg-slate-700 sm:hidden" />
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 z-10 rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200">
          <X size={18} />
        </button>

        {/* Header with animated tick / warning icon */}
        <div className={`-mx-5 -mt-1 px-5 pb-1 pt-6 text-center sm:-mx-6 sm:px-6 ${
          isZeroPaid
            ? "bg-[radial-gradient(120%_90%_at_50%_0%,rgba(239,68,68,0.18),transparent_70%)]"
            : isDue
            ? "bg-[radial-gradient(120%_90%_at_50%_0%,rgba(245,158,11,0.18),transparent_70%)]"
            : "bg-[radial-gradient(120%_90%_at_50%_0%,rgba(16,185,129,0.18),transparent_70%)]"
        }`}>
          <div className="relative mx-auto h-24 w-24">
            {!reduced && [0, 1].map((i) => (
              <motion.span
                key={i}
                className={`absolute inset-0 rounded-full border-2 ${
                  isZeroPaid
                    ? "border-rose-400/70"
                    : isDue
                    ? "border-amber-400/70"
                    : "border-emerald-400/70"
                }`}
                initial={{ scale: 0.9, opacity: 0.8 }}
                animate={{ scale: [0.9, 1.4, 2.1], opacity: [0.8, 0.4, 0] }}
                transition={{
                  duration: 2,
                  delay: i * 0.7,
                  ease: "easeOut",
                  repeat: Infinity,
                }}
              />
            ))}
            <motion.div
              className={`absolute inset-0 rounded-full shadow-xl ${
                isZeroPaid
                  ? "bg-gradient-to-br from-rose-400 to-rose-600 shadow-rose-500/40"
                  : isDue
                  ? "bg-gradient-to-br from-amber-400 to-amber-600 shadow-amber-500/40"
                  : "bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-emerald-500/40"
              }`}
              initial={{ scale: 0.85 }}
              animate={{ scale: [1, 1.07, 1] }}
              transition={{
                duration: 2.2,
                ease: "easeInOut",
                repeat: Infinity,
              }}
            />
            <svg viewBox="0 0 52 52" className="absolute inset-0 h-full w-full p-7">
              <motion.path
                d="M14 27 L23 36 L39 17"
                fill="none"
                stroke="#fff"
                strokeWidth={5}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{
                  pathLength: [0, 1, 1, 1, 0],
                  opacity: [0, 1, 1, 1, 0],
                  scale: [0.95, 1, 1.08, 1, 0.95],
                }}
                transition={{
                  duration: 2.4,
                  times: [0, 0.25, 0.6, 0.85, 1],
                  ease: "easeInOut",
                  repeat: Infinity,
                }}
              />
            </svg>
          </div>
          <motion.h2 
            className={`mt-4 text-xl font-black tracking-tight sm:text-2xl bg-clip-text text-transparent flex items-center justify-center gap-1.5 ${
              isZeroPaid
                ? "bg-gradient-to-r from-rose-600 via-red-600 to-orange-600 dark:from-rose-400 dark:via-red-300 dark:to-orange-300"
                : isDue
                ? "bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 dark:from-amber-400 dark:via-orange-300 dark:to-amber-300"
                : "bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 dark:from-emerald-400 dark:via-teal-300 dark:to-indigo-300"
            }`} 
            initial={{ opacity: 0, y: 8 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.5 }}
          >
            <span>{title}</span>
          </motion.h2>
          <motion.p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}>{subtitle}</motion.p>
        </div>

        {/* Ticket-style summary */}
        {(billNumber || total !== undefined) && (
          <motion.div
            className="relative my-5 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55 }}
          >
            <div className="space-y-2.5 p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Invoice</span>
                <span className="font-mono text-[13px] font-bold">{billNumber || "—"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Date</span>
                <span className="text-[13px] font-semibold">{stamp}</span>
              </div>
              {itemsCount !== undefined && (
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Items</span>
                  <span className="text-[13px] font-semibold">{itemsCount}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {isDue ? "Payment Status" : "Paid via"}
                </span>
                {isZeroPaid ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                    ⚠️ Due / Credit (Unpaid)
                  </span>
                ) : isDue ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                    Partial • {pm.label}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    {pm.icon}{pm.label}
                  </span>
                )}
              </div>

              {/* Show Paid Amount & Due Amount rows if balance exists */}
              {isDue && (
                <>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Amount Paid</span>
                    <span className="text-[13px] font-bold text-emerald-600 dark:text-emerald-400">
                      {currencySymbol}{(amountPaid ?? 0).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-amber-500/10 px-2.5 py-1.5 dark:bg-amber-500/15">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">Balance Due</span>
                    <span className="text-[14px] font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                      {currencySymbol}{(balanceDue ?? 0).toFixed(2)}
                    </span>
                  </div>
                </>
              )}
            </div>
            <div className="relative h-0">
              <span className="absolute left-3.5 right-3.5 top-0 border-t-2 border-dashed border-slate-200 dark:border-slate-600" />
              <span className="absolute -left-2 -top-2 h-4 w-4 rounded-full border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900" />
              <span className="absolute -right-2 -top-2 h-4 w-4 rounded-full border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900" />
            </div>
            {total !== undefined && (
              <div className="flex items-end justify-between p-4 pt-5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Amount</span>
                <span className={`text-3xl font-black tabular-nums ${
                  isZeroPaid
                    ? "text-rose-600 dark:text-rose-400"
                    : isDue
                    ? "text-slate-800 dark:text-slate-100"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}>
                  <CountUp value={Number(total)} prefix={currencySymbol} still={reduced} />
                </span>
              </div>
            )}
          </motion.div>
        )}

        {/* Actions */}
        <motion.div className="space-y-2.5" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}>
          {/* Row 1: All 4 Actions in 1 row (Bill [P], KOT [K], Token [T], Edit [E]) */}
          <div className={`grid gap-1.5 sm:gap-2 ${onPrintTokenTicket && onEditBill ? 'grid-cols-4' : onPrintTokenTicket || onEditBill ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <button
              type="button"
              onClick={onReprint}
              className="flex min-h-[44px] sm:min-h-[46px] items-center justify-center gap-1 rounded-2xl border border-slate-200 bg-white px-1 sm:px-2 text-[11px] sm:text-xs md:text-[13px] font-extrabold text-slate-800 transition hover:bg-slate-50 active:scale-[0.985] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 cursor-pointer shadow-sm min-w-0"
              title="Reprint Bill (P)"
            >
              <Printer size={13} className="text-indigo-600 dark:text-indigo-400 shrink-0 sm:w-3.5 sm:h-3.5" />
              <span className="truncate">Bill</span>
              <Kbd className="border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300">P</Kbd>
            </button>

            <button
              type="button"
              onClick={onReprintKOT || onReprint}
              className="flex min-h-[44px] sm:min-h-[46px] items-center justify-center gap-1 rounded-2xl border border-emerald-200 bg-emerald-50/60 px-1 sm:px-2 text-[11px] sm:text-xs md:text-[13px] font-extrabold text-emerald-800 transition hover:bg-emerald-100/70 active:scale-[0.985] dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/40 cursor-pointer shadow-sm min-w-0"
              title="Print KOT (K)"
            >
              <Utensils size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0 sm:w-3 sm:h-3" />
              <span className="truncate">KOT</span>
              <Kbd className="border-emerald-300/70 bg-emerald-100/80 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">K</Kbd>
            </button>

            {onPrintTokenTicket ? (
              <button
                type="button"
                onClick={onPrintTokenTicket}
                className="flex min-h-[44px] sm:min-h-[46px] items-center justify-center gap-1 rounded-2xl border border-amber-300 bg-amber-500/10 px-1 sm:px-2 text-[11px] sm:text-xs md:text-[13px] font-extrabold text-amber-700 hover:bg-amber-500/20 active:scale-[0.985] dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25 cursor-pointer transition-colors shadow-sm min-w-0"
                title="Print Token Ticket (T)"
              >
                <Tag size={12} className="text-amber-600 dark:text-amber-400 shrink-0 sm:w-3 sm:h-3" />
                <span className="whitespace-nowrap">Token</span>
                <Kbd className="border-amber-300/60 bg-amber-100/60 text-amber-800 dark:border-amber-700 dark:bg-amber-900/50 dark:text-amber-300">T</Kbd>
              </button>
            ) : null}

            {onEditBill ? (
              <button
                type="button"
                onClick={onEditBill}
                className="flex min-h-[44px] sm:min-h-[46px] items-center justify-center gap-1 rounded-2xl border border-amber-200 bg-amber-50/70 px-1 sm:px-2 text-[11px] sm:text-xs md:text-[13px] font-extrabold text-amber-900 transition hover:bg-amber-100 active:scale-[0.985] dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-900/40 cursor-pointer shadow-sm min-w-0"
                title="Edit Bill (E)"
              >
                <Pencil size={12} strokeWidth={2.5} className="text-amber-600 dark:text-amber-400 shrink-0 sm:w-3 sm:h-3" />
                <span className="truncate">Edit</span>
                <Kbd className="border-amber-300 bg-amber-100 text-amber-700 dark:border-amber-800 dark:bg-amber-900/60 dark:text-amber-300">E</Kbd>
              </button>
            ) : null}
          </div>

          {/* Row 2: Create New Bill + WhatsApp Icon Button */}
          <div className="flex items-center gap-2">
            <button
              ref={newBtnRef}
              type="button"
              onClick={onNewBill}
              className="flex-1 min-h-[50px] flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 text-sm font-extrabold text-white shadow-lg transition hover:bg-slate-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/40 active:scale-[0.985] dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 cursor-pointer"
            >
              <Plus size={17} strokeWidth={3} />
              <span>Create New Bill</span>
              <Kbd className="border-white/25 bg-white/10 dark:border-slate-300 dark:bg-slate-900/5">N</Kbd>
            </button>

            <button
              type="button"
              onClick={handleWhatsApp}
              disabled={sending}
              title="Share on WhatsApp (W)"
              className="h-[50px] w-[50px] shrink-0 flex items-center justify-center rounded-2xl bg-[#25D366] text-white shadow-md shadow-emerald-500/20 transition hover:bg-[#20ba5a] active:scale-[0.95] disabled:opacity-60 cursor-pointer"
            >
              <MessageCircle size={22} className="shrink-0" />
            </button>
          </div>
        </motion.div>
      </motion.div>
    </div>,
    document.body
  );
}

/* ================= TYPES ================= */

type MenuItem = {
  id: string;
  name: string;
  price: number;
  unit?: string | null;
  imageUrl?: string | null;
  description?: string | null;
  category?: {
    id: string;
    name: string;
  } | null;
  gst?: number;
  hsnCode?: string;
  shortCode?: string | null;
  taxStatus?: string;
  zones?: string[];
  isVeg?: boolean;
  isEgg?: boolean;
  isActive?: boolean;
  variants?: any;
  inventoryCode?: string;
  currentStock?: number | null;
  reorderLevel?: number | null;
  openingStock?: number | null;
};

type BillItem = {
  id: string;
  itemId?: string;
  name: string;
  qty: number;
  rate: number;
  gst?: number | null;
  hsnCode?: string;
  taxStatus?: string;
  printedQty?: number;
  isNew?: boolean;
  overriddenAmount?: number;
  addedAt?: string;
  kotNumber?: number | null;
  unit?: string | null;
  notes?: string;
  itemDiscountType?: 'PERCENT' | 'FLAT';
  itemDiscountValue?: number;
  isCustomRate?: boolean;
};

export function isItemTracked(
  m: { currentStock?: number | null; reorderLevel?: number | null; openingStock?: number | null },
  isStockCompulsory?: boolean
): boolean {
  if (m.currentStock === null || m.currentStock === undefined || typeof m.currentStock !== "number" || isNaN(m.currentStock)) {
    return false;
  }
  if (isStockCompulsory) return true;
  if (m.currentStock > 0 || m.currentStock < 0) return true;
  if (typeof m.reorderLevel === "number" && m.reorderLevel > 0) return true;
  if (typeof m.openingStock === "number" && m.openingStock > 0) return true;
  return false;
}

export function getStockInfo(
  m: { currentStock?: number | null; reorderLevel?: number | null; openingStock?: number | null; unit?: string | null },
  invSettings?: { enabled?: boolean; lowStockAlerts?: boolean; isStockCompulsory?: boolean }
) {
  // 1. When inventory is disabled globally, DO NOT render any stock info or badges in Quick Views
  if (invSettings && invSettings.enabled === false) {
    return null;
  }

  // 2. Must have a valid numeric stock number
  if (m.currentStock === null || m.currentStock === undefined || typeof m.currentStock !== "number" || isNaN(m.currentStock)) {
    return null;
  }

  const stock = m.currentStock;

  // 3. Deficit (negative stock)
  if (stock < 0) {
    return {
      status: "out" as const,
      stock,
      label: `Deficit (${stock})`,
      badgeClass: "bg-rose-500/10 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-500/20",
    };
  }

  // 4. Out of Stock (0 stock)
  if (stock === 0) {
    return {
      status: "out" as const,
      stock,
      label: "Out of Stock",
      badgeClass: "bg-rose-500/10 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-500/20",
    };
  }

  // 5. Low stock threshold (item's reorderLevel if set > 0, otherwise default 5)
  const threshold = (typeof m.reorderLevel === "number" && !isNaN(m.reorderLevel) && m.reorderLevel > 0)
    ? m.reorderLevel
    : 5;

  const showLowStock = invSettings ? invSettings.lowStockAlerts !== false : true;
  if (showLowStock && stock <= threshold) {
    return {
      status: "low" as const,
      stock,
      label: `Low Stock: ${stock}`,
      badgeClass: "bg-amber-500/10 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-500/20",
    };
  }

  // 6. Normal stock
  return {
    status: "normal" as const,
    stock,
    label: `Stock: ${stock}`,
    badgeClass: "bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-400 border border-slate-200/80 dark:border-white/10",
  };
}

function normalizeMenuItems(data: any[]): MenuItem[] {
  return (data || []).map((it: any) => {
    const sPrice = Number(it.sellingPrice);
    const bPrice = Number(it.price);
    const finalPrice = !isNaN(sPrice) && it.sellingPrice !== null ? sPrice : !isNaN(bPrice) ? bPrice : 0;

    let parsedVariants = it.variants;
    if (typeof parsedVariants === 'string') {
      try {
        parsedVariants = JSON.parse(parsedVariants);
      } catch (e) { }
    }

    const currentStock = it.currentStock !== null && it.currentStock !== undefined && !isNaN(Number(it.currentStock))
      ? Number(it.currentStock)
      : null;

    const reorderLevel = it.reorderLevel !== null && it.reorderLevel !== undefined && !isNaN(Number(it.reorderLevel))
      ? Number(it.reorderLevel)
      : null;

    const openingStock = it.openingStock !== null && it.openingStock !== undefined && !isNaN(Number(it.openingStock))
      ? Number(it.openingStock)
      : null;

    return {
      ...it,
      price: finalPrice,
      gst: it.gst,
      hsnCode: it.hsnCode,
      taxStatus: it.taxStatus,
      shortCode: it.shortCode,
      variants: parsedVariants,
      currentStock,
      reorderLevel,
      openingStock,
      unit: it.unit || null,
      inventoryCode: it.inventoryCode || undefined,
    };
  });
}

const numberToWords = (num: number): string => {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const convert = (n: number, depth = 0): string => {
    if (depth > 10) return "";
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + ones[n % 10] : '');
    if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' and ' + convert(n % 100, depth + 1) : '');
    if (n < 100000) return convert(Math.floor(n / 1000), depth + 1) + ' Thousand' + (n % 1000 !== 0 ? ' ' + convert(n % 1000, depth + 1) : '');
    if (n < 10000000) return convert(Math.floor(n / 100000), depth + 1) + ' Lakh' + (n % 100000 !== 0 ? ' ' + convert(n % 100000, depth + 1) : '');
    return convert(Math.floor(n / 10000000), depth + 1) + ' Crore' + (n % 10000000 !== 0 ? ' ' + convert(n % 10000000, depth + 1) : '');
  };

  if (isNaN(num) || !isFinite(num)) return '';
  if (num === 0) return 'Zero Only';
  const integerPart = Math.floor(Math.abs(num));
  const decimalPart = Math.round((Math.abs(num) - integerPart) * 100);

  let result = convert(integerPart) + ' Rupees';
  if (decimalPart > 0) {
    result += ' and ' + convert(decimalPart) + ' Paise';
  }
  return result + ' Only';
};

/* ================= SUB-COMPONENTS ================= */


const InlineAmountEdit = ({ item, updateAmount, sym }: any) => {
  const [isEditing, setIsEditing] = useState(false);
  const rawAmount = Number(item.qty ?? 0) * Number(item.rate ?? 0);
  let discountDeduction = 0;
  if (item.itemDiscountType === 'PERCENT' && item.itemDiscountValue) {
    discountDeduction = (rawAmount * item.itemDiscountValue) / 100;
  } else if (item.itemDiscountType === 'FLAT' && item.itemDiscountValue) {
    discountDeduction = item.itemDiscountValue;
  }
  const currentAmount = item.overriddenAmount ?? Math.max(0, rawAmount - discountDeduction);
  const [val, setVal] = useState(currentAmount.toString());

  // Keep local val in sync if item.rate or qty changes
  useEffect(() => {
    if (!isEditing) {
      setVal(currentAmount.toString());
    }
  }, [currentAmount, isEditing]);

  const handleSave = () => {
    const num = Number(val);
    if (!isNaN(num) && num >= 0) {
      const unitPrice = Number(item.rate ?? 0);
      if (unitPrice > 0) {
        const newQty = num / unitPrice;
        updateAmount(item.id, num, Number(newQty.toFixed(4)));
      }
    }
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="flex items-center justify-end gap-1">
        <span className="text-sm font-bold text-[var(--kravy-text-primary)]">{sym}</span>
        <input
          autoFocus
          type="number"
          step="any"
          className="w-16 text-[16px] lg:text-[14px] font-bold text-[var(--kravy-text-primary)] bg-[var(--kravy-surface)] border border-[var(--kravy-brand)] rounded px-1 outline-none text-right"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onBlur={handleSave}
          onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') setIsEditing(false); }}
        />
      </div>
    );
  }

  return (
    <span
      onClick={() => { setVal(currentAmount.toString()); setIsEditing(true); }}
      className="font-bold text-[var(--kravy-text-primary)] text-[16px] lg:text-[14px] leading-tight text-right flex-shrink-0 cursor-pointer hover:text-[var(--kravy-brand)] hover:underline transition-colors tracking-tight font-sans"
      title="Edit final amount to auto-calculate quantity"
    >
      {sym}{currentAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
    </span>
  );
};


const InlineRateEdit = ({ item, updateRate, taxActive, perProductEnabled, globalRate, sym, taxName = "GST" }: any) => {
  const [isEditing, setIsEditing] = useState(false);
  const [val, setVal] = useState(item.rate?.toString() || "");

  // Keep local val in sync if item.rate changes externally
  useEffect(() => {
    if (!isEditing) {
      setVal(item.rate?.toString() || "");
    }
  }, [item.rate, isEditing]);

  const handleSave = () => {
    const num = Number(val);
    if (!isNaN(num) && num >= 0) {
      updateRate(item.id, num);
    } else {
      setVal(item.rate?.toString() || "");
    }
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="flex items-center gap-1 mt-0.5">
        <span className="text-[13px] font-semibold text-[var(--kravy-brand)]">{sym}</span>
        <input
          autoFocus
          type="number"
          className="w-16 text-[14px] sm:text-[15px] font-semibold text-[var(--kravy-brand)] bg-[var(--kravy-surface)] border border-[var(--kravy-brand)] rounded px-1.5 py-0.5 outline-none no-arrows"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onBlur={handleSave}
          onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') setIsEditing(false); }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1 mt-0.5">
      <button
        onClick={() => { setVal(item.rate?.toString() || ""); setIsEditing(true); }}
        className="text-[15px] lg:text-[14px] font-semibold text-[var(--kravy-brand)] hover:underline cursor-pointer flex items-center gap-0.5 text-left leading-normal"
        title="Edit Price"
      >
        <span>{Number.isInteger(Number(item.qty)) ? item.qty : Number(item.qty).toFixed(2)} × {formatCurrency(item.rate ?? 0, sym)}</span>
        <Pencil size={10} className="inline opacity-60 hover:opacity-100 ml-0.5" />
      </button>
      {taxActive && (
        <span className="text-[11px] lg:text-[10px] font-semibold px-1.5 py-0.5 bg-[var(--kravy-brand)]/8 text-[var(--kravy-brand)] border border-[var(--kravy-brand)]/20 rounded-md uppercase tracking-tight leading-none">
          {taxName}: {(perProductEnabled && item.gst !== null) ? item.gst : globalRate}% {item.taxStatus === "With Tax" ? "(INCL)" : "(EXCL)"}
        </span>
      )}
    </div>
  );
};


const MenuItemCard = React.memo(({ m, totalQtyInCart, lastInCartId, addToCart, reduceFromCart, expiryTrackingEnabled, sym, hideImage = false, isWideRow = false, invSettings }: {
  m: MenuItem,
  totalQtyInCart: number,
  lastInCartId?: string | null,
  addToCart: (item: MenuItem) => void,
  reduceFromCart: (id: string) => void,
  expiryTrackingEnabled?: boolean,
  sym?: string,
  hideImage?: boolean,
  isWideRow?: boolean,
  invSettings?: any
}) => {
  const isVirtual = (m as any).isVirtualGroup;
  const stockInfo = getStockInfo(m, invSettings);
  const formattedPrice = formatCurrency(m.price, sym);
  const cleanPrice = (Number(m.price) % 1 === 0) ? `${sym}${Number(m.price).toLocaleString("en-IN")}` : formattedPrice;

  // 🌟 WIDE ROW (Landscape Classic View for Card 3)
  if (isWideRow) {
    return (
      <div
        onClick={async () => addToCart(m)}
        title={m.name}
        className={`group relative border rounded-[18px] sm:rounded-[20px] overflow-hidden cursor-pointer
          transition-all duration-200 bg-[var(--kravy-surface)] flex items-center justify-between p-2.5 sm:p-3 lg:p-3.5 gap-3 w-full
          hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98]
          ${totalQtyInCart > 0
            ? "border-[var(--kravy-brand)] bg-indigo-50/20 dark:bg-indigo-950/20 shadow-sm shadow-indigo-500/10"
            : "border-[var(--kravy-border)] hover:border-[var(--kravy-brand)]"
          }`}
      >
        {/* Left Side: Thumbnail image */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[var(--kravy-bg)] overflow-hidden flex-shrink-0 border border-[var(--kravy-border)]/60">
            {m.imageUrl ? (
              <img
                src={m.imageUrl}
                alt={m.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                loading="lazy"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-lg bg-indigo-50 dark:bg-white/5">
                🍽️
              </div>
            )}
            {totalQtyInCart > 0 && (
              <div className="absolute top-1 left-1 bg-emerald-500 text-white text-[9px] font-black px-1.5 py-0.2 rounded-full shadow-sm">
                ×{totalQtyInCart}
              </div>
            )}
          </div>

          {/* Center Details */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 mb-0.5">
              <div className={`w-3.5 h-3.5 border-[1.5px] rounded-sm flex items-center justify-center shrink-0 ${m.isVeg && !m.name.includes("(NV)") && !m.name.toLowerCase().includes("egg") ? "border-green-600" : (m.isEgg || m.name.toLowerCase().includes("egg") || m.name.includes("(E)")) ? "border-amber-500" : "border-red-600"}`}>
                <div className={`w-1.5 h-1.5 rounded-full ${m.isVeg && !m.name.includes("(NV)") && !m.name.toLowerCase().includes("egg") ? "bg-green-600" : (m.isEgg || m.name.toLowerCase().includes("egg") || m.name.includes("(E)")) ? "bg-amber-500" : "bg-red-600"}`} />
              </div>
              <p
                title={m.name}
                className={`text-[14px] lg:text-[15px] font-medium leading-[1.3] tracking-[-0.2px] truncate transition-colors
                ${totalQtyInCart > 0 ? "text-[var(--kravy-brand)]" : "text-[var(--kravy-text-primary)] group-hover:text-[var(--kravy-brand)]"}`}
              >
                {m.name.replace(/\s?\((V|NV|R)\)/gi, "").trim()}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {m.unit && (
                <span className="text-[10px] text-[var(--kravy-text-muted)] font-medium uppercase tracking-wider block">
                  {m.unit}
                </span>
              )}
              {stockInfo && (
                <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-md ${stockInfo.badgeClass}`}>
                  {stockInfo.label}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Price & Cart Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <p
            title={formatCurrency(m.price, sym)}
            className={`font-semibold tabular-nums text-[#059669] whitespace-nowrap ${
              formattedPrice.length > 10 ? "text-xs sm:text-sm" : "text-[15px] lg:text-[17px]"
            }`}
          >
            {formattedPrice}{isVirtual ? "+" : ""}
          </p>
          {totalQtyInCart > 0 && (
            <button
              onClick={async (e) => { e.stopPropagation(); if (lastInCartId) reduceFromCart(lastInCartId); }}
              className="w-7 h-7 bg-rose-500 hover:bg-rose-600 text-white rounded-lg flex items-center justify-center text-sm font-black shadow-sm transition-all"
            >
              −
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={async () => addToCart(m)}
      title={m.name}
      className={`group relative border rounded-[18px] sm:rounded-[20px] overflow-hidden cursor-pointer
        transition-all duration-200 bg-[var(--kravy-surface)] flex flex-col h-full
        hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97]
        ${totalQtyInCart > 0
          ? "border-[var(--kravy-brand)] shadow-md shadow-indigo-500/10 ring-1 ring-[var(--kravy-brand)]/30"
          : "border-[var(--kravy-border)] hover:border-[var(--kravy-brand)]"
        }`}
    >
      {!hideImage && (
        <div
          className="relative w-full bg-[var(--kravy-bg)] overflow-hidden flex-shrink-0 border-b border-[var(--kravy-border)]/50 aspect-[16/10] max-h-[100px] sm:max-h-[110px] lg:max-h-[120px]"
        >
          {m.imageUrl && (
            <img
              src={m.imageUrl}
              alt={m.name}
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              loading="lazy"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
          )}
          {totalQtyInCart > 0 && (
            <div className="absolute top-2 left-2 bg-emerald-500 text-white
              text-[9px] font-black px-1.5 py-0.5 rounded-full shadow-lg shadow-emerald-500/40
              border border-white/20 z-10">
              ×{totalQtyInCart}
            </div>
          )}
          {totalQtyInCart > 0 && (
            <button
              onClick={async (e) => { e.stopPropagation(); if (lastInCartId) reduceFromCart(lastInCartId); }}
              className="absolute top-2 right-2 bg-rose-500 text-white
                w-5 h-5 rounded-full flex items-center justify-center
                text-xs font-black hover:bg-rose-600 shadow-lg shadow-rose-500/40
                border border-white/20 transition-all hover:scale-110 z-10"
            >
              −
            </button>
          )}
        </div>
      )}

      <div className="p-2.5 sm:p-3 flex flex-col gap-1 flex-1 justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-1">
            <div className={`w-3.5 h-3.5 min-[330px]:w-4 min-[330px]:h-4 md:w-[13px] md:h-[13px] border-[1.5px] rounded-sm flex items-center justify-center shrink-0 ${m.isVeg && !m.name.includes("(NV)") && !m.name.toLowerCase().includes("egg") ? "border-green-600" : (m.isEgg || m.name.toLowerCase().includes("egg") || m.name.includes("(E)")) ? "border-amber-500" : "border-red-600"}`}>
              <div className={`w-1.5 h-1.5 min-[330px]:w-2 min-[330px]:h-2 md:w-[5px] md:h-[5px] rounded-full ${m.isVeg && !m.name.includes("(NV)") && !m.name.toLowerCase().includes("egg") ? "bg-green-600" : (m.isEgg || m.name.toLowerCase().includes("egg") || m.name.includes("(E)")) ? "bg-amber-500" : "bg-red-600"}`} />
            </div>
            {stockInfo && (
              <span className={`text-[8px] min-[330px]:text-[9px] font-semibold px-1.5 py-0.2 rounded-md truncate max-w-[120px] ${stockInfo.badgeClass}`}>
                {stockInfo.label}
              </span>
            )}
          </div>
          <p
            title={m.name}
            className={`text-[14px] lg:text-[15.5px] font-medium leading-[1.3] tracking-[-0.2px] line-clamp-3 [overflow-wrap:anywhere] min-h-[2.6em] lg:min-h-[2.6em] transition-colors
            ${totalQtyInCart > 0 ? "text-[var(--kravy-brand)] font-semibold" : "text-[var(--kravy-text-primary)] group-hover:text-[var(--kravy-brand)]"}`}
          >
            {m.name.replace(/\s?\((V|NV|R)\)/gi, "").trim()}
          </p>

          {expiryTrackingEnabled && (m as any).expiryDate && (
            <div className="flex items-center mt-0.5">
              <span className={`text-[8px] font-semibold px-1 py-0.2 rounded ${new Date((m as any).expiryDate) < new Date()
                ? 'bg-red-100 text-red-600 border border-red-200'
                : new Date((m as any).expiryDate) < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
                  ? 'bg-yellow-100 text-yellow-700 border border-yellow-200'
                  : 'bg-emerald-100 text-emerald-600 border border-emerald-200'
                }`}>
                Exp: {new Date((m as any).expiryDate).toLocaleDateString()}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-baseline justify-between gap-1 pt-1 border-t border-[var(--kravy-border)]/40 mt-auto min-w-0">
          <p
            title={cleanPrice}
            className="font-semibold tabular-nums text-[#059669] leading-tight tracking-tight flex-1 min-w-0"
            style={{
              fontSize: cleanPrice.length > 10 ? "12px" : cleanPrice.length > 8 ? "13.5px" : cleanPrice.length > 6 ? "15px" : "17px"
            }}
          >
            {cleanPrice}{isVirtual ? "+" : ""}
          </p>
          {m.unit && (
            <span className="text-[9px] uppercase font-semibold text-[var(--kravy-text-muted)] tracking-wider shrink-0 pl-0.5">
              {m.unit}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}, (prev, next) => {
  return prev.m === next.m &&
    prev.totalQtyInCart === next.totalQtyInCart &&
    prev.lastInCartId === next.lastInCartId &&
    prev.hideImage === next.hideImage &&
    prev.isWideRow === next.isWideRow &&
    prev.sym === next.sym &&
    prev.expiryTrackingEnabled === next.expiryTrackingEnabled &&
    prev.m.currentStock === next.m.currentStock &&
    prev.m.reorderLevel === next.m.reorderLevel;
});

const QuickAddCard = ({ cat, onClick }: { cat: { id: string, name: string }, onClick: () => void }) => {
  return (
    <div
      onClick={async (e) => { e.stopPropagation(); onClick(); }}
      className="group relative border-2 border-dashed border-[var(--kravy-border)] rounded-[18px] sm:rounded-[20px] overflow-hidden cursor-pointer
        transition-all duration-200 bg-[var(--kravy-bg-2)]/50 flex flex-col items-center justify-center p-3 sm:p-3.5 gap-2
        hover:border-[var(--kravy-brand)] hover:bg-[var(--kravy-brand)]/5 hover:shadow-lg active:scale-[0.97] h-full min-h-[120px]"
    >
      <div className="w-10 h-10 md:w-9 md:h-9 rounded-full bg-[var(--kravy-brand)]/10 flex items-center justify-center group-hover:bg-[var(--kravy-brand)] group-hover:text-white transition-all">
        <span className="text-xl md:text-lg font-black">+</span>
      </div>
      <div className="text-center px-2">
        <p className="text-[13px] lg:text-[14px] font-semibold text-[var(--kravy-text-primary)] uppercase tracking-wider">Quick Add</p>
        <p className="text-[11px] lg:text-[12px] font-medium text-[var(--kravy-text-muted)] group-hover:text-[var(--kravy-brand)]">to {cat.name}</p>
      </div>
    </div>
  );
};

const QuickAddAddonChip = ({ onClick }: { onClick: () => void }) => {
  return (
    <button
      onClick={async (e) => { e.stopPropagation(); onClick(); }}
      className="flex items-center gap-2 px-4 py-1.5 border border-dashed border-indigo-300 dark:border-indigo-700 
        bg-indigo-50/20 dark:bg-indigo-900/10 rounded-full text-indigo-400 dark:text-indigo-600
        hover:bg-indigo-50 dark:hover:bg-indigo-900/30 hover:border-indigo-500 hover:text-indigo-600 transition-all active:scale-95"
    >
      <Plus size={12} strokeWidth={3} />
      <span className="text-[10px] font-black uppercase tracking-wider">Add new addon</span>
    </button>
  );
};

/* ================= PAGE ================= */

export default function CheckoutClient() {
  const { confirm } = useConfirm();
  const { isFullScreen } = useSidebar();
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [isKotDropdownOpen, setIsKotDropdownOpen] = useState(false);
  const [isCheckoutFooterCollapsed, setIsCheckoutFooterCollapsed] = useState(false);
  const [checkoutLayout, setCheckoutLayout] = useState<'scroll' | 'sticky'>('scroll');
  const footerTouchStartY = useRef<number | null>(null);

  // 🎉 CELEBRATION SAVE SUCCESS ANIMATION STATE
  const [saveSuccessData, setSaveSuccessData] = useState<{
    isOpen: boolean;
    title: string;
    subtitle: string;
    billId?: string;
    billNumber?: string;
    total?: number;
    amountPaid?: number;
    balanceDue?: number;
    customerPhone?: string;
    customerName?: string;
    customerAddress?: string;
    paymentMode?: string;
    items?: any[];
    itemsCount?: number;
    receiptHtml?: string;
    tokenNumber?: string | number;
    subtotal?: number;
    tax?: number;
    discountAmt?: number;
  }>({
    isOpen: false,
    title: "Payment Received Successfully ✨",
    subtitle: "Invoice settled & recorded!",
  });

  // 🛑 ATTRACTIVE INSUFFICIENT STOCK SHORTAGE MODAL STATE
  const [stockModalData, setStockModalData] = useState<{
    isOpen: boolean;
    code: "INSUFFICIENT_STOCK_BLOCK" | "INSUFFICIENT_STOCK_WARN";
    message: string;
    items: Array<{
      id: string;
      itemId?: string;
      name: string;
      requestedQty: number;
      availableStock: number;
      type?: "item" | "material";
      unit?: string;
    }>;
    allowManagerOverride?: boolean;
    onProceedOverride?: () => void;
    onProceedWarning?: () => void;
  }>({
    isOpen: false,
    code: "INSUFFICIENT_STOCK_BLOCK",
    message: "",
    items: [],
  });

  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      if (isMobileCartOpen) {
        setIsMobileCartOpen(false);
      }
    };
    const handleResize = () => {
      if (window.innerWidth >= 1024 && isMobileCartOpen) {
        if (window.history.state?.cartOpen) {
          window.history.back();
        } else {
          setIsMobileCartOpen(false);
        }
      }
    };
    const handleHardwareBack = (e: Event) => {
      if (isMobileCartOpen) {
        e.preventDefault();
        closeMobileCart();
      }
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('resize', handleResize);
    window.addEventListener('kravy:hardware-back', handleHardwareBack);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('kravy:hardware-back', handleHardwareBack);
    };
  }, [isMobileCartOpen]);

  const openMobileCart = () => {
    window.history.pushState({ cartOpen: true }, "");
    setIsMobileCartOpen(true);
  };

  const closeMobileCart = (skipHistoryBack: boolean = false) => {
    if (!skipHistoryBack && typeof window !== "undefined" && window.history.state?.cartOpen) {
      window.history.back();
    } else {
      setIsMobileCartOpen(false);
    }
  };
  /* ================= BUSINESS PROFILE ================= */
  const [business, setBusiness] = useState<{
    businessName: string;
    businessTagLine?: string;
    gstNumber?: string;
    businessAddress?: string;
    district?: string;
    state?: string;
    pinCode?: string;
    upi?: string;
    logoUrl?: string;
    taxEnabled?: boolean;
    taxInclusive?: boolean;
    taxRate?: number;
    floorTaxEnabled?: boolean;
    floorTaxInclusive?: boolean;
    floorTaxRate?: number;
    floorPerProductTaxEnabled?: boolean;
    upiQrEnabled?: boolean;
    fssaiNumber?: string;
    fssaiEnabled?: boolean;
    hsnEnabled?: boolean;
    perProductTaxEnabled?: boolean;
    collectCustomerName?: boolean;
    requireCustomerName?: boolean;
    collectCustomerPhone?: boolean;
    requireCustomerPhone?: boolean;
    collectCustomerAddress?: boolean;
    requireCustomerAddress?: boolean;
    enableKOTWithBill?: boolean;
    enableMenuQRInBill?: boolean;
    enableDeliveryCharges?: boolean;
    deliveryChargeAmount?: number;
    deliveryGstEnabled?: boolean;
    deliveryGstRate?: number;
    enablePackagingCharges?: boolean;
    packagingChargeAmount?: number;
    packagingGstEnabled?: boolean;
    packagingGstRate?: number;
    lastTokenNumber?: number;
    userId?: string;
    id?: string;
    syncQuickPosWithKitchen?: boolean;
    multiZoneMenuEnabled?: boolean;
    posCashEnabled?: boolean;
    posUpiEnabled?: boolean;
    posCardEnabled?: boolean;
    posHoldEnabled?: boolean;
    posSaveEnabled?: boolean;
    posPreviewEnabled?: boolean;
    posHtmlPrintEnabled?: boolean;
    posWebBtPrintEnabled?: boolean;
    showPaymentSuccessPopup?: boolean;
    currencySymbol?: string;
    currencyCode?: string;
    posKotEnabled?: boolean;
    posDiningEnabled?: boolean;
    posTakeawayEnabled?: boolean;
    posDeliveryEnabled?: boolean;
    posCounterEnabled?: boolean;
    posWalletEnabled?: boolean;
    posCheckoutLayout?: 'scroll' | 'sticky';
    greetingMessage?: string;
    contactPersonPhone?: string;
    contactPhone?: string;
    businessPhone?: string;
    businessAddressSize?: number;
    tokenNumberSize?: number;
    businessNameSize?: number;
    phonePrefixType?: string;
    printSettings?: any;
    inventorySettings?: any;
    zones?: string[];
    expiryTrackingEnabled?: boolean;
    loyaltyValueInRupees?: number;
    enableLoyaltyProgram?: boolean;
    loyaltyPointRatio?: number;
    customCharges?: any[];
  } | null>({
    businessName: "Kravy POS",
    // ⚠️ CRITICAL: taxEnabled must default FALSE — GST is OFF until profile confirms it's ON.
    // Previously defaulting to true caused GST to show before profile loads.
    taxEnabled: false,
    taxRate: 5.0,
    posCashEnabled: true,
    posUpiEnabled: true,
    posCardEnabled: true,
    posHoldEnabled: true,
    posSaveEnabled: true,
    posPreviewEnabled: true,
    posKotEnabled: true
  });

  const [availableProfiles, setAvailableProfiles] = useState<any[]>([]);
  const [enableMultipleProfiles, setEnableMultipleProfiles] = useState(false);

  const applyBusinessProfile = (data: any) => {
    if (!data) return;
    let ps = data.printSettings;
    if (typeof ps === 'string') {
      try { ps = JSON.parse(ps); } catch { ps = {}; }
    } else if (!ps || typeof ps !== 'object') {
      ps = {};
    }
    setBusiness({
      id: data.id,
      businessName: data.businessName,
      businessTagLine: data.businessTagLine,
      gstNumber: data.gstNumber,
      businessAddress: data.businessAddress,
      district: data.district,
      state: data.state,
      pinCode: data.pinCode,
      upi: data.upi,
      logoUrl: data.logoUrl,
      taxEnabled: data.taxEnabled ?? false,
      fssaiNumber: data.fssaiNumber,
      collectCustomerName: data.collectCustomerName ?? true,
      requireCustomerName: data.requireCustomerName ?? false,
      collectCustomerPhone: data.collectCustomerPhone ?? true,
      requireCustomerPhone: data.requireCustomerPhone ?? false,
      collectCustomerAddress: data.collectCustomerAddress ?? false,
      requireCustomerAddress: data.requireCustomerAddress ?? false,
      enableKOTWithBill: data.enableKOTWithBill ?? false,
      enableMenuQRInBill: data.enableMenuQRInBill ?? false,
      enableDeliveryCharges: data.enableDeliveryCharges ?? false,
      deliveryChargeAmount: data.deliveryChargeAmount ?? 0,
      deliveryGstEnabled: data.deliveryGstEnabled ?? false,
      deliveryGstRate: data.deliveryGstRate ?? 0,
      enablePackagingCharges: data.enablePackagingCharges ?? false,
      packagingChargeAmount: data.packagingChargeAmount ?? 0,
      packagingGstEnabled: data.packagingGstEnabled ?? false,
      packagingGstRate: data.packagingGstRate ?? 0,
      lastTokenNumber: data.lastTokenNumber ?? 0,
      userId: data.userId,
      syncQuickPosWithKitchen: data.syncQuickPosWithKitchen ?? false,
      posCashEnabled: data.posCashEnabled ?? true,
      posUpiEnabled: data.posUpiEnabled ?? true,
      posCardEnabled: data.posCardEnabled ?? true,
      posCounterEnabled: data.posCounterEnabled ?? true,
      posWalletEnabled: data.posWalletEnabled ?? true,
      posHoldEnabled: data.posHoldEnabled ?? true,
      posSaveEnabled: data.posSaveEnabled ?? true,
      posPreviewEnabled: data.posPreviewEnabled ?? true,
      posHtmlPrintEnabled: data.posHtmlPrintEnabled ?? true,
      posWebBtPrintEnabled: data.posWebBtPrintEnabled ?? true,
      showPaymentSuccessPopup: data.showPaymentSuccessPopup ?? ps?.showPaymentSuccessPopup ?? true,
      currencySymbol: data.currencySymbol || sym,
      currencyCode: data.currencyCode,
      posKotEnabled: data.posKotEnabled ?? true,
      posDiningEnabled: data.posDiningEnabled ?? true,
      posTakeawayEnabled: data.posTakeawayEnabled ?? true,
      posDeliveryEnabled: data.posDeliveryEnabled ?? true,
      posCheckoutLayout: data.posCheckoutLayout || 'scroll',
      expiryTrackingEnabled: data.expiryTrackingEnabled ?? false,
      multiZoneMenuEnabled: data.multiZoneMenuEnabled ?? false,
      greetingMessage: data.greetingMessage,
      contactPersonPhone: data.contactPersonPhone,
      contactPhone: data.contactPhone,
      businessPhone: data.businessPhone,
      businessAddressSize: data.businessAddressSize,
      tokenNumberSize: data.tokenNumberSize,
      businessNameSize: data.businessNameSize,
      phonePrefixType: data.phonePrefixType || "TEXT",
      printSettings: ps,
      inventorySettings: data.inventorySettings || ps?.inventorySettings,
      zones: data.zones || [],
      loyaltyValueInRupees: data.loyaltyValueInRupees ?? 1,
      enableLoyaltyProgram: data.enableLoyaltyProgram !== false,
      loyaltyPointRatio: data.loyaltyPointRatio ?? 10,
      customCharges: Array.isArray(data.customCharges) ? data.customCharges : []
    });
    if (Array.isArray(data.customCharges) && data.customCharges.length > 0) {
      setCustomChargesList(data.customCharges);
    } else if (typeof window !== "undefined") {
      const cached = localStorage.getItem(`kravy_custom_charges_${data.userId || data.id || "default"}`);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setCustomChargesList(parsed);
          }
        } catch {}
      }
    }
  };

  const { currencySymbol: sym, currencyCode, taxConfig: ctxTaxConfig } = useCurrency();
  const taxConfig = ctxTaxConfig || getTaxConfig(business?.currencyCode || currencyCode || sym || "INR");
  const taxName = taxConfig?.taxName || "GST";
  const taxIdLabel = taxConfig?.taxIdLabel || "GSTIN";
  const isSplitTax = taxConfig?.isSplitTax !== false;

  /* ================= CATEGORY + SEARCH ================= */
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [activeZone, setActiveZone] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryLayout, setCategoryLayout] = useState<'horizontal' | 'vertical' | 'full'>('vertical');
  const [rawLayout, setRawLayout] = useState<string>('image-grid-side');
  const [kotMode, setKotMode] = useState<boolean>(true);
  const [billingView, setBillingView] = useState<"image" | "listing">("image");
  const [isCategoryMenuOpen, setIsCategoryMenuOpen] = useState(false);
  const [showLayoutModal, setShowLayoutModal] = useState(false);
  const [catSearch, setCatSearch] = useState("");

  const [categoriesList, setCategoriesList] = useState<{ id: string; name: string; sortOrder?: number | null; zones?: string[] }[]>([]);
  const [availableZones, setAvailableZones] = useState<string[]>([]);
  const [addonGroups, setAddonGroups] = useState<any[]>([]);

  // Zone Manager State
  const [isZoneManagerOpen, setIsZoneManagerOpen] = useState(false);
  const [isZoneDropdownOpen, setIsZoneDropdownOpen] = useState(false);
  const zoneButtonRef = useRef<HTMLButtonElement>(null);
  const zoneDropdownRef = useRef<HTMLDivElement>(null);
  const [zoneDropdownPos, setZoneDropdownPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!isZoneDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        zoneButtonRef.current && !zoneButtonRef.current.contains(e.target as Node) &&
        zoneDropdownRef.current && !zoneDropdownRef.current.contains(e.target as Node)
      ) {
        setIsZoneDropdownOpen(false);
      }
    };
    const updatePos = () => {
      if (zoneButtonRef.current) {
        const rect = zoneButtonRef.current.getBoundingClientRect();
        setZoneDropdownPos({ top: rect.bottom + 6, left: rect.left });
      }
    };
    updatePos();
    window.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", updatePos, true);
    window.addEventListener("resize", updatePos);
    return () => {
      window.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", updatePos, true);
      window.removeEventListener("resize", updatePos);
    };
  }, [isZoneDropdownOpen]);

  const [newZoneName, setNewZoneName] = useState("");
  const [editingZone, setEditingZone] = useState<{ old: string, new: string } | null>(null);
  const [isZoneLoading, setIsZoneLoading] = useState(false);

  // 🎙️ Voice Assistant / Voice Billing State & Functions
  const [isListening, setIsListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const recognitionRef = useRef<any>(null);

  // Helper: Starts Web Speech API listener (Browser / WebView Engine)
  const startWebVoiceBilling = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error("Voice Speech is not supported on this device/browser.");
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-IN";

      recognition.onstart = () => {
        setIsListening(true);
        kravy.click();
        toast.success("🎙️ Voice Billing Active! Speak items (e.g. 2 Burger, 1 Coke)");
      };

      recognition.onresult = (event: any) => {
        let currentTranscript = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          currentTranscript += event.results[i][0].transcript;
        }
        setVoiceTranscript(currentTranscript);

        const lastResult = event.results[event.results.length - 1];
        if (lastResult.isFinal) {
          const finalPhrase = lastResult[0].transcript.trim();
          handleVoiceSearchItemAdd(finalPhrase);
        }
      };

      recognition.onerror = (event: any) => {
        console.warn("Voice Recognition Error:", event.error);
        if (event.error !== "no-speech") {
          setIsListening(false);
          toast.error("Voice recognition error: " + event.error);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (e) {
      console.error(e);
      toast.error("Failed to start voice listener");
      setIsListening(false);
    }
  };

  const toggleVoiceBilling = async () => {
    if (typeof window === "undefined") return;

    // Platform Branch 1: Capacitor Native App (Android / iOS)
    if (Capacitor.isNativePlatform()) {
      if (isListening) {
        try {
          await NativeSpeechRecognition.stop();
        } catch (e) {}
        if (recognitionRef.current) {
          try { recognitionRef.current.stop(); } catch (e) {}
        }
        setIsListening(false);
        toast.info("🎙️ Voice billing stopped");
        return;
      }

      try {
        if (process.env.NODE_ENV !== "production") {
          console.log("[NativeSpeechRecognition] Platform:", Capacitor.getPlatform(), "isNative:", Capacitor.isNativePlatform());
        }

        // Permission check & request first so SpeechRecognizer service access isn't blocked by missing audio permission
        try {
          const permStatus = await NativeSpeechRecognition.checkPermissions();
          if (permStatus.speechRecognition !== "granted") {
            const reqStatus = await NativeSpeechRecognition.requestPermissions();
            if (reqStatus.speechRecognition !== "granted") {
              toast.error("Microphone permission denied! Please allow access in App Settings.");
              return;
            }
          }
        } catch (permErr) {
          console.warn("[NativeSpeechRecognition] Permission check error:", permErr);
        }

        // Check availability with error diagnostics
        let isAvail = false;
        try {
          const availableRes = await NativeSpeechRecognition.available();
          isAvail = !!availableRes.available;
        } catch (availErr) {
          console.warn("[NativeSpeechRecognition] available() check exception:", availErr);
        }

        // If native recognizer is not available, gracefully fallback to in-app Web Speech Recognition (WebView)
        if (!isAvail) {
          const WebSpeech = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
          if (WebSpeech) {
            console.log("[NativeSpeechRecognition] Native not available, seamlessly falling back to Web Speech API");
            startWebVoiceBilling();
            return;
          }

          // If web speech is also unavailable, try Native start() directly as some Android OS returns false for available() but still works
          try {
            setIsListening(true);
            kravy.click();
            toast.success("🎙️ Voice Billing Active! Speak items (e.g. 2 Burger, 1 Coke)");

            const { matches } = await NativeSpeechRecognition.start({
              language: "en-IN",
              maxResults: 2,
              prompt: "Speak items to add (e.g. 2 Burger, 1 Coke)...",
              partialResults: false,
              popup: true,
            });

            if (matches && matches.length > 0) {
              const phrase = matches[0].trim();
              setVoiceTranscript(phrase);
              handleVoiceSearchItemAdd(phrase);
            }
            setIsListening(false);
            return;
          } catch (directStartErr) {
            console.warn("[NativeSpeechRecognition] Direct start also failed:", directStartErr);
            setIsListening(false);
            toast.error("Speech service not ready. Please verify microphone permission or Google Speech Services.", { duration: 5000 });
            return;
          }
        }

        setIsListening(true);
        kravy.click();
        toast.success("🎙️ Voice Billing Active! Speak items (e.g. 2 Burger, 1 Coke)");

        const { matches } = await NativeSpeechRecognition.start({
          language: "en-IN",
          maxResults: 2,
          prompt: "Speak items to add (e.g. 2 Burger, 1 Coke)...",
          partialResults: false,
          popup: true,
        });

        if (matches && matches.length > 0) {
          const phrase = matches[0].trim();
          setVoiceTranscript(phrase);
          handleVoiceSearchItemAdd(phrase);
        }
        setIsListening(false);
      } catch (err: any) {
        console.warn("Native voice billing error, trying Web Speech fallback:", err);
        setIsListening(false);
        const errMsg = String(err?.message || err || "");
        
        // If user cancelled, don't fallback
        if (errMsg.toLowerCase().includes("cancel") || errMsg.toLowerCase().includes("no match")) {
          return;
        }

        // Try Web Speech fallback before giving error
        const WebSpeech = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (WebSpeech) {
          startWebVoiceBilling();
          return;
        }

        toast.error("Voice recognition error: " + errMsg);
      }
      return;
    }

    // Platform Branch 2: Web Browsers (Chrome / Edge / Safari)
    if (isListening) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setIsListening(false);
      toast.info("🎙️ Voice billing stopped");
      return;
    }

    startWebVoiceBilling();
  };

  // 🤖 AI Fuzzy & Phonetic Matcher (Levenshtein Distance + Phonetic Consonant Matcher)
  const getFuzzySimilarity = (s1: string, s2: string): number => {
    if (!s1 || !s2) return 0;
    const a = s1.toLowerCase().trim();
    const b = s2.toLowerCase().trim();
    if (a === b) return 1.0;
    if (a.includes(b) || b.includes(a)) return 0.85;

    // Phonetic consonant compression (e.g. "barger" vs "burger" -> "brgr" vs "brgr")
    const phonA = a.replace(/[aeiouhwy]/gi, "");
    const phonB = b.replace(/[aeiouhwy]/gi, "");
    if (phonA && phonB && (phonA === phonB || phonA.includes(phonB) || phonB.includes(phonA))) {
      return 0.8;
    }

    const m = a.length;
    const n = b.length;
    const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + cost
        );
      }
    }

    const distance = dp[m][n];
    const maxLen = Math.max(m, n);
    return maxLen === 0 ? 1 : 1 - distance / maxLen;
  };

  const handleVoiceSearchItemAdd = (phrase: string) => {
    if (!phrase || phrase.trim().length === 0) return;

    console.log("🎙️ Voice Phrase:", phrase);

    // Split multi-item speech like "2 burger, 1 cold coffee" or "do burger aur teen coke"
    const segments = phrase.split(/(?:,|\band\b|\baur\b|\bphir\b|\bplus\b|\n)+/gi);
    let itemsAddedCount = 0;

    segments.forEach((segment) => {
      let text = segment.toLowerCase().trim();
      if (!text) return;

      let qty = 1;
      let cleanText = text;

      const numMatch = text.match(/^(\d+|\bek\b|\bdo\b|\bteen\b|\bchaar\b|\bchar\b|\bpaanch\b|\bpanch\b|\bchhe\b|\bsaat\b|\baath\b|\bnau\b|\bdas\b|\bone\b|\btwo\b|\bthree\b|\bfour\b|\bfive\b|\bsix\b|\bseven\b|\beight\b|\bnine\b|\bten\b)/i);

      if (numMatch) {
        const word = numMatch[1].toLowerCase();
        if (word === "ek" || word === "one") qty = 1;
        else if (word === "do" || word === "two") qty = 2;
        else if (word === "teen" || word === "three") qty = 3;
        else if (word === "chaar" || word === "char" || word === "four") qty = 4;
        else if (word === "paanch" || word === "panch" || word === "five") qty = 5;
        else if (word === "chhe" || word === "che" || word === "six") qty = 6;
        else if (word === "saat" || word === "sat" || word === "seven") qty = 7;
        else if (word === "aath" || word === "eight") qty = 8;
        else if (word === "nau" || word === "nine") qty = 9;
        else if (word === "das" || word === "ten") qty = 10;
        else qty = parseInt(word, 10) || 1;

        cleanText = text.replace(numMatch[0], "").trim();
      }

      cleanText = cleanText.replace(/\b(chahiye|add|karo|daal|do|with|please|item|pieces|pcs|plate|plates)\b/gi, "").trim();

      if (!cleanText) return;

      // 1. Direct / Exact / Substring Match
      let matchedItem = menuItems.find((i) => {
        const itemName = i.name.toLowerCase();
        const shortCode = i.shortCode ? String(i.shortCode).toLowerCase() : "";
        const hiName = (i as any).hiName ? String((i as any).hiName).toLowerCase() : "";

        return (
          itemName === cleanText ||
          shortCode === cleanText ||
          (hiName && hiName === cleanText) ||
          itemName.includes(cleanText) ||
          cleanText.includes(itemName)
        );
      });

      // 2. 🤖 AI Fuzzy Phonetic Matcher (for mispronounced words e.g. "barger", "piza", "cofi")
      if (!matchedItem) {
        let bestScore = 0;
        let bestCandidate: any = null;

        menuItems.forEach((i) => {
          const scoreName = getFuzzySimilarity(cleanText, i.name);
          const scoreHi = (i as any).hiName ? getFuzzySimilarity(cleanText, (i as any).hiName) : 0;
          const maxScore = Math.max(scoreName, scoreHi);

          if (maxScore > bestScore) {
            bestScore = maxScore;
            bestCandidate = i;
          }
        });

        if (bestCandidate && bestScore >= 0.4) {
          matchedItem = bestCandidate;
          console.log(`🎙️ AI Matched "${cleanText}" to "${bestCandidate.name}" (Score: ${(bestScore * 100).toFixed(0)}%)`);
        }
      }

      if (matchedItem) {
        for (let k = 0; k < qty; k++) {
          addToCart(matchedItem);
        }
        itemsAddedCount++;
        toast.success(`🎙️ AI Selected: ${qty}x ${matchedItem.name}`);
      }
    });

    if (itemsAddedCount > 0) {
      kravy.add();
      setSearchQuery("");
      setVoiceTranscript("");
    }
  };

  // Load layout preference & listen to cross-page updates
  useEffect(() => {
    const applySaved = () => {
      const savedKot = localStorage.getItem('pos_kot_mode');
      if (savedKot !== null) {
        setKotMode(savedKot === 'true');
      } else if (business?.posKotEnabled !== undefined) {
        setKotMode(business.posKotEnabled !== false);
      }

      const savedView = localStorage.getItem('pos_billing_view');
      if (savedView === 'listing' || savedView === 'image') {
        setBillingView(savedView);
      }

      const savedCheckout = localStorage.getItem('pos_checkout_layout');
      if (savedCheckout === 'sticky' || savedCheckout === 'scroll') {
        setCheckoutLayout(savedCheckout);
      } else if (business?.posCheckoutLayout) {
        setCheckoutLayout(business.posCheckoutLayout);
      }

      const saved = localStorage.getItem('pos_category_layout');
      if (saved) {
        setRawLayout(saved);
      }
      if (saved === 'vertical' || saved === 'image-grid-side' || saved === 'text-grid-side') {
        setCategoryLayout('vertical');
      } else if (saved === 'full' || saved === 'image-wide-classic') {
        setCategoryLayout('full');
      } else if (saved === 'horizontal' || saved === 'text-grid-classic') {
        setCategoryLayout('horizontal');
      } else {
        // Default layout is vertical (Image grid Side view - Card 1)
        setCategoryLayout('vertical');
        setRawLayout('image-grid-side');
        localStorage.setItem('pos_category_layout', 'image-grid-side');
      }
    };
    applySaved();

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'pos_kot_mode' && e.newValue !== null) {
        setKotMode(e.newValue === 'true');
      }
      if (e.key === 'pos_checkout_layout' && (e.newValue === 'sticky' || e.newValue === 'scroll')) {
        setCheckoutLayout(e.newValue as 'sticky' | 'scroll');
      }
      if (e.key === 'pos_billing_view' && (e.newValue === 'image' || e.newValue === 'listing')) {
        setBillingView(e.newValue as any);
      }
      if (e.key === 'pos_category_layout' && e.newValue) {
        setRawLayout(e.newValue);
        if (e.newValue === 'vertical' || e.newValue === 'image-grid-side' || e.newValue === 'text-grid-side') {
          setCategoryLayout('vertical');
        } else if (e.newValue === 'full' || e.newValue === 'image-wide-classic') {
          setCategoryLayout('full');
        } else if (e.newValue === 'horizontal' || e.newValue === 'text-grid-classic') {
          setCategoryLayout('horizontal');
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [business?.posKotEnabled, business?.posCheckoutLayout]);

  // Save layout preference when explicitly switched inside checkout
  useEffect(() => {
    const saved = localStorage.getItem('pos_category_layout');
    // Only overwrite if it was a generic key or not set yet
    if (!saved) {
      localStorage.setItem('pos_category_layout', 'image-grid-side');
    }
  }, [categoryLayout]);
  const receiptRef = useRef<HTMLDivElement | null>(null);
  const kotRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const resumeBillId = searchParams.get("resumeBillId");
  const [activeBillId, setActiveBillId] = useState<string | null>(null);
  const activeBillIdRef = useRef<string | null>(null);
  const [syncedOrderId, setSyncedOrderId] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const paramOrderId = urlParams.get("orderId");
        if (paramOrderId) return paramOrderId;
      } catch (e) {}
    }
    return null;
  });
  const [activeRecordType, setActiveRecordType] = useState<"BILL" | "ORDER" | null>(null);

  // Invariant: If resumed entity is a finalized BillManager invoice, never treat it as an active order
  const isFinalizedBill = activeRecordType === "BILL" || Boolean(resumeBillId && activeRecordType !== "ORDER");

  /* ================= HELD BILLS & PREVIEW STATE ================= */
  const [heldBills, setHeldBills] = useState<any[]>([]);
  const [showHeldBills, setShowHeldBills] = useState(false);
  const [heldBillsLoading, setHeldBillsLoading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [lastSavedBillId, setLastSavedBillId] = useState<string | null>(null);
  const { user: authUser } = useAuthContext();
  const { isOffline, saveOfflineRetailBill, saveOfflineRestaurantOrder, saveOfflineOrderAddon, getNextAddonSequence, saveCatalogToLocal } = useOffline();
  const [currentAddonSeq, setCurrentAddonSeq] = useState<number | null>(null);
  const [currentOfflineKotRef, setCurrentOfflineKotRef] = useState<string | null>(null);
  const menuCacheKey = `kravy_menu_${business?.userId || authUser?.businessId || authUser?.id || "default"}`;
  const userRole = authUser?.type || null;
  const userPermissions = authUser?.permissions || [];

  const [previewZoom, setPreviewZoom] = useState(1);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [quickAddCat, setQuickAddCat] = useState<{ id: string, name: string } | null>(null);
  const [quickAddAddonGroup, setQuickAddAddonGroup] = useState<any | null>(null);
  const [quickAddTaxStatus, setQuickAddTaxStatus] = useState("Without Tax");
  const [quickAddGst, setQuickAddGst] = useState(0);
  const [quickAddVariantsStr, setQuickAddVariantsStr] = useState("");

  // Variant Modal State
  const [variantModalItem, setVariantModalItem] = useState<MenuItem | null>(null);
  const [selectedVariants, setSelectedVariants] = useState<{ [groupId: string]: any[] }>({});
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);

  /* ================= PARTIES (CUSTOMERS) STATE ================= */
  const [parties, setParties] = useState<any[]>([]);
  const [customerSuggestions, setCustomerSuggestions] = useState<any[]>([]);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const customerSectionRef = useRef<HTMLDivElement>(null);
  const checkoutSidebarRef = useRef<HTMLDivElement>(null);

  /* ================= TABLES STATE ================= */
  const { tablesList: tables, emitUpdate } = useTerminalContext();
  const [selectedTable, setSelectedTable] = useState<string>(() => {
    if (typeof window !== "undefined") {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const tn = urlParams.get("tableName");
        if (tn) return tn;
        const tid = urlParams.get("tableId");
        if (tid) return tid;
      } catch (e) {}
    }
    return "POS";
  });
  const [orderType, setOrderType] = useState<"DINING" | "TAKEAWAY" | "DELIVERY">("DINING");

  // Track return path when navigated from Table / Floor management
  const [returnToUrl, setReturnToUrl] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const ret = urlParams.get("returnTo");
        if (ret) {
          sessionStorage.setItem("kravy_checkout_returnto", ret);
          return ret;
        }
        return sessionStorage.getItem("kravy_checkout_returnto");
      } catch (e) {}
    }
    return null;
  });

  useEffect(() => {
    const ret = searchParams.get("returnTo");
    if (ret) {
      setReturnToUrl(ret);
      sessionStorage.setItem("kravy_checkout_returnto", ret);
    } else if (!searchParams.get("tableId") && !searchParams.get("orderId")) {
      setReturnToUrl(null);
      sessionStorage.removeItem("kravy_checkout_returnto");
    }
  }, [searchParams]);

  const isFloorManagementFlow = Boolean(
    searchParams.get("returnTo") ||
    returnToUrl ||
    (selectedTable && selectedTable !== "POS" && selectedTable !== "TAKEAWAY" && selectedTable !== "DELIVERY" && (searchParams.get("tableId") || returnToUrl))
  );

  // Order Modes Visibility Settings (Dining, Takeaway, Delivery)
  const [orderModes, setOrderModes] = useState({
    dining: true,
    takeaway: true,
    delivery: true,
  });

  useEffect(() => {
    const loadOrderModes = () => {
      try {
        const saved = localStorage.getItem("pos_order_modes");
        if (saved) {
          const parsed = JSON.parse(saved);
          setOrderModes({
            dining: parsed.dining !== false,
            takeaway: parsed.takeaway !== false,
            delivery: parsed.delivery !== false,
          });
          return;
        }
      } catch (e) {}

      if (business) {
        setOrderModes({
          dining: (business as any).posDiningEnabled !== false,
          takeaway: (business as any).posTakeawayEnabled !== false,
          delivery: (business as any).posDeliveryEnabled !== false,
        });
      }
    };

    loadOrderModes();

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "pos_order_modes" && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          setOrderModes({
            dining: parsed.dining !== false,
            takeaway: parsed.takeaway !== false,
            delivery: parsed.delivery !== false,
          });
        } catch (err) {}
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [business]);

  // If currently active order type is disabled, auto-switch to an enabled mode
  useEffect(() => {
    if (orderType === "DELIVERY" && !orderModes.delivery) {
      if (orderModes.dining) {
        setOrderType("DINING");
        if (selectedTable === "DELIVERY") setSelectedTable("POS");
      } else if (orderModes.takeaway) {
        setOrderType("TAKEAWAY");
        setSelectedTable("TAKEAWAY");
      }
    } else if (orderType === "TAKEAWAY" && !orderModes.takeaway) {
      if (orderModes.dining) {
        setOrderType("DINING");
        if (selectedTable === "TAKEAWAY") setSelectedTable("POS");
      } else if (orderModes.delivery) {
        setOrderType("DELIVERY");
        setSelectedTable("DELIVERY");
      }
    } else if (orderType === "DINING" && !orderModes.dining) {
      if (orderModes.takeaway) {
        setOrderType("TAKEAWAY");
        setSelectedTable("TAKEAWAY");
      } else if (orderModes.delivery) {
        setOrderType("DELIVERY");
        setSelectedTable("DELIVERY");
      }
    }
  }, [orderModes, orderType, selectedTable]);

  const businessMode = useMemo(() => getBusinessMode((business as any)?.businessType), [(business as any)?.businessType]);

  const availableOrderTypes = useMemo(() => {
    const list = [];
    if (orderModes.dining) {
      list.push({ id: 'DINING' as const, label: businessMode.terminology.orderTypeDining, icon: <Utensils size={13} />, activeClass: 'bg-indigo-600 shadow-indigo-500/20' });
    }
    if (orderModes.takeaway) {
      list.push({ id: 'TAKEAWAY' as const, label: businessMode.terminology.orderTypeTakeaway, icon: <ShoppingBag size={13} />, activeClass: 'bg-amber-600 shadow-amber-500/20' });
    }
    if (orderModes.delivery) {
      list.push({ id: 'DELIVERY' as const, label: businessMode.terminology.orderTypeDelivery, icon: <Truck size={13} />, activeClass: 'bg-rose-600 shadow-rose-500/20' });
    }
    if (list.length === 0) {
      list.push(
        { id: 'DINING' as const, label: businessMode.terminology.orderTypeDining, icon: <Utensils size={13} />, activeClass: 'bg-indigo-600 shadow-indigo-500/20' },
        { id: 'TAKEAWAY' as const, label: businessMode.terminology.orderTypeTakeaway, icon: <ShoppingBag size={13} />, activeClass: 'bg-amber-600 shadow-amber-500/20' },
        { id: 'DELIVERY' as const, label: businessMode.terminology.orderTypeDelivery, icon: <Truck size={13} />, activeClass: 'bg-rose-600 shadow-rose-500/20' }
      );
    }
    return list;
  }, [orderModes, businessMode]);

  const [showTableSelect, setShowTableSelect] = useState(false);
  const [manualDeliveryCharge, setManualDeliveryCharge] = useState<number>(0);
  const [deliveryChargeType, setDeliveryChargeType] = useState<'FLAT' | 'PERCENT'>('FLAT');
  const [manualPackagingCharge, setManualPackagingCharge] = useState<number>(0);
  const [packagingChargeType, setPackagingChargeType] = useState<'FLAT' | 'PERCENT'>('FLAT');
  const [serviceCharge, setServiceCharge] = useState<number>(0);
  const [serviceChargeType, setServiceChargeType] = useState<'FLAT' | 'PERCENT'>('FLAT');

  // 🏷️ CUSTOM CHARGES STATE
  const [customChargesList, setCustomChargesList] = useState<CustomChargeConfig[]>([]);
  const [selectedCustomCharges, setSelectedCustomCharges] = useState<{ [id: string]: { selected: boolean; value: number; type: 'PERCENT' | 'FLAT'; name: string } }>({});
  const [isAddingNewCharge, setIsAddingNewCharge] = useState(false);
  const [newChargeName, setNewChargeName] = useState("");
  const [newChargeType, setNewChargeType] = useState<'PERCENT' | 'FLAT'>('FLAT');
  const [newChargeValue, setNewChargeValue] = useState<string>("");
  const [isSavingCustomCharge, setIsSavingCustomCharge] = useState(false);
  const [editingChargeId, setEditingChargeId] = useState<string | null>(null);
  const [editChargeName, setEditChargeName] = useState("");
  const [editChargeType, setEditChargeType] = useState<'PERCENT' | 'FLAT'>('FLAT');
  const [editChargeValue, setEditChargeValue] = useState<string>("");

  // Custom charge persistence handler (updates profile API so charges persist)
  const persistCustomCharges = async (updatedList: CustomChargeConfig[]) => {
    setCustomChargesList(updatedList);
    setBusiness(prev => prev ? { ...prev, customCharges: updatedList } : prev);
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(`kravy_custom_charges_${business?.userId || business?.id || "default"}`, JSON.stringify(updatedList));
      }
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: business?.id,
          customCharges: updatedList
        })
      });
      if (!res.ok) {
        console.error("Failed to save custom charges to profile");
      }
    } catch (e) {
      console.error("Error saving custom charges:", e);
    }
  };

  const handleCreateCustomCharge = async () => {
    const trimmed = newChargeName.trim();
    if (!trimmed) {
      toast.error("Please enter a charge name");
      return;
    }
    const val = parseFloat(newChargeValue) || 0;
    if (val < 0) {
      toast.error("Charge value must be positive");
      return;
    }
    setIsSavingCustomCharge(true);
    const newCharge: CustomChargeConfig = {
      id: "chg_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6),
      name: trimmed,
      type: newChargeType,
      value: val,
      isActive: true
    };
    const nextList = [...customChargesList, newCharge];
    await persistCustomCharges(nextList);

    // Automatically select the newly created charge
    setSelectedCustomCharges(prev => ({
      ...prev,
      [newCharge.id]: {
        selected: true,
        value: val,
        type: newChargeType,
        name: trimmed
      }
    }));

    setNewChargeName("");
    setNewChargeValue("");
    setNewChargeType("FLAT");
    setIsAddingNewCharge(false);
    setIsSavingCustomCharge(false);
    toast.success(`Charge "${trimmed}" created & applied!`);
  };

  const handleUpdateCustomCharge = async (id: string) => {
    const trimmed = editChargeName.trim();
    if (!trimmed) {
      toast.error("Charge name cannot be empty");
      return;
    }
    const val = parseFloat(editChargeValue) || 0;
    const nextList = customChargesList.map(c => c.id === id ? { ...c, name: trimmed, type: editChargeType, value: val } : c);
    await persistCustomCharges(nextList);

    // Update if currently selected
    setSelectedCustomCharges(prev => {
      if (!prev[id]) return prev;
      return {
        ...prev,
        [id]: {
          ...prev[id],
          name: trimmed,
          type: editChargeType,
          value: prev[id].selected ? val : prev[id].value
        }
      };
    });

    setEditingChargeId(null);
    toast.success("Charge updated");
  };

  const handleToggleChargeActive = async (charge: CustomChargeConfig) => {
    const nextActive = !charge.isActive;
    const nextList = customChargesList.map(c => c.id === charge.id ? { ...c, isActive: nextActive } : c);
    await persistCustomCharges(nextList);

    if (!nextActive) {
      // Unselect if deactivated
      setSelectedCustomCharges(prev => {
        const copy = { ...prev };
        delete copy[charge.id];
        return copy;
      });
    }
    toast.success(nextActive ? "Charge activated" : "Charge deactivated");
  };

  const handleDeleteCustomCharge = async (id: string) => {
    const nextList = customChargesList.filter(c => c.id !== id);
    await persistCustomCharges(nextList);
    setSelectedCustomCharges(prev => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    toast.success("Charge deleted");
  };

  const toggleSelectCustomCharge = (charge: CustomChargeConfig) => {
    setSelectedCustomCharges(prev => {
      const current = prev[charge.id];
      if (current && current.selected) {
        const copy = { ...prev };
        delete copy[charge.id];
        return copy;
      } else {
        return {
          ...prev,
          [charge.id]: {
            selected: true,
            value: charge.value,
            type: charge.type,
            name: charge.name
          }
        };
      }
    });
  };

  const updateSelectedChargeValue = (id: string, value: number) => {
    setSelectedCustomCharges(prev => {
      if (!prev[id]) return prev;
      return {
        ...prev,
        [id]: {
          ...prev[id],
          value
        }
      };
    });
  };

  const updateSelectedChargeType = (id: string, type: 'PERCENT' | 'FLAT') => {
    setSelectedCustomCharges(prev => {
      if (!prev[id]) return prev;
      return {
        ...prev,
        [id]: {
          ...prev[id],
          type
        }
      };
    });
  };

  const resetForm = async () => {
    setItems([]);
    setCustomerName("");
    setCustomerPhone("");
    setCustomerAddress("");
    setOrderNotes("");
    setSelectedParty(null);
    setUpiTxnRef("");
    setAmountPaid("");
    setPaymentMode("Cash");
    setPaymentStatus("Pending");
    setBuyerGSTIN("");
    setPlaceOfSupply("");
    setAppliedOffer(null);
    setDiscountCode("");
    setDiscountAmt(0);
    setDiscountMode(null);
    setIsKotPrinted(false);
    setCurrentOfflineKotRef(null);
    setCurrentAddonSeq(null);
    setTokenNumber(null);
    tokenNumberRef.current = null;
    setKotNumbers([]);
    kotNumbersRef.current = [];
    idempotencyKeyRef.current = uuidv4();
    setServiceCharge(0);
    setServiceChargeType('FLAT');
    setManualDeliveryCharge(0);
    setDeliveryChargeType('FLAT');
    setManualPackagingCharge(0);
    setPackagingChargeType('FLAT');
    setSelectedCustomCharges({});
    const defaultMode = orderModes.dining ? "DINING" : orderModes.takeaway ? "TAKEAWAY" : "DELIVERY";
    const defaultTable = defaultMode === "DINING" ? "POS" : defaultMode;
    setSelectedTable(defaultTable);
    setOrderType(defaultMode);

    // Generate new bill number for next session
    const now = new Date();
    const dateStr = `${now.getDate().toString().padStart(2, '0')}${(now.getMonth() + 1).toString().padStart(2, '0')}`;
    const rand = Math.floor(Math.random() * 9999).toString().padStart(4, '0');
    setBillNumber(`INV/${dateStr}-${rand}`);
    setBillDate(now.toLocaleString());
    setSyncedOrderId(null);
    setActiveBillId(null);
    activeBillIdRef.current = null;
    setActiveRecordType(null);
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem("kravy_quick_pos_cart");
        localStorage.removeItem("kravy_quick_pos_token");
        localStorage.removeItem("kravy_quick_pos_kot_numbers");
        localStorage.removeItem("kravy_quick_pos_order_id");
        const url = new URL(window.location.href);
        if (url.searchParams.has("resumeBillId")) {
          url.searchParams.delete("resumeBillId");
          window.history.replaceState({}, "", url.toString());
        }
      } catch (e) {}
    }
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const isOutsideSuggestions = suggestionsRef.current && !suggestionsRef.current.contains(event.target as Node);
      const isOutsideCustomerSection = customerSectionRef.current && !customerSectionRef.current.contains(event.target as Node);
      const isOutsideSidebar = checkoutSidebarRef.current && !checkoutSidebarRef.current.contains(event.target as Node);

      if (isOutsideSuggestions) {
        setCustomerSuggestions([]);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function fetchParties() {
    try {
      const res = await fetch("/api/parties");
      if (res.ok) {
        const data = await res.json();
        const arr = Array.isArray(data) ? data : (data.parties || []);
        const normalized = arr.map((p: any) => ({
          ...p,
          id: p.id || p._id
        }));
        setParties(normalized);
      }
    } catch (e) {
      console.error("Failed to fetch parties:", e);
    }
  }

  async function fetchHeldBills() {
    try {
      setHeldBillsLoading(true);
      const res = await fetch("/api/bill-manager?isHeld=true", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const onlyHeld = (data.bills || []).filter((b: any) => b.isHeld);
        setHeldBills(onlyHeld);
      }
    } catch (err) {
      console.error("Fetch held bills error", err);
    } finally {
      setHeldBillsLoading(false);
    }
  }

  useEffect(() => {
    fetchHeldBills();
    fetchParties();
  }, []);

  const [billNumber, setBillNumber] = useState("");
  const [billDate, setBillDate] = useState("");
  const [tokenNumber, setTokenNumber] = useState<number | null>(() => {
    if (typeof window !== "undefined") {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const isTableFlow = urlParams.has("tableId") || urlParams.has("returnTo") || urlParams.has("orderId") || urlParams.has("resumeBillId");
        if (!isTableFlow) {
          const savedToken = localStorage.getItem("kravy_quick_pos_token");
          if (savedToken) return Number(savedToken);
        }
      } catch (e) {}
    }
    return null;
  });
  const tokenNumberRef = useRef<number | null>(tokenNumber);
  const isSavingKotRef = useRef(false);
  const [kotNumbers, setKotNumbers] = useState<number[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const isTableFlow = urlParams.has("tableId") || urlParams.has("returnTo") || urlParams.has("orderId") || urlParams.has("resumeBillId");
        if (!isTableFlow) {
          const savedKots = localStorage.getItem("kravy_quick_pos_kot_numbers");
          if (savedKots) {
            const parsed = JSON.parse(savedKots);
            if (Array.isArray(parsed)) return parsed;
          }
        }
      } catch (e) {}
    }
    return [];
  });
  const kotNumbersRef = useRef<number[]>(kotNumbers);
  const idempotencyKeyRef = useRef<string>(uuidv4());
  const { setOrders } = useTerminalContext();
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    // 🏷️ COMPACT INVOICE NUMBER (Max 16 chars for GST Compliance)
    const now = new Date();
    const dateStr = `${now.getDate().toString().padStart(2, '0')}${(now.getMonth() + 1).toString().padStart(2, '0')}`;
    const rand = Math.floor(Math.random() * 9999).toString().padStart(4, '0');
    setBillNumber(`INV/${dateStr}-${rand}`);
    setBillDate(new Date().toLocaleString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).replace(/\//g, '|').replace(',', ' -'));
  }, []);

  const [prevWalletBalance, setPrevWalletBalance] = useState<number | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [menuLoading, setMenuLoading] = useState(true);

  // Consolidated initialization fetch with Caching
  useEffect(() => {
    async function initPos() {
      // 1. Try to load from Cache first for instant UI
      const cachedMenu =
        localStorage.getItem(menuCacheKey) ||
        localStorage.getItem("kravy_menu_default") ||
        Object.keys(localStorage)
          .find((key) => key.startsWith("kravy_menu_") && localStorage.getItem(key))
          ?.split("\n")
          .map((key) => localStorage.getItem(key))[0] ||
        null;

      if (cachedMenu) {
        try {
          const parsed = JSON.parse(cachedMenu);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setMenuItems(parsed);

            // Auto-derive categories from cache so they show immediately
            const initialCats: any[] = [];
            parsed.forEach((it: any) => {
              if (it.category && !initialCats.find((c: any) => c.id === it.category.id)) {
                initialCats.push({ id: it.category.id, name: it.category.name, sortOrder: it.category.sortOrder || null });
              }
            });
            setCategoriesList(initialCats);

            setMenuLoading(false); // Hide spinner immediately
          }
        } catch (e) { console.error("Cache parse error", e); }
      }

      try {
        // 2. Parallel fetch for latest data
        const fetchOpts = { cache: "no-store" as const, credentials: "include" as const };
        const [itemsRes, catsRes, addonsRes] = await Promise.all([
          fetch(`/api/menu/items?t=${Date.now()}`, fetchOpts),
          fetch(`/api/categories?t=${Date.now()}`, fetchOpts),
          fetch(`/api/menu-editor/addon-groups?t=${Date.now()}`, fetchOpts)
        ]);

        let finalItems: MenuItem[] = [];

        // Process items
        if (itemsRes.ok) {
          const data = await itemsRes.json();
          const mapped = normalizeMenuItems(data || []);
          finalItems = mapped;
          setMenuItems(mapped);

          // Save to cache for next time
          localStorage.setItem(menuCacheKey, JSON.stringify(mapped));
          saveCatalogToLocal({ items: mapped, categories: categoriesList, businessProfile: business }).catch(() => {});

          // Auto-derive categories
          setCategoriesList(prev => {
            const newList = [...prev];
            mapped.forEach((it: any) => {
              if (it.category && !newList.find(c => c.id === it.category.id)) {
                newList.push({ id: it.category.id, name: it.category.name, sortOrder: it.category.sortOrder || null });
              }
            });
            return newList;
          });
        }

        // Process categories
        if (catsRes.ok) {
          const data = await catsRes.json();
          setCategoriesList(prev => {
            const merged = [...prev];
            data.forEach((c: any) => {
              const existing = merged.find(m => m.id === c.id);
              if (existing) {
                existing.sortOrder = c.sortOrder;
              } else {
                merged.push(c);
              }
            });
            return merged.sort((a, b) => {
              if (a.sortOrder != null && b.sortOrder != null) return a.sortOrder - b.sortOrder;
              if (a.sortOrder != null) return -1;
              if (b.sortOrder != null) return 1;
              return (a.name || "").localeCompare(b.name || "");
            });
          });
        }

        // Process addons
        if (addonsRes.ok) {
          const data = await addonsRes.json();
          setAddonGroups(data || []);
        }

      } catch (err) {
        console.error("POS INIT ERROR:", err);
      } finally {
        setMenuLoading(false);
      }
    }
    initPos();
  }, [menuCacheKey]);

  // Compute available zones
  useEffect(() => {
    const itemZones = menuItems.flatMap(i => i.zones || []).filter(Boolean);
    const uniqueZones = Array.from(new Set([...itemZones, ...(business?.zones || [])]));
    setAvailableZones(uniqueZones.sort());
  }, [menuItems, business?.zones]);

  const applyResumedBill = (bill: any) => {
    setActiveBillId(bill.id);
    activeBillIdRef.current = bill.id;
    const recType: "BILL" | "ORDER" = bill.recordType || (bill.billNumber?.startsWith("ORD-") ? "ORDER" : "BILL");
    setActiveRecordType(recType);
    if (recType === "ORDER") {
      setSyncedOrderId(bill.id);
    } else {
      setSyncedOrderId(null);
    }
    if (bill.billNumber) setBillNumber(bill.billNumber);
    if (bill.createdAt) {
      setBillDate(new Date(bill.createdAt).toLocaleString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).replace(/\//g, '|').replace(',', ' -'));
    }
    const rawItemsSum = (bill.items || []).reduce((sum: number, it: any) => sum + (Number(it.qty || it.quantity || 0) * Number(it.rate || it.price || 0)), 0);
    const isMathematicallyExclusive = bill.tax > 0 && bill.total > 0 && Math.abs(bill.total - (rawItemsSum + bill.tax + (bill.deliveryCharges || 0) + (bill.packagingCharges || 0) + (bill.serviceCharge || 0) - (bill.discountAmount || 0))) < 0.5;
    
    setItems((bill.items || []).map((i: any) => ({ 
      id: i.id || i.itemId || i._id || `item-${Math.random().toString(36).substr(2, 9)}`, 
      itemId: i.itemId || i.id,
      name: i.name, 
      qty: Number(i.qty) || Number(i.quantity) || 1, 
      printedQty: Number(i.printedQty) || Number(i.qty) || Number(i.quantity) || 0,
      isNew: false,
      rate: Number(i.rate) || Number(i.price) || 0,
      price: Number(i.rate) || Number(i.price) || 0,
      isCustomRate: i.isCustomRate !== undefined ? Boolean(i.isCustomRate) : true,
      overriddenAmount: i.overriddenAmount !== undefined && i.overriddenAmount !== null ? Number(i.overriddenAmount) : undefined,
      itemDiscountType: i.itemDiscountType,
      itemDiscountValue: i.itemDiscountValue ? Number(i.itemDiscountValue) : undefined,
      notes: i.notes,
      gst: i.gst,
      hsnCode: i.hsnCode,
      taxStatus: i.taxStatus ? i.taxStatus : (isMathematicallyExclusive ? "Without Tax" : "With Tax"),
      kotNumber: i.kotNumber,
      addedAt: i.addedAt
    })));
    setCustomerName(bill.customerName || "");
    setCustomerPhone(bill.customerPhone || "");
    setCustomerAddress(bill.customerAddress || "");
    if (bill.paymentMode && bill.paymentMode.startsWith("Split (")) {
      setPaymentMode("Split");
      const mStr = bill.paymentMode;
      const c = mStr.match(/Cash:\s*[^\d\s]*([\d.]+)/);
      const u = mStr.match(/UPI:\s*[^\d\s]*([\d.]+)/);
      const cd = mStr.match(/Card:\s*[^\d\s]*([\d.]+)/);
      const w = mStr.match(/Wallet:\s*[^\d\s]*([\d.]+)/);
      if (c) setSplitCash(Number(c[1]));
      if (u) setSplitUpi(Number(u[1]));
      if (cd) setSplitCard(Number(cd[1]));
      if (w) setSplitWallet(Number(w[1]));
    } else {
      setPaymentMode(bill.paymentMode || "Cash");
    }
    const normalizedResumedStatus = (bill.paymentStatus || "").toUpperCase() === "PAID" ? "Paid" : (bill.paymentStatus === "Pending" ? "Pending" : "Paid");
    setPaymentStatus(normalizedResumedStatus as "Paid" | "Pending");
    
    // Exact restoration of amount paid (If bill was HELD, do not force paid:0 to prevent fake due)
    if (bill.isHeld || bill.paymentStatus === "HELD") {
      setAmountPaid("");
    } else if (bill.amountPaid !== undefined && bill.amountPaid !== null) {
      setAmountPaid(bill.amountPaid);
    } else {
      setAmountPaid(0);
    }
    
    setUpiTxnRef(bill.upiTxnRef || "");
    setBuyerGSTIN(bill.buyerGSTIN || "");
    setPlaceOfSupply(bill.placeOfSupply || "");
    const table = bill.tableName || "POS";
    setSelectedTable(table);
    if (table === "TAKEAWAY") setOrderType("TAKEAWAY");
    else if (table === "DELIVERY") setOrderType("DELIVERY");
    else setOrderType("DINING");
    setOrderNotes(bill.notes || bill.auditNote || "");
    setServiceCharge(bill.serviceCharge || 0);
    setManualDeliveryCharge(bill.deliveryCharges || 0);
    setManualPackagingCharge(bill.packagingCharges || 0);
    if (bill.tokenNumber) {
      setTokenNumber(bill.tokenNumber);
      tokenNumberRef.current = bill.tokenNumber;
    }
    if (bill.kotNumbers && Array.isArray(bill.kotNumbers)) {
      setKotNumbers(bill.kotNumbers);
      kotNumbersRef.current = bill.kotNumbers;
    }
    if (bill.idempotencyKey) {
      idempotencyKeyRef.current = bill.idempotencyKey;
    }
  };

  const handleResumeHeldBill = async (billOrId: any) => {
    try {
      let bill = typeof billOrId === "object" ? billOrId : null;
      const billId = bill?.id || billOrId;
      if (!bill || !bill.items) {
        const res = await fetch(`/api/bill-manager/${billId}`, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          bill = data.bill ?? data;
        }
      }
      if (bill) {
        applyResumedBill(bill);
        setShowHeldBills(false);
        if (typeof window !== "undefined") {
          try {
            const url = new URL(window.location.href);
            url.searchParams.set("resumeBillId", bill.id);
            window.history.replaceState({}, "", url.toString());
          } catch (e) {}
        }
        kravy.success();
        toast.info(`Resumed Bill #${bill.billNumber || ""}`);
      }
    } catch (err) {
      console.error("Failed to resume held bill:", err);
      toast.error("Could not resume bill");
    }
  };


  useEffect(() => {
    if (!resumeBillId) return;
    async function loadHeldBill() {
      try {
        const res = await fetch(`/api/bill-manager/${resumeBillId}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const bill = data.bill ?? data;
        setActiveBillId(bill.id);
        const rawItemsSum = (bill.items || []).reduce((sum: number, it: any) => sum + (Number(it.qty || it.quantity || 0) * Number(it.rate || it.price || 0)), 0);
        const isMathematicallyExclusive = bill.tax > 0 && bill.total > 0 && Math.abs(bill.total - (rawItemsSum + bill.tax + (bill.deliveryCharges || 0) + (bill.packagingCharges || 0) + (bill.serviceCharge || 0) - (bill.discountAmount || 0))) < 0.5;

        setItems((bill.items || []).map((i: any) => ({
          id: i.id || i.itemId || i._id || `item-${Math.random().toString(36).substr(2, 9)}`,
          itemId: i.itemId || i.id,
          name: i.name,
          qty: Number(i.qty) || Number(i.quantity) || 1,
          printedQty: Number(i.printedQty) || Number(i.qty) || Number(i.quantity) || 0,
          isNew: false,
          rate: Number(i.rate) || Number(i.price) || 0,
          price: Number(i.rate) || Number(i.price) || 0,
          isCustomRate: i.isCustomRate !== undefined ? Boolean(i.isCustomRate) : true,
          overriddenAmount: i.overriddenAmount !== undefined && i.overriddenAmount !== null ? Number(i.overriddenAmount) : undefined,
          itemDiscountType: i.itemDiscountType,
          itemDiscountValue: i.itemDiscountValue ? Number(i.itemDiscountValue) : undefined,
          notes: i.notes,
          gst: i.gst,
          hsnCode: i.hsnCode,
          taxStatus: i.taxStatus ? i.taxStatus : (isMathematicallyExclusive ? "Without Tax" : "With Tax"),
          kotNumber: i.kotNumber,
          addedAt: i.addedAt
        })));
        setCustomerName(bill.customerName || "");
        setCustomerPhone(bill.customerPhone || "");
        if (bill.paymentMode && bill.paymentMode.startsWith("Split (")) {
          setPaymentMode("Split");
          const mStr = bill.paymentMode;
          // Make parsing currency-symbol agnostic to support historic bills
          const c = mStr.match(/Cash:\s*[^\d\s]*([\d.]+)/);
          const u = mStr.match(/UPI:\s*[^\d\s]*([\d.]+)/);
          const cd = mStr.match(/Card:\s*[^\d\s]*([\d.]+)/);
          const w = mStr.match(/Wallet:\s*[^\d\s]*([\d.]+)/);
          if (c) setSplitCash(Number(c[1]));
          if (u) setSplitUpi(Number(u[1]));
          if (cd) setSplitCard(Number(cd[1]));
          if (w) setSplitWallet(Number(w[1]));
        } else {
          setPaymentMode(bill.paymentMode || "Cash");
        }
        const normalizedHeldStatus = (bill.paymentStatus || "").toUpperCase() === "PAID" ? "Paid" : (bill.paymentStatus === "Pending" ? "Pending" : "Paid");
        setPaymentStatus(normalizedHeldStatus as "Paid" | "Pending");

        // Exact restoration of amount paid (If bill was HELD, do not force paid:0 to prevent fake due)
        if (bill.isHeld || bill.paymentStatus === "HELD") {
          setAmountPaid("");
        } else if (bill.amountPaid !== undefined && bill.amountPaid !== null) {
          setAmountPaid(bill.amountPaid);
        } else {
          setAmountPaid(0);
        }

        setUpiTxnRef(bill.upiTxnRef || "");
        setBuyerGSTIN(bill.buyerGSTIN || "");
        setPlaceOfSupply(bill.placeOfSupply || "");
        const table = bill.tableName || "POS";
        setSelectedTable(table);
        if (table === "TAKEAWAY") setOrderType("TAKEAWAY");
        else if (table === "DELIVERY") setOrderType("DELIVERY");
        else setOrderType("DINING");
        setOrderNotes(bill.notes || bill.auditNote || "");
        setServiceCharge(bill.serviceCharge || 0);
        setManualDeliveryCharge(bill.deliveryCharges || 0);
        setManualPackagingCharge(bill.packagingCharges || 0);
      } catch (err) {
        console.error("RESUME BILL ERROR:", err);
      }
    }
    loadHeldBill();
  }, [resumeBillId]);

  useEffect(() => {
    const tableId = searchParams.get("tableId");
    const tableName = searchParams.get("tableName");
    const orderId = searchParams.get("orderId");
    const returnTo = searchParams.get("returnTo");

    if (tableName) {
      setSelectedTable(tableName);
      setOrderType("DINING");
    } else if (!tableId && !returnTo && !resumeBillId) {
      // Pure Quick POS Billing without table context: ensure table is not a lingering floor table
      setSelectedTable("POS");
    }

    if (!orderId) {
      setSyncedOrderId(null);
      if (tableId || returnTo) {
        // Starting a fresh/new order from Floor Management / Tables: ensure cart starts clean
        setItems([]);
      }
    }

    if (orderId) {
      async function loadActiveOrder() {
        // ✅ Instant Edit Handoff: Check for cached order first
        const cachedStr = sessionStorage.getItem("quick_pos_handoff_order");
        if (cachedStr) {
          try {
            const cachedOrder = JSON.parse(cachedStr);
            if (cachedOrder.id === orderId) {
              setSyncedOrderId(cachedOrder.id);
              const activeCachedItems = (cachedOrder.items || []).filter((i: any) => !i.isCancelled && i.itemStatus !== "CANCELLED");
              setItems(activeCachedItems.map((i: any) => ({
                id: i.itemId || i.id || i._id || `item-${Math.random().toString(36).substr(2, 9)}`,
                itemId: i.itemId || i.id,
                name: i.name,
                qty: Number(i.quantity || i.qty || 0),
                printedQty: Number(i.quantity || i.qty || 0),
                rate: Number(i.price || i.rate || 0),
                gst: i.gst,
                taxStatus: i.taxStatus || "Without Tax",
                isNew: false,
                kotNumber: i.kotNumber,
                isPrepared: !!i.isPrepared,
                preparedAt: i.preparedAt,
                addedAt: i.addedAt
              })));
              setCustomerName(cachedOrder.customerName || "");
              setCustomerPhone(cachedOrder.customerPhone || "");
              setOrderNotes(cachedOrder.notes || "");
              setTokenNumber(cachedOrder.tokenNumber || null);
              tokenNumberRef.current = cachedOrder.tokenNumber || null;
              const tkList1 = cachedOrder.kotNumbers || (cachedOrder.tokenNumber ? [cachedOrder.tokenNumber] : []);
              setKotNumbers(tkList1);
              kotNumbersRef.current = tkList1;

              // Clean up to avoid stale data on next visit
              sessionStorage.removeItem("quick_pos_handoff_order");
            }
          } catch (e) { console.error("Cache parse error", e); }
        }

        try {
          const res = await fetch(`/api/orders/${orderId}`);
          if (!res.ok) return;
          const data = await res.json();
          const order = data.order;
          if (!order) return;

          setSyncedOrderId(order.id);
          const activeOrderItems = (order.items || []).filter((it: any) => !it.isCancelled && it.itemStatus !== "CANCELLED");
          const rawItemsSum = activeOrderItems.reduce((sum: number, it: any) => sum + (Number(it.quantity || it.qty || 0) * Number(it.price || it.rate || 0)), 0);
          const isMathematicallyExclusive = order.tax > 0 && order.total > 0 && Math.abs(order.total - (rawItemsSum + order.tax + (order.deliveryCharges || 0) + (order.packagingCharges || 0) + (order.serviceCharge || 0) - (order.discountAmount || 0))) < 0.5;

          setItems(activeOrderItems.map((i: any) => ({
            id: i.itemId || i.id || i._id || `item-${Math.random().toString(36).substr(2, 9)}`,
            itemId: i.itemId || i.id,
            name: i.name,
            qty: Number(i.quantity || i.qty || 0),
            printedQty: Number(i.quantity || i.qty || 0),
            rate: Number(i.price || i.rate || 0),
            gst: i.gst,
            taxStatus: i.taxStatus ? i.taxStatus : (isMathematicallyExclusive ? "Without Tax" : "With Tax"),
            isNew: false,
            kotNumber: i.kotNumber,
            isPrepared: !!i.isPrepared,
            preparedAt: i.preparedAt,
            addedAt: i.addedAt
          })));
          setCustomerName(order.customerName || "");
          setCustomerPhone(order.customerPhone || "");
          setOrderNotes(order.notes || "");
          setTokenNumber(order.tokenNumber || null);
          tokenNumberRef.current = order.tokenNumber || null;
          const tkList2 = order.kotNumbers || (order.tokenNumber ? [order.tokenNumber] : []);
          setKotNumbers(tkList2);
          kotNumbersRef.current = tkList2;
        } catch (err) {
          console.error("LOAD ORDER ERROR:", err);
        }
      }
      loadActiveOrder();
    }
  }, [searchParams]);

  // Sync activeZone with selectedTable's zone
  useEffect(() => {
    if (business?.multiZoneMenuEnabled && selectedTable && tables.length > 0) {
      if (["POS", "TAKEAWAY", "DELIVERY"].includes(selectedTable)) {
        // Use localStorage default if available for direct visits
        const savedDefault = localStorage.getItem('kravy_default_zone');
        if (savedDefault && availableZones.includes(savedDefault)) {
          if (activeZone !== savedDefault) setActiveZone(savedDefault);
        } else if (activeZone !== "All") {
          setActiveZone("All");
        }
      } else {
        const tableObj = tables.find(t => t.name === selectedTable);
        const tZone = tableObj?.zone;
        if (tZone && tZone.toUpperCase() !== "DEFAULT" && activeZone === "All") {
          setActiveZone(tZone);
        }
      }
    }
  }, [selectedTable, tables, business?.multiZoneMenuEnabled]);

  // Show all categories in the current zone
  const categories = useMemo(() => {
    let validCats: any[] = [...categoriesList];

    // Fallback: if categoriesList is empty but we have items, derive from items
    if (validCats.length === 0 && menuItems.length > 0) {
      const dynamicCats = new Map<string, any>();
      menuItems.forEach(i => {
        if (i.category?.name && !dynamicCats.has(i.category.name)) {
          dynamicCats.set(i.category.name, { name: i.category.name, sortOrder: (i.category as any).sortOrder || null });
        }
      });
      validCats = Array.from(dynamicCats.values());
    }

    // Sort logic
    validCats.sort((a, b) => {
      if (a.sortOrder != null && b.sortOrder != null) return (a.sortOrder as number) - (b.sortOrder as number);
      if (a.sortOrder != null) return -1;
      if (b.sortOrder != null) return 1;
      return (a.name || "").localeCompare(b.name || "");
    });

    const cats = Array.from(new Set(validCats.map(c => c.name))).filter(Boolean);

    // Only keep categories that have at least one active item in the current zone
    // OR if the category itself has the current zone explicitly selected
    const activeCats = cats.filter(catName => {
      // ✅ Global Zone: Always show all categories
      if (activeZone === "All") return true;

      const catObj = validCats.find(c => c.name === catName);
      if (catObj?.zones?.some((z: string) => z.trim().toUpperCase() === activeZone.trim().toUpperCase())) {
        return true;
      }
      return menuItems.some(i =>
        i.isActive !== false &&
        i.category?.name === catName &&
        (activeZone === "All" || i.zones?.some((z: string) => z.trim().toUpperCase() === activeZone.trim().toUpperCase()))
      );
    });

    const hasUncategorised = menuItems.some(i =>
      !i.category?.name &&
      i.isActive !== false &&
      (activeZone === "All" || i.zones?.some(z => z.trim().toUpperCase() === activeZone.trim().toUpperCase()))
    );

    if (hasUncategorised && !activeCats.includes("Uncategorised")) {
      activeCats.push("Uncategorised");
    }

    return activeCats;
  }, [categoriesList, activeZone, menuItems]);

  const invSettings = useMemo(() => getInventorySettings(business), [business]);

  const filteredMenuItems = useMemo(() => {
    const rawFiltered = menuItems
      .filter((i) => i.isActive !== false) // 🛡️ Filter Offline Items
      .filter((i) => (activeCategory === "All" || searchQuery.trim() !== "") ? true : i.category?.name === activeCategory)
      .filter((i) => i.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) || (i.shortCode && String(i.shortCode).toLowerCase().includes(searchQuery.trim().toLowerCase())))
      .filter((i) => {
        if (activeZone !== "All") {
          return i.zones?.some(z => z.trim().toUpperCase() === activeZone.trim().toUpperCase());
        }

        // If activeZone is "All" (Global), show all items!
        return true;
      });

    // 🚀 Apply Virtual Grouping for items with parenthetical variants (e.g. Small, Medium, Large, Half, Full)
    const enableVirtualGroupVariants = (business as any)?.enableVirtualGroupVariants !== false && (business as any)?.printSettings?.enableVirtualGroupVariants !== false;
    if (!enableVirtualGroupVariants) {
      return rawFiltered;
    }

    const grouped: Record<string, MenuItem[]> = {};
    rawFiltered.forEach(it => {
      let baseName = it.name;
      let cleanedName = it.name.replace(/\s*\((V|NV|Egg|R)\)\s*/gi, " ").trim();
      const suffixMatch = cleanedName.match(/\s*\(([^)]+)\)\s*$/i);
      if (suffixMatch) {
        baseName = cleanedName.substring(0, suffixMatch.index).trim();
      }
      if (!grouped[baseName]) grouped[baseName] = [];
      grouped[baseName].push(it);
    });

    const finalItems: MenuItem[] = [];
    Object.entries(grouped).forEach(([baseName, group]) => {
      const hasVariant = group.some(i => i.name.trim() !== baseName.trim());

      if (group.length === 1 && !hasVariant) {
        finalItems.push(group[0]);
      } else {
        const minPrice = Math.min(...group.map(i => Number(i.price) || 0));
        const groupStocks = group.map(i => i.currentStock).filter((s): s is number => typeof s === "number" && !isNaN(s));
        const virtualCurrentStock = groupStocks.length > 0 ? groupStocks.reduce((a, b) => a + b, 0) : null;
        const virtualVariants = [{
          id: 'virtual_group',
          groupName: 'Size / Portion',
          type: 'radio',
          required: true,
          options: group.map(i => {
            let cleanedName = i.name.replace(/\s*\((V|NV|Egg|R)\)\s*/gi, " ").trim();
            const match = cleanedName.match(/\(([^)]+)\)\s*$/)?.[1] || cleanedName;
            let niceName = match.trim();
            if (niceName.toUpperCase() === 'F' || niceName.toUpperCase() === 'FULL') niceName = 'Full Portion';
            if (niceName.toUpperCase() === 'H' || niceName.toUpperCase() === 'HALF') niceName = 'Half Portion';
            if (niceName.toUpperCase() === 'S' || niceName.toUpperCase() === 'SMALL') niceName = 'Small';
            if (niceName.toUpperCase() === 'R' || niceName.toUpperCase() === 'REGULAR') niceName = 'Regular';
            if (niceName.toUpperCase() === 'M' || niceName.toUpperCase() === 'MEDIUM') niceName = 'Medium';
            if (niceName.toUpperCase() === 'L' || niceName.toUpperCase() === 'LARGE') niceName = 'Large';

            return {
              id: i.id,
              name: niceName,
              price: Number(i.price) || 0,
              originalId: i.id,
              imageUrl: i.imageUrl || null,
              gst: i.gst,
              hsnCode: i.hsnCode,
              taxStatus: i.taxStatus,
              fullName: i.name
            };
          })
        }];
        finalItems.push({
          ...group[0],
          id: "virtual_" + baseName,
          name: baseName,
          price: minPrice,
          variants: virtualVariants,
          isVirtualGroup: true,
          groupedItems: group,
          currentStock: virtualCurrentStock
        } as any);
      }
    });

    return finalItems;
  }, [menuItems, activeCategory, searchQuery, business, selectedTable, tables, activeZone]);

  // ⚡ Memoized Category Grouping Map: Eliminates repeated O(N) full-menu filtering inside category render loop
  const itemsByCategory = useMemo(() => {
    const map = new Map<string, MenuItem[]>();
    for (const item of filteredMenuItems) {
      const cat = item.category?.name || "Uncategorised";
      let list = map.get(cat);
      if (!list) {
        list = [];
        map.set(cat, list);
      }
      list.push(item);
    }
    return map;
  }, [filteredMenuItems]);

  /* ================= CART ================= */
  function addToCart(item: MenuItem) {
    if (searchQuery) setSearchQuery(""); // 🚀 Auto-clear search/shortcode input on item add/select

    const itemAddons = addonGroups.filter(ag => (ag.itemIds || []).includes(item.id));
    const hasVariants = item.variants && Array.isArray(item.variants) && item.variants.length > 0;
    const hasAddons = itemAddons.length > 0;

    if (hasVariants || hasAddons) {
      // Normalize variants if they are in the old/app format
      let normalizedVariants = item.variants || [];
      if (hasVariants) {
        const isAppFormat = normalizedVariants.some((v: any) => !v.options);
        if (isAppFormat) {
          normalizedVariants = [
            {
              id: 'legacy_app_group',
              groupName: 'Options',
              type: 'radio',
              required: false,
              options: normalizedVariants.map((v: any, i: number) => ({
                id: v.id || `opt_${i}`,
                name: v.name || v.groupName || `Option ${i + 1}`,
                price: v.price || 0
              }))
            }
          ];
        }
      }

      setVariantModalItem({ ...item, variants: normalizedVariants, addons: itemAddons } as any);
      setSelectedVariants({});
      return;
    }

    const isClothingMeasurement =
      /fashion|clothing|fabric|textile/i.test(String((business as any)?.businessType || "")) ||
      Boolean((item as any).isMeasurementBased) ||
      /clothing|fabric|textile|cloth/i.test(String((item as any).category?.name || (item as any).categoryName || "")) ||
      ["meter", "metre", "m", "feet", "ft", "inch", "cm"].includes(String((item as any).unit || "").toLowerCase());

    if (isClothingMeasurement) {
      setMeasurementModalItem(item);
      setMeasurementDesc(item.name);
      setMeasurementQty("1.00");
      setMeasurementUnit((item as any).unit || "Meter");
      setMeasurementRate(String(item.price || 0));
      return;
    }

    setItems((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        kravy.click(); // item already in cart — just increase qty
        return prev.map((i) => i.id === item.id ? { ...i, qty: i.qty + 1, isNew: (i.qty + 1) > (i.printedQty || 0) } : i);
      }
      kravy.add(); // new item added — bigger pop sound
      return [...prev, {
        id: item.id,
        itemId: item.id,
        name: item.name,
        qty: 1,
        printedQty: 0,
        rate: item.price,
        gst: item.gst ?? null,
        hsnCode: item.hsnCode || "",
        taxStatus: item.taxStatus || "Without Tax",
        isNew: true
      }];
    });
  }

  const handleBarcodeScan = (code: string) => {
    const item = menuItems.find(m =>
      (m.inventoryCode && m.inventoryCode.toUpperCase() === code.toUpperCase()) ||
      m.id.toUpperCase().endsWith(code.toUpperCase()) ||
      (m as any).barcode?.toUpperCase() === code.toUpperCase()
    );

    if (!item) {
      toast.error(`Item not found for barcode: ${code}`);
      kravy.error();
      return;
    }

    addToCart(item);
    toast.success(`Added ${item.name} via barcode scanner`);
  };

  useBarcodeScanner({ onScan: handleBarcodeScan });

  function confirmVariantAddToCart() {
    if (!variantModalItem) return;

    // validate required variants
    const variantsList = variantModalItem.variants || [];
    for (let vgIndex = 0; vgIndex < variantsList.length; vgIndex++) {
      const vg = variantsList[vgIndex];
      if (vg.required) {
        const vgId = vg.id || vg.groupName || `group_${vgIndex}`;
        const sel = selectedVariants[vgId];
        if (!sel || sel.length === 0) {
          toast.error(`Please select an option for ${vg.groupName || vg.name || "this group"}`);
          return;
        }
      }
    }

    // validate addons
    const addonsList = (variantModalItem as any).addons || [];
    for (const ag of addonsList) {
      const minSel = ag.minSelection || ag.minSelections || (ag.isCompulsory ? 1 : 0);
      if (minSel > 0) {
        const sel = selectedVariants[`ag_${ag.id}`] || [];
        if (sel.length < minSel) {
          toast.error(`Please select at least ${minSel} option(s) for ${ag.name}`);
          return;
        }
      }
    }

    // calculate additional price and form the variant string
    let additionalPrice = 0;
    let addonsPrice = 0;
    let variantDescParts: string[] = [];
    let selectedOptObj: any = null;

    Object.entries(selectedVariants).forEach(([key, opts]) => {
      opts.forEach(opt => {
        if (key.startsWith('ag_')) {
          addonsPrice += Number(opt.price || 0);
        } else {
          additionalPrice += Number(opt.price || 0);
          selectedOptObj = opt;
        }
        variantDescParts.push(opt.name);
      });
    });

    const isVirtual = (variantModalItem as any).isVirtualGroup;
    let itemToAddId = `${variantModalItem.id}-${variantDescParts.sort().join("-")}`;
    let itemToAddName = variantModalItem.name + (variantDescParts.length > 0 ? ` (${variantDescParts.join(", ")})` : "");
    let itemRate = (additionalPrice > 0 ? additionalPrice : (variantModalItem.price || 0)) + addonsPrice;
    let itemGst = variantModalItem.gst ?? null;
    let itemHsn = variantModalItem.hsnCode || "";
    let itemTaxStatus = variantModalItem.taxStatus || "Without Tax";

    if (isVirtual && selectedOptObj) {
      itemToAddId = selectedOptObj.originalId || selectedOptObj.id || variantModalItem.id;
      itemToAddName = selectedOptObj.fullName || itemToAddName;
      itemRate = Number(selectedOptObj.price) || itemRate;
      if (selectedOptObj.gst !== undefined) itemGst = selectedOptObj.gst;
      if (selectedOptObj.hsnCode !== undefined) itemHsn = selectedOptObj.hsnCode;
      if (selectedOptObj.taxStatus !== undefined) itemTaxStatus = selectedOptObj.taxStatus;
    }

    setItems((prev) => {
      const existing = prev.find((i) => i.id === itemToAddId);
      if (existing) {
        kravy.click();
        return prev.map((i) => i.id === itemToAddId ? { ...i, qty: i.qty + 1, isNew: (i.qty + 1) > (i.printedQty || 0) } : i);
      }
      kravy.add();
      return [...prev, {
        id: itemToAddId,
        itemId: isVirtual && selectedOptObj ? (selectedOptObj.originalId || selectedOptObj.id || variantModalItem.id) : variantModalItem.id,
        name: itemToAddName,
        qty: 1,
        printedQty: 0,
        rate: itemRate,
        gst: itemGst,
        hsnCode: itemHsn,
        taxStatus: itemTaxStatus,
        isNew: true
      }];
    });

    setVariantModalItem(null);
  }

  function reduceFromCart(itemId: string) {
    setItems((prev) => {
      const current = prev.find(i => i.id === itemId);
      if (current && current.qty <= 1) kravy.trash(); // last one removed
      else kravy.remove(); // qty decreased
      return prev.map((i) => i.id === itemId ? { ...i, qty: i.qty - 1, isNew: (i.qty - 1) > (i.printedQty || 0) } : i).filter((i) => i.qty > 0);
    });
  }

  function addAddonToCart(addon: any, groupName: string, catContext?: string) {
    kravy.add();
    const fullName = catContext
      ? `${addon.name} (${groupName} - ${catContext})`
      : `${addon.name} (${groupName})`;

    setItems((prev) => {
      const existing = prev.find(i => i.name === fullName);
      if (existing) {
        return prev.map(i => i.name === fullName ? { ...i, qty: i.qty + 1, isNew: (i.qty + 1) > (i.printedQty || 0) } : i);
      }
      return [
        ...prev,
        {
          id: `addon-${Math.random().toString(36).substr(2, 9)}`,
          name: fullName,
          qty: 1,
          rate: addon.price || 0,
          gst: null,
          hsnCode: "",
          taxStatus: "Without Tax"
        }
      ];
    });
    toast.success(`Added ${addon.name}`);
  }

  function reduceAddonFromCart(addonName: string, groupName: string, catContext?: string) {
    const fullName = catContext
      ? `${addonName} (${groupName} - ${catContext})`
      : `${addonName} (${groupName})`;

    setItems((prev) => {
      const existing = prev.find(i => i.name === fullName);
      if (!existing) return prev;

      if (existing.qty <= 1) {
        kravy.trash();
        return prev.filter(i => i.name !== fullName);
      } else {
        kravy.remove();
        return prev.map(i => i.name === fullName ? { ...i, qty: i.qty - 1, isNew: (i.qty - 1) > (i.printedQty || 0) } : i);
      }
    });
  }

  /* ================= CUSTOMER ================= */
  const [showCustomer, setShowCustomer] = useState(false);
  const [showMobileCustomerModal, setShowMobileCustomerModal] = useState(false);
  const [saveAsRegularCustomer, setSaveAsRegularCustomer] = useState(false);
  const [modalCustomerSuggestions, setModalCustomerSuggestions] = useState<any[]>([]);
  const [isSearchingCustomer, setIsSearchingCustomer] = useState(false);
  const [showSuggestionsDropdown, setShowSuggestionsDropdown] = useState(false);
  const modalSearchTimeoutRef = useRef<any>(null);

  // Search function specifically for Add Details popup with live search on name or phone
  const searchModalCustomers = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) {
      setModalCustomerSuggestions([]);
      setShowSuggestionsDropdown(false);
      setIsSearchingCustomer(false);
      return;
    }

    const cleanNum = trimmed.replace(/[^\d+]/g, "");
    const localMatches = parties.filter(p => {
      const matchPhone = cleanNum.length > 0 && p.phone && p.phone.replace(/[^\d+]/g, "").includes(cleanNum);
      const matchName = p.name && p.name.toLowerCase().includes(trimmed.toLowerCase());
      return matchPhone || matchName;
    });

    setModalCustomerSuggestions(localMatches.slice(0, 8));
    setShowSuggestionsDropdown(true);

    if (modalSearchTimeoutRef.current) clearTimeout(modalSearchTimeoutRef.current);
    if (trimmed.length >= 2) {
      setIsSearchingCustomer(true);
      modalSearchTimeoutRef.current = setTimeout(async () => {
        try {
          const res = await fetch(`/api/parties?search=${encodeURIComponent(trimmed)}`);
          if (res.ok) {
            const data = await res.json();
            setModalCustomerSuggestions(prev => {
              const map = new Map();
              prev.forEach(p => map.set(p.id || p.phone, p));
              (data || []).forEach((p: any) => map.set(p.id || p.phone, p));
              return Array.from(map.values()).slice(0, 8);
            });
          }
        } catch (e) {
        } finally {
          setIsSearchingCustomer(false);
        }
      }, 300);
    } else {
      setIsSearchingCustomer(false);
    }
  };
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [isKotPrinted, setIsKotPrinted] = useState(false);
  const [buyerGSTIN, setBuyerGSTIN] = useState("");
  const [placeOfSupply, setPlaceOfSupply] = useState("");
  const [selectedParty, setSelectedParty] = useState<any | null>(null);
  const searchTimeoutRef = useRef<any>(null);

  const handleCustomerPhoneChange = (val: string) => {
    setCustomerPhone(val);
    setSelectedParty(null); // Clear selected party if manual edit
    if (val.length >= 3) {
      const cleanValPhone = val.replace(/[^\d+]/g, "");
      const filtered = parties.filter(p =>
        (cleanValPhone.length > 0 ? p.phone.includes(cleanValPhone) : p.phone.includes(val)) ||
        p.name.toLowerCase().includes(val.toLowerCase()) ||
        p.address?.toLowerCase().includes(val.toLowerCase())
      );
      setCustomerSuggestions(filtered.slice(0, 5));

      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
      searchTimeoutRef.current = setTimeout(async () => {
        try {
          const res = await fetch(`/api/parties?search=${encodeURIComponent(val)}`);
          if (res.ok) {
            const data = await res.json();
            setCustomerSuggestions(prev => {
              const merged = [...prev];
              data.forEach((p: any) => {
                if (!merged.find(m => m.id === p.id)) merged.push(p);
              });
              return merged.slice(0, 5);
            });
          }
        } catch (e) { }
      }, 500);
    } else {
      setCustomerSuggestions([]);
    }
  };

  const handleCustomerNameChange = (val: string) => {
    setCustomerName(val);
    setSelectedParty(null); // Clear selected party if manual edit
    if (val.length >= 2) {
      const cleanValPhone = val.replace(/[^\d+]/g, "");
      const filtered = parties.filter(p =>
        p.name.toLowerCase().includes(val.toLowerCase()) ||
        (cleanValPhone.length > 0 ? p.phone.includes(cleanValPhone) : p.phone.includes(val)) ||
        p.address?.toLowerCase().includes(val.toLowerCase())
      );
      setCustomerSuggestions(filtered.slice(0, 5));

      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
      searchTimeoutRef.current = setTimeout(async () => {
        try {
          const res = await fetch(`/api/parties?search=${encodeURIComponent(val)}`);
          if (res.ok) {
            const data = await res.json();
            setCustomerSuggestions(prev => {
              const merged = [...prev];
              data.forEach((p: any) => {
                if (!merged.find(m => m.id === p.id)) merged.push(p);
              });
              return merged.slice(0, 5);
            });
          }
        } catch (e) { }
      }, 500);
    } else {
      setCustomerSuggestions([]);
    }
  };

  const selectCustomer = (p: any) => {
    setCustomerName(p.name);
    setCustomerPhone(p.phone || "");
    setCustomerAddress(p.address || "");
    setSelectedParty(p);
    setCustomerSuggestions([]);
    kravy.success();
    toast.success(`Customer ${p.name} selected`, {
      description: "Details auto-filled instantly",
      duration: 2000
    });
  };

  const openItemEditModal = (item: BillItem) => {
    setEditingCartItem(item);
    setModalItemQty(String(item.qty || 1));
    setModalItemRate(String(item.rate ?? 0));
    setModalItemNotes(item.notes || "");
    setModalItemGst(item.gst !== undefined && item.gst !== null ? String(item.gst) : "");
    if (item.itemDiscountType === 'PERCENT' && item.itemDiscountValue) {
      setModalItemDiscountPercent(String(item.itemDiscountValue));
      const gross = (item.qty || 1) * (item.rate ?? 0);
      setModalItemDiscountFlat(String(((gross * item.itemDiscountValue) / 100).toFixed(2)));
    } else if (item.itemDiscountType === 'FLAT' && item.itemDiscountValue) {
      setModalItemDiscountFlat(String(item.itemDiscountValue));
      const gross = (item.qty || 1) * (item.rate ?? 0);
      setModalItemDiscountPercent(gross > 0 ? String(((item.itemDiscountValue / gross) * 100).toFixed(2)) : "");
    } else {
      setModalItemDiscountPercent("");
      setModalItemDiscountFlat("");
    }
  };

  const saveItemEditModal = () => {
    if (!editingCartItem) return;
    const qtyNum = parseFloat(modalItemQty) || 1;
    const rateNum = parseFloat(modalItemRate) >= 0 ? parseFloat(modalItemRate) : (editingCartItem.rate ?? 0);
    
    let discType: 'PERCENT' | 'FLAT' | undefined = undefined;
    let discVal: number | undefined = undefined;
    if (modalItemDiscountPercent && parseFloat(modalItemDiscountPercent) > 0) {
      discType = 'PERCENT';
      discVal = parseFloat(modalItemDiscountPercent);
    } else if (modalItemDiscountFlat && parseFloat(modalItemDiscountFlat) > 0) {
      discType = 'FLAT';
      discVal = parseFloat(modalItemDiscountFlat);
    }

    setItems((prev) =>
      prev.map((it) => {
        if (it.id === editingCartItem.id) {
          return {
            ...it,
            qty: qtyNum,
            rate: rateNum,
            price: rateNum,
            isCustomRate: true,
            notes: modalItemNotes.trim() || undefined,
            itemDiscountType: discType,
            itemDiscountValue: discVal,
            overriddenAmount: undefined,
          };
        }
        return it;
      })
    );
    kravy.success();
    toast.success(`${editingCartItem.name} updated!`);
    setEditingCartItem(null);
  };

  /* ================= UNDO TOAST STATE ================= */
  const [undoToast, setUndoToast] = useState<{
    id: string;
    item: BillItem;
    index: number;
  } | null>(null);
  const undoTimerRef = useRef<NodeJS.Timeout | null>(null);

  /* ================= CART STATE ================= */
  const [items, setItems] = useState<BillItem[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const isTableFlow = urlParams.has("tableId") || urlParams.has("returnTo") || urlParams.has("orderId") || urlParams.has("resumeBillId");
        
        // Only restore quick pos cart if we are on pure Quick POS Billing
        if (!isTableFlow) {
          const saved = localStorage.getItem("kravy_quick_pos_cart");
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
          }
        }
      } catch (e) {
        console.error("Failed to load saved cart", e);
      }
    }
    return [];
  });

  // Sync cart items, tokenNumber, and kotNumbers to localStorage so tab changes or navigating away don't lose the Quick POS cart
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const isTableFlow = searchParams.has("tableId") || searchParams.has("returnTo") || searchParams.has("orderId") || !!resumeBillId;
        if (!isTableFlow) {
          if (items.length > 0) {
            localStorage.setItem("kravy_quick_pos_cart", JSON.stringify(items));
            if (tokenNumber) {
              localStorage.setItem("kravy_quick_pos_token", String(tokenNumber));
            }
            if (kotNumbers && kotNumbers.length > 0) {
              localStorage.setItem("kravy_quick_pos_kot_numbers", JSON.stringify(kotNumbers));
            }
          } else {
            localStorage.removeItem("kravy_quick_pos_cart");
            localStorage.removeItem("kravy_quick_pos_token");
            localStorage.removeItem("kravy_quick_pos_kot_numbers");
            localStorage.removeItem("kravy_quick_pos_order_id");
          }
        }
      } catch (e) {
        console.error("Failed to save cart to localStorage", e);
      }
    }
  }, [items, tokenNumber, kotNumbers, syncedOrderId, resumeBillId, searchParams]);

  // ⚡ Fast O(N + M) Inverted Cart Lookup Structure:
  // Reads the cart items (M <= 30) once to build an index, then maps each rendered menu item (N <= 1000)
  // in O(1) time without nested O(N * M) array filtering.
  const cartItemLookup = useMemo(() => {
    // 1. Group in-cart items by their base ID and build lookup entries
    const cartById: Record<string, BillItem[]> = {};
    for (const item of items) {
      if (!cartById[item.id]) cartById[item.id] = [];
      cartById[item.id].push(item);
    }

    // 2. Pre-index variant items that have hyphenated suffixes (e.g., `${baseId}-${variant}`)
    const variantCartByBaseId: Record<string, BillItem[]> = {};
    for (const item of items) {
      const dashIdx = item.id.indexOf("-");
      if (dashIdx > 0) {
        const prefix = item.id.substring(0, dashIdx);
        if (!variantCartByBaseId[prefix]) variantCartByBaseId[prefix] = [];
        variantCartByBaseId[prefix].push(item);
      }
    }

    const qtyMap: Record<string, number> = {};
    const lastIdMap: Record<string, string | null> = {};

    // 3. Populate scalar values for each menu item in O(1)
    for (const m of filteredMenuItems) {
      const isVirtual = (m as any).isVirtualGroup;
      if (isVirtual) {
        const group: MenuItem[] = (m as any).groupedItems || [];
        let total = 0;
        let lastId: string | null = null;
        for (const g of group) {
          const direct = cartById[g.id];
          if (direct && direct.length > 0) {
            for (const it of direct) {
              total += it.qty;
              lastId = it.id;
            }
          }
        }
        qtyMap[m.id] = total;
        lastIdMap[m.id] = lastId;
      } else {
        let total = 0;
        let lastId: string | null = null;
        const direct = cartById[m.id];
        if (direct && direct.length > 0) {
          for (const it of direct) {
            total += it.qty;
            lastId = it.id;
          }
        }
        const variants = variantCartByBaseId[m.id];
        if (variants && variants.length > 0) {
          for (const it of variants) {
            total += it.qty;
            lastId = it.id;
          }
        }
        qtyMap[m.id] = total;
        lastIdMap[m.id] = lastId;
      }
    }

    return { qtyMap, lastIdMap };
  }, [items, filteredMenuItems]);

  const inc = (id: string) => { kravy.click(); setItems((s) => s.map((i) => i.id === id ? { ...i, qty: i.qty + 1, overriddenAmount: undefined } : i)); };
  const dec = (id: string) => {
    const item = items.find(i => i.id === id);
    if (item && item.qty === 1 && userRole === "STAFF" && !userPermissions.includes("pos-delete-item")) {
      toast.error("Permission Denied: Cannot delete item from cart.");
      return;
    }
    if (item && item.qty === 1) {
      // Deleting item to 0 triggers remove with Undo
      remove(id);
      return;
    }
    kravy.remove();
    setItems((s) => s.map((i) => i.id === id ? { ...i, qty: i.qty - 1, overriddenAmount: undefined } : i).filter((i) => i.qty > 0));
  };
  const remove = (id: string) => {
    if (userRole === "STAFF" && !userPermissions.includes("pos-delete-item")) {
      toast.error("Permission Denied: Cannot delete item from cart.");
      return;
    }
    const idx = items.findIndex((i) => i.id === id);
    const removedItem = items[idx];
    if (!removedItem) return;

    kravy.trash();
    setItems((s) => s.filter((i) => i.id !== id));

    // 🍟 Set Bottom-Center Undo Popup
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoToast({
      id: `${id}-${Date.now()}`,
      item: removedItem,
      index: idx,
    });
    undoTimerRef.current = setTimeout(() => {
      setUndoToast(null);
    }, 4500);
  };

  const updateAmount = (id: string, newAmount: number, newQty: number) => {
    kravy.click();
    setItems((s) => s.map((i) => i.id === id ? { ...i, qty: newQty, overriddenAmount: newAmount } : i));
  };

  const updateQty = (id: string, newQty: number | string) => {
    if (userRole === "STAFF" && !userPermissions.includes("pos-delete-item") && (newQty === 0 || newQty === "")) {
      toast.error("Permission Denied: Cannot delete item from cart.");
      return;
    }
    kravy.click();
    setItems((s) => s.map((i) => i.id === id ? { ...i, qty: newQty as any, overriddenAmount: undefined } : i));
  };
  const updateRate = (id: string, newRate: number) => {
    if (userRole === "STAFF" && !userPermissions.includes("pos-discount")) {
      toast.error("Permission Denied: Cannot change item price.");
      return;
    }
    kravy.click();
    setItems((s) => s.map((i) => i.id === id ? { ...i, rate: newRate, price: newRate, isCustomRate: true, overriddenAmount: undefined } : i));
  };



  console.log("DEBUG POS RENDER - business.enableKOTWithBill:", business?.enableKOTWithBill);

  useEffect(() => {
    async function fetchBusinessProfile() {
      try {
        const res = await fetch(`/api/profiles?t=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) return;
        const result = await res.json();

        setEnableMultipleProfiles(result.enableMultipleProfiles || false);
        setAvailableProfiles(result.profiles || []);

        if (result.profiles && result.profiles.length > 0) {
          applyBusinessProfile(result.profiles[0]);
        }
      } catch (err) {
        console.error("Fetch profile error", err);
      }
    }
    fetchBusinessProfile();

    const handleFocus = () => fetchBusinessProfile();
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, []);

  const handleDeposit = async (amount: number) => {
    if (isSaving) return;
    if (!selectedParty) {
      console.warn("[WALLET] No customer selected for deposit");
      return;
    }
    setIsSaving(true);
    console.log("[WALLET] Starting Deposit:", { amount, partyId: selectedParty.id, partyName: selectedParty.name });
    try {
      const res = await fetch("/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "deposit",
          partyId: selectedParty.id,
          amount,
          description: "Pos Deposit"
        })
      });
      console.log("[WALLET] API Response Status:", res.status);
      if (res.ok) {
        const data = await res.json();
        console.log("[WALLET] Success Data:", data);
        toast.success(`${sym}${amount} added successfully!`, {
          description: `New balance: ${sym}${data.balance.toFixed(2)}`
        });
        setSelectedParty({ ...selectedParty, walletBalance: data.balance });
        // update main list
        setParties(pts => pts.map(p => (p.id === selectedParty.id || p._id === selectedParty.id) ? { ...p, walletBalance: data.balance } : p));
      } else {
        const errData = await res.json();
        console.error("[WALLET] API Error:", errData);
        toast.error("Failed to deposit money");
      }
    } catch (err) {
      console.error("[WALLET] Network/Catch Error:", err);
      toast.error("Network error during deposit");
    } finally {
      setIsSaving(false);
    }
  };

  /* ================= TOTALS ================= */
  // Tax configuration derived from profile
  const taxActive = business?.taxEnabled === true;
  const perProductEnabled = true;
  const globalTaxInclusive = false;
  const globalRate = 0;

  // 1. Calculate Gross Subtotal
  const getItemGross = (i: BillItem) => {
    const raw = i.overriddenAmount ?? (i.qty * i.rate);
    if (i.itemDiscountType === 'PERCENT' && i.itemDiscountValue) {
      const disc = (raw * i.itemDiscountValue) / 100;
      return Math.max(0, raw - disc);
    } else if (i.itemDiscountType === 'FLAT' && i.itemDiscountValue) {
      return Math.max(0, raw - i.itemDiscountValue);
    }
    return raw;
  };
  const subtotal = Number(items.reduce((a, i) => a + getItemGross(i), 0).toFixed(2));

  // 🎟️ DISCOUNT LOGIC (Moved up to be available for tax calculation)
  const [discountCode, setDiscountCode] = useState("");
  const [appliedOffer, setAppliedOffer] = useState<any>(null);
  const [discountAmt, setDiscountAmt] = useState(0);
  const [measurementModalItem, setMeasurementModalItem] = useState<any | null>(null);
  const [measurementDesc, setMeasurementDesc] = useState("");
  const [measurementQty, setMeasurementQty] = useState("1");
  const [measurementUnit, setMeasurementUnit] = useState("Meter");
  const [measurementRate, setMeasurementRate] = useState("");

  // Reset discount & enabled custom charges whenever cart becomes empty
  useEffect(() => {
    if (items.length === 0) {
      setDiscountAmt(0);
      setCustomDiscountValue("");
      setAppliedOffer(null);
      setDiscountCode("");
      setCustomChargesList((prev) =>
        prev.some((c) => c.enabled) ? prev.map((c) => ({ ...c, enabled: false })) : prev
      );
    }
  }, [items.length]);
  const [customDiscountValue, setCustomDiscountValue] = useState("");
  const [customDiscountType, setCustomDiscountType] = useState<'PERCENT' | 'FLAT'>('FLAT');
  const [discountMode, setDiscountMode] = useState<'PROMO' | 'INSTANT' | null>(null);
  const [isChargesModalOpen, setIsChargesModalOpen] = useState(false);
  const [isPromoModalOpen, setIsPromoModalOpen] = useState(false);
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState(false);
  // 📝 Item-wise Quick Edit Modal State (Discount & Notes)
  const [editingCartItem, setEditingCartItem] = useState<BillItem | null>(null);
  const [modalItemQty, setModalItemQty] = useState<string>("1");
  const [modalItemRate, setModalItemRate] = useState<string>("0");
  const [modalItemDiscountPercent, setModalItemDiscountPercent] = useState<string>("");
  const [modalItemDiscountFlat, setModalItemDiscountFlat] = useState<string>("");
  const [modalItemGst, setModalItemGst] = useState<string>("");
  const [modalItemNotes, setModalItemNotes] = useState<string>("");
  const [isListeningItemNotes, setIsListeningItemNotes] = useState<boolean>(false);
  const [itemNotesLang, setItemNotesLang] = useState<'hi-IN' | 'en-IN'>('hi-IN');
  const itemNotesRecognitionRef = useRef<any>(null);

  // Helper: Starts Web Speech API listener for item remarks (Hindi / English)
  const startWebItemNotesMic = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error("Voice Speech API is not supported on this device/browser.");
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = itemNotesLang;

      let initialNotes = modalItemNotes.trim();

      recognition.onstart = () => {
        setIsListeningItemNotes(true);
        kravy.click();
        toast.success(`🎙️ Listening in ${itemNotesLang === 'hi-IN' ? 'Hindi / Hinglish' : 'English'}...`, { duration: 3000 });
      };

      recognition.onresult = (event: any) => {
        let fullTranscript = "";
        for (let i = 0; i < event.results.length; ++i) {
          fullTranscript += event.results[i][0].transcript;
        }
        const cleaned = devanagariToHinglish(fullTranscript.trim());
        if (cleaned) {
          const combined = initialNotes ? `${initialNotes} ${cleaned}` : cleaned;
          setModalItemNotes(combined);
        }
      };

      recognition.onerror = (event: any) => {
        console.warn("Item note speech error:", event.error);
        if (event.error === "no-speech") {
          return;
        }
        if (event.error === "not-allowed") {
          toast.error("Microphone permission denied! Please allow mic access in your browser settings.");
        } else {
          toast.error(`Mic error: ${event.error}`);
        }
        setIsListeningItemNotes(false);
      };

      recognition.onend = () => {
        setIsListeningItemNotes(false);
      };

      itemNotesRecognitionRef.current = recognition;
      recognition.start();
    } catch (e: any) {
      console.error("Failed to start item notes speech recognition:", e);
      toast.error(e?.message || "Could not start microphone");
      setIsListeningItemNotes(false);
    }
  };

  const toggleItemNotesMic = async () => {
    if (typeof window === "undefined") return;

    // Platform Branch 1: Capacitor Native App (Android / iOS)
    if (Capacitor.isNativePlatform()) {
      if (isListeningItemNotes) {
        try {
          await NativeSpeechRecognition.stop();
        } catch (e) {}
        if (itemNotesRecognitionRef.current) {
          try { itemNotesRecognitionRef.current.stop(); } catch (e) {}
        }
        setIsListeningItemNotes(false);
        toast.info("🎙️ Mic stopped");
        return;
      }

      try {
        if (process.env.NODE_ENV !== "production") {
          console.log("[NativeSpeechRecognition:Notes] Platform:", Capacitor.getPlatform(), "isNative:", Capacitor.isNativePlatform());
        }

        // Permission check & request first so SpeechRecognizer service access isn't blocked by missing audio permission
        try {
          const permStatus = await NativeSpeechRecognition.checkPermissions();
          if (permStatus.speechRecognition !== "granted") {
            const reqStatus = await NativeSpeechRecognition.requestPermissions();
            if (reqStatus.speechRecognition !== "granted") {
              toast.error("Microphone permission denied! Please allow access in App Settings.");
              return;
            }
          }
        } catch (permErr) {
          console.warn("[NativeSpeechRecognition:Notes] Permission check error:", permErr);
        }

        // Check availability with error diagnostics
        let isAvail = false;
        try {
          const availableRes = await NativeSpeechRecognition.available();
          isAvail = !!availableRes.available;
        } catch (availErr) {
          console.warn("[NativeSpeechRecognition:Notes] available() check exception:", availErr);
        }

        // If native recognizer is not available, gracefully fallback to in-app Web Speech Recognition
        if (!isAvail) {
          const WebSpeech = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
          if (WebSpeech) {
            console.log("[NativeSpeechRecognition:Notes] Native not available, seamlessly falling back to Web Speech API");
            startWebItemNotesMic();
            return;
          }

          // If web speech is also unavailable, try Native start() directly
          try {
            setIsListeningItemNotes(true);
            kravy.click();
            toast.success(`🎙️ Listening in ${itemNotesLang === 'hi-IN' ? 'Hindi / Hinglish' : 'English'}...`, { duration: 3000 });

            const { matches } = await NativeSpeechRecognition.start({
              language: itemNotesLang,
              maxResults: 2,
              prompt: "Say remark (e.g. Extra spicy, No onion)...",
              partialResults: false,
              popup: true,
            });

            if (matches && matches.length > 0) {
              const cleaned = devanagariToHinglish(matches[0].trim());
              if (cleaned) {
                setModalItemNotes(prev => {
                  const trimmed = (prev || "").trim();
                  return trimmed ? `${trimmed} ${cleaned}` : cleaned;
                });
              }
            }
            setIsListeningItemNotes(false);
            return;
          } catch (directStartErr) {
            console.warn("[NativeSpeechRecognition:Notes] Direct start also failed:", directStartErr);
            setIsListeningItemNotes(false);
            toast.error("Speech service not ready on device.", { duration: 5000 });
            return;
          }
        }

        setIsListeningItemNotes(true);
        kravy.click();
        toast.success(`🎙️ Listening in ${itemNotesLang === 'hi-IN' ? 'Hindi / Hinglish' : 'English'}...`, { duration: 3000 });

        const { matches } = await NativeSpeechRecognition.start({
          language: itemNotesLang,
          maxResults: 2,
          prompt: "Say remark (e.g. Extra spicy, No onion)...",
          partialResults: false,
          popup: true,
        });

        if (matches && matches.length > 0) {
          const cleaned = devanagariToHinglish(matches[0].trim());
          if (cleaned) {
            setModalItemNotes(prev => {
              const trimmed = (prev || "").trim();
              return trimmed ? `${trimmed} ${cleaned}` : cleaned;
            });
          }
        }
        setIsListeningItemNotes(false);
      } catch (err: any) {
        console.warn("Native speech note error, trying Web Speech fallback:", err);
        setIsListeningItemNotes(false);
        const errMsg = String(err?.message || err || "");
        if (errMsg.toLowerCase().includes("cancel") || errMsg.toLowerCase().includes("no match")) {
          return;
        }

        // Try Web Speech fallback before giving error
        const WebSpeech = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (WebSpeech) {
          startWebItemNotesMic();
          return;
        }

        toast.error("Mic error: " + errMsg);
      }
      return;
    }

    // Platform Branch 2: Web Browsers (Chrome / Edge / Safari)
    if (isListeningItemNotes) {
      if (itemNotesRecognitionRef.current) {
        try { itemNotesRecognitionRef.current.stop(); } catch (e) {}
      }
      setIsListeningItemNotes(false);
      toast.info("🎙️ Mic stopped");
      return;
    }

    startWebItemNotesMic();
  };

  // Recalculate discount whenever items or applied offer change
  useEffect(() => {
    if (appliedOffer) {
      const d = calculateDiscount(appliedOffer, subtotal, items);
      setDiscountAmt(d);
    } else if (customDiscountValue) {
      const val = parseFloat(customDiscountValue) || 0;
      if (customDiscountType === 'PERCENT') {
        const d = (subtotal * val) / 100;
        setDiscountAmt(d);
      } else {
        setDiscountAmt(val);
      }
    } else {
      setDiscountAmt(0);
    }
  }, [items, subtotal, appliedOffer, customDiscountValue, customDiscountType]);

  // 2. Net Taxable Amount after Discount
  const netSubtotal = subtotal - discountAmt;
  const discountRatio = subtotal > 0 ? netSubtotal / subtotal : 1;
  let taxBreakup: any[] = [];
  let totalTaxable = netSubtotal;
  let totalGst = 0;
  let totalInclusiveGst = 0;
  let totalExclusiveGst = 0;
  if (taxActive) {

    const taxGroups = items.reduce((acc: any, item) => {
      // 🥇 PRIORITY LOGIC: Always use Product GST
      let rate = taxActive ? (perProductEnabled ? (item.gst ?? 0) : globalRate) : 0;

      // Apply pro-rata discount to item gross before tax calculation
      const gross = getItemGross(item) * discountRatio;

      let taxable = gross;
      let gst = 0;

      const isInterState = placeOfSupply && business?.state &&
        placeOfSupply.trim().toLowerCase() !== business.state.trim().toLowerCase();

      let isInclusive = item.taxStatus === "With Tax";

      let splitCgst = 0;
      let splitIgst = 0;

      if (isInclusive) {
        const exactGst = gross - (gross / (1 + rate / 100));
        if (isInterState) {
          splitIgst = Math.round(exactGst * 100) / 100;
          gst = splitIgst;
        } else {
          splitCgst = Math.round(exactGst * 50) / 100;
          gst = splitCgst * 2;
        }
        taxable = gross - gst;
      } else {
        const exactGst = (gross * rate) / 100;
        if (isInterState) {
          splitIgst = Math.round(exactGst * 100) / 100;
          gst = splitIgst;
        } else {
          splitCgst = Math.round(exactGst * 50) / 100;
          gst = splitCgst * 2;
        }
        taxable = gross;
      }

      if (!acc[rate]) acc[rate] = { rate, taxable: 0, cgst: 0, sgst: 0, igst: 0, totalTax: 0, inclusiveTax: 0, exclusiveTax: 0 };
      acc[rate].taxable += taxable;

      if (isInterState) {
        acc[rate].igst += splitIgst;
      } else {
        acc[rate].cgst += splitCgst;
        acc[rate].sgst += splitCgst;
      }

      acc[rate].totalTax += gst;
      if (isInclusive) {
        acc[rate].inclusiveTax += gst;
      } else {
        acc[rate].exclusiveTax += gst;
      }
      return acc;
    }, {});

    // Build tax breakdown and totals
    taxBreakup = Object.values(taxGroups).map((g: any) => ({
      rate: g.rate,
      taxable: Number(g.taxable.toFixed(2)),
      cgst: Number(g.cgst.toFixed(2)),
      sgst: Number(g.sgst.toFixed(2)),
      igst: Number((g.igst || 0).toFixed(2)),
      totalTax: Number(g.totalTax.toFixed(2)),
      inclusiveTax: Number(g.inclusiveTax.toFixed(2)),
      exclusiveTax: Number(g.exclusiveTax.toFixed(2))
    }));

    totalTaxable = Number(taxBreakup.reduce((a, b) => a + b.taxable, 0).toFixed(2));
    totalGst = Number(taxBreakup.reduce((a, b) => a + b.totalTax, 0).toFixed(2));
    totalInclusiveGst = Number(taxBreakup.reduce((a, b) => a + b.inclusiveTax, 0).toFixed(2));
    totalExclusiveGst = Number(taxBreakup.reduce((a, b) => a + b.exclusiveTax, 0).toFixed(2));
  }


  const handleApplyCoupon = async () => {
    if (!discountCode.trim()) return;
    try {
      const res = await fetch(`/api/discounts`);
      if (res.ok) {
        const data = await res.json();
        const found = (data.offers || []).find((o: any) => o.code === discountCode.toUpperCase() && o.isActive);

        if (!found) {
          toast.error("Invalid or expired coupon code");
          return;
        }

        if (found.minOrderValue && subtotal < found.minOrderValue) {
          toast.error(`Minimum order of ${sym}${found.minOrderValue} required`);
          return;
        }

        setAppliedOffer(found);
        toast.success(`Coupon ${found.code} applied!`);
      }
    } catch (err) {
      toast.error("Failed to verify coupon");
    }
  };

  const removeCoupon = async () => {
    setAppliedOffer(null);
    setDiscountCode("");
    setDiscountAmt(0);
  };

  // Additional Charges Calculation with Percentage Support
  const rawDelivery = manualDeliveryCharge || ((orderType === "DELIVERY" && business?.enableDeliveryCharges) ? (business?.deliveryChargeAmount || 0) : 0);
  const deliveryCharge = (manualDeliveryCharge > 0 && deliveryChargeType === 'PERCENT') ? (totalTaxable * manualDeliveryCharge / 100) : rawDelivery;
  const deliveryGst = (deliveryCharge > 0 && business?.deliveryGstEnabled && taxActive) ? (deliveryCharge * (business?.deliveryGstRate || 0) / 100) : 0;

  const rawPackaging = manualPackagingCharge || (((orderType === "DELIVERY" || orderType === "TAKEAWAY") && business?.enablePackagingCharges) ? (business?.packagingChargeAmount || 0) : 0);
  const packagingCharge = (manualPackagingCharge > 0 && packagingChargeType === 'PERCENT') ? (totalTaxable * manualPackagingCharge / 100) : rawPackaging;
  const packagingGst = (packagingCharge > 0 && business?.packagingGstEnabled && taxActive) ? (packagingCharge * (business?.packagingGstRate || 0) / 100) : 0;

  const finalServiceCharge = (serviceCharge > 0 && serviceChargeType === 'PERCENT') ? (totalTaxable * serviceCharge / 100) : serviceCharge;

  // 🏷️ Custom Charges Applied Calculation
  const appliedCustomCharges: AppliedCustomCharge[] = useMemo(() => {
    return Object.entries(selectedCustomCharges)
      .filter(([_, c]) => c.selected && Number(c.value) > 0)
      .map(([id, c]) => {
        const val = Number(c.value);
        const amount = c.type === 'PERCENT'
          ? Number(((totalTaxable * val) / 100).toFixed(2))
          : Number(val.toFixed(2));
        return {
          id,
          name: c.name,
          type: c.type,
          value: val,
          amount
        };
      });
  }, [selectedCustomCharges, totalTaxable]);

  const customChargesTotal = appliedCustomCharges.reduce((sum, c) => sum + c.amount, 0);

  const totalCharges = deliveryCharge + packagingCharge + finalServiceCharge + customChargesTotal;
  const totalChargesGst = deliveryGst + packagingGst;

  // Final total is now simply net taxable + GST + additional charges + tax on charges
  const unroundedTotal = totalTaxable + totalGst + totalCharges + totalChargesGst;
  const finalTotal = Number(unroundedTotal.toFixed(2));
  const roundOff = 0;
  const gstAmount = Number((totalGst + totalChargesGst).toFixed(2));

  // 🛡️ SMART AUDIT LOG: Detect if default was used
  const hasAuditNotes = items.some(i => perProductEnabled && (i.gst === undefined || i.gst === null || i.gst === 0));
  const auditNote = hasAuditNotes ? "Some items used global default tax rate." : null;

  /* ================= PAYMENT STATE ================= */
  const [paymentMode, setPaymentMode] = useState<"Cash" | "UPI" | "Card" | "Pay on Counter" | "Wallet" | "Split">("Cash");
  const [showMorePayments, setShowMorePayments] = useState(false);
  const [isSplitModalOpen, setIsSplitModalOpen] = useState(false);
  const [splitCash, setSplitCash] = useState<number | "">("");
  const [splitUpi, setSplitUpi] = useState<number | "">("");
  const [splitCard, setSplitCard] = useState<number | "">("");
  const [splitWallet, setSplitWallet] = useState<number | "">("");
  const [paymentStatus, setPaymentStatus] = useState<"Pending" | "Paid">("Paid");
  const [amountPaid, setAmountPaid] = useState<number | "">("");
  const [isAmountPaidModalOpen, setIsAmountPaidModalOpen] = useState(false);
  const [upiTxnRef, setUpiTxnRef] = useState("");

  /* ================= UPI ================= */
  const UPI_ID = business?.upi || "";
  const UPI_NAME = business?.businessName || "Store";
  const upiPayableAmount = useMemo(() => {
    if (paymentMode === "Split") {
      const u = Number(splitUpi) || 0;
      return u > 0 ? u : finalTotal;
    }
    return finalTotal;
  }, [paymentMode, splitUpi, finalTotal]);

  const upiLink = useMemo(() => {
    if (!UPI_ID) return "";
    return `upi://pay?pa=${UPI_ID}&pn=${encodeURIComponent(UPI_NAME)}&am=${Number(upiPayableAmount || 0).toFixed(2)}&cu=INR`;
  }, [UPI_ID, UPI_NAME, upiPayableAmount]);

  const [qrUrl, setQrUrl] = useState<string>(() => {
    if (UPI_ID && upiLink) {
      return getCachedQRCodeDataUrl(upiLink, 220) || "";
    }
    return "";
  });

  useEffect(() => {
    if (UPI_ID && upiLink) {
      const cached = getCachedQRCodeDataUrl(upiLink, 220);
      if (cached) setQrUrl(cached);
      getQRCodeDataUrl(upiLink, { width: 220 }).then(setQrUrl);
    } else {
      setQrUrl("");
    }
  }, [UPI_ID, upiLink]);

  useEffect(() => {
    if (paymentMode === "Cash" || paymentMode === "Card" || paymentMode === "Pay on Counter") setPaymentStatus("Paid");
  }, [paymentMode]);

  /* ================= DELETE CONFIRM MODAL ================= */
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [resumeConfirmId, setResumeConfirmId] = useState<string | null>(null);

  /* ================= SAVE BILL ================= */
  async function saveBill(isHeld: boolean = false, onValidationSuccess?: () => void, inventoryFlags?: { confirmedWarning?: boolean; isManagerOverride?: boolean }) {
    if (isSaving) return null;
    if (items.length === 0) { toast.error("No items to save"); return null; }

    // 🔥 INSTANT OPTIMISTIC UI: Only block if not doing background save
    if (!onValidationSuccess) {
      setIsSaving(true);
    }
    try {
      const finalAmountPaid = amountPaid === "" ? finalTotal : Number(amountPaid);
      const balanceDue = Math.max(0, finalTotal - finalAmountPaid);

      // Removed restriction: Customer selection is no longer compulsory for partial payments.

      // 🛡️ GST VALIDATION SYSTEM
      if (buyerGSTIN) {
        const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
        if (!gstinRegex.test(buyerGSTIN)) {
          toast.error("Invalid Buyer GSTIN Format", { description: "Expected 15 chars, e.g. 07AAAAA0000A1Z5" });
          setIsSaving(false);
          return null;
        }
      }

      // Recalculate discount ratio for validation
      const validationDiscountRatio = subtotal > 0 ? (subtotal - discountAmt) / subtotal : 1;

      // Recalculation Check (Compare UI result with calculated result)
      let reCalcGst = items.reduce((sum, item) => {
        let rate = 0;
        let isInclusive = false;

        if (taxActive && perProductEnabled && item.gst !== undefined && item.gst !== null) {
          rate = item.gst;
          isInclusive = item.taxStatus === "With Tax";
        } else if (taxActive) {
          rate = globalRate;
          isInclusive = globalTaxInclusive;
        }

        // Important: Apply discount ratio here as well using getItemGross (accounting for item discounts)
        const gross = getItemGross(item) * validationDiscountRatio;
        if (isInclusive) return sum + (gross - (gross / (1 + rate / 100)));
        return sum + ((gross * rate) / 100);
      }, 0);

      // ✅ ADDED: Include charges GST in recalculation
      reCalcGst += (deliveryGst + packagingGst);

      if ((taxActive || perProductEnabled) && Math.abs(reCalcGst - gstAmount) > 1) { // Increased tolerance to 1 for rounding
        toast.error("Safety Check: GST Calculation Mismatch!", { description: `System: ${sym}${gstAmount.toFixed(2)}, Calculated: ${sym}${reCalcGst.toFixed(2)}` });
        setIsSaving(false);
        return null;
      }

      // 👛 WALLET PAYMENT LOGIC
      let effectivePaymentMode: string = paymentMode;

      if (paymentMode === "Split") {
        const c = Number(splitCash) || 0;
        const u = Number(splitUpi) || 0;
        const cd = Number(splitCard) || 0;
        const w = Number(splitWallet) || 0;

        const parts = [];
        if (c > 0) parts.push(`Cash: ${sym}${c.toFixed(2)}`);
        if (u > 0) parts.push(`UPI: ${sym}${u.toFixed(2)}`);
        if (cd > 0) parts.push(`Card: ${sym}${cd.toFixed(2)}`);
        if (w > 0) parts.push(`Wallet: ${sym}${w.toFixed(2)}`);

        effectivePaymentMode = parts.length > 0 ? `Split (${parts.join(", ")})` : "Split";

        if (w > 0) {
          if (!selectedParty) {
            toast.error("Please select a registered customer to use Wallet split payment.");
            setIsSaving(false);
            return null;
          }
          if ((selectedParty.walletBalance || 0) < w) {
            toast.error("Insufficient Wallet Balance for split!", { description: `Required: ${sym}${w.toFixed(2)} | Available: ${sym}${(selectedParty.walletBalance || 0).toFixed(2)}`, duration: 5000 });
            setIsSaving(false);
            return null;
          }

          try {
            const walletRes = await fetch("/api/wallet", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "payment",
                partyId: selectedParty.id,
                amount: w,
                description: `Split Wallet Payment for Bill ${billNumber}`
              })
            });
            const wData = await walletRes.json();
            if (!walletRes.ok) {
              toast.error(wData.error || "Wallet split deduction failed");
              setIsSaving(false);
              return null;
            }
            if (wData.success) {
              setSelectedParty({ ...selectedParty, walletBalance: wData.balance });
            }
          } catch (err) {
            toast.error("Wallet system connection error");
            setIsSaving(false);
            return null;
          }
        }
      } else if (paymentMode === "Wallet") {
        if (!selectedParty) {
          toast.error("Please select a registered customer to use Wallet payment.");
          setIsSaving(false);
          return null;
        }
        if ((selectedParty.walletBalance || 0) < finalAmountPaid) {
          toast.error("Insufficient Wallet Balance!", { description: `Required: ${sym}${finalAmountPaid.toFixed(2)} | Available: ${sym}${(selectedParty.walletBalance || 0).toFixed(2)}`, duration: 5000, style: { border: '1px solid #ef4444', backgroundColor: '#fef2f2' } });
          setIsSaving(false);
          return null;
        }

        try {
          // Only make a payment deduction if they are actually paying an amount greater than 0
          if (finalAmountPaid > 0) {
            const walletRes = await fetch("/api/wallet", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "payment",
                partyId: selectedParty.id,
                amount: finalAmountPaid,
                description: `Payment for Bill ${billNumber}`
              })
            });

            const wData = await walletRes.json();

            if (!walletRes.ok) {
              toast.error(wData.error || "Wallet deduction failed");
              setIsSaving(false);
              return null;
            }

            // Update local state balance
            if (wData.success) {
              setSelectedParty({ ...selectedParty, walletBalance: wData.balance });
            }
          }
        } catch (err) {
          toast.error("Wallet system connection error");
          setIsSaving(false);
          return null;
        }
      }

      const payload = {
        items: items.map(i => ({
          ...i,
          // 🛡️ Snapshot: If per-product is disabled or item has no specific GST, lock the current global rate
          gst: (!perProductEnabled || i.gst === undefined || i.gst === null) ? (taxActive ? globalRate : 0) : i.gst
        })),
        subtotal: Number(totalTaxable.toFixed(2)),
        tax: Number(totalGst.toFixed(2)),
        deliveryCharges: deliveryCharge,
        deliveryGst: deliveryGst,
        packagingCharges: packagingCharge,
        packagingGst: packagingGst,
        total: finalTotal,
        paymentMode: effectivePaymentMode,
        paymentStatus: isHeld ? "HELD" : (balanceDue <= 0.01 ? "Paid" : paymentStatus),
        upiTxnRef: paymentMode === "UPI" ? upiTxnRef : null,
        isHeld, customerName: customerName || "Walk-in Customer",
        customerPhone: customerPhone || null,
        customerAddress: customerAddress || null,
        notes: orderNotes,
        auditNote: orderNotes, // Fallback for schema compatibility
        isKotPrinted: isKotPrinted === true,
        isTaxInclusive: globalTaxInclusive,
        tableName: selectedTable,
        zoneName: (selectedTable !== "POS" ? tables.find(t => t.name === selectedTable)?.zone : null) || (activeZone && activeZone !== "All" ? activeZone : null),
        buyerGSTIN: buyerGSTIN || null,
        placeOfSupply: placeOfSupply || null,
        discountAmount: discountAmt,
        discountCode: appliedOffer?.code || null,
        serviceCharge: finalServiceCharge,
        customCharges: appliedCustomCharges,
        kotNumbers: kotNumbersRef.current,
        tokenNumber: tokenNumberRef.current,
        profileId: business?.id,
        amountPaid: finalAmountPaid,
        idempotencyKey: idempotencyKeyRef.current,
        currencySymbol: business?.currencySymbol || sym,
        orderId: (searchParams.get("orderId") || (selectedTable !== "POS" ? syncedOrderId : null)) || null,
        confirmedWarning: inventoryFlags?.confirmedWarning === true,
        isManagerOverride: inventoryFlags?.isManagerOverride === true,
      };

      const targetBillId = activeBillId || resumeBillId;

      // OFFLINE RETAIL CASH SALE INTERCEPTION
      if ((isOffline || (typeof navigator !== "undefined" && !navigator.onLine)) && !targetBillId && effectivePaymentMode === "Cash") {
        try {
          const offlineResult = await saveOfflineRetailBill(payload);
          const offlineBillRecord = {
            ...payload,
            id: offlineResult.id,
            billNumber: offlineResult.offlineRef,
            isOffline: true
          };

          if (!onValidationSuccess) {
            setLastSavedBillId(offlineResult.id);
            setBillNumber(offlineResult.offlineRef);
          }

          if (onValidationSuccess) onValidationSuccess();
          setIsSaving(false);
          toast.success("Offline Cash Bill Saved! 💾", {
            description: "Ref: " + offlineResult.offlineRef + " (Will sync when online)"
          });
          return offlineBillRecord;
        } catch (offlineErr: any) {
          console.error("Failed to save offline bill:", offlineErr);
          toast.error("Failed to save bill locally: " + (offlineErr.message || "Storage error"));
          setIsSaving(false);
          return null;
        }
      }

      const url = targetBillId ? `/api/bill-manager/${targetBillId}` : "/api/bill-manager";
      const method = targetBillId ? "PUT" : "POST";

      const tApiStart = performance.now();
      console.log(`🚀 [PERF] 1. Sending ${method} ${url} request...`);

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true // Guaranteed delivery even on print reload
      });
      const tFetchEnd = performance.now();
      console.log(`⚡ [PERF] 2a. Fetch response received in ${(tFetchEnd - tApiStart).toFixed(2)} ms`);

      if (!res.ok) {
        const err = await res.json();
        if (err.code === "INSUFFICIENT_STOCK_WARN") {
          setIsSaving(false);
          try { kravy.error?.(); } catch {}
          let itemsList = Array.isArray(err.insufficientItems) ? err.insufficientItems : [];
          if (itemsList.length === 0 && err.error) {
            const match = err.error.match(/for (.+?)\s*\((?:Available|Avail):\s*(\d+(?:\.\d+)?)\)/i);
            if (match) {
              itemsList = [{
                id: "fallback-item",
                name: match[1],
                requestedQty: 1,
                availableStock: parseFloat(match[2]),
                type: "item"
              }];
            }
          }
          setStockModalData({
            isOpen: true,
            code: "INSUFFICIENT_STOCK_WARN",
            message: err.error || "Some items exceed available inventory stock.",
            items: itemsList,
            onProceedWarning: async () => {
              setStockModalData((prev) => ({ ...prev, isOpen: false }));
              return await saveBill(isHeld, onValidationSuccess, { confirmedWarning: true });
            },
          });
          return null;
        }
        if (err.code === "INSUFFICIENT_STOCK_BLOCK" || (typeof err.error === "string" && err.error.toLowerCase().includes("insufficient stock"))) {
          setIsSaving(false);
          try { kravy.error?.(); } catch {}
          const currentInv = getInventorySettings(business);
          const canOverride = Boolean(currentInv?.enabled && currentInv?.allowManagerOverride);
          let itemsList = Array.isArray(err.insufficientItems) ? err.insufficientItems : [];
          if (itemsList.length === 0 && err.error) {
            const match = err.error.match(/for (.+?)\s*\((?:Available|Avail):\s*(\d+(?:\.\d+)?)\)/i);
            if (match) {
              itemsList = [{
                id: "fallback-item",
                name: match[1],
                requestedQty: 1,
                availableStock: parseFloat(match[2]),
                type: "item"
              }];
            }
          }
          setStockModalData({
            isOpen: true,
            code: "INSUFFICIENT_STOCK_BLOCK",
            message: err.error || "Sale blocked due to insufficient inventory stock.",
            items: itemsList,
            allowManagerOverride: canOverride,
            onProceedOverride: canOverride
              ? async () => {
                  setStockModalData((prev) => ({ ...prev, isOpen: false }));
                  return await saveBill(isHeld, onValidationSuccess, { isManagerOverride: true });
                }
              : undefined,
          });
          return null;
        }
        toast.error(err.error || "Failed to save bill");
        setIsSaving(false);
        return null;
      }
      const data = await res.json();
      const tJsonEnd = performance.now();
      console.log(`⚡ [PERF] 2b. response.json() parsed in ${(tJsonEnd - tFetchEnd).toFixed(2)} ms`);
      // Refresh parties to include any new customer
      fetchParties();
      const savedBill = data.bill ?? data;
      if (Array.isArray(savedBill?.items)) {
        const serverItems = savedBill.items.map((i: any) => ({
          id: i.id || i.itemId || i._id || `item-${Math.random().toString(36).substr(2, 9)}`,
          itemId: i.itemId || i.id,
          name: i.name,
          qty: i.qty,
          rate: i.rate,
          price: i.rate,
          isCustomRate: i.isCustomRate !== undefined ? Boolean(i.isCustomRate) : true,
          overriddenAmount: i.overriddenAmount,
          itemDiscountType: i.itemDiscountType,
          itemDiscountValue: i.itemDiscountValue,
          gst: i.gst,
          hsnCode: i.hsnCode,
          taxStatus: i.taxStatus || "Without Tax",
          kotNumber: i.kotNumber,
          addedAt: i.addedAt,
        }));
        const pricesChanged = serverItems.some((serverItem: BillItem) => {
          const localItem = items.find((item) => item.id === serverItem.id);
          return localItem && !localItem.isCustomRate && localItem.rate !== serverItem.rate;
        });

        if (pricesChanged && !onValidationSuccess) {
          setItems(serverItems);
          toast.info("Latest menu price applied before saving");
        }
      }
      if (savedBill?.id && !onValidationSuccess) setLastSavedBillId(savedBill.id);
      if (savedBill?.billNumber && !onValidationSuccess) setBillNumber(savedBill.billNumber);
      if (savedBill?.tokenNumber) {
        setBusiness(prev => prev ? { ...prev, lastTokenNumber: savedBill.tokenNumber, lastBillNumber: savedBill.billNumber } : prev);

        // Prevent state pollution for the next bill if we optimistically cleared the form
        if (!onValidationSuccess) {
          setTokenNumber(savedBill.tokenNumber);
          tokenNumberRef.current = savedBill.tokenNumber;
        }
      }

      // Clear form only after server has successfully confirmed and saved the bill
      if (onValidationSuccess) onValidationSuccess();

      // 📦 Optimistically update local stock quantities for inventory-tracked items
      const shouldOptimisticallyDeduct = invSettings.enabled && !isHeld && !activeBillId && !resumeBillId && !(syncedOrderId && invSettings.deductionTiming === "kot") && items.length > 0;
      if (shouldOptimisticallyDeduct) {
        const soldQtyMap = new Map<string, number>();
        items.forEach(i => {
          const rawId = i.itemId || i.id;
          const match = rawId ? String(rawId).match(/^[0-9a-fA-F]{24}/) : null;
          const itemId = match ? match[0] : (i.itemId || i.id);
          if (itemId) {
            soldQtyMap.set(itemId, (soldQtyMap.get(itemId) || 0) + Number(i.qty || 1));
          }
        });

        setMenuItems(prev => prev.map(m => {
          if (m.currentStock !== null && m.currentStock !== undefined && soldQtyMap.has(m.id)) {
            const sold = soldQtyMap.get(m.id) || 0;
            return { ...m, currentStock: m.currentStock - sold };
          }
          return m;
        }));
      }

      // ✅ COMPLETE LINKED ORDER (Prevent Duplicates in History)
      const linkedOrderIdToComplete = searchParams.get("orderId") || (selectedTable !== "POS" ? syncedOrderId : null);
      if (linkedOrderIdToComplete) {
        void fetch("/api/orders", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: linkedOrderIdToComplete, status: "COMPLETED", skipInventoryDeduction: true })
        }).catch((compErr) => {
          console.error("[ORDER_PATCH_BACKGROUND_ERROR] Failed to complete linked order:", compErr);
        });
      }

      setIsSaving(false);
      return savedBill;
    } catch (err) {
      console.error("Save bill error", err);
      toast.error("Something went wrong");
      setIsSaving(false);
      return null;
    }
  }

  /* ================= DELETE HELD BILL ================= */
  async function deleteHeldBill(id: string) {
    try {
      const res = await fetch(`/api/bill-manager/${id}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Held bill deleted successfully");
        if (resumeBillId === id || activeBillId === id) {
          router.replace("/dashboard/billing/checkout");
          resetForm();
        }
        fetchHeldBills();
        return true;
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || "Failed to delete bill");
        return false;
      }
    } catch (err) {
      console.error("Delete bill error", err);
      toast.error("Error deleting held bill");
      return false;
    }
  }

  function printReceipt(forceBoth = false, customBill?: any, onComplete?: () => void) {
    console.log("[CHECKOUT_PRINT_DEBUG] printReceipt called. forceBoth:", forceBoth, "customBill:", !!customBill);
    if (!receiptRef.current) { toast.error("Nothing to print"); if (onComplete) onComplete(); return; }

    // SYNCHRONOUS DOM UPDATE (Bypasses React's delayed re-rendering for huge orders)
    if (customBill) {
      const tokenContainer = receiptRef.current.querySelector('.bill-token-container') as HTMLElement;
      const tokenDisplay = receiptRef.current.querySelector('.bill-token-display');
      console.log("[CHECKOUT_PRINT_DEBUG] tokenContainer found:", !!tokenContainer, "tokenDisplay found:", !!tokenDisplay);
      if (tokenDisplay) {
        const kt = customBill.kotNumbers || [];
        const tNum = customBill.tokenNumber;
        tokenDisplay.innerHTML = kt.length > 0 ? kt.join(', ') : `#${tNum || "---"}`;
        if (tokenContainer) {
          tokenContainer.style.display = 'block';
          console.log("[CHECKOUT_PRINT_DEBUG] tokenContainer display set to block");
        }
      }
      const numberDisplay = receiptRef.current.querySelector('.bill-number-display');
      if (numberDisplay && customBill.billNumber) {
        numberDisplay.innerHTML = `No: ${customBill.billNumber}`;
      }
    }

    const billHtml = receiptRef.current.innerHTML;
    const isKOTEnabled = forceBoth;
    console.log("PRINT TRIGGERED - KOT:", isKOTEnabled);

    if (isKOTEnabled && kotRef.current) {
      const tNum = customBill?.tokenNumber || tokenNumber;
      if (tNum) {
        const kotTokenDisplay = kotRef.current.querySelector('.kot-token-display');
        if (kotTokenDisplay) {
          kotTokenDisplay.innerHTML = `#${tNum}`;
        }
      }
    }

    const kotHtml = kotRef.current?.innerHTML || "";

    const ps = (business as any)?.printSettings || {};
    const spoolerDelay = ps.spoolerDelay !== undefined && ps.spoolerDelay !== null ? Number(ps.spoolerDelay) : 0;

    if (isKOTEnabled && kotHtml) {
      let finalKotHtml = kotHtml;
      // KOT Print: Always separate KOT and Bill print jobs to prevent artificial pagination & blank feed
      const effectiveDelay = spoolerDelay > 0 ? spoolerDelay : 300;
      runPrintJob("kot", finalKotHtml, () => {
        setTimeout(() => {
          runPrintJob("bill", billHtml, onComplete);
        }, effectiveDelay);
      });
    } else {
      runPrintJob("bill", billHtml, onComplete);
    }
  }


  const printActualBill = async () => {
    if (receiptRef.current) runPrintJob("bill", receiptRef.current.innerHTML);
  };

  const printKOT = (htmlOverride?: string | null | (() => void), callback?: () => void) => {
    let html = typeof htmlOverride === "string" ? htmlOverride : null;
    let cb = typeof htmlOverride === "function" ? htmlOverride : callback;
    if (html) runPrintJob("kot", html, cb);
    else if (kotRef.current) runPrintJob("kot", kotRef.current.innerHTML, cb);
  };

  // ✅ BACKGROUND SYNC QUEUE
  const syncOrderToBackend = async (orderData: any, tokenNumber: number, orderNumber: string) => {
    try {
      // Invariant: Never allow an accidental POST /api/orders during finalized bill editing
      if (!orderData.orderId && isFinalizedBill) {
        console.warn("Prevented accidental POST /api/orders during finalized bill mode");
        return null;
      }

      const payload = {
        ...orderData,
        reservedTokenNumber: tokenNumber,
        reservedOrderNumber: orderNumber
      };

      const res = await fetch("/api/orders", {
        method: orderData.orderId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error("Sync failed");

      const data = await res.json();

      // Update state post-sync if needed
      if (data.id) {
        setSyncedOrderId(data.id);
        if (!orderData.orderId) {
          const currentParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
          currentParams.set("orderId", data.id);
          router.replace(`/dashboard/billing/checkout?${currentParams.toString()}`, { scroll: false });
        }
        // Publish authoritative event to KDS and Floor Management
        try {
          emitUpdate({ order: data });
        } catch (emitErr) {
          console.warn("Failed to emit realtime update:", emitErr);
        }
      }
      return data;
    } catch (error) {
      console.error("BACKGROUND SYNC ERROR:", error);
      // Save to localStorage recovery queue (with safe deduplication based on orderId or reservedOrderNumber)
      try {
        const queue: any[] = JSON.parse(localStorage.getItem("kravy_failed_orders") || "[]");
        const newPayload = { ...orderData, reservedTokenNumber: tokenNumber, reservedOrderNumber: orderNumber };
        // Safe deduplication: never deduplicate by tableId alone (which would discard separate orders on the same table).
        // Deduplicate only by exact orderId or unique reservedOrderNumber.
        const existingIdx = queue.findIndex(q => 
          (orderData.orderId && q.payload?.orderId === orderData.orderId) ||
          (orderNumber && q.payload?.reservedOrderNumber === orderNumber)
        );
        if (existingIdx >= 0) {
          queue[existingIdx] = { payload: newPayload, timestamp: Date.now(), retryCount: (queue[existingIdx].retryCount || 0) };
        } else {
          queue.push({ payload: newPayload, timestamp: Date.now(), retryCount: 0 });
        }
        localStorage.setItem("kravy_failed_orders", JSON.stringify(queue));
      } catch (storageErr) {
        console.warn("Failed to update kravy_failed_orders in localStorage:", storageErr);
      }
      toast.error("Order saved locally. Will sync automatically when connection recovers.", { duration: 4000 });
      return null;
    }
  };

  /* ================= FAILED ORDERS AUTOMATIC REPLAY ON ONLINE ================= */
  useEffect(() => {
    let isReplaying = false;
    const replayFailedOrders = async () => {
      if (isReplaying || typeof window === "undefined" || !navigator.onLine) return;
      isReplaying = true;
      try {
        const rawQueue = localStorage.getItem("kravy_failed_orders");
        if (!rawQueue) {
          isReplaying = false;
          return;
        }
        const queue: any[] = JSON.parse(rawQueue);
        if (!Array.isArray(queue) || queue.length === 0) {
          isReplaying = false;
          return;
        }

        const remainingQueue: any[] = [];
        for (const entry of queue) {
          if (!entry || !entry.payload || !Array.isArray(entry.payload.items) || entry.payload.items.length === 0) {
            continue; // Discard corrupted entries
          }
          if ((entry.retryCount || 0) >= 5) {
            // Drop after 5 failed attempts to prevent infinite loops on 4xx permanent errors
            continue;
          }

          try {
            const res = await fetch("/api/orders", {
              method: entry.payload.orderId ? "PATCH" : "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(entry.payload)
            });

            if (res.ok) {
              const resData = await res.json();
              if (resData?.id) {
                try { emitUpdate({ order: resData }); } catch {}
              }
            } else if (res.status >= 400 && res.status < 500) {
              // Client/validation error (e.g. 401, 404, 400): permanent, don't retry forever
              console.warn("[FAILED_ORDER_SYNC_DISCARD] Client validation error:", res.status);
            } else {
              // Server/network error: keep for retry
              remainingQueue.push({ ...entry, retryCount: (entry.retryCount || 0) + 1 });
            }
          } catch (netErr) {
            remainingQueue.push({ ...entry, retryCount: (entry.retryCount || 0) + 1 });
          }
        }

        if (remainingQueue.length > 0) {
          localStorage.setItem("kravy_failed_orders", JSON.stringify(remainingQueue));
        } else {
          localStorage.removeItem("kravy_failed_orders");
        }
      } catch (err) {
        console.warn("Error running replayFailedOrders:", err);
      } finally {
        isReplaying = false;
      }
    };

    // Run replay immediately on mount and whenever browser regains internet connectivity
    replayFailedOrders();
    window.addEventListener("online", replayFailedOrders);
    return () => {
      window.removeEventListener("online", replayFailedOrders);
    };
  }, []);

  const handlePrintKOT = async (isWebBt: boolean | any = false, skipPrint: boolean = false) => {
    if (isSaving || isSavingKotRef.current || items.length === 0) return;
    isSavingKotRef.current = true;
    setIsSaving(true);

    const useWebBt = typeof isWebBt === "boolean" ? isWebBt : false;

    if (useWebBt && !skipPrint) {
      try {
        const { ensurePrinterConnected } = await import("@/lib/web-bluetooth");
        try {
          await ensurePrinterConnected(false, 'kot');
        } catch {
          await ensurePrinterConnected(true, 'kot');
        }
      } catch (e: any) {
        toast.error(e.message || "Failed to connect to Bluetooth printer");
        setIsSaving(false);
        isSavingKotRef.current = false;
        return;
      }
    }

    const tKOTStart = performance.now();
    const htmlToPrint = kotRef.current?.innerHTML;

    try {
      kravy.ping();
      setIsKotPrinted(true);

      // 2. RESERVE TOKEN API CALL
      console.info("[KOT_TRACE] RESERVE_TOKEN_START");
      const tReserveStart = performance.now();
      let tokenNumberToUse: number | null = null;
      let orderNumberToUse = "";
      let reserveTokenStatus = "skipped";

      const hasNewItems = items.some(it => it.isNew);
      const isClientOffline = isOffline || (typeof navigator !== "undefined" && !navigator.onLine);

      if (isFinalizedBill) {
        // Finalized invoice: strictly reuse existing token if available; NEVER reserve a new token or increment sequence
        tokenNumberToUse = tokenNumberRef.current || tokenNumber || null;
      } else if (!isClientOffline && (!syncedOrderId || hasNewItems)) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 2500);
          const reserveRes = await fetch(`/api/orders/reserve-token?profileId=${business?.id || ""}`, { 
            method: "POST",
            signal: controller.signal 
          });
          clearTimeout(timeoutId);
          reserveTokenStatus = `HTTP_${reserveRes.status}`;
          if (reserveRes.ok) {
            const resData = await reserveRes.json();
            tokenNumberToUse = resData.tokenNumber;
            orderNumberToUse = resData.orderNumber;
            setTokenNumber(tokenNumberToUse);
            tokenNumberRef.current = tokenNumberToUse;

            if (tokenNumberToUse !== null) {
              setKotNumbers(prev => {
                const updated = [...prev, tokenNumberToUse as number];
                kotNumbersRef.current = updated;
                return updated;
              });
            }
            setBusiness(prev => prev ? { ...prev, lastTokenNumber: tokenNumberToUse } as any : prev);
          }
        } catch(e) {
          console.warn("Reserve token timed out or failed, proceeding with local token:", e);
        }
      } else {
        tokenNumberToUse = tokenNumber;
      }

      // Guarantee tokenNumberToUse is NEVER null or 0 for KOT printing
      if (!tokenNumberToUse) {
        tokenNumberToUse = (business?.lastTokenNumber ? Number(business.lastTokenNumber) + 1 : 1);
        setTokenNumber(tokenNumberToUse);
        tokenNumberRef.current = tokenNumberToUse;
      }
      console.info(`[KOT_TRACE] RESERVE_TOKEN_END: ${(performance.now() - tReserveStart).toFixed(2)} ms`);
      console.info(`[KOT_TRACE] RESERVE_TOKEN_STATUS: ${reserveTokenStatus}`);

      // 3. GENERATE PAYLOAD FOR BACKGROUND SYNC
      console.info("[KOT_TRACE] PAYLOAD_START");
      const tPayloadStart = performance.now();
      const orderData = {
        orderId: syncedOrderId || undefined,
        tableId: selectedTable !== "POS" ? (tables.find(t => t.name === selectedTable)?.id || searchParams.get("tableId")) : null,
        items: items.map(it => ({
          itemId: it.id,
          name: it.name,
          price: Number(it.rate || 0),
          quantity: Number(it.qty || 0),
          rate: Number(it.rate || 0),
          qty: Number(it.qty || 0),
          addedAt: it.addedAt || new Date().toISOString(),
          taxStatus: it.taxStatus || "Without Tax",
          gst: it.gst ?? 0,
          isNew: !!it.isNew,
          variants: (it as any).variants || [],
          kotNumber: it.isNew ? tokenNumberToUse : ((it as any).kotNumber || tokenNumberToUse),
          isPrepared: it.isNew ? false : (!!(it as any).isPrepared),
          preparedAt: it.isNew ? undefined : (it as any).preparedAt
        })),
        total: Number(finalTotal.toFixed(2)),
        status: "PREPARING",
        customerName: customerName,
        customerPhone: customerPhone,
        customerAddress: customerAddress,
        notes: orderNotes,
        isKotPrinted: true,
      };

      // Mark local items as not new so UI updates immediately
      setItems(prev => prev.map(i => ({ ...i, isNew: false, kotNumber: i.isNew ? tokenNumberToUse : (i.kotNumber || tokenNumberToUse) })));
      console.info(`[KOT_TRACE] PAYLOAD_END: ${(performance.now() - tPayloadStart).toFixed(2)} ms`);

      // 4. OFFLINE QUEUE OR BACKGROUND SYNC
      let syncPromise: Promise<any> | null = null;
      let localOfflineOrderRef: string | null = null;
      let localOfflineKotRef: string | null = null;

      if (!isFinalizedBill) {
        if (isClientOffline) {
          try {
            const tableIdToSave = orderData.tableId || searchParams.get("tableId") || null;
            const isAddonKot = Boolean(syncedOrderId || (items.some(i => i.isNew) && items.some(i => !i.isNew)));
            
            if (isAddonKot) {
              const res = await saveOfflineOrderAddon({
                ...orderData,
                tableId: tableIdToSave,
                tableName: selectedTable,
                reservedTokenNumber: tokenNumberToUse || 1,
                reservedOrderNumber: orderNumberToUse || undefined,
              }, {
                tableId: tableIdToSave,
                parentOrderId: syncedOrderId && !syncedOrderId.startsWith("OFF-") ? syncedOrderId : null,
                parentRef: syncedOrderId && syncedOrderId.startsWith("OFF-") ? syncedOrderId : null,
                existingKotCount: Array.isArray(kotNumbers) ? kotNumbers.length : 1
              });
              localOfflineOrderRef = res.id;
              localOfflineKotRef = res.offlineKotRef;
              setCurrentOfflineKotRef(res.offlineKotRef);
              orderNumberToUse = res.reservedOrderNumber;
              setCurrentAddonSeq(res.addonSequence);
              toast.success(`Offline Add-on KOT (QT${res.addonSequence}) Saved! 💾`, {
                description: "Ref: " + res.offlineKotRef + " (Will sync when online)"
              });
            } else {
              const res = await saveOfflineRestaurantOrder({
                ...orderData,
                tableId: tableIdToSave,
                tableName: selectedTable,
                reservedTokenNumber: tokenNumberToUse || 1,
                reservedOrderNumber: orderNumberToUse || undefined,
              }, {
                tableId: tableIdToSave,
                parentRef: syncedOrderId || undefined
              });
              localOfflineOrderRef = res.id;
              localOfflineKotRef = res.offlineKotRef;
              setCurrentOfflineKotRef(res.offlineKotRef);
              orderNumberToUse = res.reservedOrderNumber;
              setCurrentAddonSeq(null);
              toast.success("Offline Restaurant Order Saved! 💾", {
                description: "Ref: " + res.offlineKotRef + " (Will sync when online)"
              });
            }
          } catch (offlineOrderErr) {
            console.error("Failed to save offline order to IndexedDB:", offlineOrderErr);
          } finally {
            setIsSaving(false);
          }
        } else if (tokenNumberToUse !== null || syncedOrderId) {
          syncPromise = syncOrderToBackend(orderData, tokenNumberToUse || 0, orderNumberToUse).finally(() => {
            setIsSaving(false);
          });
        } else {
          setIsSaving(false);
        }
      } else {
        setIsSaving(false);
      }

      // Synchronously update KOT DOM with token/reference so that the printed slip ALWAYS displays the exact identifier
      if (kotRef.current) {
        const kotTokenDisplay = kotRef.current.querySelector('.kot-token-display');
        if (kotTokenDisplay) {
          if (isClientOffline && localOfflineKotRef) {
            kotTokenDisplay.innerHTML = `${localOfflineKotRef}`;
          } else if (tokenNumberToUse) {
            kotTokenDisplay.innerHTML = `#${tokenNumberToUse}`;
          }
        }
      }

      // 5. CAPTURE FRESH HTML WITH ACCURATE TOKEN & PRINT IMMEDIATELY
      const finalHtmlToPrint = kotRef.current?.innerHTML || htmlToPrint;
      if (finalHtmlToPrint) {
        console.info("[KOT_TRACE] PRINT_START");
        const tPrintStart = performance.now();

        // Check if navigation came from Table/Floor Management or if user is on direct Quick POS / Counter billing
        const hasExplicitTableNavigation = Boolean(searchParams.get("returnTo") || searchParams.get("tableId"));
        const isTableSelected = Boolean(selectedTable && selectedTable !== "POS" && selectedTable !== "TAKEAWAY" && selectedTable !== "DELIVERY");
        const shouldRedirectToTable = hasExplicitTableNavigation || (returnToUrl && isTableSelected);
        const targetDestination = shouldRedirectToTable ? (searchParams.get("returnTo") || returnToUrl || "/dashboard/tables") : null;

        let hasExecutedFinish = false;
        const finishPrintAction = async () => {
          if (hasExecutedFinish) return;
          hasExecutedFinish = true;

          let finalOrderId = syncedOrderId;
          if (syncPromise) {
            try {
              const data = await syncPromise;
              if (data && data.id) {
                finalOrderId = data.id;
                setSyncedOrderId(data.id);
              }
            } catch (e) {
              console.error("Sync promise failed in print callback", e);
            }
          }

          if (isClientOffline && !finalOrderId) {
            finalOrderId = localOfflineOrderRef;
            if (localOfflineOrderRef) setSyncedOrderId(localOfflineOrderRef);
          } else if (!finalOrderId && !isFinalizedBill && !isClientOffline) {
            try {
              const data = await syncOrderToBackend(orderData, tokenNumberToUse || 0, orderNumberToUse);
              if (data && data.id) {
                finalOrderId = data.id;
                setSyncedOrderId(data.id);
              }
            } catch (e) {
              console.error("Direct sync fallback failed:", e);
            }
          }

          // If coming from Table Management, wipe cart and redirect back to table floor
          if (targetDestination && !isFinalizedBill) {
            setItems([]);
            setSyncedOrderId(null);
            setCustomerName("");
            setCustomerPhone("");
            setCustomerAddress("");
            setOrderNotes("");
            setTokenNumber(null);
            tokenNumberRef.current = null;
            if (typeof window !== "undefined") {
              localStorage.removeItem("kravy_quick_pos_cart");
              localStorage.removeItem("kravy_quick_pos_token");
              localStorage.removeItem("kravy_quick_pos_kot_numbers");
              localStorage.removeItem("kravy_quick_pos_order_id");
              sessionStorage.removeItem("quick_pos_handoff_order");
              sessionStorage.removeItem("kravy_checkout_returnto");
            }
            closeMobileCart(true);

            const tableId = searchParams.get("tableId") || orderData.tableId;
            const tableName = searchParams.get("tableName") || selectedTable;

            if (tableId && typeof window !== "undefined") {
              sessionStorage.setItem("last_active_table_id", tableId);
              sessionStorage.setItem("terminal_selected_table", tableId);
            }

            // OPTIMISTIC UPDATE FOR FLOOR MANAGEMENT
            if (finalOrderId && setOrders) {
              const assignedTableId = tableId || null;
              const assignedTableName = tableName || selectedTable;
              const optimisticOrder = {
                id: finalOrderId,
                ...orderData,
                orderNumber: orderNumberToUse || finalOrderId,
                offlineKotRef: localOfflineKotRef || undefined,
                tableId: assignedTableId,
                table: assignedTableId ? { id: assignedTableId, name: assignedTableName } : undefined,
                createdAt: new Date().toISOString()
              };
              setOrders(prev => {
                const existing = prev.find(o => o.id === finalOrderId || (optimisticOrder.orderNumber && o.orderNumber === optimisticOrder.orderNumber));
                if (existing) {
                  return prev.map(o => (o.id === existing.id) ? { ...o, ...optimisticOrder, items: orderData.items } : o);
                } else {
                  return [...prev, optimisticOrder as any];
                }
              });
            }

            const query = new URLSearchParams();
            if (tableId) query.set("tableId", tableId);
            if (tableName) query.set("tableName", tableName);
            if (finalOrderId) query.set("orderId", finalOrderId);

            const targetUrl = `${targetDestination.split('?')[0]}?${query.toString()}`;

            let hasNavigated = false;
            const executeNavigation = () => {
              if (hasNavigated) return;
              hasNavigated = true;
              try {
                router.replace(targetUrl);
              } catch {
                // Ignore router replace failure
              }
              // 🛡️ Guaranteed Navigation Fallback: Next.js App Router client navigation stalls offline on network RSC fetch
              if (isClientOffline || (typeof navigator !== "undefined" && !navigator.onLine)) {
                setTimeout(() => {
                  if (typeof window !== "undefined" && window.location.pathname.includes('/checkout')) {
                    if (window.history.length > 1 && (document.referrer.includes('/tables') || document.referrer.includes('/terminal'))) {
                      window.history.back();
                    } else {
                      window.location.replace(targetUrl);
                    }
                  }
                }, 80);
              }
            };

            executeNavigation();
          } else {
            toast.success("KOT Printed! Ready for bill settlement 🧾");
          }
        };

        if (skipPrint) {
          toast.success("KOT Saved Successfully! 👍");
          await finishPrintAction();
        } else if (useWebBt) {
          try {
            const { printReceiptData } = await import("@/lib/web-bluetooth");
            const orderToPrint = {
              tableName: selectedTable === "POS" ? "COUNTER" : selectedTable.replace("TYPE: ", ""),
              kotNumbers: tokenNumberToUse ? [...(kotNumbers || []), tokenNumberToUse] : (kotNumbers || [tokenNumber]),
              billNumber: billNumber,
              tokenNumber: isClientOffline ? (localOfflineKotRef || "OFF-KOT-0001") : (tokenNumberToUse || tokenNumber),
              customerName, customerAddress, items, discountAmount: discountAmt, tax: totalGst, total: finalTotal, paymentMode, paymentStatus
            };
            printReceiptData(orderToPrint, business, kotRef.current, 'kot').catch((err: any) => {
              console.warn("Web BT Print failed:", err);
            });
            await finishPrintAction();
          } catch (err: any) {
            toast.error(err.message || "Web BT Print failed");
            await finishPrintAction();
          }
        } else {
          // Trigger print and navigate independently without waiting for print spooler callbacks
          printKOT(finalHtmlToPrint);
          await finishPrintAction();
        }

        console.info(`[KOT_TRACE] PRINT_END: ${(performance.now() - tPrintStart).toFixed(2)} ms`);
        console.info(`[KOT_TRACE] TOTAL: ${(performance.now() - tKOTStart).toFixed(2)} ms`);
      }
    } catch (error) {
      console.error("KOT Error", error);
      toast.error("Failed to process KOT");
    } finally {
      setIsSaving(false);
      isSavingKotRef.current = false;
    }
  };

  const handleSaveAndPrintBill = async (useWebBT: boolean = false, billOnly: boolean = false, forceUnpaid: boolean = false) => {
    if (items.length === 0) { toast.error("No items to save"); return; }

    if (buyerGSTIN) {
      const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
      if (!gstinRegex.test(buyerGSTIN)) {
        toast.error("Invalid Buyer GSTIN Format", { description: "Expected 15 chars, e.g. 07AAAAA0000A1Z5" });
        return;
      }
    }

    if (useWebBT) {
      try {
        const { ensurePrinterConnected } = await import("@/lib/web-bluetooth");
        await ensurePrinterConnected(false, 'bill');
      } catch (e: any) {
        toast.error(e.message || "Failed to connect to printer");
        return;
      }
    }

    if (paymentMode === "Wallet" && selectedParty) {
      setPrevWalletBalance(selectedParty.walletBalance);
    } else {
      setPrevWalletBalance(null);
    }

    kravy.payment();
    toast.success("Settlement Finalized! 💰");

    const tClickStart = performance.now();
    const capturedBillHtml = receiptRef.current?.innerHTML || "";
    const capturedKotHtml = kotRef.current?.innerHTML || "";

    const bill = await saveBill(false);
    if (!bill) return;

    const bTotal = bill.total ?? finalTotal;
    const bPaid = amountPaid === "" ? bTotal : Number(amountPaid);
    const bDue = Math.max(0, bTotal - bPaid);

    let succTitle = "Payment Collected! 💰";
    let succSubtitle = `Invoice #${bill.billNumber || billNumber} settled & printed!`;
    if (bDue > 0.01) {
      if (bPaid <= 0.01) {
        succTitle = "Bill Saved as Due (Credit) ⚠️";
        succSubtitle = `Invoice #${bill.billNumber || billNumber} • Due: ${business?.currencySymbol || sym}${bDue.toFixed(2)}`;
      } else {
        succTitle = "Partial Payment Recorded ⚠️";
        succSubtitle = `Invoice #${bill.billNumber || billNumber} • Balance Due: ${business?.currencySymbol || sym}${bDue.toFixed(2)}`;
      }
    }

    let finalBillHtml = capturedBillHtml;
    let finalKotHtml = capturedKotHtml;

    // Ensure UPI QR code is injected into bill HTML if missing or pending
    if (business?.upi && business?.upiQrEnabled !== false) {
      const upiLinkStr = `upi://pay?pa=${business.upi}&pn=${encodeURIComponent(business?.businessName || "Store")}&am=${Number(finalTotal).toFixed(2)}&cu=INR`;
      let upiDataUrl = qrUrl;
      if (!upiDataUrl || !upiDataUrl.startsWith("data:")) {
        upiDataUrl = getCachedQRCodeDataUrl(upiLinkStr, 220) || "";
      }
      if (!upiDataUrl) {
        try {
          upiDataUrl = await getQRCodeDataUrl(upiLinkStr, { width: 220 });
          if (upiDataUrl) setQrUrl(upiDataUrl);
        } catch (e) {
          console.warn("[CHECKOUT] QR pre-gen error:", e);
        }
      }

      // If capturedBillHtml didn't have the QR image, but we now have upiDataUrl, re-capture or patch it
      if (receiptRef.current) {
        const liveHtml = receiptRef.current.innerHTML;
        if (liveHtml.includes("data:image/") || (upiDataUrl && liveHtml.includes(business.upi))) {
          finalBillHtml = liveHtml;
        }
      }
    }

    if (bill.tokenNumber) {
      finalBillHtml = finalBillHtml.replace(/#---/g, `#${bill.tokenNumber}`);
      finalKotHtml = finalKotHtml.replace(/#KOT_PLACEHOLDER/g, `#${bill.tokenNumber}`);
      finalKotHtml = finalKotHtml.replace(/#---/g, `#${bill.tokenNumber}`);
    }
    if (bill.billNumber) {
      finalBillHtml = finalBillHtml.replace(/No: [a-zA-Z0-9\/\-]+/g, `No: ${bill.billNumber}`);
      finalKotHtml = finalKotHtml.replace(/Bill: [a-zA-Z0-9\/\-]+/g, `Bill: ${bill.billNumber}`);
    }

    const snapshotItems = [...items];
    const snapshotItemsCount = snapshotItems.reduce((s, it) => s + (Number(it.qty) || 0), 0) || totalItems;

    const shouldShowPopup = business?.showPaymentSuccessPopup !== false && (business as any)?.printSettings?.showPaymentSuccessPopup !== false;

    const returnTo = searchParams.get("returnTo");

    const finishPrintAction = () => {
      if (shouldShowPopup) {
        setSaveSuccessData({
          isOpen: true,
          title: succTitle,
          subtitle: succSubtitle,
          billId: bill.id,
          billNumber: bill.billNumber || billNumber,
          total: bTotal,
          amountPaid: bPaid,
          balanceDue: bDue,
          customerPhone: customerPhone,
          customerName: customerName,
          customerAddress: customerAddress,
          paymentMode: paymentMode,
          items: snapshotItems,
          itemsCount: snapshotItemsCount,
          receiptHtml: finalBillHtml,
          tokenNumber: bill.tokenNumber || tokenNumber,
          subtotal: subtotal,
          tax: totalGst,
          discountAmt: discountAmt,
        });
      }
      closeMobileCart(true);
      if (!shouldShowPopup) {
        resetForm();
      }
      if (returnTo) {
        const tableId = searchParams.get("tableId");
        const orderId = searchParams.get("orderId") || syncedOrderId || bill.id;
        const query = new URLSearchParams();
        if (tableId) query.set("tableId", tableId);
        if (orderId) query.set("orderId", orderId);
        const targetUrl = `${returnTo.split('?')[0]}?${query.toString()}`;
        try {
          router.replace(targetUrl);
        } catch {}
        setTimeout(() => {
          if (typeof window !== "undefined" && window.location.pathname.includes('/checkout')) {
            window.location.replace(targetUrl);
          }
        }, 100);
        return;
      }
      if (resumeBillId) router.replace("/dashboard/billing/checkout");
    };

    if (useWebBT) {
      try {
        const { printReceiptData } = await import("@/lib/web-bluetooth");
        const orderToPrint = {
          tableName: selectedTable === "POS" ? "COUNTER" : selectedTable.replace("TYPE: ", ""),
          kotNumbers: bill.tokenNumber ? [...(kotNumbers || []), bill.tokenNumber] : (kotNumbers || [tokenNumber]),
          billNumber: bill.billNumber || billNumber,
          tokenNumber: bill.tokenNumber || tokenNumber,
          customerName, customerPhone, customerAddress, items, discountAmount: discountAmt, tax: totalGst, total: finalTotal,
          paymentMode: forceUnpaid ? "PENDING" : paymentMode,
          paymentStatus: forceUnpaid ? "Pending" : paymentStatus,
          amountPaid: bill.amountPaid !== undefined ? bill.amountPaid : (amountPaid === "" ? finalTotal : Number(amountPaid)),
          balanceDue: bill.balanceDue !== undefined ? bill.balanceDue : Math.max(0, finalTotal - (amountPaid === "" ? finalTotal : Number(amountPaid))),
          createdAt: bill.createdAt || new Date().toISOString(),
          deliveryCharges: bill.deliveryCharges || 0,
          packagingCharges: bill.packagingCharges || 0,
          serviceCharge: bill.serviceCharge || 0,
          customCharges: bill.customCharges || appliedCustomCharges
        };

        if (!billOnly && kotMode && business?.enableKOTWithBill) {
          // 🧾 Print KOT first, then Bill automatically
          try {
            await printReceiptData(orderToPrint, business, kotRef.current, 'kot');
          } catch (kotErr: any) {
            console.warn("Auto KOT print in Web BT failed:", kotErr);
          }
        }

        await printReceiptData(orderToPrint, business, receiptRef.current, 'bill');
        finishPrintAction();
      } catch (err: any) {
        toast.error(err.message || "Web BT Print failed");
      }
    } else {
      const configuredDelay = (business as any)?.printSettings?.spoolerDelay;
      const spoolerDelay = configuredDelay !== undefined && configuredDelay !== null ? Number(configuredDelay) : 0;

      if (!billOnly && kotMode && business?.enableKOTWithBill && finalKotHtml) {
        // Always separate KOT and Bill into separate print jobs to match Reprint standalone output
        const effectiveDelay = spoolerDelay > 0 ? spoolerDelay : 300;
        runPrintJob("kot", finalKotHtml, () => {
          setTimeout(() => {
            runPrintJob("bill", finalBillHtml, finishPrintAction, tClickStart);
          }, effectiveDelay);
        }, tClickStart);
      } else {
        runPrintJob("bill", finalBillHtml, finishPrintAction, tClickStart);
      }
    }
  };

  const runPrintJob = (type: "kot" | "bill", html: string, callback?: () => void, tOriginalClick?: number) => {
    setTimeout(() => {
    const tPrintJobFnStart = performance.now();
    const containerId = `print-container-${type}`;
    const styleId = `print-style-${type}`;

    // Clean up ALL previous print containers and styles so they never collide in print preview
    document.querySelectorAll("[id^='print-container-']").forEach(el => el.remove());
    document.querySelectorAll("[id^='print-style-']").forEach(el => el.remove());

    const ps = (business as any)?.printSettings || {};
    const isA4 = type === "bill" && ps.billFormat === 'A4';
    const is80 = ps.paperWidth === '80mm';
    const paperWidth = isA4 ? '100%' : (is80 ? '74mm' : '58mm');
    const paperBottomPadding = ps.paperBottomPadding !== undefined && ps.paperBottomPadding !== null ? `${ps.paperBottomPadding}px` : (is80 ? '80px' : '20px');

    // --- Dynamic Typography Configurations with Thermal Safety Limits ---
    const fontFamilyVal = ps.fontFamily || 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    const kotFontFamilyVal = ps.kotFontFamily || '"Courier New", Courier, monospace';
    const fontWeightVal = ps.fontWeight || '';
    const kotFontWeightVal = ps.kotFontWeight || '';

    const getClamped = (val: any, def: number, min: number, max: number) => {
      if (val === undefined || val === null || val === "") return def;
      return Math.max(min, Math.min(max, Number(val)));
    };

    const rawBusinessNameSize = getClamped(ps.businessNameSize, 18, 14, 32);
    const businessAddressSize = getClamped(ps.businessAddressSize, 11, 8, 16);
    const taglineSize = getClamped(ps.taglineSize, 11, 8, 14);
    const receiptTokenSize = getClamped(ps.receiptTokenSize, 28, 18, 40);
    const detailsFontSize = getClamped(ps.detailsFontSize, 10, 8, 14);
    const customerDetailsFontSize = getClamped(ps.customerDetailsFontSize, detailsFontSize, 8, 24);
    const itemsFontSize = getClamped(ps.itemsFontSize, 11, 9, 18);
    const totalFontSize = getClamped(ps.totalFontSize, 13, 11, 24);
    const greetingFontSize = getClamped(ps.greetingFontSize, 12, 9, 18);

    const kotTokenSize = getClamped(ps.kotTokenSize, 16, 12, 28);
    const kotItemsFontSize = getClamped(ps.kotItemsFontSize, 11, 9, 40);
    const kotQtyFontSize = getClamped(ps.kotQtyFontSize, 14, 10, 40);

    const getAutoShrunkNameSize = () => {
      let size = rawBusinessNameSize;
      const nameLen = (business?.businessName || "").length;
      if (nameLen > 25) size -= 2;
      if (nameLen > 35) size -= 2;
      return Math.max(14, size);
    };
    const finalBusinessNameSize = getAutoShrunkNameSize();

    const getAutoShrunkAddressSize = () => {
      let size = businessAddressSize;
      const addrLen = (business?.businessAddress || "").length;
      if (addrLen > 60) size -= 1;
      if (addrLen > 100) size -= 1;
      return Math.max(8, size);
    };
    const finalAddressSize = getAutoShrunkAddressSize();

    // Create Style
    const style = document.createElement("style");
    style.id = styleId;
    style.innerHTML = `
      @media print {
        html, body { 
          height: auto !important; 
          overflow: visible !important; 
          margin: 0 !important;
          padding: 0 !important;
          background: #fff !important;
        }
        body > *:not(#${containerId}) { display: none !important; }
        @page { 
          margin: ${isA4 ? '8mm' : '0'}; 
          size: ${isA4 ? 'A4 portrait' : (is80 ? '80mm auto' : '58mm auto')}; 
        }
        #${containerId} {
          display: block !important;
          width: 100% !important;
          max-width: ${isA4 ? '210mm' : paperWidth} !important;
          height: auto !important;
          overflow: visible !important;
          margin: 0 auto !important;
          padding: ${isA4 ? '0' : (is80 ? `2mm 6mm ${paperBottomPadding} 6mm` : `2mm 4% 0 4%`)} !important; 
          background: #fff !important;
          color: #000 !important;
          position: relative !important;
          box-sizing: border-box !important;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }

        /* Inject CSS custom variables to override custom elements correctly */
        #${containerId} .receipt-container-dynamic, #${containerId}.receipt-container-dynamic {
          --r-font-family: ${fontFamilyVal};
          --r-business-size: ${finalBusinessNameSize}px;
          --r-address-size: ${finalAddressSize}px;
          --r-tagline-size: ${taglineSize}px;
          --r-items-size: ${itemsFontSize}px;
          --r-total-size: ${totalFontSize}px;
          --r-token-size: ${receiptTokenSize}px;
          --r-details-size: ${detailsFontSize}px;
          --r-customer-details-size: ${customerDetailsFontSize}px;
          --r-greeting-size: ${greetingFontSize}px;
          font-family: var(--r-font-family) !important;
          font-size: var(--r-details-size) !important;
        }

        #${containerId} .receipt-container-dynamic, #${containerId}.receipt-container-dynamic, #${containerId} .receipt-container-dynamic *, #${containerId}.receipt-container-dynamic * {
          font-family: var(--r-font-family) !important;
        }

        #${containerId} .kot-container-dynamic, #${containerId}.kot-container-dynamic {
          --k-font-family: ${kotFontFamilyVal};
          --k-items-size: ${kotItemsFontSize}px;
          --k-qty-size: ${kotQtyFontSize}px;
          --k-token-size: ${kotTokenSize}px;
          font-family: var(--k-font-family) !important;
          font-size: var(--k-items-size) !important;
        }

        #${containerId} .kot-container-dynamic, #${containerId}.kot-container-dynamic, #${containerId} .kot-container-dynamic *, #${containerId}.kot-container-dynamic * {
          font-family: var(--k-font-family) !important;
        }

        ${fontWeightVal ? `
        #${containerId} .receipt-container-dynamic, #${containerId}.receipt-container-dynamic, #${containerId} .receipt-container-dynamic *, #${containerId}.receipt-container-dynamic * {
          font-weight: ${fontWeightVal} !important;
        }
        ` : ''}

        ${kotFontWeightVal ? `
        #${containerId} .kot-container-dynamic, #${containerId}.kot-container-dynamic, #${containerId} .kot-container-dynamic *, #${containerId}.kot-container-dynamic * {
          font-weight: ${kotFontWeightVal} !important;
        }
        ` : ''}

        * { color: #000 !important; border-color: #000 !important; overflow: visible !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        img { max-width: 100% !important; display: block !important; margin: 0 auto !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }

        /* 3-inch print layout: explicit CSS fallbacks for Tailwind utility classes */
        ${is80 ? `
        #${containerId} .flex { display: flex !important; }
        #${containerId} .flex-1 { flex: 1 1 0% !important; }
        #${containerId} .shrink-0 { flex-shrink: 0 !important; }
        #${containerId} .min-w-0 { min-width: 0 !important; }
        #${containerId} .justify-between { justify-content: space-between !important; }
        #${containerId} .items-start { align-items: flex-start !important; }
        #${containerId} .items-center { align-items: center !important; }
        #${containerId} .text-center { text-align: center !important; }
        #${containerId} .text-right { text-align: right !important; }
        #${containerId} .text-left { text-align: left !important; }
        #${containerId} .break-words { overflow-wrap: break-word !important; word-break: break-word !important; }
        #${containerId} .whitespace-nowrap { white-space: nowrap !important; }
        #${containerId} .w-\\[26mm\\] { width: 26mm !important; }
        #${containerId} .w-\\[16mm\\] { width: 16mm !important; }
        #${containerId} .w-\\[12mm\\] { width: 12mm !important; }
        #${containerId} .pr-1 { padding-right: 0.25rem !important; }
        #${containerId} .pr-2 { padding-right: 0.5rem !important; }
        #${containerId} .pl-0\\.5 { padding-left: 0.125rem !important; }
        #${containerId} .pl-1 { padding-left: 0.25rem !important; }
        #${containerId} .leading-\\[1\\.2\\] { line-height: 1.2 !important; }
        #${containerId} .leading-tight { line-height: 1.25 !important; }
        #${containerId} .font-bold { font-weight: 700 !important; }
        #${containerId} .font-black { font-weight: 900 !important; }
        #${containerId} .space-y-1 > :not([hidden]) ~ :not([hidden]) { margin-top: 0.25rem !important; }
        #${containerId} .border-b { border-bottom-width: 1px !important; }
        #${containerId} .border-t { border-top-width: 1px !important; }
        #${containerId} .border-t-2 { border-top-width: 2px !important; }
        #${containerId} .border-y-2 { border-top-width: 2px !important; border-bottom-width: 2px !important; }
        #${containerId} .border-dashed { border-style: dashed !important; }
        #${containerId} .border-dotted { border-style: dotted !important; }
        #${containerId} .uppercase { text-transform: uppercase !important; }
        #${containerId} .italic { font-style: italic !important; }
        #${containerId} .mb-2 { margin-bottom: 0.5rem !important; }
        #${containerId} .pb-1 { padding-bottom: 0.25rem !important; }
        #${containerId} .py-1 { padding-top: 0.25rem !important; padding-bottom: 0.25rem !important; }
        #${containerId} .py-2 { padding-top: 0.5rem !important; padding-bottom: 0.5rem !important; }
        #${containerId} .px-1 { padding-left: 0.25rem !important; padding-right: 0.25rem !important; }
        #${containerId} .my-1 { margin-top: 0.25rem !important; margin-bottom: 0.25rem !important; }
        #${containerId} .mt-0\\.5 { margin-top: 0.125rem !important; }
        #${containerId} .mt-1 { margin-top: 0.25rem !important; }
        #${containerId} .mt-2 { margin-top: 0.5rem !important; }
        #${containerId} .mt-3 { margin-top: 0.75rem !important; }
        #${containerId} .mt-4 { margin-top: 1rem !important; }
        #${containerId} .mb-1 { margin-bottom: 0.25rem !important; }
        #${containerId} .pt-1 { padding-top: 0.25rem !important; }
        #${containerId} .pt-2 { padding-top: 0.5rem !important; }
        #${containerId} .w-full { width: 100% !important; }
        #${containerId} .border-collapse { border-collapse: collapse !important; }
        #${containerId} .w-\\[30mm\\] { width: 30mm !important; }
        #${containerId} .h-\\[30mm\\] { height: 30mm !important; }
        #${containerId} .inline-block { display: inline-block !important; }
        #${containerId} .block { display: block !important; }
        #${containerId} .flex-wrap { flex-wrap: wrap !important; }
        ` : ''}
      }
    `;
    document.head.appendChild(style);

    // Create Container
    const container = document.createElement("div");
    container.id = containerId;
    container.className = type === "kot"
      ? "kot kot-container kot-container-dynamic text-black bg-white"
      : "receipt receipt-container receipt-container-dynamic text-black bg-white";
    container.innerHTML = html;

    // Add physical bottom spacer for thermal feeds past cutter to prevent jamming
    // For 58mm (2-inch), extra blank paper is eliminated; 80mm retains configured paperBottomPadding.
    if (is80) {
      const spacer = document.createElement("div");
      spacer.style.height = paperBottomPadding;
      spacer.style.minHeight = paperBottomPadding;
      spacer.style.display = "block";
      spacer.style.clear = "both";
      container.appendChild(spacer);
    }

    document.body.appendChild(container);

    const tDomPrepEnd = performance.now();
    console.log(`⚡ [PRINT_WINDOW_PERF] 5. Print DOM window creation & insertion: ${(tDomPrepEnd - tPrintJobFnStart).toFixed(2)} ms`);

    if (type === "kot") setIsKotPrinted(true);

    // Dynamic Image Preloader: Ensure all images are 100% loaded before showing the print dialog
    const images = Array.from(container.querySelectorAll("img"));
    const imagePromises = images.map((img) => {
      if (img.complete && img.naturalWidth > 0) {
        if (typeof img.decode === "function") {
          return img.decode().catch(() => {});
        }
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        img.onload = () => {
          if (typeof img.decode === "function") {
            img.decode().then(resolve).catch(resolve);
          } else {
            resolve();
          }
        };
        img.onerror = () => resolve(); // continue even if an image fails
      });
    });

    const tJobStart = performance.now();
    const isClientOfflineNow = typeof navigator !== "undefined" && !navigator.onLine;
    const maxImgWait = new Promise<void>(resolve => setTimeout(resolve, isClientOfflineNow ? 60 : 800));

    Promise.race([Promise.all(imagePromises), maxImgWait]).then(() => {
      const tDomReady = performance.now();
      console.log(`⚡ [PRINT_WINDOW_PERF] 6. Image/font preloader wait: ${(tDomReady - tJobStart).toFixed(2)} ms`);

      const timeoutDelay = isClientOfflineNow ? 10 : (images.length > 0 ? 150 : 10);
      setTimeout(() => {
        // Dynamic Safe Height Calculation ONLY for 2-inch (58mm) USB printing
        if (!is80 && !isA4) {
          try {
            const measuredPx = Math.max(container.scrollHeight || 0, container.offsetHeight || 0);
            if (measuredPx > 50) {
              // Add generous 12mm safety buffer to guarantee footer & QR never get cut or paginated
              const exactHeightMm = Math.ceil(measuredPx * (25.4 / 96)) + 12;
              const pageRule = `@page { margin: 0; size: 58mm ${exactHeightMm}mm; }`;
              style.innerHTML = pageRule + "\n" + style.innerHTML;
            }
          } catch (e) {
            console.warn("[PRINT] dynamic height measurement error:", e);
          }
        }

        const tPrintTrigger = performance.now();
        console.log(`⚡ [PRINT_WINDOW_PERF] 7. Hidden setTimeout delay before print: ${(tPrintTrigger - tDomReady).toFixed(2)} ms (Configured: ${timeoutDelay}ms)`);
        if (tOriginalClick) {
          console.log(`🔥 [PRINT_WINDOW_PERF] TOTAL TIME FROM USER CLICK TO WINDOW.PRINT(): ${(tPrintTrigger - tOriginalClick).toFixed(2)} ms`);
        }
        console.log(`🖨️ [PERF] 8. Triggering window.print() for '${type}' at:`, new Date().toLocaleTimeString());
        try {
          window.print();
        } catch (e) {
          console.warn("window.print call failed:", e);
        }

        // Call callback after print dialog is closed
        if (callback) callback();

        // Delay cleanup to ensure slow spoolers finish reading the DOM
        setTimeout(() => {
          if (document.body.contains(container)) container.remove();
          if (document.head.contains(style)) style.remove();
        }, 1500);
      }, timeoutDelay);
    });
    }, 50);
  };

  /* ================= QUICK ADD ITEM ================= */
  const handleQuickAdd = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!quickAddCat) return;

    const formData = new FormData(e.currentTarget);
    const name = formData.get("name") as string;
    const price = formData.get("price") as string;
    const description = formData.get("description") as string;
    const imageUrl = formData.get("imageUrl") as string;

    if (!name || !price) {
      toast.error("Name and price are required");
      return;
    }

    let parsedVariants: any[] = [];
    if (quickAddVariantsStr.trim()) {
      const options = quickAddVariantsStr.split(',').map((v, i) => {
        const [name, p] = v.split(':');
        return {
          id: `opt_${Date.now()}_${i}`,
          name: name?.trim() || `Option ${i + 1}`,
          price: Number(p) || 0
        };
      });
      parsedVariants.push({
        id: `group_${Date.now()}`,
        groupName: "Size/Variant",
        type: "radio",
        required: true,
        options
      });
    }

    const tempId = `temp-${Date.now()}`;
    const optimisticItem: MenuItem = {
      id: tempId,
      name,
      price: Number(price),
      category: { id: quickAddCat.id, name: quickAddCat.name },
      unit: "pcs",
      description: description || null,
      imageUrl: imageUrl || null,
      variants: parsedVariants
    };

    // 🚀 OPTIMISTIC UPDATE: Update UI immediately
    setMenuItems(prev => [optimisticItem, ...prev]);
    setQuickAddCat(null); // Close modal right away
    setQuickAddTaxStatus("Without Tax");
    setQuickAddGst(0);
    setQuickAddVariantsStr("");
    kravy.success(); // Play sound immediately
    toast.success(`"${name}" adding to ${quickAddCat.name}...`);

    // Fire & Forget (Backend update in background)
    (async () => {
      try {
        const res = await fetch("/api/items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            price: Number(price),
            categoryId: quickAddCat.id,
            description: description || null,
            imageUrl: imageUrl || null,
            taxStatus: quickAddTaxStatus,
            gst: Number(quickAddGst),
            variants: parsedVariants
          }),
        });

        if (res.ok) {
          const newItem = await res.json();
          // Replace temp item with real item from DB
          setMenuItems(prev => prev.map(it => it.id === tempId ? {
            ...newItem,
            price: Number(newItem.sellingPrice || newItem.price),
            category: { id: quickAddCat.id, name: quickAddCat.name }
          } : it));
        } else {
          // Revert on failure
          setMenuItems(prev => prev.filter(it => it.id !== tempId));
          toast.error(`Failed to save "${name}" formally. Removed from view.`);
        }
      } catch (err) {
        console.error("Optimistic add error:", err);
        setMenuItems(prev => prev.filter(it => it.id !== tempId));
        toast.error(`Connection issue while saving "${name}".`);
      }
    })();
  };

  /* ================= QUICK ADD ADDON ================= */
  const handleQuickAddAddon = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!quickAddAddonGroup) return;

    const formData = new FormData(e.currentTarget);
    const name = formData.get("name") as string;
    const price = formData.get("price") as string;
    const categoryIds = formData.getAll("categoryIds") as string[];

    if (!name || !price) {
      toast.error("Name and price are required");
      return;
    }

    const newAddonItem = {
      id: `it-${Date.now()}`,
      name,
      price: Number(price),
      foodType: "veg",
      categoryIds: categoryIds // Add item-level category mapping
    };

    const currentItems = Array.isArray(quickAddAddonGroup.items)
      ? quickAddAddonGroup.items
      : (typeof quickAddAddonGroup.items === 'string' ? JSON.parse(quickAddAddonGroup.items) : []);

    const updatedGroup = {
      ...quickAddAddonGroup,
      items: [...currentItems, newAddonItem]
    };

    setAddonGroups(prev => prev.map(ag => ag.id === quickAddAddonGroup.id ? updatedGroup : ag));
    setQuickAddAddonGroup(null);
    kravy.success();
    toast.success(`"${name}" addon added to ${quickAddAddonGroup.name}`);

    try {
      await fetch(`/api/menu-editor/addon-groups`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedGroup)
      });
    } catch (err) {
      console.error("Failed to persist addon:", err);
      toast.error("Cloud sync failed for this addon.");
    }
  };

  const handleQuickAddCategory = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = formData.get("name") as string;
    const zone = formData.get("zone") as string;
    if (!name) return;

    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, zones: zone ? [zone] : [] }),
      });
      if (res.ok) {
        const newCat = await res.json();
        setCategoriesList(prev => [...prev, newCat]);
        setShowAddCategory(false);
        toast.success(`Category "${name}" Created`);
        kravy.success();
        setActiveCategory(name);
      } else {
        const err = await res.json();
        toast.error(err.message || "Failed to create category");
      }
    } catch (err) {
      toast.error("Failed to create category");
    }
  };

  /* ================= KEYBOARD SHORTCUTS FOR ULTRA-FAST BILLING ================= */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      // Support both Ctrl (Windows) and Command/Cmd ⌘ (Mac)
      const isCmdOrCtrl = e.ctrlKey || e.metaKey;
      const keyLower = (e.code ? e.code.replace('Key', '').toLowerCase() : '') || e.key.toLowerCase();

      // F1 or '?' outside text inputs or Cmd/Ctrl+/ -> Toggle Shortcuts Modal
      if (e.key === "F1" || (isCmdOrCtrl && e.key === "/") || (!isInput && e.key === "?")) {
        e.preventDefault();
        setShowShortcutsModal(prev => !prev);
        return;
      }

      // Escape -> close open modals, or blur input, or clear search
      if (e.key === "Escape") {
        if (showShortcutsModal) {
          setShowShortcutsModal(false);
          return;
        }
        if (showHeldBills) {
          setShowHeldBills(false);
          return;
        }
        if (showNotesModal) {
          setShowNotesModal(false);
          return;
        }
        if (isInput) {
          (target as HTMLInputElement).blur();
          return;
        }
        if (searchQuery) {
          setSearchQuery("");
          return;
        }
      }

      // F2 or '/' (when not already inside an input) -> Focus Search Bar
      if (e.key === "F2" || (!isInput && e.key === "/")) {
        e.preventDefault();
        if (searchInputRef.current) {
          searchInputRef.current.focus();
          searchInputRef.current.select();
        }
        return;
      }

      // F3 or Alt/Option+P or Cmd/Ctrl+P -> Focus Customer Phone Input
      if (e.key === "F3" || ((e.altKey || isCmdOrCtrl) && keyLower === "p")) {
        e.preventDefault();
        if (phoneInputRef.current) {
          phoneInputRef.current.focus();
          phoneInputRef.current.select();
        }
        return;
      }

      // F4 or Alt/Option+C -> Cash Payment
      if (e.key === "F4" || (e.altKey && keyLower === "c")) {
        e.preventDefault();
        kravy.toggle();
        setPaymentMode("Cash");
        toast.info("Payment: Cash [F4]");
        return;
      }

      // F5 or Alt/Option+U -> UPI Payment
      if (e.key === "F5" || (e.altKey && keyLower === "u")) {
        e.preventDefault();
        kravy.toggle();
        setShowMorePayments(true);
        setPaymentMode("UPI");
        toast.info("Payment: UPI [F5]");
        return;
      }

      // F6 or Alt/Option+D -> Card Payment
      if (e.key === "F6" || (e.altKey && keyLower === "d")) {
        e.preventDefault();
        kravy.toggle();
        setShowMorePayments(true);
        setPaymentMode("Card");
        toast.info("Payment: Card [F6]");
        return;
      }

      // Alt/Option+W -> Wallet Payment
      if (e.altKey && keyLower === "w") {
        e.preventDefault();
        kravy.toggle();
        setShowMorePayments(true);
        setPaymentMode("Wallet");
        toast.info("Payment: Wallet [Alt+W]");
        return;
      }

      // F7 or Alt/Option+H -> Hold Current Bill or View Held Bills
      if (e.key === "F7" || (e.altKey && keyLower === "h")) {
        e.preventDefault();
        if (items.length > 0 && !isSaving) {
          saveBill(true).then((bill) => {
            if (bill) {
              kravy.ping();
              resetForm();
              fetchHeldBills();
              if (resumeBillId) router.replace("/dashboard/billing/checkout");
              toast.success("Current Bill Held [F7] ⏸️");
            }
          });
        } else {
          kravy.click();
          setShowHeldBills(true);
          fetchHeldBills();
          toast.info("Viewing Held Orders [F7]");
        }
        return;
      }

      // F8 or Cmd/Ctrl+Enter -> Settle & Print Bill
      if (e.key === "F8" || (isCmdOrCtrl && e.key === "Enter")) {
        e.preventDefault();
        if (items.length === 0) {
          toast.error("Cart is empty! Add items first.");
          return;
        }
        if (isSaving) return;
        handleSaveAndPrintBill(false);
        return;
      }

      // F9 or Cmd/Ctrl+K -> Kitchen KOT
      if (e.key === "F9" || (isCmdOrCtrl && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        if (items.length === 0) {
          toast.error("Cart is empty! Add items first.");
          return;
        }
        if (isSaving) return;
        handlePrintKOT(false, false);
        return;
      }

      // F10 -> Direct Bluetooth Print
      if (e.key === "F10") {
        e.preventDefault();
        if (items.length === 0) {
          toast.error("Cart is empty! Add items first.");
          return;
        }
        if (isSaving) return;
        handleSaveAndPrintBill(true);
        return;
      }

      // Alt/Option+X or Cmd/Ctrl+Shift+Backspace -> Clear Cart
      if ((e.altKey && keyLower === "x") || (isCmdOrCtrl && e.shiftKey && e.key === "Backspace")) {
        e.preventDefault();
        if (items.length > 0) {
          if (window.confirm("Clear all items from the current cart?")) {
            resetForm();
            toast.success("Cart cleared");
          }
        }
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [items, isSaving, showShortcutsModal, showHeldBills, showNotesModal, searchQuery, resumeBillId, paymentMode, paymentStatus]);

  /* ================= UI ================= */
  const totalItems = items.reduce((s, i) => s + i.qty, 0);

  /* ================= PERMISSIONS HELPER ================= */
  const canEdit = userRole === "ADMIN" ||
    userRole === "MASTER" ||
    userRole === "SELLER" ||
    userPermissions.includes("edit") ||
    userPermissions.includes("EDIT_POS");

  const renderCheckoutActionButtons = (isFloating?: boolean) => {
    if (isFloorManagementFlow && !resumeBillId) {
      return (
        <div className="w-full">
          {/* Orange KOT button: Desktop/Tablet only, hidden on mobile phones (md:flex) */}
          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handlePrintKOT(false, false)}
            disabled={items.length === 0 || isSaving}
            className="hidden md:flex w-full items-center justify-center gap-2 py-3.5 rounded-xl
        bg-gradient-to-r from-orange-500 via-orange-400 to-orange-500 bg-[length:200%_auto] hover:bg-right transition-all duration-500
        text-white font-black text-sm uppercase tracking-widest
        shadow-lg shadow-orange-500/20 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isSaving ? <RefreshCw size={18} className="animate-spin" /> : <Printer size={18} strokeWidth={3} />}
            SAVE & PRINT KOT <span className="hidden sm:inline font-mono text-[10px] opacity-80">[F9]</span>
          </motion.button>

          <div className="grid grid-cols-2 gap-2 md:mt-2">
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handlePrintKOT(false, true)}
              disabled={items.length === 0 || isSaving}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl
          bg-slate-800 hover:bg-slate-700 text-white font-black text-xs uppercase tracking-wider
          active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-slate-900/10 cursor-pointer"
            >
              <Check size={15} strokeWidth={3} />
              ONLY SAVE KOT
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handlePrintKOT(true, false)}
              disabled={items.length === 0 || isSaving}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl
          border-2 border-orange-500 text-orange-500 hover:bg-orange-50 dark:hover:bg-orange-950/20 font-black text-xs uppercase tracking-wider
          active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Printer size={15} strokeWidth={3} />
              PRINT KOT (BT)
            </motion.button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-2 w-full font-sans">
        {/* 💾 Icon-only Save Button */}
        {(business?.posSaveEnabled !== false) && (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            type="button"
            onClick={async () => {
              kravy.click();
              const capturedBillHtml = receiptRef.current?.innerHTML || "";
              const bill = await saveBill();
              if (!bill) return;

              const bTotal = bill.total ?? finalTotal;
              const bPaid = amountPaid === "" ? bTotal : Number(amountPaid);
              const bDue = Math.max(0, bTotal - bPaid);

              let succTitle = "Payment Received Successfully ✨";
              let succSubtitle = `Invoice #${bill.billNumber || billNumber} received & recorded!`;
              if (bDue > 0.01) {
                if (bPaid <= 0.01) {
                  succTitle = "Bill Saved as Due (Credit) ⚠️";
                  succSubtitle = `Invoice #${bill.billNumber || billNumber} • Due: ${business?.currencySymbol || sym}${bDue.toFixed(2)}`;
                  toast.warning("Bill Saved as Due / Credit! ⚠️");
                } else {
                  succTitle = "Partial Payment Recorded ⚠️";
                  succSubtitle = `Invoice #${bill.billNumber || billNumber} • Balance Due: ${business?.currencySymbol || sym}${bDue.toFixed(2)}`;
                  toast.info("Partial Payment Recorded ⚠️");
                }
              } else {
                kravy.success();
                toast.success("Payment Received Successfully! 💰");
              }

              let finalBillHtml = capturedBillHtml;
              if (bill.tokenNumber) {
                finalBillHtml = finalBillHtml.replace(/#---/g, `#${bill.tokenNumber}`);
              }
              if (bill.billNumber) {
                finalBillHtml = finalBillHtml.replace(/No: [a-zA-Z0-9\/\-]+/g, `No: ${bill.billNumber}`);
              }

              const snapshotItems = [...items];
              const snapshotItemsCount = snapshotItems.reduce((s, it) => s + (Number(it.qty) || 0), 0) || totalItems;

              const shouldShowPopup = business?.showPaymentSuccessPopup !== false && (business as any)?.printSettings?.showPaymentSuccessPopup !== false;

              if (shouldShowPopup) {
                setSaveSuccessData({
                  isOpen: true,
                  title: succTitle,
                  subtitle: succSubtitle,
                  billId: bill.id,
                  billNumber: bill.billNumber || billNumber,
                  total: bTotal,
                  amountPaid: bPaid,
                  balanceDue: bDue,
                  customerPhone: customerPhone,
                  customerName: customerName,
                  customerAddress: customerAddress,
                  paymentMode: paymentMode,
                  items: snapshotItems,
                  itemsCount: snapshotItemsCount,
                  receiptHtml: finalBillHtml,
                  tokenNumber: bill.tokenNumber || tokenNumber,
                  subtotal: subtotal,
                  tax: totalGst,
                  discountAmt: discountAmt,
                });
              } else {
                closeMobileCart(true);
                resetForm();
                const returnTo = searchParams.get("returnTo");
                if (returnTo) {
                  const tableId = searchParams.get("tableId");
                  const orderId = searchParams.get("orderId") || syncedOrderId || bill.id;
                  const query = new URLSearchParams();
                  if (tableId) query.set("tableId", tableId);
                  if (orderId) query.set("orderId", orderId);
                  const targetUrl = `${returnTo.split('?')[0]}?${query.toString()}`;
                  try {
                    router.replace(targetUrl);
                  } catch {}
                  setTimeout(() => {
                    if (typeof window !== "undefined" && window.location.pathname.includes('/checkout')) {
                      window.location.replace(targetUrl);
                    }
                  }, 100);
                } else if (resumeBillId) {
                  router.replace("/dashboard/billing/checkout");
                }
              }
            }}
            disabled={items.length === 0 || isSaving}
            title="Save Bill without Printing"
            className="flex shrink-0 w-11 h-[46px] items-center justify-center rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 shadow-xs active:scale-95 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? <RefreshCw size={17} className="animate-spin text-slate-500" /> : <Save size={18} strokeWidth={2.4} />}
          </motion.button>
        )}

        {/* 🖨️ USB PRINT (F8) - Premium Emerald Accent */}
        {((business as any)?.posHtmlPrintEnabled !== false) && (
          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handleSaveAndPrintBill(false, true)}
            disabled={items.length === 0 || (paymentMode === "UPI" && paymentStatus !== "Paid") || isSaving}
            className="hidden lg:flex flex-1 items-center justify-center py-2 h-[46px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed px-3 cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2 font-bold text-[14.5px] tracking-wide">
              {isSaving ? <RefreshCw size={16} className="animate-spin" /> : <Printer size={16} strokeWidth={2.5} />}
              <span>USB PRINT</span>
              <span className="hidden sm:inline font-mono text-[10px] opacity-80 font-semibold">[F8]</span>
            </div>
          </motion.button>
        )}

        {/* 🚀 Collect Payment & Print - Dominant Indigo-to-Violet Gradient (Always shown as fallback if both BT & USB print are toggled off) */}
        {(((business as any)?.posWebBtPrintEnabled !== false) || ((business as any)?.posHtmlPrintEnabled === false && business?.posSaveEnabled === false)) && (
          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handleSaveAndPrintBill(true)}
            disabled={items.length === 0 || isSaving}
            className="flex-1 flex items-center justify-center py-3.5 h-[46px] rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-purple-600 hover:opacity-95 text-white shadow-md shadow-indigo-600/25 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed px-4 cursor-pointer"
          >
            <div className="flex items-center gap-2 font-black text-sm tracking-wide uppercase">
              {isSaving ? <RefreshCw size={17} className="animate-spin" /> : <Printer size={17} strokeWidth={2.5} />}
              <span>Collect Payment & Print</span>
            </div>
          </motion.button>
        )}

        {/* 🧾 Print Before Payment (Unpaid) - Only when Allow Unpaid Bill Printing is enabled */}
        {(business as any)?.allowUnpaidBillPrinting && (
          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handleSaveAndPrintBill(true, false, true)}
            disabled={items.length === 0 || isSaving}
            className="flex items-center justify-center py-3.5 h-[46px] rounded-2xl bg-amber-500 hover:bg-amber-600 text-white shadow-md shadow-amber-500/20 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed px-4 cursor-pointer transition-colors"
            title="Create and print bill as UNPAID before receiving payment"
          >
            <div className="flex items-center gap-2 font-black text-xs sm:text-sm tracking-wide uppercase whitespace-nowrap">
              <Printer size={16} strokeWidth={2.5} />
              <span>Print Unpaid</span>
            </div>
          </motion.button>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="overflow-x-hidden w-full h-full flex flex-col">
        <style>{`
        @keyframes pageSlideInRight {
          from { transform: translateX(100%); opacity: 0.5; }
          to { transform: translateX(0); opacity: 1; }
        }
        .page-slide-in {
          animation: pageSlideInRight 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>
        <div className="flex-1 h-full bg-slate-50 dark:bg-[var(--kravy-bg)] flex flex-col overflow-hidden page-slide-in">

          {/* ════════════════════════════════════════════
          MAIN LAYOUT
      ════════════════════════════════════════════ */}
          <div className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_420px] gap-0 flex-1 min-h-0">

            {/* ══════════════════════════════
            LEFT — MENU CATALOG
        ══════════════════════════════ */}
            <div className="flex flex-col min-h-0 overflow-hidden border-r border-[var(--kravy-border)] relative">

              {/* Left Header — STICKY & SOLID */}
              <div className="bg-[var(--kravy-surface)] border-b border-[var(--kravy-border)] px-2.5 sm:px-4 lg:px-6 py-2 sm:py-2.5 flex-shrink-0 sticky top-0 z-20 shadow-sm">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0 py-0.5">
                    {/* Sidebar 3-lines Menu Button (Open Sidebar Drawer) */}
                    <button
                      onClick={() => {
                        kravy.click();
                        window.dispatchEvent(new CustomEvent("kravy-toggle-sidebar"));
                      }}
                      className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center transition-all shrink-0 active:scale-95 shadow-sm border bg-[var(--kravy-surface)] border-[var(--kravy-border)] text-[var(--kravy-text-primary)] hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Open Navigation Menu"
                    >
                      <Menu size={16} />
                    </button>

                    {(searchParams.get("returnTo") || returnToUrl) && (
                      <button
                        onClick={async () => {
                          kravy.click();
                          const returnTo = searchParams.get("returnTo") || returnToUrl;
                          if (returnTo) {
                            const tableId = searchParams.get("tableId");
                            const orderId = searchParams.get("orderId") || syncedOrderId;
                            const query = new URLSearchParams();
                            if (tableId) query.set("tableId", tableId);
                            if (orderId) query.set("orderId", orderId);
                            sessionStorage.removeItem("kravy_checkout_returnto");
                            router.push(`${returnTo.split('?')[0]}?${query.toString()}`);
                          }
                        }}
                        className="h-7 sm:h-8 px-2 sm:px-3 rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-all flex items-center gap-1 text-[10px] font-black uppercase tracking-wider shrink-0 shadow-sm"
                      >
                        <ArrowLeft size={13} strokeWidth={3} /> Back
                      </button>
                    )}
                    <h2 className="text-xs sm:text-sm md:text-base font-black text-[var(--kravy-text-primary)] tracking-tight whitespace-nowrap">
                      Products
                    </h2>
                    <button
                      onClick={async () => { kravy.toggle(); setCategoryLayout(prev => prev === 'horizontal' ? 'vertical' : 'horizontal'); }}
                      className="p-1 px-1.5 sm:px-2 rounded-lg border border-[var(--kravy-border)] hover:bg-slate-100 transition-all flex items-center gap-1 text-[9px] font-black text-[var(--kravy-text-secondary)] shrink-0 bg-white shadow-sm"
                      title="Switch Layout"
                    >
                      {categoryLayout === 'horizontal' ? <Columns size={10} /> : <LayoutGrid size={10} />}
                      <span className="hidden md:inline tracking-widest">{categoryLayout === 'horizontal' ? 'SIDEBAR' : 'CHIPS'}</span>
                    </button>
                    <Link
                      href="/dashboard/settings/menu-layout?from=checkout"
                      onClick={() => kravy.click()}
                      className="p-1 sm:p-1.5 rounded-lg border border-[var(--kravy-border)] bg-[var(--kravy-surface)] hover:bg-slate-100 dark:hover:bg-neutral-800 text-[var(--kravy-text-secondary)] hover:text-indigo-600 transition-all flex items-center justify-center shrink-0 shadow-sm"
                      title="Menu Layout Settings"
                    >
                      <Settings size={12} className="text-[var(--kravy-text-secondary)] hover:text-indigo-600 transition-colors" />
                    </Link>
                    {business && enableMultipleProfiles && (
                      <div className="flex items-center gap-1 sm:gap-2 bg-indigo-50 border border-indigo-100 px-2 sm:px-3 py-1 rounded-lg shrink-0 max-w-[130px] sm:max-w-[200px] overflow-hidden">
                        <span className="hidden sm:inline text-[10px] font-bold text-indigo-400 uppercase tracking-widest">Business:</span>
                        {enableMultipleProfiles ? (
                          <select
                            className="text-[10px] sm:text-xs font-black text-indigo-700 bg-transparent border-none outline-none cursor-pointer w-full text-ellipsis"
                            value={business.id}
                            onChange={(e) => {
                              const p = availableProfiles.find(p => p.id === e.target.value);
                              if (p) applyBusinessProfile(p);
                            }}
                          >
                            {availableProfiles.map(p => (
                              <option key={p.id} value={p.id}>{p.businessName || "Unnamed Business"}</option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[10px] sm:text-xs font-black text-indigo-700 truncate w-full">{business.businessName || "Your Store"}</span>
                        )}
                      </div>
                    )}


                    {/* Compact Zone Dropdown */}
                    {business?.multiZoneMenuEnabled && availableZones.length > 0 && (
                      <div className="relative shrink-0">
                        <button
                          ref={zoneButtonRef}
                          onClick={() => {
                            kravy.click();
                            setIsZoneDropdownOpen(prev => !prev);
                          }}
                          className={`h-7 sm:h-8 px-2 sm:px-3 rounded-lg border transition-all flex items-center gap-1 sm:gap-2 shadow-sm ${isZoneDropdownOpen ? "border-indigo-600 bg-indigo-50/50" : "border-[var(--kravy-border)] bg-white hover:border-indigo-500"}`}
                        >
                          <Layers size={11} className="text-indigo-500" />
                          <span className="text-[9px] sm:text-[10px] font-black text-indigo-600 uppercase tracking-tight truncate max-w-[65px] sm:max-w-[80px]">
                            {activeZone === "All" ? "Global" : activeZone}
                          </span>
                          <ChevronDown size={10} className={`text-indigo-400 transition-transform ${isZoneDropdownOpen ? "rotate-180" : ""}`} />
                        </button>
                        {isZoneDropdownOpen && typeof document !== "undefined" && zoneDropdownPos && createPortal(
                          <div
                            ref={zoneDropdownRef}
                            style={{
                              position: "fixed",
                              top: `${zoneDropdownPos.top}px`,
                              left: `${zoneDropdownPos.left}px`,
                              zIndex: 99999,
                            }}
                            className="w-52 bg-white border border-slate-200 rounded-xl shadow-2xl p-1 animate-in fade-in zoom-in-95 duration-100"
                          >
                            <button
                              onClick={async () => {
                                kravy.click();
                                setActiveZone("All");
                                setIsZoneDropdownOpen(false);
                                if (await confirm("Set Global as default for direct visits?")) {
                                  localStorage.setItem('kravy_default_zone', 'All');
                                  toast.success("Default zone updated");
                                }
                              }}
                              className={`w-full text-left px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all mb-0.5 last:mb-0 ${activeZone === "All" ? "bg-indigo-600 text-white" : "hover:bg-indigo-50 text-slate-600"}`}
                            >
                              All Items (Global)
                            </button>
                            {availableZones.map(zone => (
                              <div key={zone} className="relative group/zoneitem">
                                <button
                                  onClick={async () => {
                                    kravy.click();
                                    setActiveZone(zone);
                                    setIsZoneDropdownOpen(false);
                                  }}
                                  className={`w-full text-left px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all mb-0.5 last:mb-0 ${activeZone === zone ? "bg-indigo-600 text-white" : "hover:bg-indigo-50 text-slate-600"}`}
                                >
                                  {zone}
                                </button>
                                <button
                                  onClick={async (e) => {
                                    e.stopPropagation();
                                    localStorage.setItem('kravy_default_zone', zone);
                                    toast.success(`${zone} set as default`);
                                  }}
                                  className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover/zoneitem:opacity-100 p-1 hover:text-indigo-600 text-[8px] font-black"
                                >
                                  SET DEFAULT
                                </button>
                              </div>
                            ))}
                            <div className="border-t border-slate-100 mt-1 pt-1">
                              <button
                                onClick={() => {
                                  kravy.click();
                                  setIsZoneDropdownOpen(false);
                                  setIsZoneManagerOpen(true);
                                }}
                                className="w-full text-left px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-2 hover:bg-slate-100 text-slate-700"
                              >
                                <Settings size={12} /> Manage Zones
                              </button>
                            </div>
                          </div>,
                          document.body
                        )}
                      </div>
                    )}

                    {/* Responsive Hold Bills Button (Visible below 1024px) */}
                    {(business?.posHoldEnabled !== false) && (
                      <button
                        onClick={async () => {
                          kravy.click();
                          setShowHeldBills(true);
                          fetchHeldBills();
                        }}
                        className="lg:hidden relative flex items-center gap-1 sm:gap-1.5 h-7 sm:h-8 px-2 sm:px-2.5 bg-amber-500/10 text-amber-600 border border-amber-500/25 rounded-lg hover:bg-amber-500/20 active:scale-95 transition-all shrink-0 shadow-sm"
                        title="View Held Bills"
                      >
                        <Clock size={12} className="text-amber-500" />
                        <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider">On Hold</span>
                        {heldBills.length > 0 && (
                          <span className="bg-amber-500 text-white text-[9px] font-black min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full shadow">
                            {heldBills.length}
                          </span>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Combined Search, Keyboard Help & New Category */}
                  <div className="flex items-center gap-1.5 w-full sm:w-auto sm:min-w-[240px] sm:max-w-[360px] flex-1 sm:flex-initial">
                    <button
                      type="button"
                      onClick={() => { kravy.click(); setShowShortcutsModal(true); }}
                      className="hidden lg:flex items-center gap-1 px-2 h-8 bg-[var(--kravy-surface)] border border-[var(--kravy-border)] rounded-lg text-[10px] font-bold text-[var(--kravy-text-muted)] hover:text-indigo-600 hover:border-indigo-500 transition-all shrink-0 shadow-xs"
                      title="Keyboard Shortcuts Cheat Sheet (Press F1 or ?)"
                    >
                      <Keyboard size={13} className="text-indigo-500" />
                      <span className="font-mono text-[9px] font-black uppercase tracking-tight">Keys [F1]</span>
                    </button>
                    <div className="relative flex-1 min-w-[140px]">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--kravy-text-faint)]" size={12} />
                      <input
                        ref={searchInputRef}
                        type="text"
                        placeholder={isListening ? "🎙️ Listening... Speak item..." : "Search menu / Shortcode… [/]"}
                        value={searchQuery}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && searchQuery.trim()) {
                            e.preventDefault();
                            const query = searchQuery.trim().toLowerCase();

                            // 1. Check exact match by shortCode
                            const matchedShortCode = menuItems.find(
                              (i) => i.shortCode && String(i.shortCode).trim().toLowerCase() === query
                            );
                            if (matchedShortCode) {
                              addToCart(matchedShortCode);
                              setSearchQuery("");
                              return;
                            }

                            // 2. Check exact match by name, barcode, or filtered result
                            const matchedItem = menuItems.find(
                              (i) => i.name.toLowerCase() === query || (i as any).barcode?.toLowerCase() === query
                            ) || (filteredMenuItems.length > 0 ? filteredMenuItems[0] : null);

                            if (matchedItem) {
                              addToCart(matchedItem);
                              setSearchQuery("");
                            }
                          }
                        }}
                        className={`w-full bg-[var(--kravy-bg)] border border-[var(--kravy-border)] text-[var(--kravy-text-primary)]
                      h-8 pl-8 pr-8 rounded-lg text-xs outline-none
                      focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500
                      transition-all placeholder:text-[var(--kravy-text-muted)] font-bold ${isListening ? "border-rose-500 ring-2 ring-rose-500/30" : ""
                          }`}
                      />
                      <button
                        type="button"
                        onClick={toggleVoiceBilling}
                        className={`absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded-md transition-all flex items-center gap-1 ${isListening
                          ? "bg-rose-500 text-white animate-pulse shadow-md shadow-rose-500/50"
                          : "text-[var(--kravy-text-muted)] hover:text-indigo-600 hover:bg-slate-100"
                          }`}
                        title={isListening ? "Click to stop voice listening" : "Click to Speak & Add Items via Voice (Mic Billing)"}
                      >
                        {isListening ? <MicOff size={13} /> : <Mic size={13} />}
                      </button>
                    </div>
                    {canEdit && (
                      <button
                        onClick={() => {
                          kravy.click();
                          router.push("/dashboard/menu/view");
                        }}
                        className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100 transition-all flex items-center justify-center shrink-0 cursor-pointer"
                        title="Manage Menu / Browse Products"
                      >
                        <Plus size={14} strokeWidth={3} />
                      </button>
                    )}
                    <button
                      onClick={async () => {
                        setMenuLoading(true);
                        fetch(`/api/menu/items?t=${Date.now()}`, { cache: "no-store" })
                          .then(r => r.json())
                          .then(data => {
                            const mapped = normalizeMenuItems(data || []);
                            setMenuItems(mapped);
                            localStorage.setItem(menuCacheKey, JSON.stringify(mapped));
                            toast.success("Catalog Updated");
                          })
                          .catch(() => toast.error("Catalog sync failed"))
                          .finally(() => setMenuLoading(false));
                      }}
                      className="h-8 w-8 rounded-lg border border-[var(--kravy-border)] hover:bg-indigo-50 hover:text-indigo-600 transition-all bg-[var(--kravy-bg)] flex items-center justify-center shrink-0"
                      title="Refresh Menu"
                    >
                      <RefreshCw size={12} className={menuLoading ? "animate-spin" : ""} />
                    </button>
                  </div>
                </div>

                {/* Horizontal Categories — ONLY IF layout is horizontal */}
                {categoryLayout === 'horizontal' && rawLayout !== 'image-wide-classic' && (
                  <div className="flex items-center gap-2 lg:gap-3 overflow-x-auto no-scrollbar pt-2.5 pb-2 font-sans select-none">
                    <button
                      onClick={async () => { kravy.click(); setActiveCategory("All"); }}
                      className={`h-[40px] lg:h-[46px] px-[16px] lg:px-[22px] rounded-[22px] lg:rounded-[24px] text-[13px] lg:text-[15px] font-bold uppercase tracking-wide border transition-all whitespace-nowrap shrink-0 flex items-center justify-center leading-none ${activeCategory === "All"
                        ? "bg-[var(--kravy-brand)] border-[var(--kravy-brand)] text-white shadow-md shadow-[var(--kravy-brand)]/25"
                        : "bg-[var(--kravy-surface)] border-[var(--kravy-border)] text-[var(--kravy-text-secondary)] hover:border-[var(--kravy-brand)]/50 hover:text-[var(--kravy-text-primary)]"
                        }`}
                    >
                      ALL
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        onClick={async () => { kravy.click(); setActiveCategory(cat); }}
                        className={`h-[40px] lg:h-[46px] px-[16px] lg:px-[22px] rounded-[22px] lg:rounded-[24px] text-[13px] lg:text-[15px] font-bold uppercase tracking-wide border transition-all whitespace-nowrap shrink-0 flex items-center justify-center leading-none ${activeCategory === cat
                          ? "bg-[var(--kravy-brand)] border-[var(--kravy-brand)] text-white shadow-md shadow-[var(--kravy-brand)]/25"
                          : "bg-[var(--kravy-surface)] border-[var(--kravy-border)] text-[var(--kravy-text-secondary)] hover:border-[var(--kravy-brand)]/50 hover:text-[var(--kravy-text-primary)]"
                          }`}
                      >
                        {cat}
                      </button>
                    ))}
                    {canEdit && (
                      <button
                        onClick={async () => setShowAddCategory(true)}
                        className="h-[40px] lg:h-[46px] px-3.5 lg:px-4 rounded-[22px] lg:rounded-[24px] bg-[var(--kravy-surface)] border border-[var(--kravy-border)] text-[var(--kravy-brand)] hover:border-[var(--kravy-brand)] transition-all shadow-sm shrink-0 flex items-center justify-center"
                        title="Add Category"
                      >
                        <Plus size={16} strokeWidth={2.8} />
                      </button>
                    )}
                  </div>
                )}

                {/* 🟠 Small Orange 'Menu' Button with Dropdown Popup (For Card 3 & Card 4: Classic Views) — Top bar on Desktop (>= 1024px) */}
                {(rawLayout === 'image-wide-classic' || rawLayout === 'text-grid-classic') && (
                  <div className="hidden lg:flex relative pt-2 pb-1.5 items-center justify-between border-b border-[var(--kravy-border)]/40 mb-1">
                    <div className="relative">
                      <button
                        onClick={() => { kravy.click(); setIsCategoryMenuOpen(prev => !prev); }}
                        className="px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-orange-500/20 transition-all active:scale-95"
                      >
                        <span>Menu</span>
                        <ChevronDown size={13} className={`transition-transform duration-200 ${isCategoryMenuOpen ? "rotate-180" : ""}`} />
                      </button>

                      {/* Dropdown Popup */}
                      {isCategoryMenuOpen && (
                        <>
                          <div
                            className="fixed inset-0 z-40"
                            onClick={() => setIsCategoryMenuOpen(false)}
                          />
                          <div className="absolute top-full left-0 mt-1.5 w-56 max-h-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl p-2 z-50 overflow-y-auto space-y-1 backdrop-blur-md">
                            <div className="px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-slate-400 border-b border-slate-100 dark:border-white/5 mb-1">
                              Select Category
                            </div>
                            <button
                              onClick={() => { kravy.click(); setActiveCategory("All"); setIsCategoryMenuOpen(false); }}
                              className={`w-full text-left px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center justify-between ${
                                activeCategory === "All"
                                  ? "bg-orange-500 text-white shadow-sm"
                                  : "text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-white/5"
                              }`}
                            >
                              <span>All Categories</span>
                              {activeCategory === "All" && <Check size={13} strokeWidth={3} />}
                            </button>
                            {categories.map((cat) => (
                              <button
                                key={cat}
                                onClick={() => { kravy.click(); setActiveCategory(cat); setIsCategoryMenuOpen(false); }}
                                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center justify-between ${
                                  activeCategory === cat
                                    ? "bg-orange-500 text-white shadow-sm"
                                    : "text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-white/5"
                                }`}
                              >
                                <span className="truncate">{cat}</span>
                                {activeCategory === cat && <Check size={13} strokeWidth={3} />}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>

                    <div className="text-[10px] font-bold text-slate-400 dark:text-white/40 uppercase tracking-widest">
                      Active: <span className="text-orange-600 dark:text-orange-400 font-black">{activeCategory}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex-1 flex overflow-hidden">
                {/* 🚀 CATEGORY SLIDER (Vertical Rail) — Fixed on Side — ONLY IF layout is vertical AND NOT classic views */}
                {categoryLayout === 'vertical' && rawLayout !== 'image-wide-classic' && rawLayout !== 'text-grid-classic' && (
                  <div className="w-[72px] min-[330px]:w-[80px] sm:w-[86px] md:w-[102px] flex-shrink-0 bg-[var(--kravy-bg-2)] border-r border-[var(--kravy-border)] overflow-y-auto no-scrollbar py-2 sm:py-3 px-1 sm:px-1.5 space-y-1">
                    {/* Category Search Box */}
                    <div className="mb-1.5 sm:mb-2">
                      <input
                        type="text"
                        placeholder="🔍 Search..."
                        value={catSearch}
                        onChange={(e) => setCatSearch(e.target.value)}
                        className="w-full bg-[var(--kravy-surface)] border border-[var(--kravy-border)] rounded-lg sm:rounded-xl px-1.5 sm:px-2 py-1 sm:py-1.5 text-[8px] sm:text-[9px] font-bold text-[var(--kravy-text-primary)] placeholder-[var(--kravy-text-muted)] focus:outline-none focus:border-indigo-500 transition-all"
                      />
                    </div>

                    <button
                      onClick={async () => { kravy.click(); setActiveCategory("All"); }}
                      className={`w-full ${rawLayout === 'text-grid-side' ? 'py-2 px-1 rounded-xl' : 'py-2.5 px-1 rounded-2xl'} text-[10px] font-black uppercase tracking-wider border transition-all text-center flex flex-col items-center gap-1.5 ${activeCategory === "All"
                        ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-500/30"
                        : "bg-[var(--kravy-surface)] border-[var(--kravy-border)] text-[var(--kravy-text-secondary)] hover:border-indigo-500/50"
                        }`}
                    >
                      {rawLayout !== 'text-grid-side' && (
                        <div className="w-9 h-9 rounded-xl bg-white/10 dark:bg-black/20 flex items-center justify-center text-sm shadow-xs border border-black/5 dark:border-white/10 overflow-hidden">
                          🍽️
                        </div>
                      )}
                      <span className="truncate w-full text-[9px] font-black">All</span>
                    </button>

                    {categories.filter(cat => cat.toLowerCase().includes(catSearch.toLowerCase())).map((cat) => {
                      // Fetch first available item image from this category
                      const catItemWithImage = menuItems.find(i => (i.category?.name || "Uncategorised") === cat && i.imageUrl);
                      const catImg = catItemWithImage?.imageUrl;

                      return (
                        <button
                          key={cat}
                          onClick={async () => { kravy.click(); setActiveCategory(cat); }}
                          className={`w-full ${rawLayout === 'text-grid-side' ? 'py-2 px-1 rounded-xl' : 'py-2.5 px-1 rounded-2xl'} text-[10px] font-black uppercase tracking-wider border transition-all text-center flex flex-col items-center gap-1.5 ${activeCategory === cat
                            ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-500/30"
                            : "bg-[var(--kravy-surface)] border-[var(--kravy-border)] text-[var(--kravy-text-secondary)] hover:border-indigo-500/50"
                            }`}
                        >
                          {rawLayout !== 'text-grid-side' && (
                            <div className="w-9 h-9 rounded-xl bg-[var(--kravy-bg)] flex items-center justify-center text-sm shadow-xs border border-black/5 dark:border-white/10 overflow-hidden relative shrink-0">
                              {catImg ? (
                                <img
                                  src={catImg}
                                  alt={cat}
                                  className="w-full h-full object-cover"
                                  loading="lazy"
                                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                />
                              ) : (
                                <span className="text-xs">🍲</span>
                              )}
                            </div>
                          )}
                          <span className="w-full text-[9px] font-black leading-tight text-center break-words px-0.5 line-clamp-2 sm:line-clamp-none">{cat}</span>
                        </button>
                      );
                    })}

                    {canEdit && (
                      <button
                        onClick={async () => setShowAddCategory(true)}
                        className="w-full py-2.5 px-1 rounded-2xl border-2 border-dashed border-[var(--kravy-border)] text-[var(--kravy-text-muted)] hover:text-indigo-500 hover:border-indigo-400/50 transition-all flex flex-col items-center justify-center gap-1"
                      >
                        <Plus size={14} strokeWidth={3} />
                        <span className="text-[9px] font-black uppercase tracking-tighter">New Section</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Menu Grid: Scrollable Container with Independent Scrolling on Laptops */}
                <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2 md:px-5 py-4 scrollbar-hide">
                  {menuLoading ? (
                    <div className="flex-1 flex items-center justify-center min-h-[300px]">
                      <div className="flex flex-col items-center gap-3">
                        <div className="w-8 h-8 border-4 border-[var(--kravy-brand)]/20 border-t-[var(--kravy-brand)] rounded-full animate-spin" />
                        <p className="text-sm font-bold text-[var(--kravy-text-muted)] animate-pulse">Loading menu…</p>
                      </div>
                    </div>
                  ) : filteredMenuItems.length === 0 && searchQuery ? (
                    <div className="flex-1 flex items-center justify-center p-8 text-center min-h-[300px]">
                      <div className="opacity-40">
                        <Search size={40} className="mx-auto mb-3 text-[var(--kravy-text-muted)]" />
                        <p className="font-bold text-[var(--kravy-text-primary)]">No items found</p>
                        <p className="text-xs mt-1 text-[var(--kravy-text-muted)]">Try a different search or category</p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {activeCategory === "All" && !searchQuery ? (
                        categories.map(catName => {
                          const catItems = itemsByCategory.get(catName) || [];
                          const catObj = categoriesList.find(c => c.name === catName) || { id: "uncategorised", name: catName };

                          return (
                            <div key={catName} className="mb-8">
                              <h3 className="text-[13px] lg:text-[14px] font-semibold text-[var(--kravy-text-muted)] uppercase tracking-wider mb-3.5 flex items-center gap-2.5">
                                <span className="w-6 h-[2px] bg-indigo-500/30 rounded-full" />
                                {catName}
                                <span className="ml-auto text-[10px] sm:text-[11px] lg:text-[12px] font-medium px-2 py-0.5 bg-[var(--kravy-bg-2)] text-[var(--kravy-text-muted)] rounded-md border border-[var(--kravy-border)]">
                                  {catItems.length} Items
                                </span>
                              </h3>
                              <div className={rawLayout === 'image-wide-classic' ? "grid grid-cols-1 gap-2.5 mb-6" : "grid grid-cols-2 min-[330px]:grid-cols-3 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-5 gap-3.5 sm:gap-4 mb-6"}>
                                {catItems.map(m => (
                                  <MenuItemCard
                                    key={m.id}
                                    m={m}
                                    totalQtyInCart={cartItemLookup.qtyMap[m.id] || 0}
                                    lastInCartId={cartItemLookup.lastIdMap[m.id]}
                                    addToCart={addToCart}
                                    reduceFromCart={reduceFromCart}
                                    expiryTrackingEnabled={business?.expiryTrackingEnabled}
                                    sym={sym}
                                    hideImage={rawLayout === 'text-grid-side' || rawLayout === 'text-grid-classic'}
                                    isWideRow={rawLayout === 'image-wide-classic'}
                                    invSettings={invSettings}
                                  />
                                ))}
                                {canEdit && <QuickAddCard cat={catObj} onClick={async () => { setQuickAddCat(catObj); toast.info(`Quick add to ${catName}`); }} />}
                              </div>

                              {/* Category Addons Section */}
                              {(() => {
                                const catAddons = addonGroups.filter(ag => (ag.categoryIds || []).includes(catObj.id));
                                if (catAddons.length === 0) return null;
                                return (
                                  <div className="bg-indigo-50/30 dark:bg-indigo-900/10 rounded-2xl p-4 border border-dashed border-indigo-200 dark:border-indigo-900/50">
                                    <div className="flex items-center gap-2 mb-3">
                                      <Layers size={12} className="text-indigo-500" />
                                      <span className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-500">Category Addons (Linked to {catName})</span>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                      {catAddons.map(ag => (
                                        <div key={ag.id} className="flex flex-col gap-2">
                                          <div className="flex flex-wrap gap-1.5 items-center">
                                            {(Array.isArray(ag.items) ? ag.items : [])
                                              .filter((addon: any) => {
                                                if (addon.categoryIds && addon.categoryIds.length > 0) {
                                                  return addon.categoryIds.includes(catObj.id);
                                                }
                                                return true;
                                              })
                                              .map((addon: any, idx: number) => {
                                                const fullName = `${addon.name} (${ag.name} - ${catName})`;
                                                const inCart = items.find(i => i.name === fullName);
                                                return (
                                                  <div key={idx} className="relative group/addon">
                                                    <button
                                                      onClick={async () => addAddonToCart(addon, ag.name, catName)}
                                                      className={`flex items-center border-[0.5px] rounded-full overflow-hidden shadow-sm transition-all group
                                             ${inCart
                                                          ? 'bg-indigo-600 border-indigo-700 shadow-indigo-500/20 scale-[1.02]'
                                                          : 'bg-[#EEEDFE] dark:bg-indigo-950/40 border-[#AFA9EC] dark:border-indigo-800 hover:border-indigo-500 hover:shadow-md hover:scale-[1.02]'
                                                        }`}
                                                    >
                                                      <div className={`flex items-center gap-1.5 px-3 py-1.5 border-r ${inCart ? 'border-white/20' : 'border-[#AFA9EC]/50 dark:border-indigo-800'}`}>
                                                        {inCart ? (
                                                          <span className="text-[9px] font-black bg-white/20 px-1.5 rounded-md text-white mr-1 animate-in zoom-in-50 duration-300">x{Number.isInteger(Number(inCart.qty)) ? inCart.qty : Number(inCart.qty).toFixed(2)}</span>
                                                        ) : (
                                                          <Plus size={10} className="text-indigo-500 group-hover:text-indigo-700" />
                                                        )}
                                                        <span className={`text-[10px] font-black uppercase tracking-wide ${inCart ? 'text-white' : 'text-indigo-900 dark:text-indigo-100'}`}>{addon.name}</span>
                                                      </div>
                                                      <div className={`px-2.5 py-1.5 ${inCart ? 'bg-indigo-700' : 'bg-[#E5E3FC] dark:bg-indigo-900/60'}`}>
                                                        <span className={`text-[9px] font-black tracking-tighter ${inCart ? 'text-white/90' : 'text-indigo-700 dark:text-indigo-300'}`}>{formatCurrency(addon.price, sym)}</span>
                                                      </div>
                                                    </button>
                                                    {inCart && (
                                                      <button
                                                        onClick={async (e) => { e.stopPropagation(); reduceAddonFromCart(addon.name, ag.name, catName); }}
                                                        className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 text-white rounded-full flex items-center justify-center shadow-lg hover:bg-rose-600 active:scale-90 transition-all z-10 border border-white dark:border-slate-900"
                                                      >
                                                        <X size={10} strokeWidth={4} />
                                                      </button>
                                                    )}
                                                  </div>
                                                )
                                              })}
                                            {canEdit && <QuickAddAddonChip onClick={async () => setQuickAddAddonGroup(ag)} />}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )
                              })()}
                            </div>
                          );
                        })
                      ) : (
                        <div className="space-y-6">
                          <div className={rawLayout === 'image-wide-classic' ? "grid grid-cols-1 gap-2.5" : "grid grid-cols-2 min-[330px]:grid-cols-3 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-5 gap-3.5 sm:gap-4"}>
                            {filteredMenuItems.map((m) => (
                              <MenuItemCard
                                key={m.id}
                                m={m}
                                totalQtyInCart={cartItemLookup.qtyMap[m.id] || 0}
                                lastInCartId={cartItemLookup.lastIdMap[m.id]}
                                addToCart={addToCart}
                                reduceFromCart={reduceFromCart}
                                expiryTrackingEnabled={business?.expiryTrackingEnabled}
                                sym={sym}
                                hideImage={rawLayout === 'text-grid-side' || rawLayout === 'text-grid-classic'}
                                isWideRow={rawLayout === 'image-wide-classic'}
                                invSettings={invSettings}
                              />
                            ))}
                            {!searchQuery && activeCategory !== "All" && (() => {
                              const fallbackCat = categoriesList.find(c => c.name.toLowerCase() === activeCategory.toLowerCase()) || { id: "", name: activeCategory };
                              if (canEdit) return <QuickAddCard cat={fallbackCat} onClick={async () => setQuickAddCat(fallbackCat)} />;
                              return null;
                            })()}
                          </div>

                          {/* Category Addons Section */}
                          {(() => {
                            const currentCat = categoriesList.find(c => c.name.toLowerCase() === activeCategory.toLowerCase());
                            if (!currentCat) return null;
                            const catAddons = addonGroups.filter(ag => (ag.categoryIds || []).includes(currentCat.id));
                            if (catAddons.length === 0) return null;
                            return (
                              <div className="bg-indigo-50/30 dark:bg-indigo-900/10 rounded-2xl p-4 border border-dashed border-indigo-200 dark:border-indigo-900/50 mt-6">
                                <div className="flex items-center gap-2 mb-3">
                                  <Layers size={12} className="text-indigo-500" />
                                  <span className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-500">Addons for {activeCategory}</span>
                                </div>
                                <div className="flex flex-wrap gap-4">
                                  {catAddons.map(ag => (
                                    <div key={ag.id} className="flex flex-col gap-2">
                                      <div className="flex flex-wrap gap-1.5 items-center">
                                        {(Array.isArray(ag.items) ? ag.items : [])
                                          .filter((addon: any) => {
                                            if (addon.categoryIds && addon.categoryIds.length > 0) {
                                              return addon.categoryIds.includes(currentCat.id);
                                            }
                                            return true;
                                          })
                                          .map((addon: any, idx: number) => {
                                            const fullName = `${addon.name} (${ag.name} - ${activeCategory})`;
                                            const inCart = items.find(i => i.name === fullName);
                                            return (
                                              <div key={idx} className="relative group/addon">
                                                <button
                                                  onClick={async () => addAddonToCart(addon, ag.name, activeCategory)}
                                                  className={`flex items-center border-[0.5px] rounded-full overflow-hidden shadow-sm transition-all group
                                             ${inCart
                                                      ? 'bg-indigo-600 border-indigo-700 shadow-indigo-500/20 scale-[1.02]'
                                                      : 'bg-[#EEEDFE] dark:bg-indigo-950/40 border-[#AFA9EC] dark:border-indigo-800 hover:border-indigo-500 hover:shadow-md hover:scale-[1.02]'
                                                    }`}
                                                >
                                                  <div className={`flex items-center gap-1.5 px-3 py-1.5 border-r ${inCart ? 'border-white/20' : 'border-[#AFA9EC]/50 dark:border-indigo-800'}`}>
                                                    {inCart ? (
                                                      <span className="text-[9px] font-black bg-white/20 px-1.5 rounded-md text-white mr-1 animate-in zoom-in-50 duration-300">x{Number.isInteger(Number(inCart.qty)) ? inCart.qty : Number(inCart.qty).toFixed(2)}</span>
                                                    ) : (
                                                      <Plus size={10} className="text-indigo-500 group-hover:text-indigo-700" />
                                                    )}
                                                    <span className={`text-[10px] font-black uppercase tracking-wide ${inCart ? 'text-white' : 'text-indigo-900 dark:text-indigo-100'}`}>{addon.name}</span>
                                                  </div>
                                                  <div className={`px-2.5 py-1.5 ${inCart ? 'bg-indigo-700' : 'bg-[#E5E3FC] dark:bg-indigo-900/60'}`}>
                                                    <span className={`text-[9px] font-black tracking-tighter ${inCart ? 'text-white/90' : 'text-indigo-700 dark:text-indigo-300'}`}>{formatCurrency(addon.price, sym)}</span>
                                                  </div>
                                                </button>
                                                {inCart && (
                                                  <button
                                                    onClick={async (e) => { e.stopPropagation(); reduceAddonFromCart(addon.name, ag.name, activeCategory); }}
                                                    className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 text-white rounded-full flex items-center justify-center shadow-lg hover:bg-rose-600 active:scale-90 transition-all z-10 border border-white dark:border-slate-900"
                                                  >
                                                    <X size={10} strokeWidth={4} />
                                                  </button>
                                                )}
                                              </div>
                                            )
                                          })}
                                        {canEdit && <QuickAddAddonChip onClick={async () => setQuickAddAddonGroup(ag)} />}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )
                          })()}

                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* 🟠 Floating Menu Category Button (< 1024px) for Card 3 & Card 4 (Classic Views) — End / Right Corner */}
              {(rawLayout === 'image-wide-classic' || rawLayout === 'text-grid-classic') && (
                <div className={`lg:hidden fixed right-4 z-30 transition-all duration-200 ${items.length > 0 ? "bottom-20" : "bottom-6"}`}>
                  <div className="relative">
                    <button
                      onClick={() => { kravy.click(); setIsCategoryMenuOpen(prev => !prev); }}
                      className="px-4 py-2.5 rounded-full bg-orange-500 hover:bg-orange-600 text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-xl shadow-orange-500/40 border border-orange-400 active:scale-95 transition-all"
                    >
                      <Menu size={14} strokeWidth={2.5} />
                      <span>Menu</span>
                      {activeCategory !== "All" && (
                        <span className="bg-white/20 text-white px-2 py-0.5 rounded-full text-[10px] max-w-[100px] truncate">
                          {activeCategory}
                        </span>
                      )}
                      <ChevronDown size={13} className={`transition-transform duration-200 ${isCategoryMenuOpen ? "rotate-180" : ""}`} />
                    </button>

                    {/* Dropdown / Upward Popup on mobile/tablet */}
                    {isCategoryMenuOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-40 bg-black/20 backdrop-blur-xs"
                          onClick={() => setIsCategoryMenuOpen(false)}
                        />
                        <div className="absolute bottom-full right-0 mb-2 w-64 max-h-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl p-2 z-50 overflow-y-auto space-y-1">
                          <div className="px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-slate-400 border-b border-slate-100 dark:border-white/5 mb-1">
                            Select Category
                          </div>
                          <button
                            onClick={() => { kravy.click(); setActiveCategory("All"); setIsCategoryMenuOpen(false); }}
                            className={`w-full text-left px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center justify-between ${
                              activeCategory === "All"
                                ? "bg-orange-500 text-white shadow-sm"
                                : "text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-white/5"
                            }`}
                          >
                            <span>All Categories</span>
                            {activeCategory === "All" && <Check size={13} strokeWidth={3} />}
                          </button>
                          {categories.map((cat) => (
                            <button
                              key={cat}
                              onClick={() => { kravy.click(); setActiveCategory(cat); setIsCategoryMenuOpen(false); }}
                              className={`w-full text-left px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center justify-between ${
                                activeCategory === cat
                                  ? "bg-orange-500 text-white shadow-sm"
                                  : "text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-white/5"
                              }`}
                            >
                              <span className="truncate">{cat}</span>
                              {activeCategory === cat && <Check size={13} strokeWidth={3} />}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Mobile Bottom Action Bar (Sticky Bottom) - Dynamic buttons based on KOT Mode */}
              {items.length > 0 && (
                <div className="lg:hidden flex-none bg-white dark:bg-slate-900 border-t border-[var(--kravy-border)] p-2.5 pb-safe z-30 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] animate-in fade-in slide-in-from-bottom-2 duration-200">
                  {isFloorManagementFlow ? (
                    /* 🍽️ Floor Management / Table Order Flow: 1-Tap View Cart Bar */
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => { kravy.click(); setShowMobileCustomerModal(true); }}
                        className={`h-11 px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-bold shrink-0 transition-all ${
                          customerPhone || customerName
                            ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300"
                            : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
                        }`}
                        title="Customer Details"
                      >
                        <User size={13} className="shrink-0" />
                        <span className="hidden xs:inline max-w-[70px] truncate">{customerName || customerPhone || "+ Customer"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          kravy.click();
                          openMobileCart();
                        }}
                        className="flex-1 h-11 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black shadow-md shadow-blue-500/25 active:scale-[0.98] transition-all flex items-center justify-between group"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-2 py-0.5 rounded-md bg-white/20 text-white text-[11px] font-black shrink-0">
                            {totalItems}
                          </span>
                          <div className="text-left leading-tight min-w-0 truncate">
                            <div className="text-[10px] font-bold text-blue-100 uppercase tracking-wider truncate">
                              {selectedTable && selectedTable !== "POS" ? `Table: ${selectedTable.replace(/^TYPE:\s*/i, "")}` : "Cart Total"}
                            </div>
                            <div className="text-xs sm:text-sm font-black truncate">
                              {formatCurrency(finalTotal, sym)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 text-xs font-black uppercase tracking-wider bg-white/20 group-hover:bg-white/30 px-3 py-1.5 rounded-lg shrink-0">
                          <ShoppingCart size={13} />
                          <span>View Cart</span>
                          <ChevronRight size={14} strokeWidth={3} />
                        </div>
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Cart Total Summary Row */}
                      <div className="flex items-center justify-between px-1 mb-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => openMobileCart()}
                            className="flex items-center gap-1.5 text-left group shrink-0"
                          >
                            <div className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-[11px] font-black tracking-wide">
                              View Cart <span className="ml-1 px-1.5 py-0.2 rounded-full bg-indigo-600 text-white text-[10px]">{totalItems}</span>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => { kravy.click(); setShowMobileCustomerModal(true); }}
                            className={`flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold transition-all max-w-[130px] truncate ${
                              customerPhone || customerName
                                ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300"
                                : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                            }`}
                            title="Customer Details"
                          >
                            <User size={11} className="shrink-0" />
                            <span className="truncate">
                              {customerName || customerPhone || "+ Customer"}
                            </span>
                          </button>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] uppercase font-bold text-slate-400 mr-1.5">Total:</span>
                          <span className="text-sm font-black text-[var(--kravy-text-primary)]">{formatCurrency(finalTotal, sym)}</span>
                        </div>
                      </div>

                      {/* Dynamic Action Buttons Grid */}
                      <div className="grid grid-cols-2 gap-2">
                        {kotMode ? (
                          /* KOT Mode ENABLED: KOT & Hold + KOT & Bill */
                          <>
                            <button
                              type="button"
                              disabled={items.length === 0 || isSaving}
                              onClick={async () => {
                                kravy.click();
                                try {
                                  // 1. First print KOT via Bluetooth — if this fails, abort hold
                                  await handlePrintKOT(true, false);

                                  // 2. Perform hold order workflow identical to Hold [F7] button
                                  const bill = await saveBill(true);
                                  if (bill) {
                                    kravy.ping();
                                    toast.success("KOT Printed & Order Held! ⏸️");
                                    closeMobileCart(true);
                                    fetchHeldBills();

                                    const returnTo = searchParams.get("returnTo") || returnToUrl;
                                    if (returnTo) {
                                      const tableId = searchParams.get("tableId");
                                      const orderId = searchParams.get("orderId") || syncedOrderId || bill.id;
                                      const query = new URLSearchParams();
                                      if (tableId) query.set("tableId", tableId);
                                      if (orderId) query.set("orderId", orderId);
                                      sessionStorage.removeItem("kravy_checkout_returnto");
                                      const targetUrl = `${returnTo.split("?")[0]}?${query.toString()}`;
                                      try {
                                        router.replace(targetUrl);
                                      } catch {}
                                      setTimeout(() => {
                                        if (typeof window !== "undefined" && window.location.pathname.includes('/checkout')) {
                                          window.location.replace(targetUrl);
                                        }
                                      }, 100);
                                      return;
                                    }

                                    resetForm();
                                    if (resumeBillId) router.replace("/dashboard/billing/checkout");
                                  }
                                } catch (e: any) {
                                  toast.error(e?.message || "KOT & Hold failed");
                                }
                              }}
                              className="w-full py-3 px-3 rounded-xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/50 text-slate-900 dark:text-white font-black text-xs sm:text-sm tracking-wide shadow-sm active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                            >
                              {isSaving ? <RefreshCw size={15} className="animate-spin" /> : <span>KOT & Hold</span>}
                            </button>

                            <button
                              type="button"
                              disabled={items.length === 0 || isSaving}
                              onClick={async () => {
                                kravy.click();
                                try {
                                  // Print KOT via Bluetooth first, then open cart/billing to complete & bill
                                  await handlePrintKOT(true, false);
                                  toast.success("KOT Printed! Proceeding to bill...");
                                  openMobileCart();
                                } catch (e: any) {
                                  toast.error(e?.message || "KOT & Bill failed");
                                  openMobileCart();
                                }
                              }}
                              className="w-full py-3 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm tracking-wide shadow-md shadow-blue-500/25 active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                            >
                              {isSaving ? <RefreshCw size={15} className="animate-spin" /> : <span>KOT & Bill</span>}
                            </button>
                          </>
                        ) : (
                          /* KOT Mode DISABLED: Save & Hold + Save & Bill */
                          <>
                            <button
                              type="button"
                              disabled={items.length === 0 || isSaving}
                              onClick={async () => {
                                kravy.click();
                                try {
                                  // Save & Hold without KOT
                                  const bill = await saveBill(true);
                                  if (!bill) return;
                                  kravy.success();
                                  toast.success("Order Saved & Held! ⏸️");
                                  closeMobileCart(true);
                                  const returnTo = searchParams.get("returnTo") || returnToUrl;
                                  if (returnTo) {
                                    const tableId = searchParams.get("tableId");
                                    const orderId = searchParams.get("orderId") || syncedOrderId || bill.id;
                                    const query = new URLSearchParams();
                                    if (tableId) query.set("tableId", tableId);
                                    if (orderId) query.set("orderId", orderId);
                                    sessionStorage.removeItem("kravy_checkout_returnto");
                                    const targetUrl = `${returnTo.split('?')[0]}?${query.toString()}`;
                                    try {
                                      router.replace(targetUrl);
                                    } catch {}
                                    setTimeout(() => {
                                      if (typeof window !== "undefined" && window.location.pathname.includes('/checkout')) {
                                        window.location.replace(targetUrl);
                                      }
                                    }, 100);
                                    return;
                                  }
                                  resetForm();
                                  if (resumeBillId) router.replace("/dashboard/billing/checkout");
                                } catch (e: any) {
                                  toast.error(e?.message || "Save & Hold failed");
                                }
                              }}
                              className="w-full py-3 px-3 rounded-xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/50 text-slate-900 dark:text-white font-black text-xs sm:text-sm tracking-wide shadow-sm active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                            >
                              {isSaving ? <RefreshCw size={15} className="animate-spin" /> : <span>Save & Hold</span>}
                            </button>

                            <button
                              type="button"
                              disabled={items.length === 0 || isSaving}
                              onClick={async () => {
                                kravy.click();
                                try {
                                  // Directly open mobile cart to review and finalize Bluetooth Bill print, or direct BT print if ready
                                  openMobileCart();
                                } catch (e: any) {
                                  toast.error(e?.message || "Save & Bill failed");
                                }
                              }}
                              className="w-full py-3 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm tracking-wide shadow-md shadow-blue-500/25 active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                            >
                              {isSaving ? <RefreshCw size={15} className="animate-spin" /> : <span>Save & Bill</span>}
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>


            {/* ══════════════════════════════
            RIGHT — CART / BILLING
        ══════════════════════════════ */}
            <div
              ref={checkoutSidebarRef}
              className={`flex-col border-l border-[var(--kravy-border)]
          ${isMobileCartOpen
            ? "fixed inset-0 z-[10001] flex flex-col h-full overflow-hidden bg-slate-100/90 dark:bg-slate-950"
            : "hidden lg:flex lg:flex-col lg:static bg-[var(--kravy-surface)] lg:overflow-hidden lg:h-full lg:min-h-0"
          }
          transition-transform duration-300`}
            >

              {/* Mobile Cart Header with Back Button */}
              <div className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 z-30 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => closeMobileCart()}
                    className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center border border-slate-200 dark:border-slate-700 active:scale-95 transition-all text-slate-700 dark:text-slate-300"
                    title="Close Cart"
                  >
                    <ArrowLeft size={16} />
                  </button>
                  <div>
                    <h2 className="text-base font-black text-slate-900 dark:text-white leading-tight">Billing Summary</h2>
                    <p className="text-[10px] font-bold text-slate-400 mt-0.5">
                      {totalItems} item{totalItems === 1 ? '' : 's'} added
                    </p>
                  </div>
                </div>

                {/* Close Cart Button */}
                <button
                  onClick={() => closeMobileCart()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs text-slate-700 dark:text-slate-300 active:scale-95 transition-all text-xs font-bold"
                  title="Close Cart"
                >
                  <span>Close</span>
                  <ChevronDown size={14} strokeWidth={2.5} />
                </button>
              </div>

              {/* Cart Header */}
              <div className="border-b border-[var(--kravy-border)] px-4 md:px-5 py-3.5 bg-[var(--kravy-bg)]/40 flex-shrink-0">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                      <p className="text-sm font-black text-[var(--kravy-text-primary)] hidden lg:block">Billing Invoice</p>
                      {business && enableMultipleProfiles && (
                        <select
                          className="text-xs font-black text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded outline-none cursor-pointer max-w-[150px] text-ellipsis"
                          value={business.id}
                          onChange={(e) => {
                            const p = availableProfiles.find(p => p.id === e.target.value);
                            if (p) applyBusinessProfile(p);
                          }}
                        >
                          {availableProfiles.map(p => (
                            <option key={p.id} value={p.id}>{p.businessName || "Unnamed Business"}</option>
                          ))}
                        </select>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[10px] font-black px-2.5 py-1 bg-[var(--kravy-brand)]/10 text-[var(--kravy-brand)] rounded-lg uppercase tracking-wider">
                        {billNumber}
                      </span>
                    </div>
                  </div>

                  {/* Preview, Note & Held Bills Buttons */}
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {(business?.posPreviewEnabled !== false) && (
                      <button
                        onClick={async () => { kravy.open(); setPreviewZoom(1); setShowPreview(true); }}
                        disabled={items.length === 0 || isSaving}
                        className="flex items-center justify-center w-9 h-9 rounded-xl border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                        title="Preview Receipt"
                      >
                        <Eye size={17} />
                      </button>
                    )}

                    <button
                      onClick={async () => { kravy.click(); setShowNotesModal(true); }}
                      className={`flex items-center justify-center w-9 h-9 rounded-xl border transition-all ${orderNotes ? "bg-blue-500/10 border-blue-500/25 text-blue-500" : "bg-[var(--kravy-surface)] border-[var(--kravy-border)] text-[var(--kravy-text-muted)]"}`}
                      title="Add Order Note"
                    >
                      <StickyNote size={17} className={orderNotes ? "animate-pulse" : ""} />
                    </button>

                    <button
                      onClick={async () => { kravy.click(); setShowHeldBills(true); fetchHeldBills(); }}
                      className="relative group flex items-center gap-2 px-3 py-2 bg-amber-500/10 text-amber-500
                    border border-amber-500/25 rounded-xl hover:bg-amber-500/20 transition-all"
                      title="View Held Bills"
                    >
                      <Clock size={16} />
                      <span className="text-xs font-black hidden sm:block">On Hold</span>
                      {heldBills.length > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 bg-amber-500 text-white text-[9px] font-black
                      w-4 h-4 flex items-center justify-center rounded-full border-2 border-[var(--kravy-surface)] shadow">
                          {heldBills.length}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Order Type Selection - COMPACT CARD */}
              <div className="px-3 md:px-5 py-2.5">
                <div className="p-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-2">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                    {availableOrderTypes.map((type) => (
                      <button
                        key={type.id}
                        onClick={async () => {
                          kravy.click();
                          setOrderType(type.id as any);
                          if (type.id !== 'DINING') {
                            setSelectedTable(type.id);
                          } else if (selectedTable === 'TAKEAWAY' || selectedTable === 'DELIVERY') {
                            setSelectedTable('POS');
                          }
                        }}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all
                      ${orderType === type.id
                            ? `${type.activeClass} text-white shadow-xs scale-[1.01]`
                            : `text-slate-600 dark:text-slate-400 hover:text-slate-900`}`}
                      >
                        {type.icon}
                        {type.label}
                      </button>
                    ))}
                  </div>

                  {orderType === 'DINING' && (
                    <div className="flex items-center justify-between px-1 pt-0.5 animate-in fade-in slide-in-from-top-1 duration-150">
                      <div className="flex items-center gap-1.5">
                        <LayoutGrid size={12} className="text-indigo-600" />
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Select Table</span>
                      </div>
                      <select
                        value={selectedTable === 'TAKEAWAY' || selectedTable === 'DELIVERY' ? 'POS' : selectedTable}
                        onChange={(e) => { kravy.click(); setSelectedTable(e.target.value); }}
                        className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-indigo-700 dark:text-indigo-300
                      px-3 py-1 rounded-lg text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500/20
                      transition-all cursor-pointer shadow-2xs min-w-[110px]"
                      >
                        <option value="POS">Counter</option>
                        {tables.map((t) => (
                          <option key={t.id} value={t.name}>{t.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>

              {/* 📜 Scrollable Body in 'scroll' layout: Middle Content + Footer details */}
              <div className={checkoutLayout === 'scroll' ? "flex-1 min-h-0 overflow-y-auto no-scrollbar flex flex-col" : "contents"}>
                {/* Middle Content (Customer + Items) */}
                <div className={`w-full flex flex-col ${
                  checkoutLayout === 'sticky' ? "flex-1 min-h-0 overflow-y-auto no-scrollbar" : ""
                }`}>
                {/* Customer Details Card */}
                <div className="px-3 md:px-5 pb-2.5">
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
                    <button
                      onClick={async () => { kravy.click(); setShowCustomer(!showCustomer); }}
                      className="w-full px-3.5 py-2.5 text-left flex items-center justify-between hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                    >
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-indigo-50 dark:bg-indigo-950 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                        <User size={12} />
                      </div>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Customer Details
                      </span>
                      {(customerName || customerPhone) && (
                        <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-100 dark:border-indigo-900/50 px-2 py-0.5 rounded-md">
                          {customerName || customerPhone}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <span className="text-[10px] font-bold uppercase">{showCustomer ? "Hide" : "+ Add"}</span>
                      <ChevronDown
                        size={14}
                        className={`transition-transform duration-200 ${showCustomer ? "rotate-180" : ""}`}
                      />
                    </div>
                  </button>

                  {showCustomer && (
                    <div
                      ref={customerSectionRef}
                      className="px-4 py-3 space-y-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 relative focus-within:z-10"
                    >
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-[var(--kravy-text-muted)] uppercase tracking-wider ml-0.5">Name</label>
                      <input
                        placeholder="Customer name"
                        value={customerName}
                        autoComplete="off"
                        onChange={(e) => handleCustomerNameChange(e.target.value)}
                        onFocus={() => {
                          if (customerName.length >= 2) {
                            setCustomerSuggestions(parties.filter(p => {
                              const cleanNamePhone = customerName.replace(/[^\d+]/g, "");
                              return p.name.toLowerCase().includes(customerName.toLowerCase()) ||
                                (cleanNamePhone.length > 0 ? p.phone.includes(cleanNamePhone) : p.phone.includes(customerName));
                            }).slice(0, 5));
                          }
                        }}
                        className="bg-[var(--kravy-input-bg)] border border-[var(--kravy-input-border)] text-[var(--kravy-text-primary)]
                        p-2.5 w-full rounded-xl text-sm outline-none focus:ring-2 focus:ring-[var(--kravy-brand)]/20
                        focus:border-[var(--kravy-brand)] transition-all placeholder:text-[var(--kravy-text-muted)] font-medium"
                      />
                    </div>
                    <div className="space-y-1 relative">
                      <div className="flex items-center justify-between ml-0.5">
                        <label className="text-[10px] font-black text-[var(--kravy-text-muted)] uppercase tracking-wider">Phone</label>
                        <span className="hidden sm:inline text-[9px] font-mono text-[var(--kravy-brand)] font-bold">[F3]</span>
                      </div>
                      <input
                        ref={phoneInputRef}
                        placeholder="Phone number"
                        value={customerPhone}
                        autoComplete="off"
                        onChange={(e) => handleCustomerPhoneChange(e.target.value)}
                        onFocus={() => {
                          if (customerPhone.length >= 3) {
                            setCustomerSuggestions(parties.filter(p => {
                              const cleanPhoneQuery = customerPhone.replace(/[^\d+]/g, "");
                              return (cleanPhoneQuery.length > 0 ? p.phone.includes(cleanPhoneQuery) : p.phone.includes(customerPhone)) ||
                                p.name.toLowerCase().includes(customerPhone.toLowerCase());
                            }).slice(0, 5));
                          }
                        }}
                        className="bg-[var(--kravy-input-bg)] border border-[var(--kravy-input-border)] text-[var(--kravy-text-primary)]
                      p-2.5 w-full rounded-xl text-sm outline-none focus:ring-2 focus:ring-[var(--kravy-brand)]/20
                      focus:border-[var(--kravy-brand)] transition-all placeholder:text-[var(--kravy-text-muted)] font-mono"
                      />

                      {/* Suggestions Dropdown */}
                      {customerSuggestions.length > 0 && (
                        <div
                          ref={suggestionsRef}
                          className="absolute left-0 right-0 bg-white dark:bg-[#0f172a] border border-[var(--kravy-border-strong)] rounded-xl shadow-2xl z-[60] mt-1 max-h-60 overflow-y-auto animate-in fade-in slide-in-from-top-2 duration-200"
                          style={{ top: '100%' }} // Positioned directly below the phone input container
                        >
                          <div className="p-2 border-b border-[var(--kravy-border)] bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-between">
                            <p className="text-[9px] font-black text-indigo-500 uppercase tracking-widest pl-1">Matching Customers</p>
                            <button onClick={() => setCustomerSuggestions([])} className="text-slate-400 hover:text-rose-500 mr-1 shrink-0" type="button">
                              <X size={14} />
                            </button>
                          </div>
                          {customerSuggestions.map((p, idx) => (
                            <button
                              key={p.id || idx}
                              type="button"
                              onClick={async () => selectCustomer(p)}
                              className="w-full text-left px-4 py-3 hover:bg-indigo-50 dark:hover:bg-indigo-900/40 border-b border-[var(--kravy-border)] last:border-0 transition-colors flex items-center justify-between"
                            >
                              <div className="flex-1 min-w-0 pr-2">
                                <p className="font-black text-sm text-[var(--kravy-text-primary)] truncate">{p.name}</p>
                                <p className="text-[10px] font-bold text-[var(--kravy-text-muted)] mt-0.5">{p.phone}</p>
                                {p.address && <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate italic">{p.address}</p>}
                              </div>
                              <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                                <User size={14} />
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {selectedParty && (
                      <div className="space-y-2">
                        <div className="bg-indigo-500/10 border border-indigo-500/20 p-3 rounded-2xl flex items-center justify-between">
                          <div>
                            <p className="text-[8px] font-black text-indigo-500 uppercase tracking-widest">Active Wallet Balance</p>
                            <p className="text-lg font-black text-indigo-600 mt-0.5">{formatCurrency(selectedParty.walletBalance?.toFixed(2) || "0.00", sym)}</p>
                          </div>
                          <button
                            onClick={async () => {
                              const amt = prompt("Enter amount to deposit ({sym}):");
                              if (amt && !isNaN(Number(amt))) {
                                handleDeposit(Number(amt));
                              }
                            }}
                            className="bg-indigo-600 text-white px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest shadow-lg shadow-indigo-600/20 hover:scale-105 active:scale-95 transition-all"
                          >
                            Add
                          </button>
                        </div>

                        <div className="bg-amber-500/10 border border-amber-500/20 p-3 rounded-2xl flex items-center justify-between">
                          <div>
                            <p className="text-[8px] font-black text-amber-600 uppercase tracking-widest">Loyalty Rewards</p>
                            <p className="text-base font-black text-amber-600 mt-0.5">👑 {selectedParty.loyaltyPoints || 0} Pts</p>
                          </div>
                          <span className="text-[10px] font-extrabold text-amber-700 bg-amber-500/20 px-2.5 py-1 rounded-lg">
                            {formatCurrency((selectedParty.loyaltyPoints || 0) * (business?.loyaltyValueInRupees || 1), sym)} Discount Value
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-[var(--kravy-text-muted)] uppercase tracking-wider ml-0.5">Address</label>
                      <textarea
                        placeholder="Enter customer address..."
                        value={customerAddress}
                        onFocus={() => setCustomerSuggestions([])}
                        onChange={(e) => setCustomerAddress(e.target.value)}
                        rows={2}
                        className="bg-[var(--kravy-input-bg)] border border-[var(--kravy-input-border)] text-[var(--kravy-text-primary)]
                        p-2.5 w-full rounded-xl text-sm outline-none focus:ring-2 focus:ring-[var(--kravy-brand)]/20
                        focus:border-[var(--kravy-brand)] transition-all placeholder:text-[var(--kravy-text-muted)] font-medium resize-none"
                      />
                    </div>

                    {business?.taxEnabled && (
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[10px] font-black text-[var(--kravy-text-muted)] uppercase tracking-wider ml-0.5">Buyer {taxIdLabel}</label>
                          <input
                            placeholder={`Customer ${taxIdLabel}`}
                            value={buyerGSTIN}
                            autoComplete="off"
                            onChange={(e) => setBuyerGSTIN(e.target.value.toUpperCase())}
                            className="bg-[var(--kravy-input-bg)] border border-[var(--kravy-input-border)] text-[var(--kravy-text-primary)]
                          p-2.5 w-full rounded-xl text-sm outline-none focus:ring-2 focus:ring-[var(--kravy-brand)]/20
                          focus:border-[var(--kravy-brand)] transition-all placeholder:text-[var(--kravy-text-muted)] uppercase"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-black text-[var(--kravy-text-muted)] uppercase tracking-wider ml-0.5">Place of Supply</label>
                          <input
                            placeholder="e.g. Haryana"
                            value={placeOfSupply}
                            autoComplete="off"
                            onChange={(e) => setPlaceOfSupply(e.target.value)}
                            className="bg-[var(--kravy-input-bg)] border border-[var(--kravy-input-border)] text-[var(--kravy-text-primary)]
                          p-2.5 w-full rounded-xl text-sm outline-none focus:ring-2 focus:ring-[var(--kravy-brand)]/20
                          focus:border-[var(--kravy-brand)] transition-all placeholder:text-[var(--kravy-text-muted)]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
                  </div>
                </div>

                {/* Cart Items List Card */}
                <div className="px-3 md:px-5 pb-2.5">
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <ShoppingBag size={13} className="text-indigo-600 dark:text-indigo-400" />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          Order Items
                        </span>
                      </div>
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/40">
                        {totalItems} item{totalItems === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div className="p-2 sm:p-2.5 space-y-2">
                  {items.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center py-6">
                      <div className="w-16 h-16 rounded-[28px] bg-[var(--kravy-brand)]/5 flex items-center justify-center mb-4 animate-pulse">
                        <ShoppingBag size={32} className="text-[var(--kravy-brand)]/20" />
                      </div>
                      <p className="font-black text-[var(--kravy-text-primary)] text-xs tracking-tight">Cart is empty</p>
                      <p className="text-[9px] font-bold text-[var(--kravy-text-muted)] mt-1 max-w-[160px] mx-auto uppercase tracking-widest leading-relaxed">
                        Select items from the menu
                      </p>
                    </div>
                  ) : (
                    <>
                      {items.map((i, idx) => (
                        <div
                          key={`${i.id || i.itemId || 'item'}-${idx}`}
                          className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 hover:border-indigo-300 transition-all shadow-2xs flex flex-col justify-between gap-1.5 font-sans"
                        >
                          {/* Row 1: Item Name & Quick Edit Trigger */}
                          <div className="w-full flex items-start justify-between gap-2">
                            <div
                              onClick={() => openItemEditModal(i)}
                              className="cursor-pointer group flex-1"
                              title="Click to edit Discount or Notes"
                            >
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="font-bold text-[var(--kravy-text-primary)] text-[14.5px] sm:text-[15.5px] leading-snug line-clamp-2 break-words tracking-tight group-hover:text-indigo-600 transition-colors">
                                  {i.name}
                                </p>
                                {i.unit && (
                                  <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/40">
                                    {i.unit}
                                  </span>
                                )}
                              </div>
                              {i.notes && (
                                <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium italic mt-0.5 line-clamp-1">
                                  📝 {i.notes}
                                </p>
                              )}
                            </div>
                            {/* Item Discount button: Hidden in Floor Management Flow when taking table orders (only relevant on final bill) */}
                            {!(isFloorManagementFlow && !resumeBillId) && (
                              <button
                                type="button"
                                onClick={() => openItemEditModal(i)}
                                className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/40 px-2 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-800/40 shrink-0 transition-all flex items-center gap-1"
                              >
                                <span>+ Discount</span>
                                {((i.itemDiscountValue ?? 0) > 0) && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                )}
                              </button>
                            )}
                          </div>

                          {/* Row 2: CSS Grid / Flex with fixed slots for rock-solid vertical alignment */}
                          <div className="flex items-center justify-between gap-1.5 pt-0.5">
                            {/* Slot 1: Unit Price (14px on laptop) & GST Badge (10-11px) */}
                            <div className="flex-1 min-w-0 pr-1">
                              <InlineRateEdit
                                item={i}
                                updateRate={updateRate}
                                taxActive={taxActive}
                                perProductEnabled={perProductEnabled}
                                globalRate={globalRate}
                                sym={sym}
                                taxName={taxName}
                              />
                            </div>

                            {/* Slot 2: Strictly Aligned Controls Cluster (Compact Qty + Price + Remove) */}
                            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                              {/* Quantity Controls - Flexible width so 1, 15, 99 all display comfortably without getting cut off */}
                              <div className="flex items-center bg-[var(--kravy-bg)] p-0.5 rounded-md border border-[var(--kravy-border)] shadow-2xs min-w-[78px] sm:min-w-[84px] justify-between">
                                <button
                                  type="button"
                                  onClick={async () => dec(i.id)}
                                  className="w-5 h-5 lg:w-5 lg:h-5 rounded bg-[var(--kravy-surface)] border border-[var(--kravy-border)] text-[var(--kravy-text-primary)] font-bold text-[15px] lg:text-[14px] flex items-center justify-center hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 active:scale-95 transition-all shrink-0 leading-none select-none"
                                >
                                  −
                                </button>
                                <input
                                  type="number"
                                  step="any"
                                  value={Number.isInteger(Number(i.qty)) ? i.qty : Number(i.qty).toFixed(2)}
                                  onChange={(e) => updateQty(i.id, e.target.value)}
                                  onBlur={(e) => {
                                    let val = parseFloat(e.target.value);
                                    if (isNaN(val) || val <= 0) {
                                      if (userRole === "STAFF" && !userPermissions.includes("pos-delete-item")) {
                                        toast.error("Permission Denied: Cannot delete item from cart.");
                                        updateQty(i.id, 1);
                                      } else {
                                        remove(i.id);
                                      }
                                    } else {
                                      updateQty(i.id, val);
                                    }
                                  }}
                                  className="min-w-[26px] max-w-[36px] px-0.5 text-center font-bold text-[14px] sm:text-[15px] lg:text-[14px] text-[var(--kravy-text-primary)] bg-transparent outline-none focus:border-b focus:border-[var(--kravy-brand)] transition-colors leading-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                />
                                <button
                                  type="button"
                                  onClick={async () => inc(i.id)}
                                  className="w-5 h-5 lg:w-5 lg:h-5 rounded bg-[var(--kravy-surface)] border border-[var(--kravy-border)] text-[var(--kravy-text-primary)] font-bold text-[15px] lg:text-[14px] flex items-center justify-center hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-600 active:scale-95 transition-all shrink-0 leading-none select-none"
                                >
                                  +
                                </button>
                              </div>

                              {/* Total Amount - Fixed min-width for uniform column alignment without overlap */}
                              <div className="text-right min-w-[65px] lg:min-w-[68px] shrink-0 font-bold">
                                <InlineAmountEdit item={i} updateAmount={updateAmount} sym={sym} />
                              </div>

                              {/* Remove Icon - Fixed subtle appearance */}
                              <button
                                type="button"
                                onClick={async () => remove(i.id)}
                                className="w-5 h-5 lg:w-5 lg:h-5 rounded flex items-center justify-center text-[var(--kravy-text-muted)] hover:bg-rose-50 hover:text-rose-600 active:scale-95 transition-all border border-transparent hover:border-rose-200 shrink-0"
                                title="Remove Item"
                              >
                                <X size={14} strokeWidth={2.4} />
                              </button>
                            </div>
                          </div>

                          {/* Row 3: Discount Applied Banner (Green pill showing formula: (Rate - Disc = Net)) */}
                          {(() => {
                            const rawTotal = Number(i.qty ?? 0) * Number(i.rate ?? 0);
                            if (rawTotal <= 0) return null;
                            let discAmt = 0;
                            let discLabel = "";
                            if (i.itemDiscountType === 'PERCENT' && i.itemDiscountValue) {
                              discAmt = (rawTotal * i.itemDiscountValue) / 100;
                              discLabel = `${i.itemDiscountValue}%`;
                            } else if (i.itemDiscountType === 'FLAT' && i.itemDiscountValue) {
                              discAmt = i.itemDiscountValue;
                              const pct = (discAmt / rawTotal) * 100;
                              discLabel = `${pct % 1 === 0 ? pct.toFixed(0) : pct.toFixed(2)}%`;
                            }
                            if (discAmt <= 0) return null;
                            const netTotal = Math.max(0, rawTotal - discAmt);

                            return (
                              <div
                                onClick={() => openItemEditModal(i)}
                                className="mt-1 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer hover:bg-emerald-100/60 transition-colors"
                              >
                                <Tag size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span className="font-extrabold">{discLabel} Discount Applied</span>
                                <span className="text-emerald-600/80 dark:text-emerald-400/80 font-medium font-mono text-[11px] ml-0.5">
                                  ({rawTotal.toFixed(2)} - {discAmt.toFixed(2)} = {netTotal.toFixed(2)})
                                </span>
                              </div>
                            );
                          })()}
                        </div>
                      ))}

                    </>
                  )}
                    </div>
                  </div>
                </div>

                {/* 🧾 Totals & Bill Summary Card */}
                {items.length > 0 && (
                  <div className="px-3 md:px-5 pb-2.5">
                    <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1.5 font-sans">
                      <div className="flex justify-between items-center text-sm font-bold text-slate-600 dark:text-slate-400">
                        <span>Subtotal</span>
                        <span className="text-slate-900 dark:text-white font-black text-sm">{formatCurrency(subtotal, sym)}</span>
                      </div>

                      {/* 🏷️ Discount & Charges Rows: Hidden in Floor Management KOT flow (applied on final settlement) */}
                      {!(isFloorManagementFlow && !resumeBillId) && (
                        <>
                          {/* 🏷️ Discount & Promo Row with (+) / Edit trigger */}
                          <div className="flex justify-between items-center text-[12.5px] lg:text-[12px] font-semibold">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  if (userRole === "STAFF" && !userPermissions.includes("pos-discount")) {
                                    toast.error("Permission Denied: Cannot apply discounts.");
                                    return;
                                  }
                                  kravy.click();
                                  setIsDiscountModalOpen(true);
                                }}
                                className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors group cursor-pointer"
                              >
                                <span className={discountAmt > 0 ? "text-rose-600 font-bold" : "text-slate-600 dark:text-slate-300"}>
                                  {appliedOffer ? `Offer (${appliedOffer.code})` : "Discount"}
                                </span>
                                <span className="w-4 h-4 rounded-md bg-slate-100 dark:bg-slate-800 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-950/60 border border-slate-200 dark:border-slate-700 text-slate-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 flex items-center justify-center text-[10px] font-bold transition-all">
                                  {discountAmt > 0 ? "✎" : "+"}
                                </span>
                              </button>

                              {/* 🎟️ Promo Code quick trigger button */}
                              <button
                                type="button"
                                onClick={async () => {
                                  if (userRole === "STAFF" && !userPermissions.includes("pos-discount")) {
                                    toast.error("Permission Denied: Cannot apply discounts.");
                                    return;
                                  }
                                  kravy.click();
                                  setIsPromoModalOpen(true);
                                }}
                                className={`px-1.5 py-0.5 rounded-md text-[10.5px] font-bold flex items-center gap-1 border transition-all cursor-pointer ${
                                  appliedOffer
                                    ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 text-emerald-700 dark:text-emerald-300 shadow-2xs"
                                    : "bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 hover:text-indigo-600 border-slate-200 dark:border-slate-700 text-slate-500"
                                }`}
                                title="Apply Promo Code"
                              >
                                <span>🎟️</span>
                                <span>{appliedOffer ? appliedOffer.code : "Promo"}</span>
                              </button>
                            </div>

                            {discountAmt > 0 ? (
                              <span className="font-bold text-rose-600">- {formatCurrency(discountAmt, sym)}</span>
                            ) : (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (userRole === "STAFF" && !userPermissions.includes("pos-discount")) {
                                    toast.error("Permission Denied: Cannot apply discounts.");
                                    return;
                                  }
                                  kravy.click();
                                  setIsDiscountModalOpen(true);
                                }}
                                className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                              >
                                + Add
                              </button>
                            )}
                          </div>

                          {/* ⚡ Other Charges Row with (+) / Edit trigger */}
                          <div className="flex justify-between items-center text-[12.5px] lg:text-[12px] font-semibold">
                            <button
                              type="button"
                              onClick={() => {
                                kravy.click();
                                setIsChargesModalOpen(true);
                              }}
                              className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors group cursor-pointer"
                            >
                              <span className={(deliveryCharge > 0 || packagingCharge > 0 || serviceCharge > 0 || appliedCustomCharges.length > 0) ? "text-blue-600 font-bold" : "text-slate-600 dark:text-slate-300"}>Charges</span>
                              <span className="w-4 h-4 rounded-md bg-slate-100 dark:bg-slate-800 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-950/60 border border-slate-200 dark:border-slate-700 text-slate-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 flex items-center justify-center text-[10px] font-bold transition-all">
                                {(deliveryCharge > 0 || packagingCharge > 0 || serviceCharge > 0 || appliedCustomCharges.length > 0) ? "✎" : "+"}
                              </span>
                            </button>
                            {(deliveryCharge > 0 || packagingCharge > 0 || serviceCharge > 0 || appliedCustomCharges.length > 0) ? (
                              <span className="font-bold text-blue-600">+ {formatCurrency((totalCharges + totalChargesGst), sym)}</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  kravy.click();
                                  setIsChargesModalOpen(true);
                                }}
                                className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                              >
                                + Add
                              </button>
                            )}
                          </div>
                        </>
                      )}

                        {(totalExclusiveGst > 0) && (
                          (() => {
                            if (!isSplitTax) {
                              return (
                                <div className="flex justify-between items-center text-[12.5px] lg:text-[12px] font-bold text-emerald-600">
                                  <span>{taxBreakup.length === 1 ? `${taxName} (${(taxBreakup[0] as any).rate}%)` : `${taxName} (Extra)`}</span>
                                  <span className="text-[12.5px] lg:text-[12px] font-bold">+ {formatCurrency(totalExclusiveGst, sym)}</span>
                                </div>
                              );
                            }

                            const isInterState = placeOfSupply && business?.state &&
                              placeOfSupply.trim().toLowerCase() !== business.state.trim().toLowerCase();
                            if (isInterState) {
                              return (
                                <div className="flex justify-between items-center text-[12.5px] lg:text-[12px] font-bold text-emerald-600">
                                  <span>IGST (Extra)</span>
                                  <span className="text-[12px] lg:text-[11.5px] font-semibold">+ {formatCurrency(totalExclusiveGst, sym)}</span>
                                </div>
                              );
                            }
                            return (
                              <>
                                <div className="flex justify-between items-center text-[12.5px] lg:text-[12px] font-bold text-emerald-600">
                                  <span>GST (Extra)</span>
                                  <span className="text-[12.5px] lg:text-[12px] font-bold">+ {formatCurrency(totalExclusiveGst, sym)}</span>
                                </div>
                                <div className="flex justify-between items-center text-[11.5px] lg:text-[11px] font-semibold text-emerald-600 pl-2">
                                  <span>↳ CGST{taxBreakup.length === 1 ? ` (${(taxBreakup[0] as any).rate / 2}%)` : ''}</span>
                                  <span>+ {formatCurrency(Math.round(totalExclusiveGst * 50) / 100, sym)}</span>
                                </div>
                                <div className="flex justify-between items-center text-[11.5px] lg:text-[11px] font-semibold text-emerald-600 pl-2">
                                  <span>↳ SGST{taxBreakup.length === 1 ? ` (${(taxBreakup[0] as any).rate / 2}%)` : ''}</span>
                                  <span>+ {formatCurrency(totalExclusiveGst - (Math.round(totalExclusiveGst * 50) / 100), sym)}</span>
                                </div>
                              </>
                            );
                          })()
                        )}
                        {(totalInclusiveGst > 0) && (() => {
                          if (!isSplitTax) {
                            return (
                              <div className="flex justify-between items-center text-[12.5px] lg:text-[12px] font-bold text-indigo-600 dark:text-indigo-400">
                                <span>{taxName} (Included in Subtotal)</span>
                                <span className="text-[11.5px] lg:text-[11.5px] font-semibold">({formatCurrency(totalInclusiveGst, sym)})</span>
                              </div>
                            );
                          }
                          const displayIncCGST = Math.round(totalInclusiveGst * 50) / 100;
                          const displayIncSGST = totalInclusiveGst - displayIncCGST;
                          return (
                            <div className="flex flex-col gap-0.5">
                              <div className="flex justify-between items-center text-[12.5px] lg:text-[12px] font-bold text-indigo-600 dark:text-indigo-400">
                                <span>GST (Included in Subtotal)</span>
                                <span className="text-[11.5px] lg:text-[11.5px] font-semibold">({formatCurrency(totalInclusiveGst, sym)})</span>
                              </div>
                              <div className="flex justify-between items-center text-[11.5px] lg:text-[11px] font-semibold text-indigo-600/80 dark:text-indigo-400/80 pl-2 border-l-2 border-indigo-200 dark:border-indigo-800 ml-1">
                                <span>↳ CGST (Included){taxBreakup.length === 1 ? ` (${(taxBreakup[0] as any).rate / 2}%)` : ''}</span>
                                <span>({formatCurrency(displayIncCGST, sym)})</span>
                              </div>
                              <div className="flex justify-between items-center text-[11.5px] lg:text-[11px] font-semibold text-indigo-600/80 dark:text-indigo-400/80 pl-2 border-l-2 border-indigo-200 dark:border-indigo-800 ml-1">
                                <span>↳ SGST (Included){taxBreakup.length === 1 ? ` (${(taxBreakup[0] as any).rate / 2}%)` : ''}</span>
                                <span>({formatCurrency(displayIncSGST, sym)})</span>
                              </div>
                            </div>
                          );
                        })()}
                        {Math.abs(roundOff) > 0.01 && (
                          <div className="flex justify-between items-center text-[11.5px] lg:text-[11px] font-semibold text-[var(--kravy-text-muted)]">
                            <span>Round Off</span>
                            <span>{roundOff > 0 ? "+" : "-"}{sym}{Math.abs(roundOff).toFixed(2)}</span>
                          </div>
                        )}
                    </div>
                  </div>
                )}
              </div>

              {/* Checkout Footer (Pinned at Bottom in Sticky Mode, Normal flow in Scroll Mode) */}
              <div
                onTouchStart={(e) => {
                  footerTouchStartY.current = e.touches[0].clientY;
                }}
                onTouchEnd={(e) => {
                  if (footerTouchStartY.current !== null) {
                    const deltaY = e.changedTouches[0].clientY - footerTouchStartY.current;
                    // Swipe Down (deltaY > 35) -> Collapse / Minimize
                    if (deltaY > 35 && !isCheckoutFooterCollapsed) {
                      kravy.click();
                      setIsCheckoutFooterCollapsed(true);
                    }
                    // Swipe Up (deltaY < -35) -> Expand / Unhide
                    else if (deltaY < -35 && isCheckoutFooterCollapsed) {
                      kravy.click();
                      setIsCheckoutFooterCollapsed(false);
                    }
                    footerTouchStartY.current = null;
                  }
                }}
                className={`border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 w-full transition-all duration-300 ${
                  checkoutLayout === 'sticky'
                    ? "px-3 md:px-4 pt-2 pb-3 pb-safe space-y-2 shrink-0 shadow-[0_-8px_24px_rgba(0,0,0,0.06)] z-10 max-h-[55vh] overflow-y-auto no-scrollbar"
                    : "px-3 md:px-6 pt-3 pb-6 lg:pb-6 space-y-2.5"
                }`}
              >

                {/* 🌟 Payable Total Header Card with Clean Professional Boundary */}
                <div
                  onClick={() => {
                    // Only collapsible in standard POS mode, never in Floor Management Flow where KOT buttons must stay visible
                    if (checkoutLayout === 'sticky' && !(isFloorManagementFlow && !resumeBillId)) {
                      kravy.click();
                      setIsCheckoutFooterCollapsed(prev => !prev);
                    }
                  }}
                  className={`flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 shadow-2xs font-sans ${
                    checkoutLayout === 'sticky' && !(isFloorManagementFlow && !resumeBillId) ? "cursor-pointer select-none group" : ""
                  }`}
                  title={checkoutLayout === 'sticky' && !(isFloorManagementFlow && !resumeBillId) ? (isCheckoutFooterCollapsed ? "Tap to open payment options" : "Tap to compress payment options") : undefined}
                >
                  <div>
                    <span className="text-[12.5px] lg:text-[13px] font-extrabold uppercase tracking-wider text-[var(--kravy-brand)] block leading-snug">TOTAL AMOUNT</span>
                    <span className="text-[12px] lg:text-[12.5px] font-semibold text-[var(--kravy-text-muted)] mt-0.5 block">{totalItems} item{totalItems === 1 ? '' : 's'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <span className="text-[10px] font-bold text-[var(--kravy-text-muted)] uppercase tracking-wider block leading-none">PAYABLE</span>
                      <span className="text-[24px] sm:text-[26px] lg:text-[26px] font-extrabold text-[var(--kravy-brand)] leading-tight block tracking-tight">{formatCurrency(finalTotal, sym)}</span>
                    </div>
                    {/* ↕️ Compress / Collapse / Expand Toggle Button in Sticky mode (only when not in Floor Management flow) */}
                    {checkoutLayout === 'sticky' && !(isFloorManagementFlow && !resumeBillId) && (
                      <div
                        className="flex items-center justify-center w-7 h-7 rounded-lg bg-white dark:bg-slate-800 text-[var(--kravy-brand)] border border-[var(--kravy-brand)]/30 shadow-xs transition-all active:scale-95 ml-0.5"
                      >
                        <ChevronDown
                          size={16}
                          strokeWidth={2.5}
                          className={`transition-transform duration-200 ${isCheckoutFooterCollapsed ? "rotate-180" : ""}`}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* 🍽️ TABLE / FLOOR MANAGEMENT: KOT ACTION BUTTONS ALWAYS VISIBLE UNCONDITIONALLY */}
                {isFloorManagementFlow && !resumeBillId ? (
                  checkoutLayout === 'sticky' && (
                    <div className="w-full pt-1">
                      {renderCheckoutActionButtons(false)}
                    </div>
                  )
                ) : (
                  (!isCheckoutFooterCollapsed || checkoutLayout !== 'sticky') && (
                    <div className="space-y-1.5 animate-in fade-in slide-in-from-top-1 duration-200 font-sans">
                      {/* Premium FinTech Payment Card */}
                      <div className="p-3.5 bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm shadow-slate-200/50 dark:shadow-none space-y-3 font-sans">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-5 h-5 rounded-md bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                              <CreditCard size={12} strokeWidth={2.5} />
                            </div>
                            <span className="text-[12.5px] font-black text-slate-800 dark:text-slate-200 tracking-tight">
                              Payment Mode
                            </span>
                          </div>
                        </div>

                        {/* Payment Mode Pills */}
                        <div className="flex items-center gap-1.5 w-full overflow-x-auto pb-0.5 scroll-smooth [scrollbar-width:none]">
                          {[
                            { id: "Cash", icon: <Banknote size={13} strokeWidth={2.4} /> },
                            { id: "UPI", icon: <Smartphone size={13} strokeWidth={2.4} /> },
                            { id: "Card", icon: <CreditCard size={13} strokeWidth={2.4} /> },
                            { id: "Wallet", icon: <Wallet size={13} strokeWidth={2.4} /> },
                            { id: "Split", icon: <Split size={13} strokeWidth={2.4} /> },
                          ]
                            .filter(({ id }: any) => {
                              if (id === "Cash") return business?.posCashEnabled !== false;
                              if (id === "UPI") return business?.posUpiEnabled !== false;
                              if (id === "Card") return business?.posCardEnabled !== false;
                              if (id === "Wallet") return business?.posWalletEnabled !== false;
                              return true;
                            })
                            .map(({ id: mode, icon }: any) => {
                              const isSelected = paymentMode === mode;
                              return (
                                <button
                                  key={mode}
                                  type="button"
                                  onClick={() => {
                                    kravy.click();
                                    setPaymentMode(mode as any);
                                    if (mode === "Split") {
                                      setIsSplitModalOpen(true);
                                    }
                                  }}
                                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                                    isSelected
                                      ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30 scale-[1.02]"
                                      : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300"
                                  }`}
                                >
                                  {icon}
                                  <span>{mode}</span>
                                </button>
                              );
                            })}

                          {/* Subtle divider */}
                          <div className="h-5 w-[1px] bg-slate-200 dark:bg-slate-750 shrink-0 mx-0.5" />

                          {/* 📝 Due / Custom Amount Button */}
                          <button
                            type="button"
                            onClick={() => { kravy.click(); setIsAmountPaidModalOpen(true); }}
                            className={`group shrink-0 h-9 px-3 rounded-xl transition-all duration-150 flex items-center gap-1.5 active:scale-95 cursor-pointer font-bold select-none text-[12.5px] ${
                              amountPaid !== "" && Number(amountPaid) < finalTotal
                                ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800/80"
                                : "bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 text-amber-900 dark:text-amber-300 border border-amber-200/90 dark:border-amber-800/60"
                            }`}
                          >
                            <Pencil size={12} strokeWidth={2.4} className={`transition-transform duration-150 group-hover:rotate-12 ${amountPaid !== "" && Number(amountPaid) < finalTotal ? "text-rose-600 dark:text-rose-400" : "text-amber-600 dark:text-amber-400"}`} />
                            <span className="tracking-tight">
                              Due
                            </span>
                            {amountPaid !== "" && Number(amountPaid) < finalTotal ? (
                              <span className="text-[10px] font-black bg-rose-200/70 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 px-1.5 py-0.5 rounded-md leading-none">
                                {formatCurrency((finalTotal - Number(amountPaid)), sym)}
                              </span>
                            ) : (
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 dark:bg-amber-500" />
                            )}
                          </button>
                        </div>

                        {/* Due / Paid Summary Strip (Active when Partial Payment exists) */}
                        {amountPaid !== "" && Number(amountPaid) < finalTotal && (
                          <div 
                            onClick={() => { kravy.click(); setIsAmountPaidModalOpen(true); }}
                            className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between cursor-pointer text-xs"
                          >
                            <span className="text-[11.5px] font-semibold text-slate-500 flex items-center gap-1">
                              Paid: <strong className="text-slate-800 dark:text-slate-100 font-bold">{formatCurrency(Number(amountPaid), sym)}</strong>
                            </span>
                            <span className="text-[11.5px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 border border-rose-200/80 dark:border-rose-900/50 px-2.5 py-0.5 rounded-lg flex items-center gap-1">
                              Due: {formatCurrency((finalTotal - Number(amountPaid)), sym)}
                            </span>
                          </div>
                        )}

                        {/* 📱 Interactive In-POS UPI QR Payment Panel */}
                        {paymentMode === "UPI" && (
                          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 animate-in fade-in slide-in-from-top-2 duration-200">
                            {business?.upi ? (
                              <div className="bg-gradient-to-b from-indigo-50/70 via-white to-slate-50/80 dark:from-indigo-950/30 dark:via-slate-900/80 dark:to-slate-900/60 rounded-2xl p-3.5 border border-indigo-100 dark:border-indigo-900/50 shadow-xs">
                                <div className="flex items-center justify-between mb-2">
                                  <div className="flex items-center gap-1.5">
                                    <div className="w-6 h-6 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                                      <QrCode size={13} strokeWidth={2.4} />
                                    </div>
                                    <span className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                                      Scan & Pay
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full border transition-colors ${
                                      paymentStatus === "Paid"
                                        ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                                        : "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                                    }`}>
                                      {paymentStatus === "Paid" ? "Payment: Paid" : "Payment: Pending"}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        kravy.toggle();
                                        setPaymentStatus(prev => prev === "Paid" ? "Pending" : "Paid");
                                      }}
                                      className="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline px-1 py-0.5 cursor-pointer"
                                    >
                                      {paymentStatus === "Paid" ? "Mark Pending" : "Mark Paid"}
                                    </button>
                                  </div>
                                </div>

                                <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-slate-950/80 rounded-xl p-3 border border-slate-200/80 dark:border-slate-800">
                                  {/* QR Code Container */}
                                  <div className="relative shrink-0 flex items-center justify-center p-2 rounded-xl bg-white border border-slate-200 shadow-xs">
                                    {qrUrl ? (
                                      <img
                                        src={qrUrl}
                                        alt="UPI QR Code"
                                        className="w-32 h-32 sm:w-28 sm:h-28 object-contain rounded-md"
                                      />
                                    ) : (
                                      <div className="w-32 h-32 sm:w-28 sm:h-28 flex flex-col items-center justify-center text-slate-400 gap-1 bg-slate-50 rounded-md">
                                        <RefreshCw size={18} className="animate-spin text-indigo-500" />
                                        <span className="text-[10px] font-bold">Generating QR...</span>
                                      </div>
                                    )}
                                  </div>

                                  {/* Payment Details & Instructions */}
                                  <div className="flex-1 w-full flex flex-col justify-between text-center sm:text-left min-w-0">
                                    <div>
                                      <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                                        {business?.businessName || "Kravy Store"}
                                      </div>
                                      <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">
                                        {formatCurrency(Number(upiPayableAmount || finalTotal), sym)}
                                      </div>
                                      <div className="flex items-center justify-center sm:justify-start gap-1 mt-1 text-[11px] text-slate-600 dark:text-slate-300 font-mono font-medium">
                                        <span className="truncate max-w-[170px]" title={business.upi}>
                                          {business.upi}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (business?.upi) {
                                              navigator.clipboard?.writeText(business.upi);
                                              toast.success("UPI ID copied!");
                                            }
                                          }}
                                          title="Copy UPI ID"
                                          className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                        >
                                          <Copy size={11} />
                                        </button>
                                      </div>
                                    </div>

                                    <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                        Scan using any UPI App
                                      </div>
                                      <div className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 tracking-wide mt-0.5">
                                        GPay • PhonePe • Paytm • BHIM
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {/* Optional UPI UTR / Reference Number Field */}
                                <div className="mt-2.5 flex items-center gap-2">
                                  <div className="relative flex-1">
                                    <input
                                      type="text"
                                      value={upiTxnRef}
                                      onChange={(e) => setUpiTxnRef(e.target.value)}
                                      placeholder="UPI UTR / Reference No. (Optional)"
                                      className="w-full text-xs h-8 pl-2.5 pr-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                    />
                                    {upiTxnRef && (
                                      <button
                                        type="button"
                                        onClick={() => setUpiTxnRef("")}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                      >
                                        <X size={12} />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 flex items-start gap-2.5">
                                <Info size={15} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                <div className="text-xs text-amber-800 dark:text-amber-300">
                                  <span className="font-bold block">UPI ID Not Configured</span>
                                  <span>Please configure your Merchant UPI ID in Business Settings to display the payment QR code.</span>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Split Payment Info Banner & Edit Trigger */}
                      {paymentMode === "Split" && (
                        <div className="p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/60 flex items-center justify-between gap-2 shadow-2xs font-sans mb-1">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                              <Split size={14} />
                            </div>
                            <div>
                              <span className="text-xs font-black text-indigo-950 dark:text-indigo-200 block leading-tight">
                                Split Payment Configured
                              </span>
                              <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                                Sum: {formatCurrency(((Number(splitCash) || 0) + (Number(splitUpi) || 0) + (Number(splitCard) || 0) + (Number(splitWallet) || 0)), sym)} / {formatCurrency(finalTotal, sym)}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              kravy.click();
                              setIsSplitModalOpen(true);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-[11px] font-black uppercase tracking-wider hover:bg-indigo-700 active:scale-95 transition-all shadow-xs shrink-0 cursor-pointer"
                          >
                            Edit Breakdown
                          </button>
                        </div>
                      )}

                      {/* 💎 SMART DYNAMIC ACTIONS: Prominent if few, Compact if many */}
                      {(() => {
                        if (!business) return <div className="h-7 animate-pulse bg-slate-50 rounded-lg mb-1" />;

                        const enabledActions = [
                          { id: 'hold', enabled: business.posHoldEnabled !== false },
                          { id: 'save', enabled: business.posSaveEnabled !== false },
                          { id: 'preview', enabled: business.posPreviewEnabled !== false },
                          { id: 'kot', enabled: kotMode && business.posKotEnabled !== false }
                        ].filter(a => a.enabled);

                        return (
                          <div className="flex items-center gap-1 w-full pt-0.5 overflow-x-auto pb-1 scroll-smooth [scrollbar-width:thin] font-sans">
                            {/* 🧾 KOT Buttons - Placed at the very start as requested */}
                            {(kotMode && business.posKotEnabled !== false) && (
                              <>
                                <button
                                  onClick={() => handlePrintKOT(false, false)}
                                  disabled={items.length === 0 || isSaving}
                                  className="hidden lg:flex shrink-0 h-8 px-2.5 flex-row items-center justify-center gap-1.5 rounded-xl border border-orange-200/90 dark:border-orange-800/60 text-orange-800 dark:text-orange-300 bg-orange-50/70 dark:bg-orange-950/30 hover:bg-orange-100/80 transition-all font-bold active:scale-95 disabled:opacity-50 whitespace-nowrap text-[12px] cursor-pointer"
                                >
                                  <span className="text-[12px] leading-none">🧾</span>
                                  <span className="font-bold">USB KOT</span>
                                </button>
                                <button
                                  onClick={() => handlePrintKOT(true, false)}
                                  disabled={items.length === 0 || isSaving}
                                  className="flex shrink-0 h-8 px-2.5 flex-row items-center justify-center gap-1.5 rounded-xl border border-orange-500/80 text-orange-600 dark:text-orange-400 bg-orange-50/80 dark:bg-orange-950/40 hover:bg-orange-100/90 transition-all font-bold active:scale-95 shadow-2xs disabled:opacity-50 whitespace-nowrap text-[12px] cursor-pointer"
                                >
                                  <span className="text-[12px] leading-none">🖨️</span>
                                  <span className="font-bold">BT KOT</span>
                                </button>
                                {searchParams.get("returnTo") && (
                                  <button
                                    onClick={() => handlePrintKOT(false, true)}
                                    disabled={items.length === 0 || isSaving}
                                    className="flex shrink-0 h-8 px-2.5 flex-row items-center justify-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-slate-800/60 text-slate-800 dark:text-slate-200 bg-slate-100/70 dark:bg-slate-850 hover:bg-slate-200/80 transition-all font-bold active:scale-95 disabled:opacity-50 whitespace-nowrap text-[12px] cursor-pointer"
                                    title="Only Save KOT without printing"
                                  >
                                    <span className="text-[12px] leading-none">💾</span>
                                    <span className="font-bold">Save KOT</span>
                                  </button>
                                )}
                              </>
                            )}

                            {/* ⏸️ Hold Button */}
                            {(business.posHoldEnabled !== false) && (
                              <button
                                onClick={async () => {
                                  const bill = await saveBill(true);
                                  if (!bill) return;
                                  kravy.ping();
                                  resetForm();
                                  closeMobileCart();
                                  fetchHeldBills();
                                  if (resumeBillId) router.replace("/dashboard/billing/checkout");
                                }}
                                disabled={items.length === 0 || isSaving}
                                className="hidden sm:flex shrink-0 h-8 px-2.5 flex-row items-center justify-center gap-1.5 rounded-xl border border-amber-200/90 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100/80 transition-all font-bold active:scale-95 disabled:opacity-50 whitespace-nowrap text-[12px] cursor-pointer"
                              >
                                <span className="text-[12px] leading-none">⏸️</span>
                                <span className="font-bold">
                                  Hold<span className="ml-1 font-mono text-[9.5px] opacity-75 font-semibold">[F7]</span>
                                </span>
                              </button>
                            )}
                          </div>
                        );
                      })()}

                      {/* 🚀 ACTION BUTTONS IN STICKY LAYOUT */}
                      {checkoutLayout === 'sticky' && (
                        <div className="pt-1 w-full">
                          {renderCheckoutActionButtons(false)}
                        </div>
                      )}
                    </div>
                  )
                )}
              </div>
              </div>

              {/* 🚀 FLOATING ACTION BAR FOR SCROLL LAYOUT (Always docked at the bottom of the cart) */}
              {checkoutLayout === 'scroll' && (
                <div className="shrink-0 p-3 sm:px-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800 shadow-[0_-8px_25px_rgba(0,0,0,0.12)] z-30 pb-safe">
                  {renderCheckoutActionButtons(true)}
                </div>
              )}
            </div>
          </div>

          <PrintTemplates
            canPrintCustomerPhone={authUser ? (authUser.role === 'ADMIN' || authUser.role === 'SELLER' || authUser.role === 'OWNER' || authUser.permissions?.includes("print-customer-phone")) : true}
            receiptRef={receiptRef}
            kotRef={kotRef}
            business={business}
            billNumber={billNumber}
            billDate={billDate}
            tokenNumber={(() => {
              const tn = tokenNumber;
              if (tn == null || String(tn) === "" || tn === 0) return "---";
              if (typeof tn === 'object' && (tn as any).$numberLong) return (tn as any).$numberLong.toString().padStart(3, '0');
              return tn.toString().padStart(3, '0');
            })()}
            selectedTable={selectedTable}
            customerName={customerName}
            customerPhone={customerPhone}
            customerAddress={customerAddress}
            orderNotes={orderNotes}
            buyerGSTIN={buyerGSTIN}
            placeOfSupply={placeOfSupply}
            items={items}
            subtotal={subtotal}
            discountAmt={discountAmt}
            appliedOffer={appliedOffer}
            taxActive={taxActive}
            perProductEnabled={perProductEnabled}
            globalRate={globalRate}
            totalTaxable={totalTaxable}
            totalGst={totalGst}
            taxBreakup={taxBreakup}
            deliveryCharge={deliveryCharge}
            deliveryGst={deliveryGst}
            packagingCharge={packagingCharge}
            packagingGst={packagingGst}
            serviceCharge={serviceCharge}
            customCharges={appliedCustomCharges}
            finalTotal={finalTotal}
            paymentMode={paymentMode}
            paymentStatus={paymentStatus}
            upiTxnRef={upiTxnRef}
            qrUrl={qrUrl}
            kotNumbers={kotNumbers}
            prevWalletBalance={prevWalletBalance}
            selectedParty={selectedParty}
            amountPaid={amountPaid === "" ? finalTotal : Number(amountPaid)}
            balanceDue={Math.max(0, finalTotal - (amountPaid === "" ? finalTotal : Number(amountPaid)))}
            numberToWords={numberToWords}
            isOfflineKOT={Boolean(isOffline || (typeof navigator !== "undefined" && !navigator.onLine))}
            isAddonKOT={Boolean(currentAddonSeq || (syncedOrderId && items.some(i => i.isNew)))}
            addonSequence={currentAddonSeq}
            offlineKotRef={currentOfflineKotRef || undefined}
          />




          {/* ════════════════════════════════════════════
          KEYBOARD SHORTCUTS MODAL
      ════════════════════════════════════════════ */}
          <KeyboardShortcutsModal
            isOpen={showShortcutsModal}
            onClose={() => setShowShortcutsModal(false)}
          />

          {/* ════════════════════════════════════════════
          HELD BILLS DRAWER
      ════════════════════════════════════════════ */}
          {showHeldBills && (
            <div className="fixed inset-0 z-[10020] flex justify-end">
              {/* Backdrop */}
              <div
                className="absolute inset-0 bg-black/50 backdrop-blur-xs"
                onClick={async () => setShowHeldBills(false)}
              />

              {/* Drawer */}
              <div className="relative w-full max-w-md bg-[var(--kravy-surface)] h-full shadow-2xl flex flex-col
            border-l border-[var(--kravy-border)] animate-in slide-in-from-right duration-300">

                {/* Drawer Header */}
                <div className="px-6 py-5 border-b border-[var(--kravy-border)] flex items-center justify-between
              bg-[var(--kravy-bg)]/50 flex-shrink-0">
                  <div>
                    <h3 className="text-lg font-black text-[var(--kravy-text-primary)]">Held Bills</h3>
                    <p className="text-[10px] font-black text-[var(--kravy-text-muted)] uppercase tracking-widest mt-1">
                      {heldBills.length} Orders Paused
                    </p>
                  </div>
                  <button
                    onClick={async () => setShowHeldBills(false)}
                    className="w-9 h-9 flex items-center justify-center rounded-xl
                  hover:bg-rose-500/10 text-[var(--kravy-text-muted)] hover:text-rose-500 transition-all"
                  >
                    <X size={20} />
                  </button>
                </div>

                {/* Drawer Body */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3 no-scrollbar">
                  {heldBillsLoading ? (
                    <div className="flex flex-col items-center justify-center h-64 gap-3">
                      <div className="w-8 h-8 border-4 border-[var(--kravy-brand)]/20 border-t-[var(--kravy-brand)] rounded-full animate-spin" />
                      <p className="text-sm font-bold text-[var(--kravy-text-muted)]">Loading bills…</p>
                    </div>
                  ) : heldBills.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-64 text-center opacity-40 p-8">
                      <Clock size={44} className="mb-4 text-[var(--kravy-text-muted)]" />
                      <p className="font-black text-[var(--kravy-text-primary)]">No held bills</p>
                      <p className="text-xs mt-1 text-[var(--kravy-text-muted)]">Orders on hold will appear here</p>
                    </div>
                  ) : (
                    heldBills.map((bill) => (
                      <div
                        key={bill.id}
                        className={`rounded-2xl border overflow-hidden transition-all ${resumeBillId === bill.id
                          ? "bg-[var(--kravy-brand)]/5 border-[var(--kravy-brand)] shadow-md shadow-indigo-500/10"
                          : "bg-[var(--kravy-bg)] border-[var(--kravy-border)] hover:border-[var(--kravy-brand)]/50"
                          }`}
                      >
                        {/* Card Top */}
                        <div className="p-4 flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1.5">
                              <span className="text-[10px] font-black text-[var(--kravy-brand)] bg-[var(--kravy-brand)]/10 px-2 py-0.5 rounded-md">
                                #{bill.billNumber}
                              </span>
                              {resumeBillId === bill.id && (
                                <span className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">
                                  Active
                                </span>
                              )}
                            </div>
                            <p className="font-black text-[var(--kravy-text-primary)] text-sm truncate">
                              {bill.customerName || "Walk-in Customer"}
                            </p>
                            {bill.customerPhone && (
                              <p className="text-[10px] font-bold text-indigo-500 font-mono mt-0.5">
                                {bill.customerPhone}
                              </p>
                            )}
                            <div className="flex items-center gap-2 mt-1">
                              <p className="text-[10px] font-bold text-[var(--kravy-text-muted)]">
                                {new Date(bill.createdAt).toLocaleString()}
                              </p>
                              <span className="text-[9px] font-black text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-100">
                                {bill.tableName || "POS"}
                              </span>
                            </div>
                            {(bill.notes || bill.auditNote) && (
                              <div className="mt-2 p-2 bg-blue-50/50 border border-blue-100 rounded-lg">
                                <p className="text-[9px] font-bold text-blue-600 uppercase tracking-tight">Note:</p>
                                <p className="text-[10px] font-medium text-blue-800 italic line-clamp-2">
                                  {bill.notes || bill.auditNote}
                                </p>
                              </div>
                            )}
                          </div>
                          <div className="text-right flex-shrink-0">
                            <p className="text-lg font-black text-[var(--kravy-brand)]">{formatCurrency(bill.total, sym)}</p>
                            <p className="text-[10px] font-bold text-[var(--kravy-text-muted)]">
                              {(bill.items || []).length} items
                            </p>
                          </div>
                        </div>

                        {/* Item chips */}
                        <div className="px-4 pb-3 flex flex-wrap gap-1.5">
                          {(bill.items || []).slice(0, 3).map((item: any, idx: number) => (
                            <span key={idx} className="text-[10px] font-semibold bg-[var(--kravy-surface)] border border-[var(--kravy-border)] px-2.5 py-1 rounded-lg text-[var(--kravy-text-secondary)]">
                              {item.name} ×{item.qty}
                            </span>
                          ))}
                          {(bill.items || []).length > 3 && (
                            <span className="text-[10px] font-semibold bg-[var(--kravy-surface)] border border-[var(--kravy-border)] px-2.5 py-1 rounded-lg text-[var(--kravy-text-muted)]">
                              +{(bill.items || []).length - 3} more
                            </span>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="flex border-t border-[var(--kravy-border)]">
                          <button
                            onClick={async () => {
                              setShowHeldBills(false);
                              router.push(`/dashboard/billing/checkout?resumeBillId=${bill.id}`);
                            }}
                            disabled={resumeBillId === bill.id}
                            className="flex-1 flex items-center justify-center gap-2 py-3
                          bg-[var(--kravy-brand)]/8 text-[var(--kravy-brand)] font-black text-xs
                          hover:bg-[var(--kravy-brand)] hover:text-white
                          disabled:opacity-40 disabled:cursor-not-allowed transition-all
                          border-r border-[var(--kravy-border)]"
                          >
                            <Play size={13} fill="currentColor" /> Resume
                          </button>
                          <button
                            onClick={async () => setDeleteConfirmId(bill.id)}
                            className="w-14 flex items-center justify-center
                          bg-rose-500/8 text-rose-500 hover:bg-rose-500 hover:text-white
                          transition-all"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Drawer Footer */}
                <div className="p-5 border-t border-[var(--kravy-border)] flex-shrink-0">
                  <button
                    onClick={async () => setShowHeldBills(false)}
                    className="w-full py-3 bg-[var(--kravy-bg)] border border-[var(--kravy-border)]
                  rounded-2xl font-black text-sm text-[var(--kravy-text-secondary)]
                  hover:bg-[var(--kravy-surface-hover)] transition-all"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════
          DELETE CONFIRM MODAL (Beautiful Bottom Sheet)
      ════════════════════════════════════════════ */}
          {deleteConfirmId && (
            <div className="fixed inset-0 z-[10030] flex items-end sm:items-center justify-center p-0 sm:p-4">
              <div
                className="absolute inset-0 bg-black/60 backdrop-blur-xs"
                onClick={async () => setDeleteConfirmId(null)}
              />
              <div className="relative w-full sm:max-w-sm bg-[var(--kravy-surface)] rounded-t-3xl sm:rounded-3xl
            shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-300">

                {/* Handle (mobile) */}
                <div className="sm:hidden flex justify-center pt-3 pb-1">
                  <div className="w-10 h-1 bg-[var(--kravy-border)] rounded-full" />
                </div>

                <div className="p-6 text-center">
                  {/* Icon */}
                  <div className="w-16 h-16 rounded-full bg-rose-50 border-2 border-rose-100 flex items-center justify-center mx-auto mb-4">
                    <Trash2 size={28} className="text-rose-500" />
                  </div>

                  <h3 className="text-xl font-black text-[var(--kravy-text-primary)] mb-2">Move to Trash?</h3>
                  <p className="text-sm text-[var(--kravy-text-muted)] font-medium leading-relaxed mb-6">
                    Yeh order checkout se hat jaayega.<br />Aap ise baad mein "Deleted Bills" mein dekh sakte hain.
                  </p>

                  {/* Bill preview */}
                  {(() => {
                    const bill = heldBills.find(b => b.id === deleteConfirmId);
                    return bill ? (
                      <div className="bg-[var(--kravy-bg)] border border-[var(--kravy-border)] rounded-xl p-3 mb-6 flex items-center justify-between">
                        <div className="text-left">
                          <p className="text-sm font-black text-[var(--kravy-text-primary)]">
                            {bill.customerName || "Walk-in Customer"}
                          </p>
                          <p className="text-[10px] text-[var(--kravy-text-muted)] font-bold mt-0.5">
                            #{bill.billNumber} · {(bill.items || []).length} items
                          </p>
                        </div>
                        <span className="text-lg font-black text-[var(--kravy-brand)]">{formatCurrency(bill.total, sym)}</span>
                      </div>
                    ) : null;
                  })()}

                  <div className="flex flex-col gap-2.5">
                    <button
                      onClick={async () => {
                        const ok = await deleteHeldBill(deleteConfirmId!);
                        if (ok) { fetchHeldBills(); setDeleteConfirmId(null); }
                      }}
                      className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-rose-600 to-rose-500 text-white
                    font-black text-sm shadow-lg shadow-rose-500/30
                    hover:shadow-rose-500/40 hover:-translate-y-0.5 active:scale-[0.98] transition-all
                    flex items-center justify-center gap-2"
                    >
                      <Trash2 size={16} /> Haan, Delete Karo
                    </button>
                    <button
                      onClick={async () => setDeleteConfirmId(null)}
                      className="w-full py-3.5 rounded-2xl bg-[var(--kravy-bg)] border border-[var(--kravy-border)]
                    text-[var(--kravy-text-secondary)] font-black text-sm
                    hover:bg-[var(--kravy-surface-hover)] transition-all"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════
          RESUME CONFIRM MODAL
      ════════════════════════════════════════════ */}
          {resumeConfirmId && (
            <div className="fixed inset-0 z-[10030] flex items-end sm:items-center justify-center p-0 sm:p-4">
              <div
                className="absolute inset-0 bg-black/60 backdrop-blur-xs"
                onClick={async () => setResumeConfirmId(null)}
              />
              <div className="relative w-full sm:max-w-sm bg-[var(--kravy-surface)] rounded-t-3xl sm:rounded-3xl
            shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-300">

                <div className="sm:hidden flex justify-center pt-3 pb-1">
                  <div className="w-10 h-1 bg-[var(--kravy-border)] rounded-full" />
                </div>

                <div className="p-6 text-center">
                  <div className="w-16 h-16 rounded-full bg-emerald-50 border-2 border-emerald-100 flex items-center justify-center mx-auto mb-4">
                    <Play size={28} className="text-emerald-500" fill="currentColor" />
                  </div>
                  <h3 className="text-xl font-black text-[var(--kravy-text-primary)] mb-2">Resume Order?</h3>
                  <p className="text-sm text-[var(--kravy-text-muted)] font-medium leading-relaxed mb-6">
                    Current cart ke items replace ho jaayenge.<br />Kya aap continue karna chahte hain?
                  </p>
                  <div className="flex flex-col gap-2.5">
                    <button
                      onClick={async () => {
                        setShowHeldBills(false);
                        router.push(`/dashboard/billing/checkout?resumeBillId=${resumeConfirmId}`);
                        setResumeConfirmId(null);
                      }}
                      className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 text-white
                    font-black text-sm shadow-lg shadow-emerald-500/30
                    hover:-translate-y-0.5 active:scale-[0.98] transition-all
                    flex items-center justify-center gap-2"
                    >
                      <Play size={16} fill="currentColor" /> Haan, Resume Karo
                    </button>
                    <button
                      onClick={async () => setResumeConfirmId(null)}
                      className="w-full py-3.5 rounded-2xl bg-[var(--kravy-bg)] border border-[var(--kravy-border)]
                    text-[var(--kravy-text-secondary)] font-black text-sm hover:bg-[var(--kravy-surface-hover)] transition-all"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
          {/* ════════════════════════════════════════════
              🎨 MENU LAYOUT STYLE SELECTION MODAL
          ════════════════════════════════════════════ */}
          {showLayoutModal && (
            <div className="fixed inset-0 z-[10020] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
              <div 
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl relative overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                      <LayoutGrid size={18} />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-slate-900 dark:text-white leading-tight">Menu Layout Style</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">Choose your preferred POS product display</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowLayoutModal(false)}
                    className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-all"
                  >
                    <X size={15} />
                  </button>
                </div>

                {/* 3 Interactive Cards with Skeleton Animations */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-5 pb-2">
                  
                  {/* Card 1: Horizontal Top Chips + Full Grid */}
                  <div
                    onClick={() => {
                      kravy.click();
                      setCategoryLayout('horizontal');
                      setShowLayoutModal(false);
                      toast.success("Switched to Top Chips & Grid Layout");
                    }}
                    className={`cursor-pointer rounded-2xl border-2 p-3 transition-all group flex flex-col justify-between hover:scale-[1.02] active:scale-95 ${
                      categoryLayout === 'horizontal'
                        ? "border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/30 shadow-lg shadow-indigo-500/10"
                        : "border-slate-200 dark:border-slate-800 hover:border-indigo-300 bg-slate-50/50 dark:bg-slate-800/20"
                    }`}
                  >
                    {/* Skeleton Preview 1 */}
                    <div className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 flex flex-col gap-1.5 overflow-hidden">
                      {/* Top Chips Skeleton */}
                      <div className="flex gap-1 overflow-hidden pb-1 border-b border-slate-100 dark:border-slate-800">
                        <div className="h-3 w-7 rounded-full bg-indigo-500 animate-pulse shrink-0" />
                        <div className="h-3 w-8 rounded-full bg-slate-200 dark:bg-slate-700 animate-pulse shrink-0" />
                        <div className="h-3 w-7 rounded-full bg-slate-200 dark:bg-slate-700 animate-pulse shrink-0" />
                        <div className="h-3 w-8 rounded-full bg-slate-200 dark:bg-slate-700 animate-pulse shrink-0" />
                      </div>
                      {/* Grid Items Skeleton */}
                      <div className="grid grid-cols-3 gap-1 flex-1">
                        {[1, 2, 3, 4, 5, 6].map(n => (
                          <div key={n} className="rounded-lg bg-slate-100 dark:bg-slate-800 p-1 flex flex-col justify-between">
                            <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                            <div className="h-1 w-2/3 bg-indigo-300 dark:bg-indigo-600 rounded animate-pulse" />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-slate-800 dark:text-slate-100">Top Chips</span>
                        {categoryLayout === 'horizontal' && (
                          <span className="text-[9px] font-black uppercase text-indigo-600 bg-indigo-100 dark:bg-indigo-950 px-1.5 py-0.5 rounded">Active</span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 font-medium mt-0.5">Horizontal scroll categories at top</p>
                    </div>
                  </div>

                  {/* Card 2: Vertical Category Sidebar Rail */}
                  <div
                    onClick={() => {
                      kravy.click();
                      setCategoryLayout('vertical');
                      setShowLayoutModal(false);
                      toast.success("Switched to Sidebar Rail Layout");
                    }}
                    className={`cursor-pointer rounded-2xl border-2 p-3 transition-all group flex flex-col justify-between hover:scale-[1.02] active:scale-95 ${
                      categoryLayout === 'vertical'
                        ? "border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/30 shadow-lg shadow-indigo-500/10"
                        : "border-slate-200 dark:border-slate-800 hover:border-indigo-300 bg-slate-50/50 dark:bg-slate-800/20"
                    }`}
                  >
                    {/* Skeleton Preview 2 */}
                    <div className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1.5 flex gap-1.5 overflow-hidden">
                      {/* Left Rail Skeleton */}
                      <div className="w-7 rounded-lg bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700/60 p-1 flex flex-col gap-1 shrink-0">
                        <div className="h-3 w-full rounded bg-indigo-500 animate-pulse" />
                        <div className="h-3 w-full rounded bg-slate-200 dark:bg-slate-700 animate-pulse" />
                        <div className="h-3 w-full rounded bg-slate-200 dark:bg-slate-700 animate-pulse" />
                        <div className="h-3 w-full rounded bg-slate-200 dark:bg-slate-700 animate-pulse" />
                      </div>
                      {/* Right Grid Skeleton */}
                      <div className="grid grid-cols-2 gap-1 flex-1">
                        {[1, 2, 3, 4].map(n => (
                          <div key={n} className="rounded-lg bg-slate-100 dark:bg-slate-800 p-1 flex flex-col justify-between">
                            <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                            <div className="h-1 w-2/3 bg-indigo-300 dark:bg-indigo-600 rounded animate-pulse" />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-slate-800 dark:text-slate-100">Sidebar Rail</span>
                        {categoryLayout === 'vertical' && (
                          <span className="text-[9px] font-black uppercase text-indigo-600 bg-indigo-100 dark:bg-indigo-950 px-1.5 py-0.5 rounded">Active</span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 font-medium mt-0.5">Fixed category rail on the left</p>
                    </div>
                  </div>

                  {/* Card 3: Full Grid (All Items Focus) */}
                  <div
                    onClick={() => {
                      kravy.click();
                      setCategoryLayout('full');
                      setShowLayoutModal(false);
                      toast.success("Switched to Full Grid Layout");
                    }}
                    className={`cursor-pointer rounded-2xl border-2 p-3 transition-all group flex flex-col justify-between hover:scale-[1.02] active:scale-95 ${
                      categoryLayout === 'full'
                        ? "border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/30 shadow-lg shadow-indigo-500/10"
                        : "border-slate-200 dark:border-slate-800 hover:border-indigo-300 bg-slate-50/50 dark:bg-slate-800/20"
                    }`}
                  >
                    {/* Skeleton Preview 3 */}
                    <div className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 flex flex-col gap-1.5 overflow-hidden">
                      {/* Section Title Skeleton */}
                      <div className="h-2 w-12 rounded bg-indigo-500/40 animate-pulse" />
                      {/* Full Dense Grid Skeleton */}
                      <div className="grid grid-cols-3 gap-1 flex-1">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => (
                          <div key={n} className="rounded-md bg-slate-100 dark:bg-slate-800 p-1 flex flex-col justify-between">
                            <div className="h-1 w-full bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                            <div className="h-0.5 w-1/2 bg-indigo-300 dark:bg-indigo-600 rounded animate-pulse" />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-slate-800 dark:text-slate-100">Full Grid</span>
                        {categoryLayout === 'full' && (
                          <span className="text-[9px] font-black uppercase text-indigo-600 bg-indigo-100 dark:bg-indigo-950 px-1.5 py-0.5 rounded">Active</span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 font-medium mt-0.5">Maximum menu display area</p>
                    </div>
                  </div>

                </div>
              </div>
            </div>
          )}


          <BillPreview currencySymbol={sym}
            showPreview={showPreview}
            setShowPreview={setShowPreview}
            previewZoom={previewZoom}
            setPreviewZoom={setPreviewZoom}
            business={business}
            billNumber={billNumber}
            billDate={billDate}
            tokenNumber={(() => {
              const tn = tokenNumber;
              if (tn == null || String(tn) === "" || tn === 0) return "---";
              if (typeof tn === 'object' && (tn as any).$numberLong) return (tn as any).$numberLong.toString().padStart(3, '0');
              return tn.toString().padStart(3, '0');
            })()}
            selectedTable={selectedTable}
            customerName={customerName}
            customerPhone={customerPhone}
            customerAddress={customerAddress}
            orderNotes={orderNotes}
            placeOfSupply={placeOfSupply}
            items={items}
            subtotal={subtotal}
            discountAmt={discountAmt}
            appliedOffer={appliedOffer}
            taxActive={taxActive}
            perProductEnabled={perProductEnabled}
            totalTaxable={totalTaxable}
            totalGst={totalGst}
            taxBreakup={taxBreakup}
            deliveryCharge={deliveryCharge}
            deliveryGst={deliveryGst}
            packagingCharge={packagingCharge}
            packagingGst={packagingGst}
            serviceCharge={serviceCharge}
            customCharges={appliedCustomCharges}
            prevWalletBalance={null}
            selectedParty={selectedParty}
            finalTotal={finalTotal}
            paymentMode={paymentMode}
            paymentStatus={paymentStatus}
            qrUrl={qrUrl}
            numberToWords={numberToWords}
            kravy={kravy}
            kotNumbers={kotNumbers}
            printKOT={printKOT}
            printReceipt={(enableKOT, customBill) => {
              printReceipt(enableKOT, customBill, () => {
                resetForm();
                setShowPreview(false);

                const returnTo = searchParams.get("returnTo");
                if (returnTo) {
                  const tableId = searchParams.get("tableId");
                  const orderId = searchParams.get("orderId") || syncedOrderId || customBill?.id;
                  const query = new URLSearchParams();
                  if (tableId) query.set("tableId", tableId);
                  if (orderId) query.set("orderId", orderId);
                  query.set("refresh", Date.now().toString());
                  router.replace(`${returnTo.split('?')[0]}?${query.toString()}`);
                }
              });
            }}
            saveBill={saveBill}
            resetForm={resetForm}
            isSaving={isSaving}
            lastSavedBillId={lastSavedBillId}
            userRole={userRole || ""}
            userPermissions={userPermissions}
            resumeBillId={resumeBillId}
            router={router}
          />

          {/* 📝 ORDER NOTES MODAL */}
          {showNotesModal && (
            <div className="fixed inset-0 z-[10020] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={async () => setShowNotesModal(false)} />
              <div className="relative w-full max-w-sm bg-[var(--kravy-surface)] rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="p-5 border-b border-[var(--kravy-border)] flex items-center justify-between bg-blue-500/5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-600">
                      <StickyNote size={20} />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-[var(--kravy-text-primary)]">Order Remarks</h3>
                      <p className="text-[9px] font-bold text-[var(--kravy-text-muted)] uppercase tracking-wider">Kitchen Instructions</p>
                    </div>
                  </div>
                  <button onClick={async () => setShowNotesModal(false)} className="text-[var(--kravy-text-muted)] hover:text-rose-500 transition-colors">
                    <X size={20} />
                  </button>
                </div>
                <div className="p-5 space-y-4">
                  <textarea
                    autoFocus
                    placeholder="E.g. Extra spicy, No onions, Fast delivery, Handle with care..."
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    className="w-full min-h-[120px] bg-[var(--kravy-bg-2)] border border-[var(--kravy-border)] rounded-2xl p-4
                  text-sm font-bold text-[var(--kravy-text-primary)] outline-none focus:ring-2 focus:ring-blue-500/20
                  focus:border-blue-500 transition-all placeholder:text-[var(--kravy-text-muted)] resize-none"
                  />
                  <button
                    onClick={async () => { kravy.toggle(); setShowNotesModal(false); }}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-black text-xs uppercase tracking-widest
                  shadow-lg shadow-blue-600/20 hover:scale-[1.02] active:scale-95 transition-all"
                  >
                    Save Remark
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════
          VARIANT SELECTION MODAL
      ════════════════════════════════════════════ */}
          {variantModalItem && (
            <div className="fixed inset-0 z-[10020] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setVariantModalItem(null)} />
              <div className="relative bg-white dark:bg-[#121212] w-full max-w-[420px] rounded-[32px] shadow-[0_24px_64px_-12px_rgba(0,0,0,0.5)] border border-white/20 dark:border-white/10 overflow-hidden scale-100 animate-in zoom-in-95 fade-in duration-200">
                <div className="p-7">
                  <div className="flex items-start justify-between mb-6">
                    <div className="pr-4">
                      <h3 className="text-[26px] font-[900] text-slate-900 dark:text-white tracking-tight leading-none mb-2">Customize</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-black uppercase tracking-widest leading-snug">
                        {variantModalItem.name}
                      </p>
                    </div>
                    <button
                      onClick={() => setVariantModalItem(null)}
                      className="w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-[14px] bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-all shadow-sm"
                    >
                      <X size={18} strokeWidth={2.5} />
                    </button>
                  </div>

                  <div className="max-h-[50vh] overflow-y-auto space-y-5 pr-1 custom-scrollbar pb-2">
                    {(variantModalItem.variants || []).map((vg: any, vgIndex: number) => {
                      const vgId = vg.id || vg.groupName || `group_${vgIndex}`;
                      const vgType = vg.type === 'checkbox' ? 'checkbox' : 'radio'; // default to radio if missing
                      return (
                        <div key={vgId} className="bg-slate-50 dark:bg-slate-800/50 rounded-[24px] p-5 border border-slate-100 dark:border-slate-700/50">
                          <div className="flex justify-between items-center mb-4">
                            <h4 className="text-[12px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-[0.15em]">{vg.groupName || vg.name || "Group"}</h4>
                            {vg.required && <span className="text-[9px] font-black uppercase tracking-widest text-rose-500 bg-rose-100 dark:bg-rose-500/20 px-2.5 py-1 rounded-full">Required</span>}
                          </div>

                          <div className="space-y-4">
                            {vg.options?.map((opt: any, optIndex: number) => {
                              const optId = opt.id || opt.name || `opt_${optIndex}`;
                              const isSelected = selectedVariants[vgId]?.some(s => (s.id || s.name) === optId);
                              const isRadio = vgType === 'radio';
                              const optPrice = Number(opt.price || 0);

                              return (
                                <label key={optId} className="flex items-center gap-4 cursor-pointer group select-none">
                                  <div className={`flex items-center justify-center transition-all ${isRadio ? 'w-6 h-6 rounded-full border-[2.5px]' : 'w-[22px] h-[22px] rounded-lg border-[2.5px]'
                                    } ${isSelected
                                      ? 'bg-white dark:bg-indigo-600 border-indigo-600 shadow-[0_0_0_4px_rgba(79,70,229,0.15)]'
                                      : 'bg-transparent border-slate-300 dark:border-slate-600 group-hover:border-indigo-400'
                                    }`}>
                                    {isSelected && (
                                      isRadio ? (
                                        <div className="w-2.5 h-2.5 bg-indigo-600 dark:bg-white rounded-full" />
                                      ) : (
                                        <Check size={14} className="text-indigo-600 dark:text-white" strokeWidth={4} />
                                      )
                                    )}
                                  </div>

                                  <input
                                    type={isRadio ? 'radio' : 'checkbox'}
                                    name={`variant_${vgId}`}
                                    className="hidden"
                                    checked={isSelected || false}
                                    onChange={() => {
                                      kravy.toggle();
                                      setSelectedVariants(prev => {
                                        const currentSel = prev[vgId] || [];
                                        if (isRadio) {
                                          return { ...prev, [vgId]: [{ ...opt, id: optId }] };
                                        } else {
                                          if (isSelected) {
                                            return { ...prev, [vgId]: currentSel.filter(s => (s.id || s.name) !== optId) };
                                          } else {
                                            return { ...prev, [vgId]: [...currentSel, { ...opt, id: optId }] };
                                          }
                                        }
                                      });
                                    }}
                                  />

                                  <div className="flex-1 flex justify-between items-center pt-0.5">
                                    <span className={`text-[15px] font-[700] transition-all capitalize tracking-tight ${isSelected ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'}`}>
                                      {opt.name}
                                    </span>
                                    {optPrice > 0 && (
                                      <span className={`text-[13px] font-black tracking-wide ${isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-500'}`}>
                                        {(variantModalItem as any).isVirtualGroup ? `${sym}${optPrice}` : `+${sym}${optPrice}`}
                                      </span>
                                    )}
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )
                    })}

                    {/* Addons List */}
                    {((variantModalItem as any).addons || []).map((ag: any, agIndex: number) => {
                      const vgId = `ag_${ag.id}`;
                      const minSelForUI = ag.minSelection || ag.minSelections || 0;
                      const isCompulsory = minSelForUI > 0 || ag.isCompulsory;
                      return (
                        <div key={vgId} className="bg-slate-50 dark:bg-slate-800/50 rounded-[24px] p-5 border border-slate-100 dark:border-slate-700/50">
                          <div className="flex justify-between items-center mb-4">
                            <h4 className="text-[12px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-[0.15em]">{ag.name || "Addons"}</h4>
                            {isCompulsory && <span className="text-[9px] font-black uppercase tracking-widest text-rose-500 bg-rose-100 dark:bg-rose-500/20 px-2.5 py-1 rounded-full">Required (Min {minSelForUI || 1})</span>}
                          </div>

                          <div className="space-y-4">
                            {ag.items?.map((opt: any, optIndex: number) => {
                              const optId = opt.id || opt.name || `opt_${optIndex}`;
                              const isSelected = selectedVariants[vgId]?.some(s => (s.id || s.name) === optId);
                              const optPrice = Number(opt.price || 0);

                              return (
                                <label key={optId} className="flex items-center gap-4 cursor-pointer group select-none">
                                  <div className={`flex items-center justify-center transition-all w-[22px] h-[22px] rounded-lg border-[2.5px] ${isSelected
                                    ? 'bg-white dark:bg-indigo-600 border-indigo-600 shadow-[0_0_0_4px_rgba(79,70,229,0.15)]'
                                    : 'bg-transparent border-slate-300 dark:border-slate-600 group-hover:border-indigo-400'
                                    }`}>
                                    {isSelected && (
                                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="text-indigo-600 dark:text-white"><polyline points="20 6 9 17 4 12"></polyline></svg>
                                    )}
                                  </div>

                                  <input
                                    type="checkbox"
                                    name={`addon_${vgId}`}
                                    className="hidden"
                                    checked={isSelected || false}
                                    onChange={() => {
                                      kravy.toggle();
                                      setSelectedVariants(prev => {
                                        const currentSel = prev[vgId] || [];
                                        if (isSelected) {
                                          return { ...prev, [vgId]: currentSel.filter(s => (s.id || s.name) !== optId) };
                                        } else {
                                          if (ag.maxSelections && currentSel.length >= ag.maxSelections) {
                                            toast.error(`Max ${ag.maxSelections} selections allowed`);
                                            return prev;
                                          }
                                          return { ...prev, [vgId]: [...currentSel, { ...opt, id: optId }] };
                                        }
                                      });
                                    }}
                                  />

                                  <div className="flex-1 flex justify-between items-center pt-0.5">
                                    <span className={`text-[15px] font-[700] transition-all capitalize tracking-tight ${isSelected ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'}`}>
                                      {opt.name}
                                    </span>
                                    {optPrice > 0 && (
                                      <span className={`text-[13px] font-black tracking-wide ${isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-500'}`}>
                                        +{formatCurrency(optPrice, sym)}
                                      </span>
                                    )}
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="mt-6">
                    <button
                      onClick={() => confirmVariantAddToCart()}
                      className="w-full h-[60px] bg-gradient-to-r from-[#4F46E5] to-[#6366F1] hover:from-[#4338CA] hover:to-[#4F46E5] text-white rounded-[20px] font-[900] text-[15px] uppercase tracking-widest shadow-[0_12px_24px_-8px_rgba(79,70,229,0.6)] hover:shadow-[0_16px_32px_-8px_rgba(79,70,229,0.7)] hover:-translate-y-0.5 active:scale-[0.98] active:translate-y-0 transition-all flex justify-between items-center px-8"
                    >
                      <span>Add to Order</span>
                      <span className="text-lg">{formatCurrency(
                        (() => {
                          let basePrice = variantModalItem.price || 0;
                          let varPrice = 0;
                          let addPrice = 0;
                          Object.entries(selectedVariants).forEach(([k, opts]) => {
                            opts.forEach((o: any) => {
                              if (k.startsWith('ag_')) addPrice += Number(o.price || 0);
                              else varPrice += Number(o.price || 0);
                            });
                          });
                          let finalBase = varPrice > 0 ? varPrice : basePrice;
                          if ((variantModalItem as any).isVirtualGroup && varPrice > 0) finalBase = varPrice;
                          return finalBase + addPrice;
                        })(),
                        sym
                      )}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════
          QUICK ADD ITEM MODAL
      ════════════════════════════════════════════ */}
          {quickAddCat && (
            <ItemModal
              item={{ categoryId: quickAddCat.id }}
              addonGroups={addonGroups}
              categories={categoriesList}
              onSave={async (data: any) => {
                setQuickAddCat(null);
                const tempId = `temp-${Date.now()}`;
                const optimisticItem = { ...data, id: tempId, category: { id: quickAddCat.id, name: quickAddCat.name } };
                setMenuItems(prev => [optimisticItem, ...prev]);
                kravy.success();
                toast.success(`"${data.name}" adding...`);

                try {
                  const res = await fetch("/api/items", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(data)
                  });
                  if (!res.ok) throw new Error();
                  const savedItem = await res.json();
                  setMenuItems(prev => prev.map(it => it.id === tempId ? { ...savedItem, category: { id: quickAddCat.id, name: quickAddCat.name } } : it));
                } catch {
                  toast.error("Failed to add item");
                  setMenuItems(prev => prev.filter(it => it.id !== tempId));
                }
              }}
              onClose={() => setQuickAddCat(null)}
            />
          )}
          {/* ════════════════════════════════════════════
          QUICK ADD CATEGORY MODAL
      ════════════════════════════════════════════ */}
          {showAddCategory && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-black/10" onClick={async () => setShowAddCategory(false)} />
              <div className="relative bg-[var(--kravy-surface)] w-full max-w-sm rounded-[2rem] shadow-2xl border border-[var(--kravy-border)] overflow-hidden scale-100 animate-in fade-in duration-200">
                <div className="p-6">
                  <div className="flex items-center gap-4 mb-5 pb-4 border-b border-[var(--kravy-border)]/50">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/10 flex items-center justify-center flex-shrink-0">
                      <Plus size={24} className="text-amber-500" strokeWidth={3} />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-[var(--kravy-text-primary)] leading-tight">New Category</h3>
                      <p className="text-[10px] text-[var(--kravy-text-muted)] font-black uppercase tracking-widest mt-0.5">
                        Add menu section
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleQuickAddCategory} className="space-y-4">
                    <div className="space-y-1">
                      <label className="text-[9px] font-black text-[var(--kravy-text-muted)] uppercase tracking-wider ml-1">Category Name</label>
                      <input
                        name="name"
                        autoFocus
                        autoComplete="off"
                        placeholder="e.g. Desserts"
                        required
                        className="w-full bg-[var(--kravy-bg)] border border-[var(--kravy-border)] text-[var(--kravy-text-primary)] p-3 rounded-xl text-sm outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all font-bold"
                      />
                    </div>

                    <div className="space-y-1 mt-3">
                      <label className="text-[9px] font-black text-[var(--kravy-text-muted)] uppercase tracking-wider ml-1">Assigned Zone</label>
                      <select
                        name="zone"
                        className="w-full bg-[var(--kravy-bg)] border border-[var(--kravy-border)] text-[var(--kravy-text-primary)] p-3 rounded-xl text-sm outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all font-bold appearance-none"
                      >
                        <option value="">-- Global (Available in all zones) --</option>
                        {availableZones?.map((z: string) => (
                          <option key={z} value={z}>{z}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex gap-2 pt-2">
                      <button
                        type="button"
                        onClick={async () => setShowAddCategory(false)}
                        className="flex-1 py-3 rounded-xl border border-[var(--kravy-border)] bg-[var(--kravy-bg)] text-[var(--kravy-text-secondary)] font-black text-xs hover:bg-[var(--kravy-surface-hover)] transition-all"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="flex-[2] py-3 rounded-xl bg-amber-500 text-white font-black text-xs shadow-lg shadow-amber-500/20 hover:shadow-amber-500/30 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                      >
                        Create
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════
          QUICK ADD ADDON MODAL
      ════════════════════════════════════════════ */}
          {quickAddAddonGroup && (
            <div className="fixed inset-0 z-[10020] flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                onClick={async () => setQuickAddAddonGroup(null)}
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
              >
                <div className="p-8">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/20">
                      <Plus size={20} strokeWidth={3} />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-slate-900 dark:text-white leading-tight">Quick Add Addon</h3>
                      <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">Adding to {quickAddAddonGroup.name}</p>
                    </div>
                  </div>

                  <form onSubmit={handleQuickAddAddon} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Addon Name</label>
                      <input
                        autoFocus
                        name="name"
                        placeholder="e.g. Extra Cheese"
                        className="w-full h-12 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-2xl px-4 text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-indigo-500 transition-all"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Price ({sym})</label>
                      <input
                        name="price"
                        type="number"
                        placeholder="0.00"
                        className="w-full h-12 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-2xl px-4 text-sm font-black text-slate-900 dark:text-white outline-none focus:border-indigo-500 transition-all font-mono"
                      />
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Map to Categories</label>
                      <div className="max-h-28 overflow-y-auto custom-scrollbar bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-2xl p-3 space-y-2">
                        {categoriesList.filter(c => c.name !== 'All').map(cat => (
                          <label key={cat.id} className="flex items-center gap-3 cursor-pointer p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors">
                            <input
                              type="checkbox"
                              name="categoryIds"
                              value={cat.id}
                              defaultChecked={(quickAddAddonGroup.categoryIds || []).includes(cat.id)}
                              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                            />
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{cat.name}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-4">
                      <button
                        type="button"
                        onClick={async () => setQuickAddAddonGroup(null)}
                        className="h-12 rounded-2xl bg-slate-50 dark:bg-slate-800 text-slate-400 dark:text-slate-500 font-black uppercase tracking-widest text-[0.7rem] hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
                      >
                        Abort
                      </button>
                      <button
                        type="submit"
                        className="h-12 rounded-2xl bg-indigo-600 text-white font-black uppercase tracking-[0.15em] text-[0.75rem] shadow-xl shadow-indigo-600/20 hover:scale-[1.02] active:scale-95 transition-all"
                      >
                        Register Node
                      </button>
                    </div>
                  </form>
                </div>
              </motion.div>
            </div>
          )}

          {isZoneManagerOpen && (
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-slate-200 dark:border-white/10"
              >
                <div className="p-5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
                  <h3 className="font-black text-slate-900 dark:text-white uppercase tracking-wider text-sm flex items-center gap-2">
                    <Settings size={16} className="text-indigo-500" />
                    Manage Zones
                  </h3>
                  <button
                    onClick={() => setIsZoneManagerOpen(false)}
                    className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-400 rounded-xl hover:text-slate-700 dark:hover:text-white transition-colors"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="p-5 space-y-4">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="New Zone Name..."
                      value={newZoneName}
                      onChange={e => setNewZoneName(e.target.value)}
                      className="flex-1 h-10 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl text-sm font-bold outline-none focus:border-indigo-500"
                    />
                    <button
                      disabled={isZoneLoading || !newZoneName.trim()}
                      onClick={async () => {
                        if (!newZoneName.trim()) return;
                        setIsZoneLoading(true);
                        try {
                          const res = await fetch("/api/profile/zones", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ action: "add", zoneName: newZoneName.trim() })
                          });
                          const data = await res.json();
                          if (data.success) {
                            toast.success("Zone added");
                            setNewZoneName("");
                            setBusiness(prev => prev ? { ...prev, zones: data.zones } : prev);
                          } else {
                            toast.error(data.error || "Failed to add zone");
                          }
                        } catch (err: any) {
                          toast.error(err.message);
                        }
                        setIsZoneLoading(false);
                      }}
                      className="h-10 px-4 bg-indigo-600 text-white font-black text-xs uppercase tracking-wider rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                    >
                      {isZoneLoading ? "..." : "Add"}
                    </button>
                  </div>

                  <div className="max-h-60 overflow-y-auto custom-scrollbar space-y-2 border border-slate-100 dark:border-white/5 rounded-xl p-2 bg-slate-50/50 dark:bg-slate-800/50">
                    {availableZones.length === 0 ? (
                      <div className="text-center text-xs font-bold text-slate-400 py-4 uppercase tracking-wider">No zones defined</div>
                    ) : (
                      availableZones.map(zone => (
                        <div key={zone} className="flex items-center justify-between p-2 bg-white dark:bg-slate-900 border border-slate-100 dark:border-white/10 rounded-lg group">
                          {editingZone?.old === zone ? (
                            <input
                              autoFocus
                              value={editingZone.new}
                              onChange={e => setEditingZone({ ...editingZone, new: e.target.value })}
                              className="flex-1 h-8 px-2 bg-slate-50 dark:bg-slate-800 border border-indigo-200 dark:border-indigo-500/30 rounded text-xs font-bold outline-none"
                            />
                          ) : (
                            <span className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider pl-1">{zone}</span>
                          )}

                          <div className="flex items-center gap-1">
                            {editingZone?.old === zone ? (
                              <>
                                <button
                                  disabled={isZoneLoading || !editingZone.new.trim()}
                                  onClick={async () => {
                                    if (!editingZone.new.trim() || editingZone.old === editingZone.new) {
                                      setEditingZone(null);
                                      return;
                                    }
                                    setIsZoneLoading(true);
                                    try {
                                      const res = await fetch("/api/profile/zones", {
                                        method: "PUT",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ action: "edit", oldZone: editingZone.old, newZone: editingZone.new.trim() })
                                      });
                                      const data = await res.json();
                                      if (data.success) {
                                        toast.success("Zone updated successfully!");
                                        window.location.reload();
                                      } else {
                                        toast.error(data.error || "Failed to update zone");
                                      }
                                    } catch (err: any) {
                                      toast.error(err.message);
                                    }
                                    setIsZoneLoading(false);
                                  }}
                                  className="p-1.5 bg-emerald-100 text-emerald-600 rounded hover:bg-emerald-200 transition-colors"
                                >
                                  <Save size={12} />
                                </button>
                                <button
                                  onClick={() => setEditingZone(null)}
                                  className="p-1.5 bg-slate-100 text-slate-600 rounded hover:bg-slate-200 transition-colors"
                                >
                                  <X size={12} />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  onClick={() => setEditingZone({ old: zone, new: zone })}
                                  className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors lg:opacity-0 lg:group-hover:opacity-100"
                                >
                                  <Pencil size={12} />
                                </button>
                                <button
                                  onClick={async () => {
                                    if (await confirm(`Are you sure you want to delete zone '${zone}'? This will remove it from all items.`)) {
                                      setIsZoneLoading(true);
                                      try {
                                        const res = await fetch("/api/profile/zones", {
                                          method: "DELETE",
                                          headers: { "Content-Type": "application/json" },
                                          body: JSON.stringify({ action: "delete", zoneName: zone })
                                        });
                                        const data = await res.json();
                                        if (data.success) {
                                          toast.success("Zone deleted successfully!");
                                          window.location.reload();
                                        } else {
                                          toast.error(data.error || "Failed to delete zone");
                                        }
                                      } catch (err: any) {
                                        toast.error(err.message);
                                      }
                                      setIsZoneLoading(false);
                                    }
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors lg:opacity-0 lg:group-hover:opacity-100"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </div>
      </div>

      {/* 🎟️ PROMO CODE POPUP MODAL */}
      <AnimatePresence>
        {isPromoModalOpen && (
          <div className="fixed inset-0 z-[10003] flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsPromoModalOpen(false)}
              className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
            />

            {/* Modal Card */}
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 15 }}
              transition={{ type: "spring", damping: 25, stiffness: 350 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-[28px] shadow-2xl overflow-hidden z-10 flex flex-col font-sans"
            >
              {/* Header with Switch to Discount */}
              <div className="p-5 pb-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center text-lg shadow-md shadow-indigo-500/25">
                    <Tag size={19} strokeWidth={2.4} />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                      Apply Promo Code
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                      Enter coupon or promotional voucher
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      kravy.click();
                      setIsPromoModalOpen(false);
                      setIsDiscountModalOpen(true);
                    }}
                    className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-bold hover:bg-amber-100 transition-all flex items-center gap-1 cursor-pointer"
                  >
                    <span>🏷️ Discount</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPromoModalOpen(false)}
                    className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Form Content */}
              <div className="p-5 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                    <span>Enter Coupon Code</span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">case-insensitive</span>
                  </label>
                  <div className="relative flex items-center rounded-2xl border-2 border-slate-200/90 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 focus-within:border-indigo-600 focus-within:bg-white dark:focus-within:bg-slate-900 transition-all p-1.5 gap-2">
                    <div className="pl-2.5 text-slate-400">
                      <Sparkles size={16} />
                    </div>
                    <input
                      placeholder="e.g. FLAT50, WELCOME..."
                      value={discountCode}
                      onChange={e => setDiscountCode(e.target.value.toUpperCase())}
                      disabled={!!appliedOffer}
                      className="bg-transparent text-slate-900 dark:text-white flex-1 outline-none text-xs font-black tracking-widest uppercase disabled:opacity-60 placeholder:text-slate-400 placeholder:font-medium placeholder:tracking-normal"
                    />
                    {appliedOffer ? (
                      <button
                        type="button"
                        onClick={removeCoupon}
                        className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-black uppercase tracking-wider shadow-sm transition-all active:scale-95 cursor-pointer shrink-0"
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleApplyCoupon}
                        disabled={!discountCode.trim()}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 disabled:opacity-40 text-white text-xs font-black uppercase tracking-wider shadow-sm shadow-indigo-600/25 transition-all active:scale-95 cursor-pointer shrink-0"
                      >
                        Apply
                      </button>
                    )}
                  </div>
                </div>

                {/* Applied Offer Banner Card */}
                {appliedOffer ? (
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/30 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-sm">
                        <Check size={18} strokeWidth={3} />
                      </div>
                      <div>
                        <div className="text-xs font-black text-emerald-900 dark:text-emerald-200">
                          Code <span className="font-mono text-emerald-600 dark:text-emerald-400 font-extrabold tracking-wider">{appliedOffer.code}</span> Applied!
                        </div>
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold mt-0.5">
                          Discount Savings: -{sym}{discountAmt.toFixed(2)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="text-xs font-bold text-rose-600 hover:text-rose-700 dark:text-rose-400 underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700/80 flex items-center gap-2.5 text-slate-500 text-xs">
                    <Info size={14} className="shrink-0 text-slate-400" />
                    <span>Promo code discount will automatically calculate and reflect on your bill.</span>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/60">
                <span className="text-[11px] font-semibold text-slate-400">
                  {appliedOffer ? "1 coupon applied" : "No coupon applied"}
                </span>
                <button
                  type="button"
                  onClick={() => setIsPromoModalOpen(false)}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-indigo-600/25 hover:opacity-95 transition-all active:scale-95 cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 🏷️ INSTANT DISCOUNT POPUP MODAL */}
      <AnimatePresence>
        {isDiscountModalOpen && (
          <div className="fixed inset-0 z-[10003] flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsDiscountModalOpen(false)}
              className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
            />

            {/* Modal Card */}
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 15 }}
              transition={{ type: "spring", damping: 25, stiffness: 350 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden z-10 flex flex-col font-sans"
            >
              {/* Header */}
              <div className="p-5 pb-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/40 flex items-center justify-center text-amber-600 dark:text-amber-400 text-lg shadow-sm">
                    🏷️
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                      Instant Discount
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                      Apply flat or percentage order discount
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      kravy.click();
                      setIsDiscountModalOpen(false);
                      setIsPromoModalOpen(true);
                    }}
                    className="px-2.5 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-100 transition-all flex items-center gap-1 cursor-pointer"
                  >
                    <span>🎟️ Promo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsDiscountModalOpen(false)}
                    className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Form Content */}
              <div className="p-5 space-y-4">
                <div className="space-y-1.5">
                  <label className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>Discount Value</span>
                    {discountAmt > 0 && !appliedOffer && (
                      <span className="text-[11px] font-black text-amber-600 dark:text-amber-400">
                        Total Off: {sym}{discountAmt.toFixed(2)}
                      </span>
                    )}
                  </label>
                  <div className="flex bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden focus-within:border-amber-500 transition-all">
                    <select
                      value={customDiscountType}
                      onChange={(e) => { kravy.click(); setCustomDiscountType(e.target.value as 'PERCENT' | 'FLAT'); }}
                      className="bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 px-3 text-xs font-bold outline-none cursor-pointer"
                    >
                      <option value="PERCENT">% Percent</option>
                      <option value="FLAT">{sym} Flat</option>
                    </select>
                    <input
                      type="number"
                      placeholder="0.00"
                      value={customDiscountValue}
                      onChange={e => setCustomDiscountValue(e.target.value)}
                      className="bg-transparent text-slate-900 dark:text-white px-3 py-2.5 w-full outline-none text-sm font-bold"
                    />
                    {customDiscountValue && (
                      <button
                        type="button"
                        onClick={() => setCustomDiscountValue("")}
                        className="px-3 text-slate-400 hover:text-rose-500 text-xs font-bold"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {/* Quick Presets for Easy Tap */}
                <div>
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider mb-2 block">
                    Quick Presets
                  </span>
                  <div className="flex gap-2">
                    {["5", "10", "15", "20"].map(percent => (
                      <button
                        key={percent}
                        type="button"
                        onClick={() => {
                          setCustomDiscountType('PERCENT');
                          setCustomDiscountValue(percent);
                        }}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-black transition-all ${
                          customDiscountType === 'PERCENT' && customDiscountValue === percent
                            ? 'bg-amber-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {percent}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60">
                <button
                  type="button"
                  onClick={() => setCustomDiscountValue("")}
                  className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                >
                  Clear Discount
                </button>
                <button
                  type="button"
                  onClick={() => setIsDiscountModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-600/25 transition-all active:scale-95"
                >
                  Apply & Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 🛍️ ITEM QUICK EDIT POPUP MODAL (Quantity, Unit, Discount, Notes) */}
      <AnimatePresence>
        {editingCartItem && (
          <div className="fixed inset-0 z-[10004] flex items-end sm:items-center justify-center p-0 sm:p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingCartItem(null)}
              className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
            />

            {/* Modal Card / Bottom Sheet on mobile */}
            <motion.div
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ type: "spring", damping: 28, stiffness: 350 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-[32px] sm:rounded-3xl shadow-2xl overflow-hidden z-10 flex flex-col font-sans max-h-[92vh]"
            >
              {/* Floating Close Button at top center/right */}
              <div className="flex justify-center pt-3 pb-1 sm:hidden">
                <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              </div>

              {/* Header Title with Item Name */}
              <div className="px-6 pt-4 pb-2 flex items-center justify-between">
                <h3 className="text-xl font-black text-slate-900 dark:text-white tracking-tight truncate pr-4">
                  {editingCartItem.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingCartItem(null)}
                  className="w-8 h-8 rounded-full bg-slate-900 dark:bg-slate-800 text-white flex items-center justify-center shadow-md active:scale-95 transition-transform"
                >
                  <X size={16} strokeWidth={2.5} />
                </button>
              </div>

              {/* Body Content: Discount & Notes */}
              <div className="p-6 space-y-4 overflow-y-auto">
                {/* Discount in % and Discount in Currency */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-1">
                    <label className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      Discount in %
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="0"
                      value={modalItemDiscountPercent}
                      onChange={(e) => {
                        const val = e.target.value;
                        setModalItemDiscountPercent(val);
                        const gross = (parseFloat(modalItemQty) || 1) * (parseFloat(modalItemRate) || 0);
                        if (val && parseFloat(val) > 0) {
                          setModalItemDiscountFlat(((gross * parseFloat(val)) / 100).toFixed(2));
                        } else {
                          setModalItemDiscountFlat("");
                        }
                      }}
                      className="w-full bg-transparent text-lg font-black text-slate-900 dark:text-white outline-none"
                    />
                  </div>

                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-1">
                    <label className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      Discount in {sym}
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="0.0"
                      value={modalItemDiscountFlat}
                      onChange={(e) => {
                        const val = e.target.value;
                        setModalItemDiscountFlat(val);
                        const gross = (parseFloat(modalItemQty) || 1) * (parseFloat(modalItemRate) || 0);
                        if (val && parseFloat(val) > 0 && gross > 0) {
                          setModalItemDiscountPercent(((parseFloat(val) / gross) * 100).toFixed(2));
                        } else {
                          setModalItemDiscountPercent("");
                        }
                      }}
                      className="w-full bg-transparent text-lg font-black text-slate-900 dark:text-white outline-none"
                    />
                  </div>
                </div>

                {/* Description / Special Notes input with Voice Mic */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-1.5 focus-within:border-indigo-500 transition-all">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      Description / Preparation Note
                    </label>
                    <div className="flex items-center gap-1.5">
                      {/* Language Toggle: Hindi vs English */}
                      <div className="flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 text-[10px] font-black border border-slate-300/60 dark:border-slate-700">
                        <button
                          type="button"
                          onClick={() => {
                            kravy.click();
                            setItemNotesLang('hi-IN');
                            if (isListeningItemNotes && itemNotesRecognitionRef.current) {
                              try { itemNotesRecognitionRef.current.stop(); } catch(e) {}
                              setIsListeningItemNotes(false);
                            }
                          }}
                          className={`px-1.5 py-0.5 rounded-md transition-all ${
                            itemNotesLang === 'hi-IN'
                              ? "bg-indigo-600 text-white shadow-xs"
                              : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                          }`}
                          title="Speak in Hindi/Hinglish -> Types Roman Hinglish for thermal printing"
                        >
                          हिन्दी (Hinglish)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            kravy.click();
                            setItemNotesLang('en-IN');
                            if (isListeningItemNotes && itemNotesRecognitionRef.current) {
                              try { itemNotesRecognitionRef.current.stop(); } catch(e) {}
                              setIsListeningItemNotes(false);
                            }
                          }}
                          className={`px-1.5 py-0.5 rounded-md transition-all ${
                            itemNotesLang === 'en-IN'
                              ? "bg-indigo-600 text-white shadow-xs"
                              : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                          }`}
                        >
                          ENG
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={toggleItemNotesMic}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs ${
                          isListeningItemNotes
                            ? "bg-rose-500 text-white animate-pulse shadow-rose-500/30"
                            : "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/50 hover:bg-indigo-100/60"
                        }`}
                        title={isListeningItemNotes ? "Listening... Tap to stop" : `Tap to speak note (${itemNotesLang === 'hi-IN' ? 'Hindi -> Hinglish' : 'English'})`}
                      >
                        {isListeningItemNotes ? (
                          <>
                            <MicOff size={13} className="animate-spin" />
                            <span className="text-[11px] font-extrabold uppercase tracking-wide">Listening...</span>
                          </>
                        ) : (
                          <>
                            <Mic size={13} />
                            <span className="text-[11px] font-bold">Voice Mic</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={modalItemNotes}
                    onChange={(e) => setModalItemNotes(e.target.value)}
                    placeholder="e.g. Extra spicy, no onions, delivery instruction... or tap mic to speak"
                    className="w-full bg-transparent text-sm font-medium text-slate-900 dark:text-white outline-none placeholder:text-slate-400 resize-none"
                  />
                </div>

                {/* Bottom Total Summary Pill */}
                {(() => {
                  const q = parseFloat(modalItemQty) || 1;
                  const r = parseFloat(modalItemRate) || 0;
                  const gross = q * r;
                  let d = 0;
                  if (modalItemDiscountPercent && parseFloat(modalItemDiscountPercent) > 0) {
                    d = (gross * parseFloat(modalItemDiscountPercent)) / 100;
                  } else if (modalItemDiscountFlat && parseFloat(modalItemDiscountFlat) > 0) {
                    d = parseFloat(modalItemDiscountFlat);
                  }
                  const finalTotal = Math.max(0, gross - d);

                  return (
                    <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/40 flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-black text-indigo-900 dark:text-indigo-200">
                        <span>Total Amount</span>
                        <span>•</span>
                        <span>{q} {editingCartItem.unit || 'Units'}</span>
                      </div>
                      <div className="text-base font-black text-indigo-600 dark:text-indigo-400">
                        {sym}{finalTotal.toFixed(2)}
                      </div>
                    </div>
                  );
                })()}

                {/* Save Button */}
                <button
                  type="button"
                  onClick={saveItemEditModal}
                  className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm uppercase tracking-wider shadow-xl shadow-indigo-600/30 active:scale-98 transition-all"
                >
                  Save
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ⚡ CHARGES POPUP MODAL */}
      <AnimatePresence>
        {isChargesModalOpen && (
          <div className="fixed inset-0 z-[10003] flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsChargesModalOpen(false)}
              className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
            />

            {/* Modal Card */}
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 15 }}
              transition={{ type: "spring", damping: 25, stiffness: 350 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden z-10 flex flex-col font-sans"
            >
              {/* Header */}
              <div className="p-5 pb-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shadow-sm">
                    <Zap size={20} className="fill-indigo-600/20 dark:fill-indigo-400/20" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                      Additional Charges
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                      Delivery, packaging & service fees
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsChargesModalOpen(false)}
                  className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Form Content */}
              <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
                {/* 1. Delivery Charge */}
                <div className="space-y-1.5">
                  <label className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <Truck size={14} className="text-indigo-600 dark:text-indigo-400" />
                      Delivery Charge
                    </span>
                    {manualDeliveryCharge > 0 && (
                      <span className="text-[11px] font-black text-indigo-600 dark:text-indigo-400">
                        {deliveryChargeType === 'PERCENT' ? `${manualDeliveryCharge}%` : `${sym}${manualDeliveryCharge}`}
                      </span>
                    )}
                  </label>
                  <div className="flex bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden focus-within:border-indigo-500 transition-all">
                    <select
                      value={deliveryChargeType}
                      onChange={(e) => { kravy.click(); setDeliveryChargeType(e.target.value as 'FLAT' | 'PERCENT'); }}
                      className="bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 px-3 text-xs font-bold outline-none cursor-pointer"
                    >
                      <option value="FLAT">{sym} Flat</option>
                      <option value="PERCENT">% Percent</option>
                    </select>
                    <input
                      type="number"
                      placeholder="0.00"
                      value={manualDeliveryCharge || ""}
                      onChange={e => setManualDeliveryCharge(Number(e.target.value))}
                      className="bg-transparent text-slate-900 dark:text-white px-3 py-2.5 w-full outline-none text-sm font-bold"
                    />
                    {manualDeliveryCharge > 0 && (
                      <button
                        type="button"
                        onClick={() => setManualDeliveryCharge(0)}
                        className="px-3 text-slate-400 hover:text-rose-500 text-xs font-bold"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {/* 2. Packaging Charge */}
                <div className="space-y-1.5">
                  <label className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <ShoppingBag size={14} className="text-indigo-600 dark:text-indigo-400" />
                      Packaging Charge
                    </span>
                    {manualPackagingCharge > 0 && (
                      <span className="text-[11px] font-black text-indigo-600 dark:text-indigo-400">
                        {packagingChargeType === 'PERCENT' ? `${manualPackagingCharge}%` : `${sym}${manualPackagingCharge}`}
                      </span>
                    )}
                  </label>
                  <div className="flex bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden focus-within:border-indigo-500 transition-all">
                    <select
                      value={packagingChargeType}
                      onChange={(e) => { kravy.click(); setPackagingChargeType(e.target.value as 'FLAT' | 'PERCENT'); }}
                      className="bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 px-3 text-xs font-bold outline-none cursor-pointer"
                    >
                      <option value="FLAT">{sym} Flat</option>
                      <option value="PERCENT">% Percent</option>
                    </select>
                    <input
                      type="number"
                      placeholder="0.00"
                      value={manualPackagingCharge || ""}
                      onChange={e => setManualPackagingCharge(Number(e.target.value))}
                      className="bg-transparent text-slate-900 dark:text-white px-3 py-2.5 w-full outline-none text-sm font-bold"
                    />
                    {manualPackagingCharge > 0 && (
                      <button
                        type="button"
                        onClick={() => setManualPackagingCharge(0)}
                        className="px-3 text-slate-400 hover:text-rose-500 text-xs font-bold"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {/* 3. Service Charge */}
                <div className="space-y-1.5">
                  <label className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <Star size={14} className="text-indigo-600 dark:text-indigo-400" />
                      Service Charge
                    </span>
                    {serviceCharge > 0 && (
                      <span className="text-[11px] font-black text-indigo-600 dark:text-indigo-400">
                        {serviceChargeType === 'PERCENT' ? `${serviceCharge}%` : `${sym}${serviceCharge}`}
                      </span>
                    )}
                  </label>
                  <div className="flex bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden focus-within:border-indigo-500 transition-all">
                    <select
                      value={serviceChargeType}
                      onChange={(e) => { kravy.click(); setServiceChargeType(e.target.value as 'FLAT' | 'PERCENT'); }}
                      className="bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 px-3 text-xs font-bold outline-none cursor-pointer"
                    >
                      <option value="FLAT">{sym} Flat</option>
                      <option value="PERCENT">% Percent</option>
                    </select>
                    <input
                      type="number"
                      placeholder="0.00"
                      value={serviceCharge || ""}
                      onChange={e => setServiceCharge(Number(e.target.value))}
                      className="bg-transparent text-slate-900 dark:text-white px-3 py-2.5 w-full outline-none text-sm font-bold"
                    />
                    {serviceCharge > 0 && (
                      <button
                        type="button"
                        onClick={() => setServiceCharge(0)}
                        className="px-3 text-slate-400 hover:text-rose-500 text-xs font-bold"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {/* ─── CUSTOM CHARGES SECTION ─── */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Custom Charges
                    </span>
                    {!isAddingNewCharge && (
                      <button
                        type="button"
                        onClick={() => {
                          kravy.click();
                          setIsAddingNewCharge(true);
                          setNewChargeName("");
                          setNewChargeValue("");
                          setNewChargeType("FLAT");
                        }}
                        className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={14} /> Create New Charge
                      </button>
                    )}
                  </div>

                  {/* Inline Create New Charge Form */}
                  {isAddingNewCharge && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-3 bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/50 rounded-2xl space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-indigo-900 dark:text-indigo-300">New Custom Charge</span>
                        <button
                          type="button"
                          onClick={() => setIsAddingNewCharge(false)}
                          className="text-slate-400 hover:text-slate-600 text-xs font-bold"
                        >
                          ✕
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder="Charge Name (e.g. Packaging, Convenience Fee)"
                        value={newChargeName}
                        onChange={e => setNewChargeName(e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-indigo-500 dark:text-white"
                      />
                      <div className="flex gap-2">
                        <div className="flex flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden focus-within:border-indigo-500">
                          <select
                            value={newChargeType}
                            onChange={e => setNewChargeType(e.target.value as 'FLAT' | 'PERCENT')}
                            className="bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 px-2.5 text-xs font-bold outline-none cursor-pointer"
                          >
                            <option value="FLAT">{sym} Flat</option>
                            <option value="PERCENT">% Percent</option>
                          </select>
                          <input
                            type="number"
                            placeholder="Value"
                            value={newChargeValue}
                            onChange={e => setNewChargeValue(e.target.value)}
                            className="bg-transparent text-slate-900 dark:text-white px-3 py-2 w-full outline-none text-xs font-bold"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={isSavingCustomCharge}
                          onClick={handleCreateCustomCharge}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                        >
                          {isSavingCustomCharge ? "Saving..." : "Save & Apply"}
                        </button>
                      </div>
                    </motion.div>
                  )}

                  {/* List of Custom Charges */}
                  {customChargesList.length === 0 && !isAddingNewCharge ? (
                    <div className="text-center py-3 px-2 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-400">
                      No custom charges created yet. Click <span className="font-bold text-indigo-600 dark:text-indigo-400">+ Create New Charge</span> to add one.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {customChargesList.map((charge) => {
                        const isSelected = !!selectedCustomCharges[charge.id]?.selected;
                        const isEditing = editingChargeId === charge.id;
                        const currentVal = selectedCustomCharges[charge.id]?.value ?? charge.value;
                        const currentType = selectedCustomCharges[charge.id]?.type ?? charge.type;

                        if (isEditing) {
                          return (
                            <div key={charge.id} className="p-3 bg-slate-100 dark:bg-slate-800 rounded-xl space-y-2 border border-slate-200 dark:border-slate-700">
                              <input
                                type="text"
                                value={editChargeName}
                                onChange={e => setEditChargeName(e.target.value)}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold dark:text-white"
                              />
                              <div className="flex gap-2">
                                <div className="flex flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                                  <select
                                    value={editChargeType}
                                    onChange={e => setEditChargeType(e.target.value as 'FLAT' | 'PERCENT')}
                                    className="bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 text-xs font-bold px-2 dark:text-white"
                                  >
                                    <option value="FLAT">{sym} Flat</option>
                                    <option value="PERCENT">%</option>
                                  </select>
                                  <input
                                    type="number"
                                    value={editChargeValue}
                                    onChange={e => setEditChargeValue(e.target.value)}
                                    className="px-2 py-1.5 text-xs font-bold w-full bg-transparent dark:text-white outline-none"
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateCustomCharge(charge.id)}
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingChargeId(null)}
                                  className="px-2 py-1.5 text-slate-500 text-xs font-bold"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={charge.id}
                            className={`p-2.5 rounded-xl border transition-all ${
                              isSelected
                                ? "bg-indigo-50/60 dark:bg-indigo-950/30 border-indigo-300 dark:border-indigo-800"
                                : "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60"
                            } ${!charge.isActive ? "opacity-50" : ""}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <label className="flex items-center gap-2 cursor-pointer select-none flex-1 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  disabled={!charge.isActive}
                                  onChange={() => toggleSelectCustomCharge(charge)}
                                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 cursor-pointer"
                                />
                                <div className="truncate">
                                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block truncate">
                                    {charge.name}
                                  </span>
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                    {charge.type === 'PERCENT' ? `${charge.value}% of subtotal` : `${sym}${charge.value} flat`}
                                    {!charge.isActive && " (Inactive)"}
                                  </span>
                                </div>
                              </label>

                              {isSelected && charge.isActive && (
                                <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 rounded-lg p-0.5 shadow-2xs">
                                  <select
                                    value={currentType}
                                    onChange={(e) => updateSelectedChargeType(charge.id, e.target.value as 'FLAT' | 'PERCENT')}
                                    className="bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 text-[11px] font-bold px-1.5 py-1 rounded-l-md outline-none cursor-pointer dark:text-white"
                                  >
                                    <option value="FLAT">{sym}</option>
                                    <option value="PERCENT">%</option>
                                  </select>
                                  <input
                                    type="number"
                                    value={currentVal || ""}
                                    onChange={e => updateSelectedChargeValue(charge.id, Number(e.target.value))}
                                    className="w-14 text-xs font-black text-indigo-600 dark:text-indigo-400 bg-transparent outline-none text-right px-1"
                                    placeholder="0"
                                  />
                                </div>
                              )}

                              <div className="flex items-center gap-1 text-slate-400">
                                <button
                                  type="button"
                                  title="Edit Charge"
                                  onClick={() => {
                                    setEditingChargeId(charge.id);
                                    setEditChargeName(charge.name);
                                    setEditChargeType(charge.type);
                                    setEditChargeValue(String(charge.value));
                                  }}
                                  className="p-1 hover:text-indigo-600 transition-colors"
                                >
                                  <Pencil size={12} />
                                </button>
                                <button
                                  type="button"
                                  title={charge.isActive ? "Deactivate" : "Activate"}
                                  onClick={() => handleToggleChargeActive(charge)}
                                  className={`p-1 text-[10px] font-bold transition-colors ${
                                    charge.isActive ? "text-emerald-600 hover:text-emerald-700" : "text-amber-500 hover:text-amber-600"
                                  }`}
                                >
                                  {charge.isActive ? "ON" : "OFF"}
                                </button>
                                <button
                                  type="button"
                                  title="Delete Charge"
                                  onClick={() => handleDeleteCustomCharge(charge.id)}
                                  className="p-1 hover:text-rose-500 transition-colors"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60">
                <button
                  type="button"
                  onClick={() => {
                    setManualDeliveryCharge(0);
                    setManualPackagingCharge(0);
                    setServiceCharge(0);
                    setSelectedCustomCharges({});
                  }}
                  className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setIsChargesModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-indigo-600/25 transition-all active:scale-95"
                >
                  Apply & Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 🔀 MODERN POS SPLIT BREAKDOWN POPUP MODAL */}
      <AnimatePresence>
        {isSplitModalOpen && (
          <div className="fixed inset-0 z-[10002] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            {/* Backdrop Blur */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSplitModalOpen(false)}
              className="fixed inset-0 bg-slate-950/75 backdrop-blur-md"
            />

            {/* Modal Box */}
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 15 }}
              transition={{ type: "spring", damping: 25, stiffness: 350 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-10 font-sans"
            >
              {/* Header */}
              <div className="px-5 py-4 bg-gradient-to-r from-indigo-50/80 via-white to-purple-50/50 dark:from-slate-800/80 dark:to-slate-900 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                    <Split size={16} strokeWidth={2.5} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white leading-tight">
                      Split Breakdown
                    </h3>
                    <p className="text-[10px] font-bold text-slate-500 mt-0.5">
                      Distribute total payable across payment methods
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/40 text-[11px] font-black">
                    Total: {formatCurrency(finalTotal, sym)}
                  </div>
                  <button
                    onClick={() => setIsSplitModalOpen(false)}
                    className="w-7 h-7 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center justify-center transition-colors"
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>

              {/* Body: Inputs Grid */}
              <div className="p-4 sm:p-5 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  {/* Cash */}
                  <div className="bg-slate-50/90 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/10 transition-all">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1">
                        <span>💵</span> Cash
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const rem = Math.max(0, finalTotal - ((Number(splitUpi) || 0) + (Number(splitCard) || 0) + (Number(splitWallet) || 0)));
                          setSplitCash(rem > 0 ? Number(rem.toFixed(2)) : "");
                        }}
                        className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md uppercase tracking-wider active:scale-95 transition-all"
                      >
                        Auto Fill
                      </button>
                    </div>
                    <div className="flex items-center">
                      <span className="text-xs font-bold text-slate-400 mr-1">{sym}</span>
                      <input
                        type="number"
                        step="any"
                        value={splitCash}
                        onChange={(e) => setSplitCash(e.target.value === "" ? "" : Number(e.target.value))}
                        placeholder="0.00"
                        className="w-full bg-transparent text-sm font-black text-slate-900 dark:text-white outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600"
                      />
                    </div>
                  </div>

                  {/* UPI */}
                  <div className="bg-slate-50/90 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/10 transition-all">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1">
                        <span>📱</span> UPI
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const rem = Math.max(0, finalTotal - ((Number(splitCash) || 0) + (Number(splitCard) || 0) + (Number(splitWallet) || 0)));
                          setSplitUpi(rem > 0 ? Number(rem.toFixed(2)) : "");
                        }}
                        className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md uppercase tracking-wider active:scale-95 transition-all"
                      >
                        Auto Fill
                      </button>
                    </div>
                    <div className="flex items-center">
                      <span className="text-xs font-bold text-slate-400 mr-1">{sym}</span>
                      <input
                        type="number"
                        step="any"
                        value={splitUpi}
                        onChange={(e) => setSplitUpi(e.target.value === "" ? "" : Number(e.target.value))}
                        placeholder="0.00"
                        className="w-full bg-transparent text-sm font-black text-slate-900 dark:text-white outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600"
                      />
                    </div>
                  </div>

                  {/* Card */}
                  <div className="bg-slate-50/90 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/10 transition-all">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1">
                        <span>💳</span> Card
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const rem = Math.max(0, finalTotal - ((Number(splitCash) || 0) + (Number(splitUpi) || 0) + (Number(splitWallet) || 0)));
                          setSplitCard(rem > 0 ? Number(rem.toFixed(2)) : "");
                        }}
                        className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md uppercase tracking-wider active:scale-95 transition-all"
                      >
                        Auto Fill
                      </button>
                    </div>
                    <div className="flex items-center">
                      <span className="text-xs font-bold text-slate-400 mr-1">{sym}</span>
                      <input
                        type="number"
                        step="any"
                        value={splitCard}
                        onChange={(e) => setSplitCard(e.target.value === "" ? "" : Number(e.target.value))}
                        placeholder="0.00"
                        className="w-full bg-transparent text-sm font-black text-slate-900 dark:text-white outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600"
                      />
                    </div>
                  </div>

                  {/* Wallet */}
                  <div className="bg-slate-50/90 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/10 transition-all">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1">
                        <span>👛</span> Wallet
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const rem = Math.max(0, finalTotal - ((Number(splitCash) || 0) + (Number(splitUpi) || 0) + (Number(splitCard) || 0)));
                          setSplitWallet(rem > 0 ? Number(rem.toFixed(2)) : "");
                        }}
                        className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md uppercase tracking-wider active:scale-95 transition-all"
                      >
                        Auto Fill
                      </button>
                    </div>
                    <div className="flex items-center">
                      <span className="text-xs font-bold text-slate-400 mr-1">{sym}</span>
                      <input
                        type="number"
                        step="any"
                        value={splitWallet}
                        onChange={(e) => setSplitWallet(e.target.value === "" ? "" : Number(e.target.value))}
                        placeholder="0.00"
                        className="w-full bg-transparent text-sm font-black text-slate-900 dark:text-white outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600"
                      />
                    </div>
                  </div>
                </div>

                {/* Summary status footer inside popup */}
                {(() => {
                  const splitSum = (Number(splitCash) || 0) + (Number(splitUpi) || 0) + (Number(splitCard) || 0) + (Number(splitWallet) || 0);
                  const diff = Number((finalTotal - splitSum).toFixed(2));
                  const isBalanced = Math.abs(diff) < 0.01;

                  return (
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                          Total Entered
                        </span>
                        <span className="text-base font-black text-slate-900 dark:text-white">
                          {formatCurrency(splitSum, sym)}
                        </span>
                      </div>

                      <div className="text-right">
                        {isBalanced ? (
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-black">
                            <span>✓</span> Balanced
                          </div>
                        ) : diff > 0 ? (
                          <div>
                            <span className="text-[9px] font-black uppercase text-amber-500 tracking-wider block">Remaining</span>
                            <span className="text-sm font-black text-amber-600 dark:text-amber-400">
                              {formatCurrency(diff, sym)}
                            </span>
                          </div>
                        ) : (
                          <div>
                            <span className="text-[9px] font-black uppercase text-rose-500 tracking-wider block">Exceeded</span>
                            <span className="text-sm font-black text-rose-600 dark:text-rose-400">
                              +{formatCurrency(Math.abs(diff), sym)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* CTA Buttons */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSplitCash("");
                      setSplitUpi("");
                      setSplitCard("");
                      setSplitWallet("");
                    }}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    Clear All
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      kravy.click();
                      setIsSplitModalOpen(false);
                    }}
                    className="flex-[2] py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-indigo-600/25 active:scale-95 transition-all"
                  >
                    Confirm Split
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 💳 DEDICATED PARTIAL PAYMENT / AMOUNT PAID POPUP MODAL */}
      <AnimatePresence>
        {isAmountPaidModalOpen && (
          <div className="fixed inset-0 z-[10025] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            {/* Backdrop Blur */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAmountPaidModalOpen(false)}
              className="fixed inset-0 bg-slate-950/75 backdrop-blur-md"
            />

            {/* Modal Box */}
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 16 }}
              transition={{ type: "spring", damping: 25, stiffness: 350 }}
              className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-[28px] shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
            >
              {/* Header */}
              <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-indigo-500/10 via-purple-500/5 to-transparent">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/20 shrink-0">
                    <CreditCard size={18} />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white leading-tight">
                      Partial / Custom Payment
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
                      Payable: <span className="text-slate-900 dark:text-white font-bold">{formatCurrency(finalTotal, sym)}</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsAmountPaidModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Body */}
              <div className="p-4 sm:p-5 space-y-4">
                {/* Input Field */}
                <div>
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider block mb-1.5">
                    Amount Received ({sym})
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 text-lg font-black text-slate-400 select-none">{sym}</span>
                    <input
                      type="number"
                      autoFocus
                      value={amountPaid}
                      onChange={(e) => setAmountPaid(e.target.value === "" ? "" : Number(e.target.value))}
                      placeholder={`Full amount: ${finalTotal.toFixed(2)}`}
                      className="w-full pl-8 pr-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border-2 border-indigo-500/30 focus:border-indigo-600 outline-none font-black text-xl text-slate-900 dark:text-white transition-all tabular-nums"
                    />
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setAmountPaid("")}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all ${
                      amountPaid === ""
                        ? "bg-indigo-600 border-indigo-600 text-white shadow-xs"
                        : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    Full (100%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAmountPaid(Math.round(finalTotal / 2))}
                    className="py-2 px-2 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-750 transition-colors"
                  >
                    Half (50%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAmountPaid(0)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all ${
                      amountPaid === 0
                        ? "bg-rose-600 border-rose-600 text-white shadow-xs"
                        : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    Zero (Full Due)
                  </button>
                </div>

                {/* Summary Card */}
                {(() => {
                  const effectivePaid = amountPaid === "" ? finalTotal : Number(amountPaid);
                  const due = Math.max(0, finalTotal - effectivePaid);
                  const change = effectivePaid > finalTotal ? effectivePaid - finalTotal : 0;

                  return (
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-slate-500">Total Bill:</span>
                        <span className="text-slate-900 dark:text-white tabular-nums">{formatCurrency(finalTotal, sym)}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-slate-500">Paid Now:</span>
                        <span className="text-emerald-600 dark:text-emerald-400 tabular-nums">{formatCurrency(effectivePaid, sym)}</span>
                      </div>
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
                        {due > 0 ? (
                          <>
                            <span className="text-xs font-black uppercase tracking-wider text-rose-500">Balance Due:</span>
                            <span className="text-base font-black text-rose-600 dark:text-rose-400 tabular-nums">
                              {formatCurrency(due, sym)}
                            </span>
                          </>
                        ) : change > 0 ? (
                          <>
                            <span className="text-xs font-black uppercase tracking-wider text-blue-500">Change Return:</span>
                            <span className="text-base font-black text-blue-600 dark:text-blue-400 tabular-nums">
                              {formatCurrency(change, sym)}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="text-xs font-black uppercase tracking-wider text-emerald-500">Payment Complete:</span>
                            <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                              ✓ No Balance
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* CTA Buttons */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAmountPaid("");
                      setIsAmountPaidModalOpen(false);
                    }}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    Reset Full
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      kravy.click();
                      setIsAmountPaidModalOpen(false);
                    }}
                    className="flex-[2] py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-indigo-600/25 active:scale-95 transition-all"
                  >
                    Done
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 🛑 ATTRACTIVE POS-GRADE INSUFFICIENT STOCK SHORTAGE POPUP */}
      <AnimatePresence>
        {stockModalData.isOpen && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
            {/* Backdrop blur */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setStockModalData((p) => ({ ...p, isOpen: false }))}
              className="fixed inset-0 bg-slate-950/75 backdrop-blur-md"
            />

            {/* Modal Card */}
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 12 }}
              transition={{ type: "spring", damping: 25, stiffness: 350 }}
              className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-10 my-auto"
            >
              {/* Glowing accent bar on top */}
              <div
                className={`h-2 w-full ${
                  stockModalData.code === "INSUFFICIENT_STOCK_BLOCK"
                    ? "bg-gradient-to-r from-rose-500 via-red-500 to-rose-600 shadow-[0_0_15px_rgba(244,63,94,0.5)]"
                    : "bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.5)]"
                }`}
              />

              <div className="p-6 sm:p-7">
                {/* Header row: Icon + Title + Close button */}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                        stockModalData.code === "INSUFFICIENT_STOCK_BLOCK"
                          ? "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50"
                          : "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/50"
                      }`}
                    >
                      {stockModalData.code === "INSUFFICIENT_STOCK_BLOCK" ? (
                        <AlertOctagon className="w-7 h-7 animate-pulse" strokeWidth={2.2} />
                      ) : (
                        <AlertTriangle className="w-7 h-7 animate-pulse" strokeWidth={2.2} />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                            stockModalData.code === "INSUFFICIENT_STOCK_BLOCK"
                              ? "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800"
                              : "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800"
                          }`}
                        >
                          {stockModalData.code === "INSUFFICIENT_STOCK_BLOCK" ? "Sale Blocked" : "Stock Alert"}
                        </span>
                        <span className="text-xs text-slate-400 font-medium">• Inventory Hub</span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                        {stockModalData.code === "INSUFFICIENT_STOCK_BLOCK"
                          ? "Insufficient Stock Detected"
                          : "Stock Warning Notice"}
                      </h3>
                    </div>
                  </div>

                  <button
                    onClick={() => setStockModalData((p) => ({ ...p, isOpen: false }))}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Subtitle / Explanation */}
                <p className="mt-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {stockModalData.code === "INSUFFICIENT_STOCK_BLOCK"
                    ? "Cannot complete this sale because item or ingredient stock is depleted in Inventory."
                    : "Some items in this cart exceed current inventory on hand. Negative stock will be recorded if continued."}
                </p>

                {/* Itemized Stock Shortage List */}
                <div className="mt-4">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2 px-1">
                    <span>Affected Items & Stock</span>
                    <span>Deficit Status</span>
                  </div>

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {stockModalData.items && stockModalData.items.length > 0 ? (
                      stockModalData.items.map((item, idx) => {
                        const shortage = Math.max(0, (item.requestedQty || 0) - (item.availableStock || 0));
                        return (
                          <div
                            key={item.id || idx}
                            className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 transition-all hover:border-rose-300 dark:hover:border-rose-900/60"
                          >
                            <div className="min-w-0 pr-3">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                  {item.name}
                                </p>
                                {item.type === "material" && (
                                  <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 shrink-0">
                                    Raw Material
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 dark:text-slate-400">
                                <span>Cart: <strong className="text-slate-700 dark:text-slate-200">{item.requestedQty} {item.unit || "pcs"}</strong></span>
                                <span>•</span>
                                <span>In Stock: <strong className={item.availableStock <= 0 ? "text-rose-600 dark:text-rose-400" : "text-amber-600 dark:text-amber-400"}>{item.availableStock} {item.unit || "pcs"}</strong></span>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <span className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-black bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50">
                                Short by {shortage > 0 ? shortage : item.requestedQty}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-3.5 rounded-2xl bg-rose-50/50 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/40 text-xs text-rose-700 dark:text-rose-300">
                        {stockModalData.message || "Insufficient stock for selected items."}
                      </div>
                    )}
                  </div>
                </div>

                {/* Manager override alert note if allowed */}
                {stockModalData.code === "INSUFFICIENT_STOCK_BLOCK" && stockModalData.allowManagerOverride && (
                  <div className="mt-3.5 p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/50 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-200">
                    <span className="text-base">🔑</span>
                    <span>Manager Override is active for this store. You may authorize this transaction.</span>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="mt-6 flex flex-col-reverse sm:flex-row items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      try { kravy.click(); } catch {}
                      setStockModalData((p) => ({ ...p, isOpen: false }));
                    }}
                    className="w-full sm:flex-1 py-3 px-4 rounded-2xl font-bold text-xs uppercase tracking-wider bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    Adjust Cart
                  </button>

                  {stockModalData.code === "INSUFFICIENT_STOCK_BLOCK" && stockModalData.allowManagerOverride && (
                    <button
                      type="button"
                      onClick={() => {
                        try { kravy.click(); } catch {}
                        stockModalData.onProceedOverride?.();
                      }}
                      className="w-full sm:flex-1 py-3 px-4 rounded-2xl font-bold text-xs uppercase tracking-wider bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white shadow-lg shadow-rose-500/25 active:scale-95 transition-all"
                    >
                      Authorize & Override
                    </button>
                  )}

                  {stockModalData.code === "INSUFFICIENT_STOCK_WARN" && (
                    <button
                      type="button"
                      onClick={() => {
                        try { kravy.click(); } catch {}
                        stockModalData.onProceedWarning?.();
                      }}
                      className="w-full sm:flex-1 py-3 px-4 rounded-2xl font-bold text-xs uppercase tracking-wider bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-lg shadow-amber-500/25 active:scale-95 transition-all"
                    >
                      Allow & Proceed
                    </button>
                  )}
                </div>

                {/* Quick Link to Inventory Hub */}
                <div className="mt-3 text-center">
                  <Link
                    href="/dashboard/inventory"
                    target="_blank"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
                  >
                    <ExternalLink size={12} />
                    Open Inventory Hub to Restock
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ════════════════════════════════════════════
          ADD DETAILS / CUSTOMER MODAL (Screenshot 3 Match - Fixed Layout)
      ════════════════════════════════════════════ */}
      <AnimatePresence>
        {showMobileCustomerModal && (
          <div className="fixed inset-0 z-[10005] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            {/* Backdrop with close icon above sheet */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setShowMobileCustomerModal(false);
                setShowSuggestionsDropdown(false);
              }}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-start pt-8 sm:pt-16"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowMobileCustomerModal(false);
                  setShowSuggestionsDropdown(false);
                }}
                className="w-10 h-10 rounded-full bg-neutral-800/90 text-white flex items-center justify-center shadow-xl hover:bg-neutral-700 transition-all active:scale-90"
                title="Close"
              >
                <X size={20} strokeWidth={2.5} />
              </button>
            </motion.div>

            {/* Modal Dialog Card: Visible input, relative suggestions dropdown below */}
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-sm sm:max-w-md bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 shadow-2xl z-20 border border-slate-100 dark:border-white/10 my-auto"
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Add Details
                </h3>
                {(customerName || customerPhone) && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                    Active
                  </span>
                )}
              </div>

              <div className="space-y-3.5">
                {/* 1. Customer Number Input (Never Overlapped, Always Visible) */}
                <div className="space-y-1 relative">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Customer Number
                    </label>
                    {isSearchingCustomer && (
                      <span className="text-[10px] text-blue-500 flex items-center gap-1 font-medium animate-pulse">
                        <RefreshCw size={10} className="animate-spin" /> Searching...
                      </span>
                    )}
                  </div>

                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Tap to Enter number or name"
                      value={customerPhone}
                      autoFocus
                      autoComplete="off"
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomerPhone(val);
                        setSelectedParty(null);
                        searchModalCustomers(val);
                      }}
                      onFocus={() => {
                        if (customerPhone.trim()) {
                          searchModalCustomers(customerPhone);
                        }
                      }}
                      className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 font-medium transition-all placeholder:text-slate-400 pr-8"
                    />
                    {customerPhone && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomerPhone("");
                          setSelectedParty(null);
                          setShowSuggestionsDropdown(false);
                          setModalCustomerSuggestions([]);
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                        title="Clear field"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  {/* Smart Suggestions Dropdown: Positioned directly below input, never covering it */}
                  {showSuggestionsDropdown && customerPhone.trim().length > 0 && (
                    <div className="mt-1.5 w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/15 rounded-2xl shadow-xl overflow-hidden z-30 transition-all animate-in fade-in duration-150">
                      <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-100 dark:border-white/10 flex items-center justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        <span>Matching Customers ({modalCustomerSuggestions.length})</span>
                        <button
                          type="button"
                          onClick={() => setShowSuggestionsDropdown(false)}
                          className="hover:text-slate-700 dark:hover:text-white p-0.5 rounded text-xs"
                          title="Close suggestions"
                        >
                          ✕
                        </button>
                      </div>

                      <div className="max-h-44 sm:max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-white/5">
                        {modalCustomerSuggestions.length > 0 ? (
                          modalCustomerSuggestions.map((p, idx) => (
                            <div
                              key={p.id || idx}
                              onClick={() => {
                                selectCustomer(p);
                                setShowSuggestionsDropdown(false);
                              }}
                              className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50/70 dark:hover:bg-slate-700/60 cursor-pointer flex items-center justify-between transition-colors group"
                            >
                              <div className="min-w-0 pr-2">
                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-blue-600 transition-colors">
                                  {p.name}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                                  {p.phone || "No phone"}
                                </p>
                              </div>
                              <span className="text-[11px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-wide px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 group-hover:bg-blue-600 group-hover:text-white transition-all shrink-0">
                                Select
                              </span>
                            </div>
                          ))
                        ) : (
                          <div className="px-4 py-3 text-center text-xs text-slate-400 font-medium">
                            No matching customers found
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Customer Name Input */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Customer Name
                  </label>
                  <input
                    type="text"
                    placeholder="Enter customer name"
                    value={customerName}
                    autoComplete="off"
                    onChange={(e) => {
                      const val = e.target.value;
                      handleCustomerNameChange(val);
                    }}
                    className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 font-medium transition-all placeholder:text-slate-400"
                  />
                </div>

                {/* 3. Active Wallet & Loyalty Rewards (If Selected / Existing Customer) */}
                {selectedParty && (
                  <div className="space-y-2 pt-1 animate-in fade-in duration-200">
                    {/* Wallet Card */}
                    <div className="bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-900/50 p-3 rounded-2xl flex items-center justify-between shadow-2xs">
                      <div>
                        <p className="text-[9px] font-black text-indigo-500 dark:text-indigo-400 uppercase tracking-widest flex items-center gap-1.5">
                          <span>💳</span> Active Wallet Balance
                        </p>
                        <p className="text-base font-black text-indigo-700 dark:text-indigo-300 mt-0.5">
                          {formatCurrency(selectedParty.walletBalance?.toFixed(2) || "0.00", sym)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const amt = prompt(`Enter amount to deposit (${sym}):`);
                          if (amt && !isNaN(Number(amt)) && Number(amt) > 0) {
                            await handleDeposit(Number(amt));
                          }
                        }}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider shadow-md shadow-indigo-600/20 active:scale-95 transition-all"
                      >
                        + Add
                      </button>
                    </div>

                    {/* Loyalty Points Card */}
                    <div className="bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/50 p-3 rounded-2xl flex items-center justify-between shadow-2xs">
                      <div>
                        <p className="text-[9px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-widest flex items-center gap-1.5">
                          <span>👑</span> Loyalty Rewards
                        </p>
                        <p className="text-sm font-black text-amber-700 dark:text-amber-300 mt-0.5">
                          {selectedParty.loyaltyPoints || 0} Pts
                        </p>
                      </div>
                      <span className="text-[10px] font-black text-amber-800 dark:text-amber-200 bg-amber-100 dark:bg-amber-900/60 px-2.5 py-1 rounded-xl">
                        {formatCurrency((selectedParty.loyaltyPoints || 0) * (business?.loyaltyValueInRupees || 1), sym)} Value
                      </span>
                    </div>
                  </div>
                )}

                {/* 4. Save as regular customer checkbox */}
                <div className="flex items-center gap-2.5 pt-0.5">
                  <input
                    type="checkbox"
                    id="save-regular-customer"
                    checked={saveAsRegularCustomer}
                    onChange={(e) => setSaveAsRegularCustomer(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer accent-blue-600"
                  />
                  <label
                    htmlFor="save-regular-customer"
                    className="text-xs font-normal text-slate-500 dark:text-slate-400 cursor-pointer select-none"
                  >
                    Save as regular customer
                  </label>
                </div>

                {/* 4. Action Buttons */}
                <div className="pt-2 flex gap-2">
                  {(customerName || customerPhone) && (
                    <button
                      type="button"
                      onClick={() => {
                        kravy.click();
                        setCustomerName("");
                        setCustomerPhone("");
                        setCustomerAddress("");
                        setSelectedParty(null);
                        setModalCustomerSuggestions([]);
                        setShowSuggestionsDropdown(false);
                        toast.success("Customer cleared");
                      }}
                      className="py-3 px-3.5 rounded-xl border border-rose-200 dark:border-rose-900/40 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-xs font-bold transition-all"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      kravy.click();
                      if (saveAsRegularCustomer && (customerName || customerPhone)) {
                        try {
                          await fetch("/api/parties", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              name: customerName || "Customer",
                              phone: customerPhone,
                              type: "CUSTOMER",
                            }),
                          });
                        } catch (e) {}
                      }
                      setShowSuggestionsDropdown(false);
                      setShowMobileCustomerModal(false);
                      toast.success(
                        customerName || customerPhone
                          ? `Customer details saved! (${customerName || customerPhone})`
                          : "Customer details saved!"
                      );
                    }}
                    className={`flex-1 py-3 px-4 rounded-xl text-center font-bold text-sm transition-all shadow-sm ${
                      customerPhone || customerName
                        ? "bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/25 active:scale-95"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-pointer hover:bg-slate-200"
                    }`}
                  >
                    Save Details
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 🎉 Bill Save & Payment Success Celebration Modal */}
      {saveSuccessData.isOpen && (
        <BillSaveSuccess
          isOpen={saveSuccessData.isOpen}
          title={saveSuccessData.title}
          subtitle={saveSuccessData.subtitle}
          billId={saveSuccessData.billId}
          billNumber={saveSuccessData.billNumber}
          total={saveSuccessData.total}
          amountPaid={saveSuccessData.amountPaid}
          balanceDue={saveSuccessData.balanceDue}
          itemsCount={saveSuccessData.itemsCount ?? (items.reduce((s, it) => s + (Number(it.qty) || 0), 0) || totalItems)}
          customerPhone={saveSuccessData.customerPhone}
          paymentMode={saveSuccessData.paymentMode}
          currencySymbol={business?.currencySymbol || sym}
          businessName={business?.businessName}
          isMobileDevice={typeof window !== "undefined" && (window.innerWidth < 768 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent))}
          onClose={() => {
            // Closing (via Cross / Esc / Backdrop) resets the cart & form ready for new bill
            setSaveSuccessData(prev => ({ ...prev, isOpen: false }));
            closeMobileCart(true);
            const returnTo = searchParams.get("returnTo");
            if (returnTo) {
              const tableId = searchParams.get("tableId");
              const orderId = searchParams.get("orderId") || syncedOrderId || saveSuccessData.billId;
              const query = new URLSearchParams();
              if (tableId) query.set("tableId", tableId);
              if (orderId) query.set("orderId", orderId);
              const targetUrl = `${returnTo.split('?')[0]}?${query.toString()}`;
              try {
                router.replace(targetUrl);
              } catch {}
              setTimeout(() => {
                if (typeof window !== "undefined" && window.location.pathname.includes('/checkout')) {
                  window.location.replace(targetUrl);
                }
              }, 100);
              return;
            }
            resetForm();
            if (resumeBillId) router.replace("/dashboard/billing/checkout");
          }}
          onEditBill={() => {
            // Edit keeps current items in cart, only closes popup so user can modify!
            setSaveSuccessData(prev => ({ ...prev, isOpen: false }));
            toast.info("You can now edit this bill.");
          }}
          onReprint={async () => {
            const isMobile = typeof window !== "undefined" && (window.innerWidth < 768 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
            const reprintItems = (saveSuccessData.items && saveSuccessData.items.length > 0) ? saveSuccessData.items : items;
            const reprintTotal = saveSuccessData.total ?? finalTotal;
            const reprintPaid = saveSuccessData.amountPaid ?? (amountPaid === "" ? reprintTotal : Number(amountPaid));
            const reprintDue = saveSuccessData.balanceDue ?? Math.max(0, reprintTotal - reprintPaid);
            const reprintToken = saveSuccessData.tokenNumber || tokenNumber;
            const reprintBillNo = saveSuccessData.billNumber || billNumber;
            const reprintHtml = saveSuccessData.receiptHtml || receiptRef.current?.innerHTML || "";

            // When on mobile/phone or bluetooth enabled, trigger Bluetooth print directly!
            if (isMobile || (business as any)?.posWebBtPrintEnabled !== false) {
              try {
                const { printReceiptData, ensurePrinterConnected } = await import("@/lib/web-bluetooth");
                await ensurePrinterConnected(false, 'bill');
                const orderToPrint = {
                  tableName: selectedTable === "POS" ? "COUNTER" : selectedTable.replace("TYPE: ", ""),
                  kotNumbers: kotNumbers || [reprintToken],
                  billNumber: reprintBillNo,
                  tokenNumber: reprintToken,
                  customerName: saveSuccessData.customerName || customerName,
                  customerPhone: saveSuccessData.customerPhone || customerPhone,
                  customerAddress: saveSuccessData.customerAddress || customerAddress,
                  items: reprintItems,
                  discountAmount: saveSuccessData.discountAmt ?? discountAmt,
                  tax: saveSuccessData.tax ?? totalGst,
                  total: reprintTotal,
                  paymentMode: saveSuccessData.paymentMode || paymentMode,
                  paymentStatus,
                  amountPaid: reprintPaid,
                  balanceDue: reprintDue,
                  createdAt: new Date().toISOString(),
                };
                await printReceiptData(orderToPrint, business, receiptRef.current, 'bill');
                toast.success("Receipt printed via Bluetooth! 🖨️");
                return;
              } catch (e: any) {
                console.warn("Bluetooth reprint fallback:", e);
                // If bluetooth failed or not supported, fallback to standard thermal print
              }
            }

            if (reprintHtml) {
              runPrintJob("bill", reprintHtml);
            } else if (receiptRef.current) {
              runPrintJob("bill", receiptRef.current.innerHTML);
            } else {
              toast.info("Reprint initiated");
            }
          }}
          onReprintKOT={async () => {
            const isMobile = typeof window !== "undefined" && (window.innerWidth < 768 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
            const reprintItems = (saveSuccessData.items && saveSuccessData.items.length > 0) ? saveSuccessData.items : items;
            const reprintToken = saveSuccessData.tokenNumber || tokenNumber || 1;
            const reprintBillNo = saveSuccessData.billNumber || billNumber;
            const reprintTotal = saveSuccessData.total ?? finalTotal;

            if (isMobile || (business as any)?.posWebBtPrintEnabled !== false) {
              try {
                const { printReceiptData, ensurePrinterConnected } = await import("@/lib/web-bluetooth");
                await ensurePrinterConnected(false, 'kot');
                const orderToPrint = {
                  tableName: selectedTable === "POS" ? "COUNTER" : selectedTable.replace("TYPE: ", ""),
                  kotNumbers: kotNumbers || [reprintToken],
                  billNumber: reprintBillNo,
                  tokenNumber: reprintToken,
                  customerName: saveSuccessData.customerName || customerName,
                  customerPhone: saveSuccessData.customerPhone || customerPhone,
                  customerAddress: saveSuccessData.customerAddress || customerAddress,
                  items: reprintItems,
                  discountAmount: saveSuccessData.discountAmt ?? discountAmt,
                  tax: saveSuccessData.tax ?? totalGst,
                  total: reprintTotal,
                  paymentMode: saveSuccessData.paymentMode || paymentMode,
                  paymentStatus,
                };
                await printReceiptData(orderToPrint, business, kotRef.current, 'kot');
                toast.success("KOT printed via Bluetooth! 🧾");
                return;
              } catch (e: any) {
                console.warn("Bluetooth KOT reprint fallback:", e);
              }
            }

            if (kotRef.current) {
              runPrintJob("kot", kotRef.current.innerHTML);
            } else {
              toast.info("KOT reprint initiated");
            }
          }}
          onPrintTokenTicket={async () => {
            const ticketToken = saveSuccessData.tokenNumber || tokenNumber || "001";
            const ticketBillNo = saveSuccessData.billNumber || billNumber || "—";
            const isMobile = typeof window !== "undefined" && (window.innerWidth < 768 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));

            // Bluetooth Print First (matching Bill [P] and KOT [K] behavior)
            if (isMobile || (business as any)?.posWebBtPrintEnabled !== false) {
              try {
                const { printTokenTicketData, ensurePrinterConnected, isPrinterConnected } = await import("@/lib/web-bluetooth");
                
                // Priority slot: Use 'kot' if KOT printer is connected, otherwise 'bill' printer
                const targetSlot = isPrinterConnected('kot') ? 'kot' : 'bill';
                await ensurePrinterConnected(false, targetSlot);
                await printTokenTicketData({
                  business,
                  billNumber: ticketBillNo,
                  tokenNumber: ticketToken,
                  createdAt: new Date()
                }, targetSlot);
                toast.success(`Token Ticket #${ticketToken} printed via Bluetooth! 🎫`);
                return;
              } catch (err: any) {
                console.warn("Bluetooth Token Ticket error, falling back to thermal window:", err);
              }
            }

            // Thermal / Browser Print Fallback
            const is80 = (business as any)?.printSettings?.paperWidth === "80mm";
            const bName = business?.businessName || (business as any)?.name || "KRAVY RESTAURANT";
            const dStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
            const tStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
            let rawToken = String(ticketToken);
            if (/^\d+$/.test(rawToken) && rawToken.length < 3) rawToken = rawToken.padStart(3, "0");

            const tokenTicketHtml = `
              <div style="font-family:'Courier New',Courier,monospace;text-align:center;width:${is80 ? '74mm' : '48mm'};margin:0 auto;padding:12px 6px;color:#000;">
                <div style="border-top:1px dashed #000;margin-bottom:8px;"></div>
                <div style="font-size:18px;font-weight:900;text-transform:uppercase;margin-bottom:6px;">${bName}</div>
                <div style="font-size:13px;font-weight:900;letter-spacing:1px;margin-bottom:10px;">ORDER TOKEN</div>
                <div style="font-size:36px;font-weight:900;line-height:1;margin:12px 0;">${rawToken}</div>
                <div style="font-size:11px;font-weight:900;margin-bottom:10px;">PLEASE COLLECT YOUR ORDER</div>
                <div style="border-top:1px dashed #000;margin:8px 0;"></div>
                <div style="text-align:left;font-size:11px;font-weight:700;line-height:1.4;">
                  <div>Invoice: ${ticketBillNo}</div>
                  <div>Date: ${dStr}</div>
                  <div>Time: ${tStr}</div>
                </div>
                <div style="border-top:1px dashed #000;margin:8px 0;"></div>
                <div style="font-size:12px;font-weight:900;margin:8px 0;">THANK YOU!</div>
                <div style="border-top:1px dashed #000;"></div>
              </div>
            `;
            runPrintJob("bill", tokenTicketHtml);
            toast.success(`Token Ticket #${ticketToken} printed! 🎫`);
          }}
          onNewBill={() => {
            setSaveSuccessData(prev => ({ ...prev, isOpen: false }));
            closeMobileCart(true);
            const returnTo = searchParams.get("returnTo");
            if (returnTo) {
              const tableId = searchParams.get("tableId");
              const orderId = searchParams.get("orderId") || syncedOrderId || saveSuccessData.billId;
              const query = new URLSearchParams();
              if (tableId) query.set("tableId", tableId);
              if (orderId) query.set("orderId", orderId);
              const targetUrl = `${returnTo.split('?')[0]}?${query.toString()}`;
              try {
                router.replace(targetUrl);
              } catch {}
              setTimeout(() => {
                if (typeof window !== "undefined" && window.location.pathname.includes('/checkout')) {
                  window.location.replace(targetUrl);
                }
              }, 100);
              return;
            }
            resetForm();
            if (resumeBillId) router.replace("/dashboard/billing/checkout");
          }}
        />
      )}

      {/* 🍟 Floating Bottom-Center Item Removed with Undo Toast */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {undoToast && (
            <motion.div
              key={undoToast.id}
              initial={{ opacity: 0, y: 35, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 25, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 450, damping: 28 }}
              className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999999] pointer-events-auto"
            >
              <div className="relative overflow-hidden flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md text-slate-800 dark:text-white shadow-[0_12px_36px_rgba(124,58,237,0.18)] border border-[var(--kravy-brand,#7c3aed)]/25 dark:border-[var(--kravy-brand,#7c3aed)]/40 min-w-[280px] max-w-[360px]">
                <div className="flex items-center gap-2.5 truncate">
                  <span className="text-base select-none shrink-0">🍟</span>
                  <span className="text-[13px] font-bold truncate text-slate-800 dark:text-slate-100">
                    {undoToast.item.name || "Item"} <span className="font-medium text-slate-500 dark:text-slate-400">removed</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    (kravy as any).pop?.() || kravy.click();
                    const itemToRestore = undoToast.item;
                    const originalIdx = undoToast.index;
                    setItems((prev) => {
                      if (prev.some((it) => it.id === itemToRestore.id)) return prev;
                      const next = [...prev];
                      const insertAt = Math.min(Math.max(0, originalIdx), next.length);
                      next.splice(insertAt, 0, itemToRestore);
                      return next;
                    });
                    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
                    setUndoToast(null);
                    toast.success(`${itemToRestore.name || "Item"} restored! ↩️`);
                  }}
                  className="shrink-0 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[var(--kravy-brand,#7c3aed)] to-indigo-600 hover:opacity-90 active:scale-95 text-white font-black text-xs transition-all cursor-pointer shadow-sm shadow-[var(--kravy-brand,#7c3aed)]/25"
                >
                  Undo
                </button>
                {/* Linear progress timer bar that animates from 100% to 0% */}
                <motion.span
                  className="absolute bottom-0 left-0 h-[3px] bg-gradient-to-r from-[var(--kravy-brand,#7c3aed)] to-indigo-500 rounded-full w-full"
                  style={{ transformOrigin: "left" }}
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: 4.5, ease: "linear" }}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {measurementModalItem && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Clothing / Fabric Measurement
                </h3>
                <p className="text-xs text-slate-500">Item: {measurementModalItem.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setMeasurementModalItem(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={16} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const qty = Number(measurementQty) || 0;
                const rate = Number(measurementRate) || 0;
                if (qty <= 0) return;
                kravy.add();
                setItems((prev) => [
                  ...prev,
                  {
                    id: `${measurementModalItem.id}__${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                    itemId: measurementModalItem.id,
                    name: `${measurementDesc.trim() || measurementModalItem.name} (${qty} ${measurementUnit})`,
                    qty,
                    printedQty: 0,
                    rate,
                    gst: measurementModalItem.gst ?? null,
                    hsnCode: measurementModalItem.hsnCode || "",
                    taxStatus: measurementModalItem.taxStatus || "Without Tax",
                    isNew: true,
                  },
                ]);
                setMeasurementModalItem(null);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Custom Description / Color / Design
                </label>
                <input
                  type="text"
                  required
                  value={measurementDesc}
                  onChange={(e) => setMeasurementDesc(e.target.value)}
                  placeholder="e.g., Blue Printed Cotton"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Measurement
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={measurementQty}
                    onChange={(e) => setMeasurementQty(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Unit
                  </label>
                  <select
                    value={measurementUnit}
                    onChange={(e) => setMeasurementUnit(e.target.value)}
                    className="w-full px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold"
                  >
                    <option value="Meter">Meter</option>
                    <option value="Feet">Feet</option>
                    <option value="Inch">Inch</option>
                    <option value="CM">CM</option>
                    <option value="Piece">Piece</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Rate (₹/{measurementUnit})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={measurementRate}
                    onChange={(e) => setMeasurementRate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold"
                  />
                </div>
              </div>
              <div className="bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-xl p-3 flex justify-between items-center">
                <span className="text-xs font-bold text-indigo-800 dark:text-indigo-300">Total Amount</span>
                <span className="text-lg font-black text-indigo-900 dark:text-white">
                  ₹{((Number(measurementQty) || 0) * (Number(measurementRate) || 0)).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setMeasurementModalItem(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
                >
                  Add to Bill
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
