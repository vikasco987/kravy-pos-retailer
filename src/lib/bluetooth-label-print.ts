"use client";

import { enqueuePrintTask, sendRawBluetoothBytes } from "@/lib/web-bluetooth";

export type LabelCommandMode = "TSPL" | "ESCPOS";

export type LabelPosition =
  | "TOP_LEFT"
  | "TOP_CENTER"
  | "TOP_RIGHT"
  | "CENTER"
  | "BOTTOM_LEFT"
  | "BOTTOM_CENTER"
  | "BOTTOM_RIGHT";

export type LabelElementType = "NAME" | "PURITY" | "PRICE" | "BARCODE" | "QR" | "CUSTOM";

export interface LabelElement {
  id: string;
  type: LabelElementType;
  label: string;
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
  fontSize: number; // 1..4 for TSPL, px*4 in preview
  bold: boolean;
  align: "left" | "center" | "right";
  visible: boolean;
  customValue?: string;
}

export interface LabelPrintConfig {
  rollWidthMm: number;
  rollHeightMm: number;
  widthMm: number;
  heightMm: number;
  gapMm: number;
  hGapMm?: number;
  marginLeftMm?: number;
  marginTopMm?: number;
  columns?: number;
  barcodeScale?: number;
  position: LabelPosition;
  offsetXMm: number;
  offsetYMm: number;
  commandMode: LabelCommandMode;
  showName: boolean;
  showSku: boolean;
  showBarcode: boolean;
  showQr: boolean;
  showPrice: boolean;
  showPurity: boolean;
  customText: string;
  elements?: LabelElement[];
}

export const DEFAULT_LABEL_ELEMENTS: LabelElement[] = [
  { id: "el_name", type: "NAME", label: "Product Name", xMm: 2, yMm: 2, wMm: 46, hMm: 5, fontSize: 2, bold: true, align: "left", visible: true },
  { id: "el_purity", type: "PURITY", label: "Metal & Tunch", xMm: 2, yMm: 7, wMm: 46, hMm: 4, fontSize: 1, bold: false, align: "left", visible: true },
  { id: "el_price", type: "PRICE", label: "Price", xMm: 2, yMm: 11, wMm: 24, hMm: 5, fontSize: 2, bold: true, align: "left", visible: true },
  { id: "el_barcode", type: "BARCODE", label: "Barcode", xMm: 2, yMm: 18, wMm: 46, hMm: 8, fontSize: 2, bold: false, align: "left", visible: true },
  { id: "el_qr", type: "QR", label: "QR Code", xMm: 34, yMm: 2, wMm: 14, hMm: 14, fontSize: 2, bold: false, align: "center", visible: false },
  { id: "el_custom", type: "CUSTOM", label: "Custom Text", xMm: 2, yMm: 27, wMm: 46, hMm: 4, fontSize: 1, bold: false, align: "left", visible: false },
];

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
  rollWidthMm: 50.8,
  rollHeightMm: 50,
  widthMm: 50,
  heightMm: 25,
  gapMm: 2,
  hGapMm: 2,
  marginLeftMm: 0,
  marginTopMm: 0,
  columns: 1,
  position: "TOP_LEFT",
  offsetXMm: 0,
  offsetYMm: 0,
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
    const parsed = JSON.parse(raw);
    if (parsed.rollWidthMm === 108) {
      parsed.rollWidthMm = 50.8;
      parsed.position = "TOP_LEFT";
    }
    return { ...DEFAULT_LABEL_CONFIG, ...parsed };
  } catch {
    return DEFAULT_LABEL_CONFIG;
  }
}

export function saveLabelConfig(cfg: LabelPrintConfig): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
}

export function computeRollLayout(cfg: LabelPrintConfig) {
  const marginL = Math.max(0, cfg.marginLeftMm || 0);
  const hGap = Math.max(0, cfg.hGapMm ?? 2);
  const printableWidthMm = Math.max(10, (cfg.rollWidthMm || 50.8) - marginL);
  const maxColumns = Math.max(1, Math.floor((printableWidthMm + hGap) / Math.max(8, cfg.widthMm + hGap)));
  const columns = Math.min(maxColumns, Math.max(1, cfg.columns || 1));
  const totalUsedWidthMm = marginL + columns * cfg.widthMm + Math.max(0, columns - 1) * hGap;
  const exceedsRoll = totalUsedWidthMm > (cfg.rollWidthMm || 50.8) + 0.1 || cfg.heightMm > (cfg.rollHeightMm || 50) + 0.1;
  return { printableWidthMm, maxColumns, columns, hGap, marginL, totalUsedWidthMm, exceedsRoll };
}

export function computeLabelOriginMm(cfg: LabelPrintConfig): { xMm: number; yMm: number } {
  const rw = Math.max(cfg.rollWidthMm, cfg.widthMm);
  const rh = Math.max(cfg.rollHeightMm, cfg.heightMm);
  const dx = rw - cfg.widthMm;
  const dy = rh - cfg.heightMm;

  let xMm = 0;
  let yMm = 0;
  switch (cfg.position) {
    case "TOP_CENTER":
      xMm = dx / 2;
      break;
    case "TOP_RIGHT":
      xMm = dx;
      break;
    case "CENTER":
      xMm = dx / 2;
      yMm = dy / 2;
      break;
    case "BOTTOM_LEFT":
      yMm = dy;
      break;
    case "BOTTOM_CENTER":
      xMm = dx / 2;
      yMm = dy;
      break;
    case "BOTTOM_RIGHT":
      xMm = dx;
      yMm = dy;
      break;
    default:
      break;
  }
  return {
    xMm: Math.max(0, xMm + (Number(cfg.offsetXMm) || 0)),
    yMm: Math.max(0, yMm + (Number(cfg.offsetYMm) || 0)),
  };
}

function buildTsplCommands(item: LabelProductInput, cfg: LabelPrintConfig): Uint8Array {
  const copies = Math.max(1, Math.floor(item.copies || 1));
  const code = String(item.barcode || item.sku || item.itemName || "0000").replace(/"/g, "");
  const rw = Math.max(cfg.rollWidthMm || 50, cfg.widthMm);
  const rh = Math.max(cfg.rollHeightMm || 50, cfg.heightMm);
  const { xMm, yMm } = computeLabelOriginMm(cfg);
  const originX = Math.round(xMm * 8);
  const originY = Math.round(yMm * 8);

  const lines: string[] = [
    `SIZE ${rw} mm,${rh} mm`,
    `GAP ${cfg.gapMm} mm,0 mm`,
    `DENSITY 12`,
    `SPEED 3`,
    `DIRECTION 0`,
    `CLS`,
  ];

  if (cfg.elements && cfg.elements.length > 0) {
    const effectiveW = Math.min(cfg.widthMm, cfg.rollWidthMm || 50.8);
    const mul = effectiveW >= 90 ? 2 : 1;
    let minNextY = originY + 24;
    const sorted = [...cfg.elements].sort((a, b) => a.yMm - b.yMm);
    for (const el of sorted) {
      if (!el.visible) continue;
      const ex = originX + Math.max(0, Math.round(el.xMm * 8));
      let ey = originY + Math.max(0, Math.round(el.yMm * 8));
      if (el.type !== "QR" && ey < minNextY) {
        ey = minNextY;
      }
      const font = String(Math.max(1, Math.min(4, Math.round(el.fontSize || 2))));
      const labelDots = Math.round(effectiveW * 8);
      const charW = (font === "1" ? 8 : font === "2" ? 12 : 16) * mul;
      const centerX = (txt: string) =>
        originX + Math.max(8, Math.round((labelDots - txt.length * charW) / 2));

      if (el.type === "NAME") {
        const txt = String(item.itemName || "").slice(0, 24).replace(/"/g, "");
        lines.push(`TEXT ${centerX(txt)},${ey},"${font}",0,${mul},${mul},"${txt}"`);
        minNextY = ey + 30 * mul + 8;
      } else if (el.type === "PURITY" && (item.metalType || item.defaultTunch)) {
        const txt = `${item.metalType || "GOLD"} ${item.defaultTunch ?? 91.6}%`;
        lines.push(`TEXT ${centerX(txt)},${ey},"${font}",0,${mul},${mul},"${txt}"`);
        minNextY = ey + 22 * mul + 8;
      } else if (el.type === "PRICE" && Number(item.price || 0) > 0) {
        const txt = `Rs.${Number(item.price).toFixed(0)}`;
        lines.push(`TEXT ${centerX(txt)},${ey},"${font}",0,${mul},${mul},"${txt}"`);
        minNextY = ey + 32 * mul + 10;
      } else if (el.type === "BARCODE") {
        const barH = Math.max(72, Math.round(el.hMm * 8));
        const val = el.customValue?.trim() ? el.customValue.trim().replace(/"/g, "") : code;
        const availDots = Math.max(80, labelDots - 32);
        const isNumeric = /^\d+$/.test(val);
        const modules = (isNumeric ? Math.ceil(val.length / 2) : val.length) * 11 + 35;
        const dynNarrow =
          cfg.barcodeScale && cfg.barcodeScale >= 1
            ? Math.min(5, cfg.barcodeScale)
            : Math.max(2, Math.min(4, Math.floor(availDots / modules)));
        const barcodeDots = modules * dynNarrow;
        const bcX = originX + Math.max(20, Math.round((labelDots - barcodeDots) / 2));
        lines.push(`BARCODE ${bcX},${ey},"128",${barH},0,0,${dynNarrow},${dynNarrow},"${val}"`);
        const numX = originX + Math.max(8, Math.round((labelDots - val.length * 8) / 2));
        lines.push(`TEXT ${numX},${ey + barH + 4},"1",0,1,1,"${val}"`);
        minNextY = ey + barH + 24;
      } else if (el.type === "QR") {
        const val = el.customValue?.trim() ? el.customValue.trim().replace(/"/g, "") : code;
        lines.push(`QRCODE ${ex},${ey},L,${mul === 2 ? 6 : 4},A,0,"${val}"`);
      } else if (el.type === "CUSTOM" && cfg.customText.trim()) {
        const txt = cfg.customText.trim().slice(0, 28).replace(/"/g, "");
        lines.push(`TEXT ${centerX(txt)},${ey},"${font}",0,${mul},${mul},"${txt}"`);
        minNextY = ey + 18 * mul + 6;
      }
    }
    lines.push(`PRINT ${copies},1`);
    return new TextEncoder().encode(lines.join("\r\n") + "\r\n");
  }

  const baseX = originX + 12;
  let y = originY + 12;

  if (cfg.showName) {
    const safeName = String(item.itemName || "").slice(0, 22).replace(/"/g, "");
    lines.push(`TEXT ${baseX},${y},"2",0,1,1,"${safeName}"`);
    y += 34;
  }
  if (cfg.showPurity && (item.metalType || item.defaultTunch)) {
    lines.push(`TEXT ${baseX},${y},"1",0,1,1,"${item.metalType || "GOLD"} ${item.defaultTunch ?? 91.6}%"`);
    y += 24;
  }
  if (cfg.showPrice && Number(item.price || 0) > 0) {
    lines.push(`TEXT ${baseX},${y},"2",0,1,1,"Rs.${Number(item.price).toFixed(0)}"`);
    y += 30;
  }
  if (cfg.showBarcode) {
    const narrow = cfg.widthMm >= 50 ? 3 : 2;
    const barH = Math.max(48, Math.min(96, Math.floor(cfg.heightMm * 2.2)));
    lines.push(`BARCODE ${baseX},${y},"128",${barH},1,0,${narrow},${narrow},"${code}"`);
  }
  if (cfg.showQr) {
    const qrX = Math.max(baseX, baseX + cfg.widthMm * 8 - 110);
    lines.push(`QRCODE ${qrX},${Math.round(yMm * 8) + 12},L,4,A,0,"${code}"`);
  }
  if (cfg.customText.trim()) {
    lines.push(`TEXT ${baseX},${Math.max(y, Math.round(yMm * 8) + cfg.heightMm * 8 - 28)},"1",0,1,1,"${cfg.customText.trim().slice(0, 28).replace(/"/g, "")}"`);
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

function appendTsplItemAtOrigin(
  lines: string[],
  item: LabelProductInput,
  cfg: LabelPrintConfig,
  originX: number,
  originY: number
) {
  const code = String(item.barcode || item.sku || item.itemName || "0000").replace(/"/g, "");
  if (cfg.elements && cfg.elements.length > 0) {
    const effectiveW = Math.min(cfg.widthMm, cfg.rollWidthMm || 50.8);
    const mul = effectiveW >= 90 ? 2 : 1;
    let minNextY = originY + 24;
    const sorted = [...cfg.elements].sort((a, b) => a.yMm - b.yMm);
    for (const el of sorted) {
      if (!el.visible) continue;
      const ex = originX + Math.max(0, Math.round(el.xMm * 8));
      let ey = originY + Math.max(0, Math.round(el.yMm * 8));
      if (el.type !== "QR" && ey < minNextY) {
        ey = minNextY;
      }
      const font = String(Math.max(1, Math.min(4, Math.round(el.fontSize || 2))));
      const labelDots = Math.round(effectiveW * 8);
      const charW = (font === "1" ? 8 : font === "2" ? 12 : 16) * mul;
      const centerX = (txt: string) =>
        originX + Math.max(8, Math.round((labelDots - txt.length * charW) / 2));

      if (el.type === "NAME") {
        const txt = String(item.itemName || "").slice(0, 24).replace(/"/g, "");
        lines.push(`TEXT ${centerX(txt)},${ey},"${font}",0,${mul},${mul},"${txt}"`);
        minNextY = ey + 30 * mul + 8;
      } else if (el.type === "PURITY" && (item.metalType || item.defaultTunch)) {
        const txt = `${item.metalType || "GOLD"} ${item.defaultTunch ?? 91.6}%`;
        lines.push(`TEXT ${centerX(txt)},${ey},"${font}",0,${mul},${mul},"${txt}"`);
        minNextY = ey + 22 * mul + 8;
      } else if (el.type === "PRICE" && Number(item.price || 0) > 0) {
        const txt = `Rs.${Number(item.price).toFixed(0)}`;
        lines.push(`TEXT ${centerX(txt)},${ey},"${font}",0,${mul},${mul},"${txt}"`);
        minNextY = ey + 32 * mul + 10;
      } else if (el.type === "BARCODE") {
        const barH = Math.max(72, Math.round(el.hMm * 8));
        const val = el.customValue?.trim() ? el.customValue.trim().replace(/"/g, "") : code;
        const availDots = Math.max(80, labelDots - 32);
        const isNumeric = /^\d+$/.test(val);
        const modules = (isNumeric ? Math.ceil(val.length / 2) : val.length) * 11 + 35;
        const dynNarrow =
          cfg.barcodeScale && cfg.barcodeScale >= 1
            ? Math.min(5, cfg.barcodeScale)
            : Math.max(2, Math.min(4, Math.floor(availDots / modules)));
        const barcodeDots = modules * dynNarrow;
        const bcX = originX + Math.max(20, Math.round((labelDots - barcodeDots) / 2));
        lines.push(`BARCODE ${bcX},${ey},"128",${barH},0,0,${dynNarrow},${dynNarrow},"${val}"`);
        const numX = originX + Math.max(8, Math.round((labelDots - val.length * 8) / 2));
        lines.push(`TEXT ${numX},${ey + barH + 4},"1",0,1,1,"${val}"`);
        minNextY = ey + barH + 24;
      } else if (el.type === "QR") {
        const val = el.customValue?.trim() ? el.customValue.trim().replace(/"/g, "") : code;
        lines.push(`QRCODE ${ex},${ey},L,${mul === 2 ? 6 : 4},A,0,"${val}"`);
      } else if (el.type === "CUSTOM" && cfg.customText.trim()) {
        const txt = cfg.customText.trim().slice(0, 28).replace(/"/g, "");
        lines.push(`TEXT ${centerX(txt)},${ey},"${font}",0,${mul},${mul},"${txt}"`);
        minNextY = ey + 18 * mul + 6;
      }
    }
  } else {
    const baseX = originX + 12;
    let y = originY + 12;
    if (cfg.showName) {
      lines.push(`TEXT ${baseX},${y},"2",0,1,1,"${String(item.itemName || "").slice(0, 22).replace(/"/g, "")}"`);
      y += 34;
    }
    if (cfg.showPurity && (item.metalType || item.defaultTunch)) {
      lines.push(`TEXT ${baseX},${y},"1",0,1,1,"${item.metalType || "GOLD"} ${item.defaultTunch ?? 91.6}%"`);
      y += 24;
    }
    if (cfg.showPrice && Number(item.price || 0) > 0) {
      lines.push(`TEXT ${baseX},${y},"2",0,1,1,"Rs.${Number(item.price).toFixed(0)}"`);
      y += 30;
    }
    if (cfg.showBarcode) {
      const narrow = cfg.widthMm >= 50 ? 3 : 2;
      const barH = Math.max(48, Math.min(96, Math.floor(cfg.heightMm * 2.2)));
      lines.push(`BARCODE ${baseX},${y},"128",${barH},1,0,${narrow},${narrow},"${code}"`);
    }
  }
}

function buildTsplMultiColumnRow(rowItems: LabelProductInput[], cfg: LabelPrintConfig): Uint8Array {
  const { hGap, marginL } = computeRollLayout(cfg);
  const rw = Math.max(cfg.rollWidthMm || 50.8, cfg.widthMm);
  const rh = Math.max(cfg.rollHeightMm || 50, cfg.heightMm);
  const lines: string[] = [
    `SIZE ${rw} mm,${rh} mm`,
    `GAP ${cfg.gapMm} mm,0 mm`,
    `DENSITY 12`,
    `SPEED 3`,
    `DIRECTION 0`,
    `CLS`,
  ];
  rowItems.forEach((item, colIdx) => {
    const xMm = marginL + colIdx * (cfg.widthMm + hGap) + (cfg.offsetXMm || 0);
    const yMm = (cfg.marginTopMm || 0) + (cfg.offsetYMm || 0);
    appendTsplItemAtOrigin(lines, item, cfg, Math.round(xMm * 8), Math.round(yMm * 8));
  });
  lines.push(`PRINT 1,1`);
  return new TextEncoder().encode(lines.join("\r\n") + "\r\n");
}

export async function printBluetoothLabels(
  items: LabelProductInput[],
  cfg: LabelPrintConfig
): Promise<void> {
  if (!items.length) throw new Error("No items selected for label printing");

  const layout = computeRollLayout(cfg);
  await enqueuePrintTask(async () => {
    if (cfg.commandMode === "TSPL" && layout.columns > 1) {
      const queue: LabelProductInput[] = [];
      for (const item of items) {
        const copies = Math.max(1, Math.floor(item.copies || 1));
        for (let c = 0; c < copies; c++) queue.push(item);
      }
      for (let i = 0; i < queue.length; i += layout.columns) {
        const rowItems = queue.slice(i, i + layout.columns);
        const payload = buildTsplMultiColumnRow(rowItems, cfg);
        await sendRawBluetoothBytes(payload, "bill");
      }
      return;
    }

    for (const item of items) {
      const payload =
        cfg.commandMode === "TSPL"
          ? buildTsplCommands(item, cfg)
          : buildEscPosLabelCommands(item, cfg);

      await sendRawBluetoothBytes(payload, "bill");
    }
  });
}
