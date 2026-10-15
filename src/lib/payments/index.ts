import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { invoices, payments } from "@/db/schema";
import { generateReference } from "@/lib/ids";
import { notifyUser } from "@/lib/notifications";
import { money } from "@/lib/format";

/**
 * Payment service layer. Frontend never talks to providers directly; it calls server actions
 * that go through this module. To add a new provider (Stripe, a crypto gateway such as
 * Coinbase Commerce / BTCPay, etc.), implement PaymentProvider and register it below.
 * Raw card data is never stored — card providers must use hosted checkout / tokenisation.
 */
export type PaymentMethod = "card" | "bank_transfer" | "gateway" | "crypto" | "cash";

export interface InitiateResult {
  status: "pending" | "requires_action" | "completed" | "unavailable";
  providerReference?: string;
  redirectUrl?: string;
  instructions?: string;
}

export interface PaymentProvider {
  id: string;
  method: PaymentMethod;
  label: string;
  isEnabled(): boolean;
  initiate(p: { invoiceNumber: string; amount: number; currency: string; customerEmail: string }): Promise<InitiateResult>;
}

const bankTransfer: PaymentProvider = {
  id: "manual_bank",
  method: "bank_transfer",
  label: "Bank Transfer",
  isEnabled: () => true,
  async initiate({ invoiceNumber, amount, currency }) {
    return {
      status: "pending",
      instructions: `Transfer ${money(amount, currency)} quoting reference ${invoiceNumber}. Bank: Meridian Trade Bank · IBAN GB00 MERI 0000 0000 0000 00 · SWIFT MERIGB2L. Your payment will be confirmed by our finance team.`,
    };
  },
};

const cardGateway: PaymentProvider = {
  id: "card_gateway",
  method: "card",
  label: "Card Payment",
  isEnabled: () => Boolean(process.env.CARD_GATEWAY_SECRET_KEY),
  async initiate() {
    // Integration point: create a hosted checkout session and return redirectUrl.
    return { status: "unavailable", instructions: "Card payments are not yet enabled." };
  },
};

const cryptoGateway: PaymentProvider = {
  id: "crypto_gateway",
  method: "crypto",
  label: "Cryptocurrency",
  isEnabled: () => Boolean(process.env.CRYPTO_GATEWAY_API_KEY),
  async initiate() {
    // Integration point: create a crypto charge and return redirectUrl / wallet instructions.
    return { status: "unavailable", instructions: "Cryptocurrency payments are not yet enabled." };
  },
};

export const PROVIDERS: PaymentProvider[] = [bankTransfer, cardGateway, cryptoGateway];
export const getProvider = (id: string) => PROVIDERS.find((p) => p.id === id);
export const availableProviders = () => PROVIDERS.map((p) => ({ id: p.id, label: p.label, method: p.method, enabled: p.isEnabled() }));

/** Recalculate invoice paid amount and status from completed payments. */
export async function reconcileInvoice(invoiceId: string) {
  const [inv] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
  if (!inv) return;
  const [{ paid }] = await db
    .select({ paid: sql<string>`coalesce(sum(${payments.amount}),0)` })
    .from(payments)
    .where(and(eq(payments.invoiceId, invoiceId), eq(payments.status, "completed")));
  const amountPaid = Number(paid);
  let status = inv.status;
  if (inv.status !== "cancelled" && inv.status !== "draft") {
    if (amountPaid >= inv.total && inv.total > 0) status = "paid";
    else if (amountPaid > 0) status = "partially_paid";
    else if (inv.dueDate && new Date(inv.dueDate) < new Date()) status = "overdue";
    else status = inv.status === "paid" || inv.status === "partially_paid" ? "pending_payment" : inv.status;
  }
  await db.update(invoices).set({ amountPaid, status, updatedAt: new Date() }).where(eq(invoices.id, invoiceId));
  return { amountPaid, status, previousStatus: inv.status };
}

export async function recordPayment(p: {
  invoiceId: string;
  amount: number;
  method: PaymentMethod;
  provider: string;
  status: "pending" | "completed" | "failed" | "refunded";
  reference?: string | null;
  recordedById?: string | null;
  metadata?: Record<string, unknown>;
}) {
  const [inv] = await db.select().from(invoices).where(eq(invoices.id, p.invoiceId));
  if (!inv) throw new Error("Invoice not found");
  const [row] = await db
    .insert(payments)
    .values({
      transactionId: generateReference("TXN"),
      customerId: inv.customerId,
      invoiceId: inv.id,
      amount: p.amount,
      currency: inv.currency,
      method: p.method,
      provider: p.provider,
      status: p.status,
      reference: p.reference ?? null,
      metadata: p.metadata ?? {},
      recordedById: p.recordedById ?? null,
      processedAt: p.status === "completed" ? new Date() : null,
    })
    .returning();
  const result = await reconcileInvoice(inv.id);
  if (p.status === "completed") {
    await notifyUser(inv.customerId, {
      type: "payment_received",
      title: `Payment received for ${inv.invoiceNumber}`,
      body: `${money(p.amount, inv.currency)} received.`,
      link: `/portal/invoices/${inv.id}`,
      email: { template: "payment_received", data: { invoiceNumber: inv.invoiceNumber, amount: money(p.amount, inv.currency) } },
    });
  }
  return { payment: row, invoice: result };
}

export async function updatePaymentStatus(paymentId: string, status: "pending" | "completed" | "failed" | "refunded") {
  const [pay] = await db.select().from(payments).where(eq(payments.id, paymentId));
  if (!pay) throw new Error("Payment not found");
  await db.update(payments).set({ status, processedAt: status === "completed" ? new Date() : pay.processedAt }).where(eq(payments.id, paymentId));
  await reconcileInvoice(pay.invoiceId);
  if (status === "completed" && pay.status !== "completed") {
    await notifyUser(pay.customerId, { type: "payment_received", title: "Payment confirmed", body: `${money(pay.amount, pay.currency)} confirmed.`, link: `/portal/invoices/${pay.invoiceId}` });
  }
  return pay;
}
