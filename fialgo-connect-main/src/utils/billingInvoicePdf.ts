export interface BillingInvoiceData {
  invoiceId: string;
  plan: "starter" | "pro" | "elite" | string;
  status?: string;
  amountInr: number;
  currency?: string;
  billingInterval?: "monthly" | "annually" | string;
  createdAt?: string | Date;
  nextBillingAt?: string | Date | null;
  paymentId?: string | null;
  orderId?: string | null;
  paymentMethod?: string | null;
  couponCode?: string | null;
  discountPercent?: number | null;
  customerName?: string | null;
  customerUsername?: string | null;
  customerEmail?: string | null;
  customerUserId?: string | null;
  creditsPerDay?: number | null;
}

const PLAN_METADATA: Record<
  string,
  {
    title: string;
    creditsPerDay: number;
    entitlements: string[];
  }
> = {
  pro: {
    title: "TradiFive Pro Plan",
    creditsPerDay: 50,
    entitlements: [
      "1 Live MT5 Broker Sync Account (Auto-sync & Verified)",
      "50 AI Coach Credits / Day (24h reset at 00:00 IST)",
      "Revenge-Trade Shield, Loss Cooldown & Discipline Guard",
      "Full Smart Journal, Chart Screenshots & PDF Exports",
      "Unlimited Community Posts & Market Watchlist Pairs",
    ],
  },
  elite: {
    title: "TradiFive Elite Plan",
    creditsPerDay: 150,
    entitlements: [
      "Up to 3 Live MT5 Broker Accounts (Multi-Account Sync)",
      "150 AI Coach Credits / Day (Priority Reasoning)",
      "Full Risk Guard (Strategy Kill-Switch & News Lock)",
      "Instant WhatsApp, Telegram & Signal Channel Alerts",
      "Creator Mode & Priority Institutional Desk Support",
    ],
  },
  starter: {
    title: "TradiFive Standard (Free) Plan",
    creditsPerDay: 5,
    entitlements: [
      "Manual Trade Logging & CSV Statement Import",
      "Core Trading Journal, Calendar & P&L Analytics",
      "5 AI Coach Credits / Day",
    ],
  },
};

function formatDateDisplay(value?: string | Date | null): string {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTimeDisplay(value?: string | Date | null): string {
  if (!value) return new Date().toLocaleString("en-IN");
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return (
    d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }) + " IST"
  );
}

function computeBillingPeriodEnd(start?: string | Date | null, nextBilling?: string | Date | null, interval?: string): string {
  if (nextBilling) return formatDateDisplay(nextBilling);
  const base = start ? new Date(start) : new Date();
  if (Number.isNaN(base.getTime())) return "—";
  const end = new Date(base);
  if (interval === "annually") {
    end.setFullYear(end.getFullYear() + 1);
  } else {
    end.setMonth(end.getMonth() + 1);
  }
  return formatDateDisplay(end);
}

function normalizeInvoiceNumber(rawId: string, createdAt?: string | Date | null): string {
  const d = createdAt ? new Date(createdAt) : new Date();
  const ym = Number.isNaN(d.getTime())
    ? "202612"
    : `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}`;
  const compact = String(rawId || "000001")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 8)
    .toUpperCase();
  return `TF-INV-${ym}-${compact || "000001"}`;
}

function formatInrAmount(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0;
  return `INR ${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Generates an enterprise A4 Tax Invoice / Billing Receipt PDF via jsPDF
 * and returns the built document plus sanitized filename.
 */
export async function createBillingInvoicePdfDocument(data: BillingInvoiceData) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;

  const normalizedPlan = String(data.plan || "starter").toLowerCase();
  const planSpec = PLAN_METADATA[normalizedPlan] || PLAN_METADATA.starter;
  const normalizedStatus = String(data.status || "paid").toUpperCase();
  const intervalLabel =
    data.billingInterval === "annually"
      ? "Annual Subscription"
      : normalizedPlan === "starter"
      ? "Free Tier Event"
      : "Monthly Subscription";
  const invoiceNumber = normalizeInvoiceNumber(data.invoiceId, data.createdAt);
  const issueDate = formatDateTimeDisplay(data.createdAt || new Date());
  const periodStart = formatDateDisplay(data.createdAt || new Date());
  const periodEnd =
    normalizedPlan === "starter"
      ? "N/A"
      : computeBillingPeriodEnd(data.createdAt, data.nextBillingAt, data.billingInterval);

  const amountPaid = Math.max(0, Number(data.amountInr || 0));
  const hasCouponDiscount =
    Boolean(data.couponCode) &&
    Number(data.discountPercent || 0) > 0 &&
    Number(data.discountPercent || 0) < 100 &&
    amountPaid > 0;
  const subtotalAmount = hasCouponDiscount
    ? Math.max(amountPaid, Math.round(amountPaid / (1 - Number(data.discountPercent) / 100)))
    : amountPaid;
  const discountAmount = Math.max(0, subtotalAmount - amountPaid);

  // Top obsidian accent stripe + subtle royal blue sub-rule
  doc.setFillColor(11, 15, 25);
  doc.rect(0, 0, pageWidth, 4.5, "F");
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 4.5, pageWidth, 1.0, "F");

  // Brand emblem (left header)
  let y = 16;
  doc.setFillColor(11, 15, 25);
  doc.roundedRect(marginX, y, 12, 12, 2.5, 2.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("T5", marginX + 6, y + 7.7, { align: "center" });

  doc.setTextColor(11, 15, 25);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("TradiFive", marginX + 15.5, y + 5.2);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text("AI Trading Journal, Risk Intelligence & Broker Analytics", marginX + 15.5, y + 10);
  doc.text("https://www.tradifive.in  |  billing@tradifive.in", marginX + 15.5, y + 14);

  // Invoice heading & status pill (right header)
  doc.setTextColor(11, 15, 25);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("BILLING RECEIPT", pageWidth - marginX, y + 5, { align: "right" });

  doc.setFont("courier", "bold");
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(invoiceNumber, pageWidth - marginX, y + 10.2, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Issued: ${issueDate}`, pageWidth - marginX, y + 14.5, { align: "right" });

  // Status badge
  const isRefunded = normalizedStatus.includes("REFUND");
  const isPaidLike =
    !isRefunded &&
    (normalizedStatus === "PAID" ||
      normalizedStatus === "ACTIVE" ||
      normalizedStatus === "CAPTURED" ||
      amountPaid > 0);
  const badgeText = isRefunded
    ? "REFUNDED"
    : isPaidLike
    ? "PAID & VERIFIED"
    : normalizedStatus;
  const badgeBg: [number, number, number] = isRefunded
    ? [254, 243, 199]
    : isPaidLike
    ? [209, 250, 229]
    : [241, 245, 249];
  const badgeFg: [number, number, number] = isRefunded
    ? [180, 83, 9]
    : isPaidLike
    ? [4, 120, 87]
    : [71, 85, 105];
  const badgeWidth = Math.max(30, doc.getTextWidth(badgeText) + 10);
  doc.setFillColor(...badgeBg);
  doc.roundedRect(pageWidth - marginX - badgeWidth, y + 17.5, badgeWidth, 6, 3, 3, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...badgeFg);
  doc.text(badgeText, pageWidth - marginX - badgeWidth / 2, y + 21.5, { align: "center" });

  // Divider below header
  y = 44;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, pageWidth - marginX, y);

  // Two-column From / Billed To cards
  y = 50;
  const cardGap = 6;
  const halfWidth = (contentWidth - cardGap) / 2;
  const cardHeight = 36;

  // Left Card: Service Provider
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, y, halfWidth, cardHeight, 2.5, 2.5, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text("BILLED FROM", marginX + 4.5, y + 6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("TradiFive Platform", marginX + 4.5, y + 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  doc.text("Digital SaaS & Financial Analytics Services", marginX + 4.5, y + 17);
  doc.text("Service Accounting Code (SAC): 998314", marginX + 4.5, y + 21.8);
  doc.text("Support: support@tradifive.in", marginX + 4.5, y + 26.6);
  doc.text("Web: https://www.tradifive.in", marginX + 4.5, y + 31.4);

  // Right Card: Customer Details
  const rightCardX = marginX + halfWidth + cardGap;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(rightCardX, y, halfWidth, cardHeight, 2.5, 2.5, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text("BILLED TO", rightCardX + 4.5, y + 6);

  const displayName =
    (data.customerName || "").trim() ||
    (data.customerUsername ? `@${data.customerUsername}` : "TradiFive Member");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  const nameLines = doc.splitTextToSize(displayName, halfWidth - 9);
  doc.text(nameLines[0] || "TradiFive Member", rightCardX + 4.5, y + 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  const handleLine = data.customerUsername ? `Handle: @${data.customerUsername.replace(/^@/, "")}` : "Account: Verified Member";
  const emailLine = data.customerEmail ? `Email: ${data.customerEmail}` : "Email: Registered Account";
  const uidShort = data.customerUserId
    ? `Account ID: ${data.customerUserId.slice(0, 8)}...${data.customerUserId.slice(-4)}`
    : "Account ID: Verified";
  doc.text(doc.splitTextToSize(handleLine, halfWidth - 9)[0], rightCardX + 4.5, y + 17);
  doc.text(doc.splitTextToSize(emailLine, halfWidth - 9)[0], rightCardX + 4.5, y + 21.8);
  doc.text(uidShort, rightCardX + 4.5, y + 26.6);
  doc.text(`Currency: ${(data.currency || "INR").toUpperCase()}`, rightCardX + 4.5, y + 31.4);

  // Payment & Gateway Metadata Strip (4 columns)
  y = 92;
  const metaHeight = 18;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, y, contentWidth, metaHeight, 2.5, 2.5, "D");

  const colW = contentWidth / 4;
  for (let i = 1; i < 4; i++) {
    doc.line(marginX + colW * i, y + 2.5, marginX + colW * i, y + metaHeight - 2.5);
  }

  const metaCols = [
    {
      label: "PAYMENT METHOD",
      val: data.paymentMethod || (amountPaid > 0 ? "Razorpay Checkout" : "Platform Billing"),
      mono: false,
    },
    {
      label: "PAYMENT ID",
      val: data.paymentId || "Not Applicable",
      mono: Boolean(data.paymentId),
    },
    {
      label: "ORDER / REF ID",
      val: data.orderId || `#${String(data.invoiceId || "").slice(0, 12)}`,
      mono: true,
    },
    {
      label: "BILLING PERIOD",
      val: normalizedPlan === "starter" ? periodStart : `${periodStart} - ${periodEnd}`,
      mono: false,
    },
  ];

  metaCols.forEach((col, i) => {
    const cx = marginX + colW * i + 3.5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(col.label, cx, y + 5.8);

    doc.setFont(col.mono ? "courier" : "helvetica", "bold");
    doc.setFontSize(7.8);
    doc.setTextColor(15, 23, 42);
    const wrapped = doc.splitTextToSize(col.val, colW - 6.5);
    doc.text(wrapped[0] || "—", cx, y + 12.2);
  });

  // Itemized Line Items Table
  y = 118;
  const tableHeaderH = 9;
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(marginX, y, contentWidth, tableHeaderH, 1.8, 1.8, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(255, 255, 255);
  doc.text("DESCRIPTION & ENTITLEMENT DETAILS", marginX + 4, y + 5.8);
  doc.text("CYCLE", marginX + 106, y + 5.8);
  doc.text("QTY", marginX + 132, y + 5.8, { align: "right" });
  doc.text("UNIT PRICE", marginX + 157, y + 5.8, { align: "right" });
  doc.text("AMOUNT", pageWidth - marginX - 4, y + 5.8, { align: "right" });

  // Main Item Row
  const rowY = y + tableHeaderH;
  const entitlementLines = planSpec.entitlements.slice(0, 5);
  const rowHeight = 16 + entitlementLines.length * 4.4;

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.rect(marginX, rowY, contentWidth, rowHeight, "D");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`${planSpec.title} - ${intervalLabel}`, marginX + 4, rowY + 7);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.8);
  doc.setTextColor(71, 85, 105);
  entitlementLines.forEach((line, idx) => {
    doc.text(`- ${line}`, marginX + 5.5, rowY + 12.2 + idx * 4.4);
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(51, 65, 85);
  doc.text(
    data.billingInterval === "annually" ? "Annual" : normalizedPlan === "starter" ? "Free" : "Monthly",
    marginX + 106,
    rowY + 7
  );
  doc.text("1", marginX + 132, rowY + 7, { align: "right" });
  doc.text(formatInrAmount(subtotalAmount), marginX + 157, rowY + 7, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text(formatInrAmount(subtotalAmount), pageWidth - marginX - 4, rowY + 7, { align: "right" });

  // Summary / Totals Block (right-aligned)
  let sumY = rowY + rowHeight + 8;
  const sumBoxW = 82;
  const sumBoxX = pageWidth - marginX - sumBoxW;

  const drawSummaryRow = (label: string, val: string, bold = false, color?: [number, number, number]) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(bold ? 9.5 : 8.5);
    doc.setTextColor(...(color || (bold ? [15, 23, 42] : [71, 85, 105])));
    doc.text(label, sumBoxX, sumY);
    doc.text(val, pageWidth - marginX, sumY, { align: "right" });
    sumY += bold ? 6.5 : 5.4;
  };

  drawSummaryRow("Subtotal", formatInrAmount(subtotalAmount));
  if (hasCouponDiscount && discountAmount > 0) {
    drawSummaryRow(
      `Promo (${String(data.couponCode).toUpperCase()} · ${data.discountPercent}% Off)`,
      `- ${formatInrAmount(discountAmount)}`,
      false,
      [5, 150, 105]
    );
  }
  drawSummaryRow("Taxes / GST", "INR 0.00 (Included)");

  doc.setDrawColor(203, 213, 225);
  doc.line(sumBoxX, sumY - 1.5, pageWidth - marginX, sumY - 1.5);
  sumY += 3;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(15, 23, 42);
  doc.roundedRect(sumBoxX - 3, sumY - 4.5, sumBoxW + 3, 11, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text("TOTAL PAID", sumBoxX + 1, sumY + 2.3);
  doc.setFontSize(10.5);
  doc.text(formatInrAmount(amountPaid), pageWidth - marginX - 2, sumY + 2.3, { align: "right" });

  // Left-side Transaction Verification & Terms Card aligned next to Summary
  const noteY = rowY + rowHeight + 8;
  const noteW = contentWidth - sumBoxW - 10;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, noteY, noteW, 31, 2.5, 2.5, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(15, 23, 42);
  doc.text("BILLING & VERIFICATION NOTES", marginX + 4, noteY + 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.6);
  doc.setTextColor(71, 85, 105);
  const notesText = [
    amountPaid > 0
      ? `Payment settled in full via ${data.paymentMethod || "Razorpay"} and verified against server entitlement logs.`
      : "Zero-value account tier transition recorded by TradiFive Billing.",
    "Manage renewals, download future statements, or submit a refund request anytime in Settings -> Subscription.",
    data.paymentId
      ? `Quote Payment ID ${data.paymentId} if contacting support@tradifive.in.`
      : "Contact support@tradifive.in for any billing or enterprise VAT/GST assistance.",
  ];
  let ny = noteY + 11.2;
  for (const n of notesText) {
    const lines = doc.splitTextToSize(n, noteW - 8);
    doc.text(lines, marginX + 4, ny);
    ny += lines.length * 3.6 + 1.2;
  }

  // Footer
  const footerY = pageHeight - 16;
  doc.setDrawColor(226, 232, 240);
  doc.line(marginX, footerY - 5, pageWidth - marginX, footerY - 5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(15, 23, 42);
  doc.text("TradiFive Billing & Compliance", marginX, footerY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    "This is a computer-generated receipt and does not require a physical signature.",
    marginX,
    footerY + 4.2
  );
  doc.text(
    `Document ${invoiceNumber}  |  Page 1 of 1`,
    pageWidth - marginX,
    footerY + 4.2,
    { align: "right" }
  );

  const safeFileSuffix = invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, "_");
  const filename = `TradiFive_Invoice_${safeFileSuffix}.pdf`;
  return { doc, filename, invoiceNumber };
}

export async function generateBillingInvoicePdfBytes(data: BillingInvoiceData): Promise<{
  bytes: Uint8Array;
  filename: string;
  invoiceNumber: string;
}> {
  const { doc, filename, invoiceNumber } = await createBillingInvoicePdfDocument(data);
  const buffer = doc.output("arraybuffer");
  return {
    bytes: new Uint8Array(buffer),
    filename,
    invoiceNumber,
  };
}

export async function downloadBillingInvoicePdf(data: BillingInvoiceData): Promise<{
  filename: string;
  invoiceNumber: string;
}> {
  const { doc, filename, invoiceNumber } = await createBillingInvoicePdfDocument(data);
  doc.save(filename);
  return { filename, invoiceNumber };
}
