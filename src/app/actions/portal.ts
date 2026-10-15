"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { quotes, bookings, shipments, pickupRequests, messageThreads, messages, supportTickets, ticketReplies, notifications, customerProfiles, users, documents, invoices, sessions } from "@/db/schema";
import { assertCustomer } from "@/lib/auth/guards";
import { safe, userError, formObject, type ActionState } from "@/lib/action";
import { generateReference } from "@/lib/ids";
import { notifyStaff } from "@/lib/notifications";
import { saveUpload } from "@/lib/storage";
import { recordPayment } from "@/lib/payments";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { DOCUMENT_TYPE_KEYS, TICKET_CATEGORIES } from "@/lib/constants";

/** Returns the shipment only if it belongs to the customer; otherwise null. */
async function ownedShipmentId(customerId: string, shipmentId: string | undefined | null) {
  if (!shipmentId) return null;
  const [s] = await db.select({ id: shipments.id }).from(shipments).where(and(eq(shipments.id, shipmentId), eq(shipments.customerId, customerId)));
  if (!s) userError("Shipment not found.");
  return s.id;
}

function throttle(key: string) {
  if (!rateLimit(key, 30, 60_000).ok) userError("You're doing that too often. Please wait a moment.");
}

export async function portalRespondQuote(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertCustomer();
    const o = formObject(fd);
    const [q] = await db.select().from(quotes).where(and(eq(quotes.id, o.quoteId ?? ""), eq(quotes.customerId, me.id)));
    if (!q) userError("Quote not found.");
    if (q.status !== "quoted") userError("This quote can no longer be changed.");
    if (q.validUntil && new Date(q.validUntil + "T23:59:59Z") < new Date()) userError("This quote has expired.");
    if (o.decision === "decline") {
      await db.update(quotes).set({ status: "declined", updatedAt: new Date() }).where(eq(quotes.id, q.id));
      await notifyStaff({ type: "quote_declined", title: `Quote ${q.reference} declined`, link: `/admin/quotes/${q.id}` });
    } else {
      const reference = generateReference("BK");
      await db.insert(bookings).values({ reference, quoteId: q.id, customerId: me.id, contactName: q.contactName, email: q.email, phone: q.phone, senderName: q.companyName ?? q.contactName, originCountry: q.originCountry, originCity: q.originCity, originAddress: q.originAddress, destinationCountry: q.destinationCountry, destinationCity: q.destinationCity, destinationAddress: q.destinationAddress, serviceLevel: q.serviceLevel, shipmentType: q.shipmentType, totalWeight: q.totalWeight, declaredValue: q.declaredValue, description: q.specialHandling, source: "portal" });
      await db.update(quotes).set({ status: "accepted", updatedAt: new Date() }).where(eq(quotes.id, q.id));
      await notifyStaff({ type: "booking_requested", title: `Quote ${q.reference} accepted — booking ${reference}`, link: "/admin/bookings" });
    }
    revalidatePath("/portal/quotes");
    return { ok: true, message: o.decision === "decline" ? "Quote declined." : "Quote accepted — a booking request has been sent to operations." };
  });
}

const pickupSchema = z.object({
  pickupDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a pickup date"),
  timeWindow: z.string().min(3).max(40),
  address: z.string().trim().min(3).max(300),
  city: z.string().trim().min(1).max(80),
  country: z.string().trim().min(2).max(80),
  contactName: z.string().trim().min(2).max(160),
  phone: z.string().trim().min(5).max(50),
  packageQuantity: z.coerce.number().int().min(1).max(999),
  packageInfo: z.string().trim().max(500).optional(),
  instructions: z.string().trim().max(1000).optional(),
  shipmentId: z.string().uuid().optional().or(z.literal("")),
});

export async function createPickupAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertCustomer();
    throttle(`pickup:${me.id}`);
    const d = pickupSchema.parse(formObject(fd));
    if (new Date(d.pickupDate + "T23:59:59Z") < new Date()) userError("Pickup date must be today or later.");
    const shipmentId = await ownedShipmentId(me.id, d.shipmentId || null);
    const reference = generateReference("PU");
    await db.insert(pickupRequests).values({ ...d, shipmentId, customerId: me.id, reference, packageInfo: d.packageInfo || null, instructions: d.instructions || null });
    await notifyStaff({ type: "pickup_requested", title: `Pickup request ${reference}`, body: `${d.city} · ${d.pickupDate} ${d.timeWindow}`, link: "/admin/pickups" });
    revalidatePath("/portal/pickups");
    return { ok: true, message: `Pickup request ${reference} submitted. You'll be notified when it is scheduled.` };
  });
}

export async function createThreadAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertCustomer();
    throttle(`msg:${me.id}`);
    const o = formObject(fd);
    const subject = z.string().trim().min(3).max(200).parse(o.subject);
    const body = z.string().trim().min(1).max(5000).parse(o.body);
    const shipmentId = await ownedShipmentId(me.id, o.shipmentId || null);
    const [th] = await db.insert(messageThreads).values({ customerId: me.id, shipmentId, subject }).returning();
    await db.insert(messages).values({ threadId: th.id, senderId: me.id, fromStaff: false, body });
    await notifyStaff({ type: "message_received", title: `New message from ${me.name}`, body: subject, link: `/admin/messages/${th.id}` });
    revalidatePath("/portal/messages");
    return { ok: true, message: "Message sent.", data: { threadId: th.id } };
  });
}

export async function replyThreadAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertCustomer();
    throttle(`msg:${me.id}`);
    const o = formObject(fd);
    const [th] = await db.select().from(messageThreads).where(and(eq(messageThreads.id, o.threadId ?? ""), eq(messageThreads.customerId, me.id)));
    if (!th) userError("Conversation not found.");
    const body = z.string().trim().min(1).max(5000).parse(o.body);
    let attachmentId: string | null = null;
    const file = fd.get("file");
    if (file instanceof File && file.size > 0) {
      const f = await saveUpload(file);
      const [doc] = await db.insert(documents).values({ ...f, customerId: me.id, shipmentId: th.shipmentId, type: "other", title: `Attachment: ${f.fileName}`, visibleToCustomer: true, uploadedById: me.id }).returning();
      attachmentId = doc.id;
    }
    await db.insert(messages).values({ threadId: th.id, senderId: me.id, fromStaff: false, body, attachmentId });
    await db.update(messageThreads).set({ lastMessageAt: new Date(), status: "open" }).where(eq(messageThreads.id, th.id));
    await notifyStaff({ type: "message_received", title: `Reply from ${me.name}`, body: th.subject, link: `/admin/messages/${th.id}` });
    revalidatePath(`/portal/messages/${th.id}`);
    return { ok: true };
  });
}

export async function createTicketAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertCustomer();
    throttle(`ticket:${me.id}`);
    const o = formObject(fd);
    const d = z.object({ category: z.enum(TICKET_CATEGORIES.map((c) => c.key) as [string, ...string[]]), subject: z.string().trim().min(3).max(200), body: z.string().trim().min(5).max(5000), priority: z.enum(["low", "normal", "high"]).default("normal") }).parse(o);
    const shipmentId = await ownedShipmentId(me.id, o.shipmentId || null);
    const reference = generateReference("TK");
    const [t] = await db.insert(supportTickets).values({ reference, customerId: me.id, shipmentId, category: d.category, subject: d.subject, priority: d.priority }).returning();
    await db.insert(ticketReplies).values({ ticketId: t.id, authorId: me.id, fromStaff: false, body: d.body });
    await notifyStaff({ type: "ticket_created", title: `Ticket ${reference}: ${d.subject}`, link: `/admin/tickets/${t.id}` });
    revalidatePath("/portal/support");
    return { ok: true, message: `Ticket ${reference} created. Our support team will respond shortly.` };
  });
}

export async function replyTicketAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertCustomer();
    throttle(`ticket:${me.id}`);
    const o = formObject(fd);
    const [t] = await db.select().from(supportTickets).where(and(eq(supportTickets.id, o.ticketId ?? ""), eq(supportTickets.customerId, me.id)));
    if (!t) userError("Ticket not found.");
    if (t.status === "closed") userError("This ticket is closed. Please open a new ticket.");
    const body = z.string().trim().min(1).max(5000).parse(o.body);
    await db.insert(ticketReplies).values({ ticketId: t.id, authorId: me.id, fromStaff: false, body });
    await db.update(supportTickets).set({ status: t.status === "waiting_customer" || t.status === "resolved" ? "open" : t.status, updatedAt: new Date() }).where(eq(supportTickets.id, t.id));
    await notifyStaff({ type: "ticket_reply", title: `Customer reply on ${t.reference}`, link: `/admin/tickets/${t.id}` });
    revalidatePath(`/portal/support/${t.id}`);
    return { ok: true };
  });
}

export async function markNotificationsReadAction() {
  const me = await assertCustomer();
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, me.id), isNull(notifications.readAt)));
  revalidatePath("/portal", "layout");
}

export async function updateProfileAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertCustomer();
    const d = z.object({ name: z.string().trim().min(2).max(160), phone: z.string().trim().max(50).optional(), address: z.string().trim().max(500).optional(), city: z.string().trim().max(80).optional() }).parse(formObject(fd));
    await db.update(users).set({ name: d.name, updatedAt: new Date() }).where(eq(users.id, me.id));
    await db.update(customerProfiles).set({ phone: d.phone || null, address: d.address || null, city: d.city || null }).where(eq(customerProfiles.userId, me.id));
    await audit({ actor: me, action: "customer.profile_updated", entity: "user", entityId: me.id, newValue: d });
    revalidatePath("/portal/profile");
    return { ok: true, message: "Profile updated." };
  });
}

export async function signOutOtherSessionsAction(_p: ActionState): Promise<ActionState> {
  return safe(async () => {
    const me = await assertCustomer();
    await db.delete(sessions).where(and(eq(sessions.userId, me.id), ne(sessions.id, me.sessionId)));
    await audit({ actor: me, action: "customer.sessions_revoked", entity: "user", entityId: me.id });
    revalidatePath("/portal/profile");
    return { ok: true, message: "All other sessions have been signed out." };
  });
}

export async function customerUploadDocumentAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertCustomer();
    throttle(`upload:${me.id}`);
    const o = formObject(fd);
    const shipmentId = await ownedShipmentId(me.id, o.shipmentId);
    const type = z.enum(DOCUMENT_TYPE_KEYS).parse(o.type);
    const file = fd.get("file");
    if (!(file instanceof File)) userError("Please choose a file.");
    const f = await saveUpload(file);
    await db.insert(documents).values({ ...f, shipmentId, customerId: me.id, type, title: o.title || f.fileName, visibleToCustomer: true, uploadedById: me.id });
    await notifyStaff({ type: "document_uploaded", title: `Customer uploaded ${f.fileName}`, link: `/admin/shipments/${shipmentId}` });
    revalidatePath(`/portal/shipments/${shipmentId}`);
    return { ok: true, message: "Document uploaded." };
  });
}

export async function submitPaymentNoticeAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertCustomer();
    throttle(`pay:${me.id}`);
    const o = formObject(fd);
    const [inv] = await db.select().from(invoices).where(and(eq(invoices.id, o.invoiceId ?? ""), eq(invoices.customerId, me.id)));
    if (!inv || inv.status === "draft") userError("Invoice not found.");
    if (["paid", "cancelled"].includes(inv.status)) userError("This invoice is not payable.");
    const amount = z.coerce.number().positive().max(inv.total - inv.amountPaid + 0.01, "Amount exceeds the balance due").parse(o.amount);
    const reference = z.string().trim().min(3, "Enter your bank transfer reference").max(160).parse(o.reference);
    await recordPayment({ invoiceId: inv.id, amount, method: "bank_transfer", provider: "manual_bank", status: "pending", reference, metadata: { submittedBy: "customer", customerId: me.id } });
    await notifyStaff({ type: "payment_notice", title: `Payment notice for ${inv.invoiceNumber}`, body: `Ref ${reference}`, link: "/admin/payments" });
    revalidatePath(`/portal/invoices/${inv.id}`);
    return { ok: true, message: "Thank you — your payment notice has been submitted and will be confirmed by our finance team." };
  });
}
