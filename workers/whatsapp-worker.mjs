/**
 * Standalone Persistent WhatsApp Worker (VPS / PM2 / Docker)
 *
 * Runs outside Next.js serverless routes to maintain persistent Baileys
 * WebSocket sessions per BusinessProfile (multi-store isolation).
 *
 * Usage:
 *   node workers/whatsapp-worker.mjs
 */

import path from "path";
import fs from "fs";
import { PrismaClient } from "@prisma/client";
import { jsPDF } from "jspdf";
import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
} from "@whiskeysockets/baileys";

const prisma = new PrismaClient();
const POLL_INTERVAL_MS = 3000;
const AUTH_ROOT = path.resolve(process.cwd(), ".whatsapp-sessions");
const sessions = new Map();

if (!fs.existsSync(AUTH_ROOT)) {
  fs.mkdirSync(AUTH_ROOT, { recursive: true });
}

async function startStoreSession(businessProfileId) {
  if (sessions.has(businessProfileId)) return;

  const sessionDir = path.join(AUTH_ROOT, businessProfileId);
  const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    printQRInTerminal: false,
    browser: ["Kravy POS", "Chrome", "1.0.0"],
  });

  sessions.set(businessProfileId, sock);

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      await prisma.whatsAppConnection.update({
        where: { businessProfileId },
        data: {
          status: "QR_REQUIRED",
          qrCode: qr,
          qrExpiresAt: new Date(Date.now() + 45_000),
          lastError: null,
        },
      });
      console.log(`[WhatsApp Worker] QR generated for store ${businessProfileId}`);
    }

    if (connection === "open") {
      const rawJid = sock.user?.id || "";
      const phoneNumber = rawJid.split(":")[0].split("@")[0] || null;
      await prisma.whatsAppConnection.update({
        where: { businessProfileId },
        data: {
          status: "CONNECTED",
          phoneNumber,
          qrCode: null,
          qrExpiresAt: null,
          lastConnectedAt: new Date(),
          lastError: null,
        },
      });
      console.log(`[WhatsApp Worker] Connected store ${businessProfileId} (${phoneNumber})`);
    }

    if (connection === "close") {
      sessions.delete(businessProfileId);
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const loggedOut = statusCode === DisconnectReason.loggedOut;

      await prisma.whatsAppConnection.update({
        where: { businessProfileId },
        data: {
          status: loggedOut ? "DISCONNECTED" : "RECONNECTING",
          qrCode: null,
          lastDisconnectedAt: new Date(),
          lastError: loggedOut ? "Logged out from phone" : "Connection closed, reconnecting...",
        },
      });

      if (loggedOut && fs.existsSync(sessionDir)) {
        fs.rmSync(sessionDir, { recursive: true, force: true });
      }
    }
  });
}

async function pollConnections() {
  const pending = await prisma.whatsAppConnection.findMany({
    where: {
      status: { in: ["INITIALIZING", "RECONNECTING", "CONNECTED"] },
    },
  });

  for (const conn of pending) {
    if (!sessions.has(conn.businessProfileId)) {
      startStoreSession(conn.businessProfileId).catch((err) => {
        console.error(`[WhatsApp Worker] Failed store ${conn.businessProfileId}:`, err);
      });
    }
  }
}

async function pollOutgoingMessages() {
  const pendingMessages = await prisma.whatsAppMessage.findMany({
    where: { status: "PENDING" },
    orderBy: { createdAt: "asc" },
    take: 10,
  });

  for (const msg of pendingMessages) {
    const sock = sessions.get(msg.businessProfileId);
    if (!sock) continue;

    try {
      await prisma.whatsAppMessage.update({
        where: { id: msg.id },
        data: { status: "PROCESSING" },
      });

      const cleanDigits = msg.recipientNumber.replace(/\D/g, "");
      const jid = cleanDigits.length === 10 ? `91${cleanDigits}@s.whatsapp.net` : `${cleanDigits}@s.whatsapp.net`;

      let sent;
      if (msg.messageType === "INVOICE_PDF") {
        const estimate = await prisma.jewelleryEstimate.findFirst({
          where: { billNumber: msg.invoiceId },
          include: { items: true },
        });
        const doc = new jsPDF();
        doc.setFontSize(16);
        doc.text("JEWELLERY INVOICE", 14, 18);
        doc.setFontSize(10);
        doc.text(`Invoice No: ${msg.invoiceId}`, 14, 28);
        doc.text(`Customer: ${estimate?.customerName || "Customer"}`, 14, 34);
        doc.text(`Phone: ${estimate?.customerPhone || msg.recipientNumber}`, 14, 40);
        doc.text(`Date: ${new Date(estimate?.createdAt || Date.now()).toLocaleDateString("en-IN")}`, 14, 46);

        let y = 56;
        if (estimate?.items?.length) {
          doc.text("Items:", 14, y);
          y += 6;
          for (const it of estimate.items) {
            doc.text(
              `- ${it.itemName} | Fine: ${Number(it.fineWeight || 0).toFixed(3)}g | Amt: Rs.${Number(it.itemAmount || 0).toFixed(2)}`,
              14,
              y
            );
            y += 6;
          }
        }
        y += 4;
        doc.setFontSize(12);
        const total = Number(estimate?.netPayableAmount ?? estimate?.grandTotal ?? 0).toFixed(2);
        doc.text(`Total Amount: Rs. ${total}`, 14, y);

        const pdfBuffer = Buffer.from(doc.output("arraybuffer"));
        sent = await sock.sendMessage(jid, {
          document: pdfBuffer,
          mimetype: "application/pdf",
          fileName: `${msg.invoiceId.replace(/[/\\]/g, "-")}.pdf`,
          caption: `Hello ${estimate?.customerName || ""},\n\nThank you for your business! Your invoice ${msg.invoiceId} (Rs. ${total}) is attached.`,
        });
      } else {
        sent = await sock.sendMessage(jid, {
          text: `Hello, thank you for your business! Your invoice ${msg.invoiceId} is ready.`,
        });
      }

      await prisma.whatsAppMessage.update({
        where: { id: msg.id },
        data: {
          status: "SENT",
          providerMessageId: sent?.key?.id || null,
          sentAt: new Date(),
        },
      });
    } catch (err) {
      await prisma.whatsAppMessage.update({
        where: { id: msg.id },
        data: {
          status: "FAILED",
          retryCount: { increment: 1 },
          errorMessage: err?.message || "Send failed",
        },
      });
    }
  }
}

async function run() {
  console.log("[WhatsApp Worker] Started. Polling every 3s...");
  setInterval(async () => {
    try {
      await pollConnections();
      await pollOutgoingMessages();
    } catch (err) {
      console.error("[WhatsApp Worker] Poll error:", err);
    }
  }, POLL_INTERVAL_MS);
}

run();
