import { jsPDF } from "jspdf";

export interface JewelleryPdfInput {
  shopName: string;
  shopPhone?: string | null;
  shopAddress?: string | null;
  estimate: {
    billNumber: string;
    createdAt?: string;
    customerName: string;
    customerPhone?: string | null;
    goldRate: number;
    goldRateUnit: string;
    silverRate: number;
    silverRateUnit: string;
    totalGoldFine: number;
    totalSilverFine: number;
    totalLabour: number;
    oldGoldBalance: number;
    oldSilverBalance: number;
    oldCashBalance: number;
    jamaGoldWeight: number;
    jamaSilverWeight: number;
    cashJama: number;
    finalAmount: number;
    bakiGold: number;
    bakiSilver: number;
    bakiCash: number;
    totalExchangeValue?: number;
    netPayableAmount?: number;
    notes?: string | null;
    items: Array<{
      itemName: string;
      metalType: string;
      grossWeight: number;
      lessWeight: number;
      netWeight: number;
      tunch: number;
      fineWeight: number;
      labourAmount: number;
      labCharge?: number;
      customAmount?: number;
      itemAmount: number;
    }>;
    exchangeItems?: Array<{
      metalType: string;
      itemName: string;
      grossWeight: number;
      lessWeight: number;
      netWeight: number;
      tunch: number;
      fineWeight: number;
      exchangeValue: number;
    }>;
  };
}

export function generateJewelleryA4Pdf({
  shopName,
  shopPhone,
  shopAddress,
  estimate,
}: JewelleryPdfInput) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = 210;
  const margin = 12;
  let y = 14;

  const ensureSpace = (needed: number) => {
    if (y + needed > 282) {
      doc.addPage();
      y = 14;
    }
  };

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(shopName || "Jewellery Store", pageWidth / 2, y, { align: "center" });
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  if (shopAddress) {
    doc.text(shopAddress, pageWidth / 2, y, { align: "center" });
    y += 4;
  }
  if (shopPhone) {
    doc.text(`Phone: ${shopPhone}`, pageWidth / 2, y, { align: "center" });
    y += 4;
  }

  y += 2;
  doc.setDrawColor(40);
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;

  // Customer & Invoice Info
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(`M/s: ${estimate.customerName || "Walk-in Customer"}`, margin, y);
  doc.text(`Bill No: ${estimate.billNumber}`, pageWidth - margin, y, { align: "right" });
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Phone: ${estimate.customerPhone || "-"}`, margin, y);
  const dateStr = estimate.createdAt
    ? new Date(estimate.createdAt).toLocaleString("en-IN")
    : new Date().toLocaleString("en-IN");
  doc.text(`Date: ${dateStr}`, pageWidth - margin, y, { align: "right" });
  y += 5;

  doc.setFontSize(8.5);
  doc.text(
    `Gold Rate: Rs.${estimate.goldRate}/${estimate.goldRateUnit === "PER_10G" ? "10g" : "g"}   |   Silver Rate: Rs.${estimate.silverRate}/${estimate.silverRateUnit === "PER_KG" ? "kg" : "g"}`,
    margin,
    y
  );
  y += 4;
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;

  // Items Table Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  const cols = {
    item: margin,
    gross: 68,
    less: 84,
    net: 100,
    tunch: 118,
    fine: 134,
    labour: 156,
    amt: pageWidth - margin,
  };
  doc.text("Item", cols.item, y);
  doc.text("Gross(g)", cols.gross, y, { align: "right" });
  doc.text("Less(g)", cols.less, y, { align: "right" });
  doc.text("Net(g)", cols.net, y, { align: "right" });
  doc.text("Tunch%", cols.tunch, y, { align: "right" });
  doc.text("Fine(g)", cols.fine, y, { align: "right" });
  doc.text("Labour", cols.labour, y, { align: "right" });
  doc.text("Amt (Rs)", cols.amt, y, { align: "right" });
  y += 2;
  doc.line(margin, y, pageWidth - margin, y);
  y += 4;

  doc.setFont("helvetica", "normal");
  for (const item of estimate.items) {
    ensureSpace(8);
    doc.text(`${item.itemName} (${item.metalType})`.slice(0, 28), cols.item, y);
    doc.text(item.grossWeight.toFixed(3), cols.gross, y, { align: "right" });
    doc.text(item.lessWeight.toFixed(3), cols.less, y, { align: "right" });
    doc.text(item.netWeight.toFixed(3), cols.net, y, { align: "right" });
    doc.text(`${item.tunch}%`, cols.tunch, y, { align: "right" });
    doc.text(item.fineWeight.toFixed(3), cols.fine, y, { align: "right" });
    doc.text(item.labourAmount.toFixed(2), cols.labour, y, { align: "right" });
    doc.text(item.itemAmount.toFixed(2), cols.amt, y, { align: "right" });
    y += 5;
  }

  // Exchange Items Section (only non-zero exchanges)
  const validExchanges = (estimate.exchangeItems || []).filter(
    (ex: any) => Number(ex.netWeight || 0) > 0 || Number(ex.exchangeValue || 0) > 0
  );
  if (validExchanges.length > 0) {
    ensureSpace(18);
    y += 2;
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("OLD GOLD / SILVER RECEIVED (EXCHANGE)", margin, y);
    y += 4;
    doc.setFontSize(8.5);
    doc.setFont("helvetica", "normal");
    for (const ex of validExchanges) {
      ensureSpace(7);
      doc.text(`${ex.itemName} (${ex.metalType})`.slice(0, 32), cols.item, y);
      doc.text(ex.netWeight.toFixed(3), cols.net, y, { align: "right" });
      doc.text(`${ex.tunch}%`, cols.tunch, y, { align: "right" });
      doc.text(ex.fineWeight.toFixed(3), cols.fine, y, { align: "right" });
      doc.text(`-Rs.${ex.exchangeValue.toFixed(2)}`, cols.amt, y, { align: "right" });
      y += 5;
    }
  }

  // Summary
  ensureSpace(35);
  y += 2;
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(`Total Gold Fine: ${estimate.totalGoldFine.toFixed(3)} g`, margin, y);
  doc.text(`Total Silver Fine: ${estimate.totalSilverFine.toFixed(3)} g`, pageWidth - margin, y, { align: "right" });
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.text("Total Labour / Making:", margin, y);
  doc.text(`Rs. ${estimate.totalLabour.toFixed(2)}`, pageWidth - margin, y, { align: "right" });
  y += 5;

  if ((estimate.totalExchangeValue ?? 0) > 0) {
    doc.setFont("helvetica", "bold");
    doc.text("Old Gold/Silver Exchange Credit:", margin, y);
    doc.text(`-Rs. ${(estimate.totalExchangeValue ?? 0).toFixed(2)}`, pageWidth - margin, y, { align: "right" });
    y += 5;
    doc.text("Net Payable After Exchange:", margin, y);
    doc.text(`Rs. ${(estimate.netPayableAmount ?? estimate.finalAmount).toFixed(2)}`, pageWidth - margin, y, { align: "right" });
    y += 5;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(
    `Remaining Baki -> Gold: ${estimate.bakiGold.toFixed(3)}g  |  Silver: ${estimate.bakiSilver.toFixed(3)}g  |  Cash: Rs.${estimate.bakiCash.toFixed(2)}`,
    margin,
    y
  );

  y += 14;
  ensureSpace(16);
  doc.setDrawColor(180, 130, 50);
  doc.line(margin, y - 4, pageWidth - margin, y - 4);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Thank You! Visit Again", margin, y + 2);
  doc.setFont("helvetica", "bold");
  doc.text("Authorized Signatory", pageWidth - margin, y + 2, { align: "right" });

  const safeName = (estimate.billNumber || "jewellery-estimate").replace(/[^a-zA-Z0-9_-]/g, "_");
  doc.save(`${safeName}.pdf`);
}
