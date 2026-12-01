import { getPlanIncludedFeatures } from "@/lib/planFeatures";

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

const PLAN_TITLES: Record<string, string> = {
  pro: "TradiFive Pro Plan",
  elite: "TradiFive Elite Plan",
  starter: "TradiFive Standard (Free) Plan",
};

async function loadTradiFiveLogoDataUrl(): Promise<string | null> {
  if (typeof window === "undefined" || typeof fetch === "undefined") {
    return null;
  }
  try {
    const resp = await fetch("/tf-logo.png");
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function formatDateDisplay(value?: string | Date | null): string {
  if (!value) return "--";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "--";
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

function computeBillingPeriodEnd(
  start?: string | Date | null,
  nextBilling?: string | Date | null,
  interval?: string
): string {
  if (nextBilling) return formatDateDisplay(nextBilling);
  const base = start ? new Date(start) : new Date();
  if (Number.isNaN(base.getTime())) return "--";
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
 * Generates an A4 Billing Receipt / Tax Invoice PDF via jsPDF using the real
 * TradiFive mark and exact pricing-card plan capabilities.
 */
export async function createBillingInvoicePdfDocument(data: BillingInvoiceData) {
  const [{ jsPDF }, logoDataUrl] = await Promise.all([
    import("jspdf"),
    loadTradiFiveLogoDataUrl(),
  ]);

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
  const planTitle = PLAN_TITLES[normalizedPlan] || PLAN_TITLES.starter;
  const includedFeatures = getPlanIncludedFeatures(normalizedPlan)
    .filter((item): item is Extract<typeof item, { type: "feature" }> => item.type === "feature" && item.included)
    .map((item) => item.text);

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

  // Subtle top rule
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 3, "F");

  // Header: real TradiFive logo on left, invoice reference on right
  let y = 15;
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, "PNG", marginX, y, 11.5, 11.5);
  }
  const brandX = logoDataUrl ? marginX + 14.5 : marginX;

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("TradiFive", brandX, y + 5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(100, 116, 139);
  doc.text("Trading Journal, Risk Guard & Broker Analytics", brandX, y + 9.8);
  doc.text("https://www.tradifive.in  |  support@tradifive.in", brandX, y + 13.8);

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("INVOICE / RECEIPT", pageWidth - marginX, y + 5, { align: "right" });

  doc.setFont("courier", "bold");
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(invoiceNumber, pageWidth - marginX, y + 10, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Issued: ${issueDate}`, pageWidth - marginX, y + 14.2, { align: "right" });

  const isRefunded = normalizedStatus.includes("REFUND");
  const isPaidLike =
    !isRefunded &&
    (normalizedStatus === "PAID" ||
      normalizedStatus === "ACTIVE" ||
      normalizedStatus === "CAPTURED" ||
      amountPaid > 0);
  const badgeText = isRefunded ? "REFUNDED" : isPaidLike ? "PAID" : normalizedStatus;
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
  const badgeWidth = Math.max(22, doc.getTextWidth(badgeText) + 9);
  doc.setFillColor(...badgeBg);
  doc.roundedRect(pageWidth - marginX - badgeWidth, y + 17, badgeWidth, 5.5, 2.5, 2.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...badgeFg);
  doc.text(badgeText, pageWidth - marginX - badgeWidth / 2, y + 20.8, { align: "center" });

  y = 42;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, pageWidth - marginX, y);

  // Two-column From / Billed To cards
  y = 48;
  const cardGap = 6;
  const halfWidth = (contentWidth - cardGap) / 2;
  const cardHeight = 34;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, y, halfWidth, cardHeight, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.3);
  doc.setTextColor(100, 116, 139);
  doc.text("BILLED FROM", marginX + 4.5, y + 6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.8);
  doc.setTextColor(15, 23, 42);
  doc.text("TradiFive", marginX + 4.5, y + 11.8);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.1);
  doc.setTextColor(71, 85, 105);
  doc.text("Trading Analytics & Journal SaaS", marginX + 4.5, y + 16.6);
  doc.text("SAC Code: 998314 (Digital Services)", marginX + 4.5, y + 21.2);
  doc.text("Billing Support: support@tradifive.in", marginX + 4.5, y + 25.8);
  doc.text("Website: https://www.tradifive.in", marginX + 4.5, y + 30.4);

  const rightCardX = marginX + halfWidth + cardGap;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(rightCardX, y, halfWidth, cardHeight, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.3);
  doc.setTextColor(100, 116, 139);
  doc.text("BILLED TO", rightCardX + 4.5, y + 6);

  const displayName =
    (data.customerName || "").trim() ||
    (data.customerUsername ? `@${data.customerUsername}` : "TradiFive Member");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.8);
  doc.setTextColor(15, 23, 42);
  doc.text(doc.splitTextToSize(displayName, halfWidth - 9)[0] || "TradiFive Member", rightCardX + 4.5, y + 11.8);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.1);
  doc.setTextColor(71, 85, 105);
  const handleLine = data.customerUsername
    ? `Username: @${data.customerUsername.replace(/^@/, "")}`
    : "Account: Registered Member";
  const emailLine = data.customerEmail ? `Email: ${data.customerEmail}` : "Email: Account Email";
  const uidShort = data.customerUserId
    ? `Account ID: ${data.customerUserId.slice(0, 8)}...${data.customerUserId.slice(-4)}`
    : "Account ID: Verified";
  doc.text(doc.splitTextToSize(handleLine, halfWidth - 9)[0], rightCardX + 4.5, y + 16.6);
  doc.text(doc.splitTextToSize(emailLine, halfWidth - 9)[0], rightCardX + 4.5, y + 21.2);
  doc.text(uidShort, rightCardX + 4.5, y + 25.8);
  doc.text(`Currency: ${(data.currency || "INR").toUpperCase()}`, rightCardX + 4.5, y + 30.4);

  // Payment metadata strip
  y = 88;
  const metaHeight = 17;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, y, contentWidth, metaHeight, 2, 2, "D");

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
      val: data.paymentId || "--",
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
    doc.setFontSize(6.6);
    doc.setTextColor(100, 116, 139);
    doc.text(col.label, cx, y + 5.5);

    doc.setFont(col.mono ? "courier" : "helvetica", "bold");
    doc.setFontSize(7.6);
    doc.setTextColor(15, 23, 42);
    const wrapped = doc.splitTextToSize(col.val, colW - 6.5);
    doc.text(wrapped[0] || "--", cx, y + 11.8);
  });

  // Itemized Line Table with ALL Pricing Card Features
  y = 112;
  const tableHeaderH = 8.5;
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(marginX, y, contentWidth, tableHeaderH, 1.5, 1.5, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(255, 255, 255);
  doc.text("DESCRIPTION & INCLUDED PLAN FEATURES", marginX + 4, y + 5.6);
  doc.text("CYCLE", marginX + 106, y + 5.6);
  doc.text("QTY", marginX + 132, y + 5.6, { align: "right" });
  doc.text("UNIT PRICE", marginX + 157, y + 5.6, { align: "right" });
  doc.text("AMOUNT", pageWidth - marginX - 4, y + 5.6, { align: "right" });

  const rowY = y + tableHeaderH;
  const featureLineHeight = 4.1;
  const rowHeight = 16 + includedFeatures.length * featureLineHeight;

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.rect(marginX, rowY, contentWidth, rowHeight, "D");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`${planTitle} - ${intervalLabel}`, marginX + 4, rowY + 6.8);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.7);
  doc.setTextColor(71, 85, 105);
  includedFeatures.forEach((line, idx) => {
    const cleanText = line.replace(/·/g, "|");
    const lineWrapped = doc.splitTextToSize(`- ${cleanText}`, 98);
    doc.text(lineWrapped[0] || `- ${cleanText}`, marginX + 5, rowY + 12.2 + idx * featureLineHeight);
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.1);
  doc.setTextColor(51, 65, 85);
  doc.text(
    data.billingInterval === "annually" ? "Annual" : normalizedPlan === "starter" ? "Free" : "Monthly",
    marginX + 106,
    rowY + 6.8
  );
  doc.text("1", marginX + 132, rowY + 6.8, { align: "right" });
  doc.text(formatInrAmount(subtotalAmount), marginX + 157, rowY + 6.8, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text(formatInrAmount(subtotalAmount), pageWidth - marginX - 4, rowY + 6.8, { align: "right" });

  // Totals & Notes aligned cleanly below table
  let sumY = rowY + rowHeight + 8;
  const sumBoxW = 82;
  const sumBoxX = pageWidth - marginX - sumBoxW;

  const drawSummaryRow = (label: string, val: string, color?: [number, number, number]) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.4);
    doc.setTextColor(...(color || [71, 85, 105]));
    doc.text(label, sumBoxX, sumY);
    doc.text(val, pageWidth - marginX, sumY, { align: "right" });
    sumY += 5.2;
  };

  drawSummaryRow("Subtotal", formatInrAmount(subtotalAmount));
  if (hasCouponDiscount && discountAmount > 0) {
    drawSummaryRow(
      `Promo (${String(data.couponCode).toUpperCase()} - ${data.discountPercent}% Off)`,
      `- ${formatInrAmount(discountAmount)}`,
      [5, 150, 105]
    );
  }
  drawSummaryRow("Taxes / GST", "INR 0.00 (Included)");

  doc.setDrawColor(203, 213, 225);
  doc.line(sumBoxX, sumY - 1.2, pageWidth - marginX, sumY - 1.2);
  sumY += 3;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(15, 23, 42);
  doc.roundedRect(sumBoxX - 3, sumY - 4.2, sumBoxW + 3, 10.5, 1.8, 1.8, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.2);
  doc.setTextColor(15, 23, 42);
  doc.text("TOTAL PAID", sumBoxX + 1, sumY + 2.2);
  doc.setFontSize(10.2);
  doc.text(formatInrAmount(amountPaid), pageWidth - marginX - 2, sumY + 2.2, { align: "right" });

  const noteY = rowY + rowHeight + 8;
  const noteW = contentWidth - sumBoxW - 10;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, noteY, noteW, 30, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(15, 23, 42);
  doc.text("BILLING & SUPPORT NOTES", marginX + 4, noteY + 5.8);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  const notesText = [
    amountPaid > 0
      ? `Payment settled via ${data.paymentMethod || "Razorpay"} and verified against account entitlements.`
      : "Zero-amount account tier update recorded by TradiFive Billing.",
    "Manage renewals or request a refund anytime in Settings -> Subscription.",
    data.paymentId
      ? `Reference Payment ID ${data.paymentId} when contacting support@tradifive.in.`
      : "Contact support@tradifive.in for billing or statement assistance.",
  ];
  let ny = noteY + 10.8;
  for (const n of notesText) {
    const lines = doc.splitTextToSize(n, noteW - 8);
    doc.text(lines, marginX + 4, ny);
    ny += lines.length * 3.5 + 1.1;
  }

  // Footer
  const footerY = pageHeight - 14;
  doc.setDrawColor(226, 232, 240);
  doc.line(marginX, footerY - 5, pageWidth - marginX, footerY - 5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(15, 23, 42);
  doc.text("TradiFive", marginX, footerY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.4);
  doc.setTextColor(100, 116, 139);
  doc.text(
    "Computer-generated billing receipt; no physical signature required.",
    marginX,
    footerY + 4
  );
  doc.text(`Invoice ${invoiceNumber}  |  Page 1 of 1`, pageWidth - marginX, footerY + 4, {
    align: "right",
  });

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
