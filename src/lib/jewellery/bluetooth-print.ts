import { ensurePrinterConnected, enqueuePrintTask } from "@/lib/web-bluetooth";
import { loadJewelleryPrintSettings } from "@/lib/jewellery/print-settings";

export interface JewelleryBtPrintPayload {
  shopName: string;
  shopAddress?: string | null;
  shopPhone?: string | null;
  paperWidth?: "58mm" | "80mm";
  isFinalBill?: boolean;
  billNumber: string;
  createdAt?: string | Date;
  customerName: string;
  customerPhone?: string | null;
  goldRate: number;
  goldRateUnit: string;
  silverRate: number;
  silverRateUnit: string;
  items: Array<{
    itemName: string;
    metalType: string;
    quantity?: number;
    grossWeight: number;
    lessWeight: number;
    netWeight: number;
    tunch: number;
    fineWeight: number;
    labourAmount?: number;
    labourRate?: number;
    labourType?: string;
    labCharge?: number;
    customAmount?: number;
  }>;
  totalGoldFine: number;
  totalSilverFine: number;
  totalLabour: number;
  oldGoldBalance: number;
  oldSilverBalance: number;
  oldCashBalance: number;
  jamaGoldWeight: number;
  jamaSilverWeight: number;
  cashJama: number;
  bakiGold: number;
  bakiSilver: number;
  bakiCash: number;
  paidAmount?: number;
  remainingDue?: number;
  paymentStatus?: string;
}

const ESC = 0x1b;
const GS = 0x1d;

function padLine(left: string, right: string, width: number): string {
  const l = left.slice(0, width);
  const r = right.slice(0, width);
  const space = Math.max(1, width - l.length - r.length);
  return l + " ".repeat(space) + r;
}

function buildJewelleryEscPos(data: JewelleryBtPrintPayload): Uint8Array {
  const cfg = loadJewelleryPrintSettings();
  const width = data.paperWidth === "80mm" ? 48 : 32;
  const sep = "-".repeat(width);
  const dsep = "=".repeat(width);

  const encoder = new TextEncoder();
  const chunks: number[] = [];
  const pushBytes = (...b: number[]) => chunks.push(...b);
  const pushText = (t: string) => {
    const clean = t.replace(/₹/g, "Rs.");
    const bytes = encoder.encode(clean + "\n");
    for (let i = 0; i < bytes.length; i++) chunks.push(bytes[i]);
  };

  // Init
  pushBytes(ESC, 0x40);

  // Center header
  if (cfg.showBusinessName || cfg.showBusinessAddress || cfg.showMobile || cfg.showDocumentTitle) {
    pushBytes(ESC, 0x61, 1);
    if (cfg.showBusinessName) {
      const nameStr = (data.shopName || "JEWELLERY STORE").toUpperCase();
      pushBytes(ESC, 0x45, 1);
      pushBytes(GS, 0x21, nameStr.length <= 20 ? 0x11 : 0x01);
      pushText(nameStr);
      pushBytes(GS, 0x21, 0x00);
      pushBytes(ESC, 0x45, 0);
      pushBytes(ESC, 0x61, 1);
    }
    if (cfg.showBusinessAddress && data.shopAddress) pushText(data.shopAddress);
    if (cfg.showMobile && data.shopPhone) pushText(`Ph: ${data.shopPhone}`);
    if (cfg.showDocumentTitle) {
      pushText(sep);
      pushBytes(ESC, 0x45, 1);
      pushText(data.isFinalBill ? "FINAL BILL / SALES RECEIPT" : "ROUGH ESTIMATE");
      pushBytes(ESC, 0x45, 0);
    }
    pushText(dsep);
  }

  // Left align details
  pushBytes(ESC, 0x61, 0);
  const dt = data.createdAt ? new Date(data.createdAt) : new Date();
  if (cfg.showBillNumber || cfg.showDate) {
    const left = cfg.showBillNumber ? `Bill: ${data.billNumber}` : "";
    const right = cfg.showDate ? dt.toLocaleDateString("en-IN") : "";
    pushText(padLine(left, right, width));
  }
  if (cfg.showCustomerName) pushText(`M/S: ${data.customerName || "Walk-in Customer"}`);
  if (cfg.showCustomerPhone && data.customerPhone) pushText(`Ph: ${data.customerPhone}`);

  if (cfg.showGoldRate || cfg.showSilverRate) {
    pushText(sep);
    if (cfg.showGoldRate) {
      pushText(`Gold Bhav: Rs.${data.goldRate} (${data.goldRateUnit === "PER_10G" ? "/10g" : "/g"})`);
    }
    if (cfg.showSilverRate) {
      pushText(`Silver Bhav: Rs.${data.silverRate} (${data.silverRateUnit === "PER_10G" ? "/10g" : "/kg"})`);
    }
  }
  pushText(dsep);

  // Items
  data.items.forEach((it, idx) => {
    const titleParts = [
      `${idx + 1}.`,
      cfg.showItemName ? (it.itemName || "Unnamed Item").trim() : "Item",
      cfg.showMetal ? `(${it.metalType[0]})` : "",
      (it.quantity || 1) > 1 ? `x${it.quantity}` : "",
    ]
      .filter(Boolean)
      .join(" ");
    const amt = cfg.showLabourAmount ? `Rs.${(it.labourAmount || 0).toFixed(0)}` : "";
    pushBytes(ESC, 0x45, 1);
    pushText(padLine(titleParts, amt, width));
    pushBytes(ESC, 0x45, 0);

    if (cfg.showGrossWeight || cfg.showLessWeight) {
      const g = cfg.showGrossWeight ? `Gross: ${it.grossWeight.toFixed(3)}g` : "";
      const l = cfg.showLessWeight ? `Less: ${it.lessWeight.toFixed(3)}g` : "";
      pushText([g, l].filter(Boolean).join("  "));
    }
    if (cfg.showNetWeight || cfg.showTunch) {
      const n = cfg.showNetWeight ? `Net: ${it.netWeight.toFixed(3)}g` : "";
      const t = cfg.showTunch ? `Tunch: ${it.tunch}%` : "";
      pushText([n, t].filter(Boolean).join("    "));
    }
    if (cfg.showFineWeight || cfg.showLabourAmount) {
      const f = cfg.showFineWeight ? `Fine Wt: ${it.fineWeight.toFixed(3)}g` : "";
      const lab = cfg.showLabourAmount ? `Amount: Rs.${(it.labourAmount || 0).toFixed(0)}` : "";
      pushText(padLine(f, lab, width));
    }
    const mRate = it.metalType === "GOLD"
      ? `Rate: Rs.${data.goldRate}${data.goldRateUnit === "PER_10G" ? "/10g" : "/g"}`
      : `Rate: Rs.${data.silverRate}${data.silverRateUnit === "PER_10G" ? "/10g" : "/kg"}`;
    const lRate = cfg.showLabourRate
      ? `Lab Rate: ${it.labourType === "PER_GRAM" ? `Rs.${it.labourRate ?? 0}/g` : it.labourType === "PERCENT" ? `${it.labourRate ?? 0}%` : `Rs.${it.labourRate ?? 0}`}`
      : "";
    pushText(padLine(mRate, lRate, width));
    if ((cfg.showLabourRate && (it.labCharge || 0) > 0) || (cfg.showItemAmount && (it.customAmount || 0) > 0)) {
      const lr = cfg.showLabourRate ? `Lab Rate: Rs.${(it.labCharge || 0).toFixed(0)}` : "";
      const ia = cfg.showItemAmount ? `Item Amt: Rs.${(it.customAmount || 0).toFixed(0)}` : "";
      pushText(padLine(lr, ia, width));
    }
    pushText(sep);
  });

  // Totals
  if (cfg.showTotalFine) {
    pushText(padLine("Current Gold Fine:", `${data.totalGoldFine.toFixed(3)}g`, width));
    pushText(padLine("Current Silver Fine:", `${data.totalSilverFine.toFixed(3)}g`, width));
  }
  if (cfg.showTotalLabour) {
    pushText(padLine("Total Labour:", `Rs.${data.totalLabour.toFixed(2)}`, width));
  }
  if (cfg.showTotalFine || cfg.showTotalLabour) pushText(sep);

  // Old Balance & Jama
  if (cfg.showOldBalance && (data.oldGoldBalance || data.oldSilverBalance || data.oldCashBalance)) {
    pushText(`Old Bal: G:${data.oldGoldBalance.toFixed(3)}g S:${data.oldSilverBalance.toFixed(3)}g`);
    pushText(`Old Cash: Rs.${data.oldCashBalance.toFixed(2)}`);
  }
  if (cfg.showJamaDetails && (data.jamaGoldWeight || data.jamaSilverWeight || data.cashJama)) {
    pushText(`Jama: G:${data.jamaGoldWeight.toFixed(3)}g S:${data.jamaSilverWeight.toFixed(3)}g`);
    pushText(`Cash Jama: Rs.${data.cashJama.toFixed(2)}`);
  }

  if (cfg.showRemainingBaki) {
    const goldPerG = data.goldRateUnit === "PER_10G" ? data.goldRate / 10 : data.goldRate;
    const silverPerG = data.silverRateUnit === "PER_KG" ? data.silverRate / 1000 : data.silverRate;
    const goldBakiVal = data.bakiGold * goldPerG;
    const silverBakiVal = data.bakiSilver * silverPerG;
    const totalOutstanding = goldBakiVal + silverBakiVal + data.bakiCash;

    pushText(dsep);
    pushBytes(ESC, 0x45, 1);
    pushText("OUTSTANDING BREAKDOWN");
    pushBytes(ESC, 0x45, 0);
    if (data.bakiGold > 0.0001 || goldBakiVal > 0.01) {
      pushText(padLine(`Gold Outst. (${data.bakiGold.toFixed(3)}g):`, `Rs.${goldBakiVal.toFixed(2)}`, width));
    }
    if (data.bakiSilver > 0.0001 || silverBakiVal > 0.01) {
      pushText(padLine(`Silver Outst. (${data.bakiSilver.toFixed(3)}g):`, `Rs.${silverBakiVal.toFixed(2)}`, width));
    }
    if (data.bakiCash > 0.01) {
      pushText(padLine("Labour/Cash Outst.:", `Rs.${data.bakiCash.toFixed(2)}`, width));
    }
    pushBytes(ESC, 0x45, 1);
    pushText(padLine("Total Outstanding:", `Rs.${totalOutstanding.toFixed(2)}`, width));
    pushBytes(ESC, 0x45, 0);
  }

  if (cfg.showPaymentDetails) {
    const goldPerG = data.goldRateUnit === "PER_10G" ? data.goldRate / 10 : data.goldRate;
    const silverPerG = data.silverRateUnit === "PER_KG" ? data.silverRate / 1000 : data.silverRate;
    const totalOut = data.bakiGold * goldPerG + data.bakiSilver * silverPerG + data.bakiCash;
    const paidAmt = data.paidAmount || 0;
    const dueAmt = data.remainingDue && data.remainingDue > 0 ? data.remainingDue : Math.max(0, totalOut - paidAmt);
    pushText(sep);
    pushText(padLine("Paid Amount:", `Rs.${paidAmt.toFixed(2)}`, width));
    pushBytes(ESC, 0x45, 1);
    pushText(padLine("Balance Due:", `Rs.${dueAmt.toFixed(2)}`, width));
    pushBytes(ESC, 0x45, 0);
  }

  if (cfg.showThankYou) {
    pushText(dsep);
    pushBytes(ESC, 0x61, 1);
    pushText(cfg.customFooterText || "Thank You! Visit Again");
  }
  pushText("");
  pushText("");
  pushText("");

  // Cut paper
  pushBytes(GS, 0x56, 0x00);

  return new Uint8Array(chunks);
}

export async function printJewelleryBluetooth(payload: JewelleryBtPrintPayload): Promise<void> {
  return enqueuePrintTask(async () => {
    const conn: any = await ensurePrinterConnected(false, "bill");
    const char = conn?.characteristic || conn;
    if (!char || (typeof char.writeValueWithoutResponse !== "function" && typeof char.writeValue !== "function")) {
      throw new Error("Bluetooth printer characteristic not ready. Please reconnect.");
    }

    const bytes = buildJewelleryEscPos(payload);
    const CHUNK = 20;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      const slice = bytes.slice(i, i + CHUNK);
      if (char.writeValueWithoutResponse && char.properties?.writeWithoutResponse) {
        await char.writeValueWithoutResponse(slice);
      } else {
        await char.writeValue(slice);
      }
      await new Promise((r) => setTimeout(r, 15));
    }
  });
}
