"use client";

import React, { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  MessageSquare,
  RefreshCw,
  Power,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Send,
  RotateCcw,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";

interface ConnectionState {
  businessProfileId?: string;
  phoneNumber?: string | null;
  status: string;
  autoShareInvoices: boolean;
  qrCode?: string | null;
  qrExpiresAt?: string | null;
  lastConnectedAt?: string | null;
  lastDisconnectedAt?: string | null;
  lastError?: string | null;
}

interface MessageRecord {
  id: string;
  invoiceId: string;
  recipientNumber: string;
  messageType: string;
  status: string;
  retryCount: number;
  errorMessage?: string | null;
  sentAt?: string | null;
  createdAt: string;
}

export default function WhatsAppSettingsPage() {
  const [conn, setConn] = useState<ConnectionState>({
    status: "DISCONNECTED",
    autoShareInvoices: false,
  });
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [testNumber, setTestNumber] = useState("");
  const [sendingTest, setSendingTest] = useState(false);

  const loadData = async () => {
    try {
      const [cRes, mRes] = await Promise.all([
        fetch("/api/whatsapp/connection"),
        fetch("/api/whatsapp/messages"),
      ]);
      if (cRes.ok) {
        setConn(await cRes.json());
      }
      if (mRes.ok) {
        const mData = await mRes.json();
        setMessages(Array.isArray(mData) ? mData : []);
      }
    } catch {
      toast.error("Failed to load WhatsApp status");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 4000);
    return () => clearInterval(timer);
  }, []);

  const handleAction = async (
    action: "CONNECT" | "RECONNECT" | "DISCONNECT" | "TOGGLE_AUTO_SHARE",
    extra?: Record<string, unknown>
  ) => {
    setActing(true);
    try {
      const res = await fetch("/api/whatsapp/connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      if (res.ok) {
        const updated = await res.json();
        setConn(updated);
        toast.success(
          action === "DISCONNECT"
            ? "WhatsApp disconnected"
            : action === "TOGGLE_AUTO_SHARE"
              ? "Auto-share setting updated"
              : "WhatsApp session initialized"
        );
      } else {
        const err = await res.json();
        toast.error(err?.error || "Action failed");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setActing(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = testNumber.replace(/[^\d+]/g, "");
    if (clean.length < 10) {
      toast.error("Enter a valid 10-digit mobile number");
      return;
    }
    setSendingTest(true);
    try {
      const res = await fetch("/api/whatsapp/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: `TEST-${Date.now().toString().slice(-6)}`,
          recipientNumber: clean,
          messageType: "TEST_MESSAGE",
        }),
      });
      if (res.ok) {
        toast.success("Test message queued! Status will update in a few seconds.");
        setTestNumber("");
        loadData();
      } else {
        const err = await res.json();
        toast.error(err?.error || "Failed to send test message");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSendingTest(false);
    }
  };

  const handleRetryMessage = async (messageId: string) => {
    try {
      const res = await fetch("/api/whatsapp/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RETRY", messageId }),
      });
      if (res.ok) {
        toast.success("Message queued for retry");
        loadData();
      } else {
        toast.error("Failed to retry message");
      }
    } catch {
      toast.error("Network error");
    }
  };

  const isConnected = conn.status === "CONNECTED";
  const isQrRequired = conn.status === "QR_REQUIRED" && Boolean(conn.qrCode);

  return (
    <div className="w-full max-w-5xl mx-auto p-4 md:p-6 space-y-6 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <MessageSquare size={20} />
            </div>
            WhatsApp QR Pairing &amp; Auto-Share
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Connect your store&apos;s WhatsApp via Linked Devices QR scan to automatically share invoice PDFs.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Connection Status Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase text-slate-400">Connection Status</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                  isConnected
                    ? "bg-emerald-100 text-emerald-700"
                    : conn.status === "ERROR" || conn.status === "SESSION_EXPIRED"
                      ? "bg-rose-100 text-rose-700"
                      : "bg-amber-100 text-amber-700"
                }`}
              >
                {conn.status}
              </span>
            </div>
            {conn.phoneNumber && (
              <div className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                <Smartphone size={15} className="text-emerald-600" />
                Connected Number: {conn.phoneNumber}
              </div>
            )}
            {conn.lastConnectedAt && (
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <Clock size={12} /> Last connected: {new Date(conn.lastConnectedAt).toLocaleString()}
              </p>
            )}
            {conn.lastError && (
              <p className="text-xs text-rose-600 font-semibold flex items-center gap-1">
                <AlertTriangle size={12} /> {conn.lastError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isConnected ? (
              <button
                type="button"
                disabled={acting || loading}
                onClick={() => handleAction("CONNECT")}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <CheckCircle2 size={14} /> Connect WhatsApp
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={acting}
                  onClick={() => handleAction("RECONNECT")}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold flex items-center gap-1.5"
                >
                  <RefreshCw size={14} /> Reconnect
                </button>
                <button
                  type="button"
                  disabled={acting}
                  onClick={() => handleAction("DISCONNECT")}
                  className="px-4 py-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold flex items-center gap-1.5"
                >
                  <Power size={14} /> Disconnect
                </button>
              </>
            )}
          </div>
        </div>

        {/* QR Code Display */}
        {isQrRequired && conn.qrCode && (
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center gap-6">
            <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-xs">
              <QRCodeSVG value={conn.qrCode} size={180} />
            </div>
            <div className="space-y-2 text-center sm:text-left">
              <h3 className="text-sm font-black text-slate-900">Scan QR Code with WhatsApp</h3>
              <p className="text-xs text-slate-600 max-w-md">
                Open WhatsApp on your phone → <strong>Settings</strong> → <strong>Linked Devices</strong> →{" "}
                <strong>Link a Device</strong> and point your camera at this QR code.
              </p>
              {conn.qrExpiresAt && (
                <p className="text-[11px] font-semibold text-amber-600">
                  QR refreshes automatically before expiry ({new Date(conn.qrExpiresAt).toLocaleTimeString()}).
                </p>
              )}
            </div>
          </div>
        )}

        {conn.status === "INITIALIZING" && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
            Waiting for persistent WhatsApp Worker (`workers/whatsapp-worker.mjs`) to generate pairing QR...
          </div>
        )}

        {/* Auto-share toggle */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Automatic Invoice PDF Sharing</h4>
            <p className="text-xs text-slate-500">
              Automatically queue &amp; send invoice PDFs to customers when a bill is finalized.
            </p>
          </div>
          <label className="inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={conn.autoShareInvoices}
              onChange={(e) => handleAction("TOGGLE_AUTO_SHARE", { autoShareInvoices: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all relative peer-checked:bg-emerald-600" />
          </label>
        </div>
      </div>

      {/* Send Test Message Card */}
      {isConnected && (
        <form
          onSubmit={handleSendTest}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-2xs"
        >
          <div>
            <h2 className="text-sm font-black text-slate-900">Send Test WhatsApp Message</h2>
            <p className="text-xs text-slate-500">
              Verify live delivery by sending a test message to any WhatsApp number.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="tel"
              placeholder="Enter 10-digit mobile number (e.g. 9876543210)"
              value={testNumber}
              onChange={(e) => setTestNumber(e.target.value)}
              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={sendingTest}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
            >
              <Send size={14} /> {sendingTest ? "Sending..." : "Send Test Message"}
            </button>
          </div>
        </form>
      )}

      {/* Message History */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-2xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <Send size={15} className="text-slate-500" /> Outgoing Invoice Messages
          </h2>
          <span className="text-xs font-semibold text-slate-400">{messages.length} recent</span>
        </div>

        {messages.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No WhatsApp invoice messages queued yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {messages.map((m) => (
              <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-slate-800">
                    Invoice #{m.invoiceId} → {m.recipientNumber}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {new Date(m.createdAt).toLocaleString()}
                    {m.errorMessage && <span className="text-rose-600 ml-2">• {m.errorMessage}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      m.status === "SENT"
                        ? "bg-emerald-100 text-emerald-700"
                        : m.status === "FAILED"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {m.status}
                  </span>
                  {m.status === "FAILED" && (
                    <button
                      type="button"
                      onClick={() => handleRetryMessage(m.id)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                    >
                      <RotateCcw size={11} /> Retry
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
