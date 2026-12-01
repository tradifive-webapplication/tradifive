// @vitest-environment node
import { describe, it, expect } from "vitest";
import { generateBillingInvoicePdfBytes } from "../utils/billingInvoicePdf";

describe("Enterprise Billing PDF Invoice Generator", () => {
  it("generates a valid PDF binary with invoice number and detailed metadata", async () => {
    const { bytes, filename, invoiceNumber } = await generateBillingInvoicePdfBytes({
      invoiceId: "47c513d5-8ee1-4f00-9abc-111122223333",
      plan: "pro",
      status: "paid",
      amountInr: 1,
      currency: "INR",
      billingInterval: "monthly",
      createdAt: "2026-12-01T17:37:51.000Z",
      nextBillingAt: "2026-12-31T17:37:51.000Z",
      paymentId: "pay_U6rqK0tz9zuz3G",
      orderId: "order_U6rjl0E2jhdunX",
      paymentMethod: "Razorpay Secure Checkout",
      customerName: "Nikhil Harake",
      customerUsername: "nikhilharake",
      customerEmail: "nikhil@tradifive.in",
      customerUserId: "3020aa99-a31c-4b98-89c2-816004523868",
    });

    const header = Buffer.from(bytes.slice(0, 8)).toString("ascii");
    expect(header.startsWith("%PDF-")).toBe(true);
    expect(bytes.byteLength).toBeGreaterThan(1500);
    expect(invoiceNumber).toBe("TF-INV-202612-47C513D5");
    expect(filename).toBe("TradiFive_Invoice_TF-INV-202612-47C513D5.pdf");
  });

  it("handles Elite annual subscriptions with promo discounts and zero-amount transitions cleanly", async () => {
    const eliteRes = await generateBillingInvoicePdfBytes({
      invoiceId: "inv_elite_001",
      plan: "elite",
      status: "paid",
      amountInr: 22838,
      billingInterval: "annually",
      couponCode: "XMAS15",
      discountPercent: 15,
      paymentId: "pay_EliteTest123",
    });
    expect(Buffer.from(eliteRes.bytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");
    expect(eliteRes.bytes.byteLength).toBeGreaterThan(1500);

    const freeRes = await generateBillingInvoicePdfBytes({
      invoiceId: "free_001",
      plan: "starter",
      status: "downgraded",
      amountInr: 0,
    });
    expect(Buffer.from(freeRes.bytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");
  });
});
