"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { invoices, invoiceItems, users, shipments } from "@/db/schema";
import { assertStaff } from "@/lib/auth/guards";
import { safe, userError, formObject, type ActionState } from "@/lib/action";
import { generateReference } from "@/lib/ids";
import { recordPayment, updatePaymentStatus, reconcileInvoice, type PaymentMethod } from "@/lib/payments";
import { audit } from "@/lib/audit";
import { notifyUser } from "@/lib/notifications";
import { money, fmtDate, isoDate } from "@/lib/format";
import { getContent } from "@/lib/content";
import { appUrl } from "@/lib/request";
import { INVOICE_STATUSES, PAYMENT_STATUSES } from "@/lib/constants";

const num = z.coerce.number().min(0).max(1e9).default(0);

function computeTotals(d: { shippingCharge: number; handlingFee: number; customsFees: number; insurance: number; discount: number; taxRate: number }) {
  const sub = d.shippingCharge + d.handlingFee + d.customsFees + d.insurance;
  const taxable = Math.max(0, sub - d.discount);
  const taxAmount = Math.round(taxable * d.taxRate) / 100;
  return { taxAmount, total: Math.round((taxable + taxAmount) * 100) / 100 };
}

export async function createInvoiceAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  let id = "";
  const res = await safe(async () => {
    const me = await assertStaff("invoices.manage");
    const o = formObject(fd);
    const settings = await getContent("settings");
    const d = z.object({
      customerId: z.string().uuid("Select a customer"), shipmentId: z.string().uuid().optional().or(z.literal("")),
      description: z.string().trim().max(500).optional(), currency: z.string().length(3).default("USD"),
      shippingCharge: num, handlingFee: num, customsFees: num, insurance: num, discount: num, taxRate: z.coerce.number().min(0).max(100).default(settings.taxRate),
      dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")), notes: z.string().trim().max(2000).optional(),
    }).parse(o);
    const [c] = await db.select().from(users).where(and(eq(users.id, d.customerId), eq(users.userType, "customer")));
    if (!c) userError("Customer not found.");
    if (d.shipmentId) {
      const [s] = await db.select().from(shipments).where(and(eq(shipments.id, d.shipmentId), eq(shipments.customerId, c.id)));
      if (!s) userError("Shipment does not belong to this customer.");
    }
    const t = computeTotals(d);
    const [inv] = await db.insert(invoices).values({
      invoiceNumber: generateReference("INV"), customerId: c.id, shipmentId: d.shipmentId || null, description: d.description || null, currency: d.currency,
      shippingCharge: d.shippingCharge, handlingFee: d.handlingFee, customsFees: d.customsFees, insurance: d.insurance, discount: d.discount, taxRate: d.taxRate, ...t,
      status: "draft", dueDate: d.dueDate || isoDate(new Date(Date.now() + settings.invoiceDueDays * 86400000)), notes: d.notes || null,
    }).returning();
    const items = [["Freight / shipping charge", "shipping", d.shippingCharge], ["Handling fee", "handling", d.handlingFee], ["Customs-related fees", "customs", d.customsFees], ["Cargo insurance", "insurance", d.insurance]] as const;
    const rows = items.filter(([, , v]) => v > 0).map(([desc, cat, v]) => ({ invoiceId: inv.id, description: desc, category: cat, quantity: 1, unitPrice: v, amount: v }));
    if (rows.length) await db.insert(invoiceItems).values(rows);
    await audit({ actor: me, action: "invoice.created", entity: "invoice", entityId: inv.id, newValue: { invoiceNumber: inv.invoiceNumber, total: t.total } });
    id = inv.id;
    return { ok: true };
  });
  if (res?.ok) redirect(`/admin/invoices/${id}`);
  return res;
}

export async function updateInvoiceAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("invoices.manage");
    const o = formObject(fd);
    const [inv] = await db.select().from(invoices).where(eq(invoices.id, o.id ?? ""));
    if (!inv) userError("Invoice not found.");
    if (o.intent === "status") {
      const status = z.enum(INVOICE_STATUSES).parse(o.status);
      const issueDate = ["issued", "pending_payment"].includes(status) && !inv.issueDate ? isoDate(new Date()) : inv.issueDate;
      await db.update(invoices).set({ status, issueDate, updatedAt: new Date() }).where(eq(invoices.id, inv.id));
      if (["issued", "pending_payment"].includes(status) && inv.status === "draft") {
        await notifyUser(inv.customerId, { type: "invoice_issued", title: `Invoice ${inv.invoiceNumber} issued`, body: money(inv.total, inv.currency), link: `/portal/invoices/${inv.id}`, email: { template: "invoice_notification", data: { invoiceNumber: inv.invoiceNumber, total: money(inv.total, inv.currency), dueDate: fmtDate(inv.dueDate), url: `${appUrl()}/portal/invoices/${inv.id}` } } });
      }
      if (status === "overdue" && inv.status !== "overdue") await notifyUser(inv.customerId, { type: "payment_overdue", title: `Invoice ${inv.invoiceNumber} is overdue`, link: `/portal/invoices/${inv.id}` });
      await audit({ actor: me, action: "invoice.status_changed", entity: "invoice", entityId: inv.id, previousValue: { status: inv.status }, newValue: { status } });
    } else {
      if (!["draft", "issued", "pending_payment"].includes(inv.status)) userError("Only draft or unpaid invoices can be edited.");
      const d = z.object({ shippingCharge: num, handlingFee: num, customsFees: num, insurance: num, discount: num, taxRate: z.coerce.number().min(0).max(100), dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), description: z.string().trim().max(500).optional(), notes: z.string().trim().max(2000).optional() }).parse(o);
      const t = computeTotals(d);
      await db.update(invoices).set({ ...d, ...t, description: d.description || null, notes: d.notes || null, updatedAt: new Date() }).where(eq(invoices.id, inv.id));
      await db.delete(invoiceItems).where(eq(invoiceItems.invoiceId, inv.id));
      const items = [["Freight / shipping charge", "shipping", d.shippingCharge], ["Handling fee", "handling", d.handlingFee], ["Customs-related fees", "customs", d.customsFees], ["Cargo insurance", "insurance", d.insurance]] as const;
      const rows = items.filter(([, , v]) => v > 0).map(([desc, cat, v]) => ({ invoiceId: inv.id, description: desc, category: cat, quantity: 1, unitPrice: v, amount: v }));
      if (rows.length) await db.insert(invoiceItems).values(rows);
      await reconcileInvoice(inv.id);
      await audit({ actor: me, action: "invoice.modified", entity: "invoice", entityId: inv.id, previousValue: { total: inv.total, taxRate: inv.taxRate, discount: inv.discount }, newValue: { total: t.total, taxRate: d.taxRate, discount: d.discount } });
    }
    revalidatePath(`/admin/invoices/${inv.id}`);
    return { ok: true, message: "Invoice updated." };
  });
}

export async function recordPaymentAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("payments.manage");
    const o = formObject(fd);
    const d = z.object({ invoiceId: z.string().uuid(), amount: z.coerce.number().positive(), method: z.enum(["card", "bank_transfer", "gateway", "crypto", "cash"]), status: z.enum(PAYMENT_STATUSES).default("completed"), reference: z.string().trim().max(160).optional(), provider: z.string().trim().max(48).optional() }).parse(o);
    const { payment } = await recordPayment({ invoiceId: d.invoiceId, amount: d.amount, method: d.method as PaymentMethod, provider: d.provider || "manual", status: d.status, reference: d.reference || null, recordedById: me.id });
    await audit({ actor: me, action: "payment.recorded", entity: "payment", entityId: payment.id, newValue: { amount: d.amount, method: d.method, status: d.status, invoiceId: d.invoiceId } });
    revalidatePath(`/admin/invoices/${d.invoiceId}`);
    revalidatePath("/admin/payments");
    return { ok: true, message: `Payment ${payment.transactionId} recorded.` };
  });
}

export async function updatePaymentAction(fd: FormData) {
  const me = await assertStaff("payments.manage");
  const id = String(fd.get("id"));
  const status = z.enum(PAYMENT_STATUSES).parse(fd.get("status"));
  const prev = await updatePaymentStatus(id, status);
  await audit({ actor: me, action: "payment.updated", entity: "payment", entityId: id, previousValue: { status: prev.status }, newValue: { status } });
  revalidatePath("/admin/payments");
  revalidatePath(`/admin/invoices/${prev.invoiceId}`);
}
