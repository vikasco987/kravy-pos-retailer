"use client";

import { enqueuePrintTask, sendRawBluetoothBytes } from "@/lib/web-bluetooth";

export type LabelCommandMode = "TSPL" | "ESCPOS";

export interface LabelPrintConfig {
  widthMm: number;
  heightMm: number;
  gapMm: number;
  commandMode: LabelCommandMode;
  showName: boolean;
  showSku: boolean;
  showBarcode: boolean;
  showQr: boolean;
  showPrice: boolean;
  showPurity: boolean;
  customText: string;
}

export interface LabelProductInput {
  itemName: string;
  sku?: string | null;
  barcode?: string | null;
  price?: number | null;
  metalType?: string | null;
  defaultTunch?: number | null;
  copies?: number;
}

const STORAGE_KEY = "kravy_bt_label_config_v1";

export const DEFAULT_LABEL_CONFIG: LabelPrintConfig = {
  widthMm: 50,
  heightMm: 25,
  gapMm: 2,
  commandMode: "TSPL",
  showName: true,
  showSku: true,
  showBarcode: true,
  showQr: false,
  showPrice: true,
  showPurity: true,
  customText: "",
};

export function loadLabelConfig(): LabelPrintConfig {
  if (typeof localStorage === "undefined") return DEFAULT_LABEL_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LABEL_CONFIG;
    return { ...DEFAULT_LABEL_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_LABEL_CONFIG;
  }
}

export function saveLabelConfig(cfg: LabelPrintConfig): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
}

function buildTsplCommands(item: LabelProductInput, cfg: LabelPrintConfig): Uint8Array {
  const copies = Math.max(1, Math.floor(item.copies || 1));
  const code = String(item.barcode || item.sku || item.itemName || "0000").replace(/"/g, "");
  const lines: string[] = [
    `SIZE ${cfg.widthMm} mm,${cfg.heightMm} mm`,
    `GAP ${cfg.gapMm} mm,0 mm`,
    `DIRECTION 1`,
    `CLS`,
  ];

  let y = 14;
  if (cfg.showName) {
    const safeName = String(item.itemName || "").slice(0, 22).replace(/"/g, "");
    lines.push(`TEXT 16,${y},"2",0,1,1,"${safeName}"`);
    y += 34;
  }
  if (cfg.showPurity && (item.metalType || item.defaultTunch)) {
    lines.push(`TEXT 16,${y},"1",0,1,1,"${item.metalType || "GOLD"} ${item.defaultTunch ?? 91.6}%"`);
    y += 24;
  }
  if (cfg.showPrice && Number(item.price || 0) > 0) {
    lines.push(`TEXT 16,${y},"2",0,1,1,"Rs.${Number(item.price).toFixed(0)}"`);
    y += 30;
  }
  if (cfg.showBarcode) {
    lines.push(`BARCODE 16,${y},"128",38,1,0,2,2,"${code}"`);
  }
  if (cfg.showQr) {
    const qrX = Math.max(16, cfg.widthMm * 8 - 110);
    lines.push(`QRCODE ${qrX},16,L,4,A,0,"${code}"`);
  }
  if (cfg.customText.trim()) {
    lines.push(`TEXT 16,${Math.max(y, cfg.heightMm * 8 - 28)},"1",0,1,1,"${cfg.customText.trim().slice(0, 28).replace(/"/g, "")}"`);
  }

  lines.push(`PRINT ${copies},1`);
  return new TextEncoder().encode(lines.join("\r\n") + "\r\n");
}

function buildEscPosLabelCommands(item: LabelProductInput, cfg: LabelPrintConfig): Uint8Array {
  const copies = Math.max(1, Math.floor(item.copies || 1));
  const chunks: string[] = [];
  for (let i = 0; i < copies; i++) {
    chunks.push("\x1B\x40"); // ESC @ init
    if (cfg.showName) chunks.push(`${item.itemName}\n`);
    if (cfg.showPurity && (item.metalType || item.defaultTunch)) {
      chunks.push(`${item.metalType || "GOLD"} • Tunch ${item.defaultTunch ?? 91.6}%\n`);
    }
    if (cfg.showSku && (item.sku || item.barcode)) {
      chunks.push(`Code: ${item.barcode || item.sku}\n`);
    }
    if (cfg.showPrice && Number(item.price || 0) > 0) {
      chunks.push(`Price: Rs.${Number(item.price).toFixed(2)}\n`);
    }
    if (cfg.customText.trim()) chunks.push(`${cfg.customText.trim()}\n`);
    chunks.push("\n\n\n");
  }
  return new TextEncoder().encode(chunks.join(""));
}

export async function printBluetoothLabels(
  items: LabelProductInput[],
  cfg: LabelPrintConfig
): Promise<void> {
  if (!items.length) throw new Error("No items selected for label printing");

  await enqueuePrintTask(async () => {
    for (const item of items) {
      const payload =
        cfg.commandMode === "TSPL"
          ? buildTsplCommands(item, cfg)
          : buildEscPosLabelCommands(item, cfg);

      await sendRawBluetoothBytes(payload, "bill");
    }
  });
}
