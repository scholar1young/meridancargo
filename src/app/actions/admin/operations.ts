"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { shipments, quotes, quoteItems, bookings, pickupRequests, documents, shipmentEvents, users } from "@/db/schema";
import { assertStaff } from "@/lib/auth/guards";
import { safe, userError, formObject, checkbox, type ActionState } from "@/lib/action";
import { SHIPMENT_STATUS_KEYS, SERVICE_LEVEL_KEYS, SHIPMENT_TYPE_KEYS, DOCUMENT_TYPE_KEYS, PICKUP_STATUSES, shipmentStatusLabel } from "@/lib/constants";
import { createShipmentRecord } from "@/lib/shipments";
import { addShipmentEvent } from "@/lib/tracking";
import { audit } from "@/lib/audit";
import { notifyUser } from "@/lib/notifications";
import { sendEmail } from "@/lib/email";
import { saveUpload, deleteUpload } from "@/lib/storage";
import { appUrl } from "@/lib/request";
import { getContent } from "@/lib/content";
import { money, fmtDate, isoDate } from "@/lib/format";

const optStr = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const dateOpt = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")).transform((v) => v || null);

const shipmentSchema = z.object({
  customerId: z.string().uuid().optional().or(z.literal("")).transform((v) => v || null),
  senderName: optStr(160), senderPhone: optStr(50), recipientName: optStr(160), recipientPhone: optStr(50),
  originCountry: z.string().trim().min(2).max(80), originCity: z.string().trim().min(1).max(80), originAddress: optStr(300),
  destinationCountry: z.string().trim().min(2).max(80), destinationCity: z.string().trim().min(1).max(80), destinationAddress: optStr(300),
  serviceLevel: z.enum(SERVICE_LEVEL_KEYS), shipmentType: z.enum(SHIPMENT_TYPE_KEYS), carrier: optStr(120),
  totalWeight: z.coerce.number().positive().max(1_000_000), chargeableWeight: z.coerce.number().min(0).max(1_000_000).optional(),
  declaredValue: z.coerce.number().min(0).max(1e9).default(0), currency: z.string().length(3).default("USD"),
  estimatedDelivery: dateOpt, internalNotes: optStr(5000), customerNotes: optStr(2000),
  packageCount: z.coerce.number().int().min(1).max(9999).default(1), packageDescription: optStr(300),
  lengthCm: z.coerce.number().min(0).default(0), widthCm: z.coerce.number().min(0).default(0), heightCm: z.coerce.number().min(0).default(0),
});

async function assertCustomerId(id: string | null) {
  if (!id) return;
  const [c] = await db.select({ id: users.id }).from(users).where(and(eq(users.id, id), eq(users.userType, "customer")));
  if (!c) userError("Selected customer does not exist.");
}

export async function createShipmentAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  let id = "";
  const res = await safe(async () => {
    const me = await assertStaff("shipments.manage");
    const d = shipmentSchema.parse(formObject(fd));
    await assertCustomerId(d.customerId);
    const { packageCount, packageDescription, lengthCm, widthCm, heightCm, ...rest } = d;
    const s = await createShipmentRecord({ ...rest, packages: [{ quantity: packageCount, description: packageDescription, weightKg: d.totalWeight, lengthCm, widthCm, heightCm }] }, me.id);
    await audit({ actor: me, action: "shipment.created", entity: "shipment", entityId: s.id, newValue: { trackingNumber: s.trackingNumber } });
    id = s.id;
    return { ok: true };
  });
  if (res?.ok) redirect(`/admin/shipments/${id}`);
  return res;
}

export async function updateShipmentAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("shipments.manage");
    const o = formObject(fd);
    const [prev] = await db.select().from(shipments).where(eq(shipments.id, o.id ?? ""));
    if (!prev) userError("Shipment not found.");
    const d = shipmentSchema.omit({ packageCount: true, packageDescription: true, lengthCm: true, widthCm: true, heightCm: true }).parse(o);
    await assertCustomerId(d.customerId);
    // trackingNumber and reference are intentionally not updatable.
    await db.update(shipments).set({ ...d, chargeableWeight: d.chargeableWeight ?? prev.chargeableWeight, updatedAt: new Date() }).where(eq(shipments.id, prev.id));
    const changed = Object.fromEntries(Object.entries(d).filter(([k, v]) => String((prev as Record<string, unknown>)[k] ?? "") !== String(v ?? "")));
    await audit({ actor: me, action: "shipment.updated", entity: "shipment", entityId: prev.id, previousValue: Object.fromEntries(Object.keys(changed).map((k) => [k, (prev as Record<string, unknown>)[k]])), newValue: changed });
    revalidatePath(`/admin/shipments/${prev.id}`);
    return { ok: true, message: "Shipment updated." };
  });
}

export async function addTrackingEventAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("tracking.manage");
    const o = formObject(fd);
    const status = z.enum(SHIPMENT_STATUS_KEYS).parse(o.status);
    const location = z.string().trim().max(160).optional().parse(o.location);
    const description = z.string().trim().max(1000).optional().parse(o.description);
    const isPublic = o.visibility !== "private";
    const occurredAt = o.occurredAt ? new Date(o.occurredAt) : new Date();
    if (isNaN(occurredAt.getTime())) userError("Invalid event time.");
    const { previousStatus } = await addShipmentEvent({ shipmentId: o.shipmentId ?? "", status, location: location || null, description: description || null, isPublic, occurredAt, actorId: me.id, updateShipment: isPublic });
    await audit({ actor: me, action: isPublic ? "shipment.status_changed" : "shipment.internal_event_added", entity: "shipment", entityId: o.shipmentId, previousValue: { status: previousStatus }, newValue: { status, location, isPublic } });
    revalidatePath(`/admin/shipments/${o.shipmentId}`);
    return { ok: true, message: `Tracking event “${shipmentStatusLabel(status)}” added${isPublic ? " and customer notified" : " (internal only)"}.` };
  });
}

export async function toggleEventVisibilityAction(fd: FormData) {
  const me = await assertStaff("tracking.manage");
  const id = String(fd.get("eventId"));
  const [ev] = await db.select().from(shipmentEvents).where(eq(shipmentEvents.id, id));
  if (!ev) return;
  await db.update(shipmentEvents).set({ isPublic: !ev.isPublic }).where(eq(shipmentEvents.id, id));
  await audit({ actor: me, action: "shipment.event_visibility_changed", entity: "shipment_event", entityId: id, previousValue: { isPublic: ev.isPublic }, newValue: { isPublic: !ev.isPublic } });
  revalidatePath(`/admin/shipments/${ev.shipmentId}`);
}

export async function updateQuoteAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("quotes.manage");
    const o = formObject(fd);
    const [q] = await db.select().from(quotes).where(eq(quotes.id, o.id ?? ""));
    if (!q) userError("Quote not found.");
    const intent = o.intent;
    if (intent === "review") {
      await db.update(quotes).set({ status: "under_review", reviewedById: me.id, internalNotes: o.internalNotes || q.internalNotes, updatedAt: new Date() }).where(eq(quotes.id, q.id));
      if (q.customerId) await notifyUser(q.customerId, { type: "quote_reviewed", title: `Quote ${q.reference} is under review`, link: "/portal/quotes" });
    } else if (intent === "send") {
      const price = z.coerce.number().positive("Enter the final price").parse(o.quotedPrice);
      const settings = await getContent("settings");
      const validUntil = o.validUntil && /^\d{4}-\d{2}-\d{2}$/.test(o.validUntil) ? o.validUntil : isoDate(new Date(Date.now() + settings.quoteValidityDays * 86400000));
      await db.update(quotes).set({ status: "quoted", quotedPrice: price, validUntil, quoteNotes: o.quoteNotes || null, internalNotes: o.internalNotes || q.internalNotes, reviewedById: me.id, updatedAt: new Date() }).where(eq(quotes.id, q.id));
      const url = q.customerId ? `${appUrl()}/portal/quotes` : `${appUrl()}/quote/status?ref=${q.reference}&t=${q.accessToken}`;
      await sendEmail(q.email, "quote_response", { name: q.contactName, reference: q.reference, price: money(price, q.currency), validUntil: fmtDate(validUntil), notes: o.quoteNotes, url });
      if (q.customerId) await notifyUser(q.customerId, { type: "quote_approved", title: `Your quote ${q.reference} is ready`, body: money(price, q.currency), link: "/portal/quotes" });
    } else if (intent === "reject") {
      await db.update(quotes).set({ status: "rejected", quoteNotes: o.quoteNotes || q.quoteNotes, reviewedById: me.id, updatedAt: new Date() }).where(eq(quotes.id, q.id));
      if (q.customerId) await notifyUser(q.customerId, { type: "quote_rejected", title: `Quote ${q.reference} could not be fulfilled`, body: o.quoteNotes, link: "/portal/quotes" });
    } else if (intent === "notes") {
      await db.update(quotes).set({ internalNotes: o.internalNotes || null, updatedAt: new Date() }).where(eq(quotes.id, q.id));
    } else userError("Unknown action.");
    await audit({ actor: me, action: `quote.${intent}`, entity: "quote", entityId: q.id, previousValue: { status: q.status, quotedPrice: q.quotedPrice }, newValue: { quotedPrice: o.quotedPrice, intent } });
    revalidatePath(`/admin/quotes/${q.id}`);
    return { ok: true, message: { review: "Marked as under review.", send: "Quote sent to customer.", reject: "Quote rejected.", notes: "Notes saved." }[intent] };
  });
}

/** Converts an accepted quote or approved booking into a confirmed shipment. */
export async function convertToShipmentAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  let id = "";
  const res = await safe(async () => {
    const me = await assertStaff("bookings.manage");
    await assertStaff("shipments.manage");
    const o = formObject(fd);
    const customerId = o.customerId || null;
    await assertCustomerId(customerId);
    if (o.bookingId) {
      const [b] = await db.select().from(bookings).where(eq(bookings.id, o.bookingId));
      if (!b) userError("Booking not found.");
      if (b.status === "converted") userError("Already converted.");
      const q = b.quoteId ? (await db.select().from(quotes).where(eq(quotes.id, b.quoteId)))[0] : undefined;
      const items = q ? await db.select().from(quoteItems).where(eq(quoteItems.quoteId, q.id)) : [];
      const s = await createShipmentRecord({
        customerId: customerId ?? b.customerId, quoteId: b.quoteId, bookingId: b.id, senderName: b.senderName ?? b.contactName, senderPhone: b.phone, recipientName: b.recipientName, recipientPhone: b.recipientPhone,
        originCountry: b.originCountry, originCity: b.originCity, originAddress: b.originAddress, destinationCountry: b.destinationCountry, destinationCity: b.destinationCity, destinationAddress: b.destinationAddress,
        serviceLevel: b.serviceLevel, shipmentType: b.shipmentType, totalWeight: b.totalWeight || 1, chargeableWeight: q?.chargeableWeight ?? b.totalWeight, declaredValue: b.declaredValue, currency: q?.currency ?? "USD",
        estimatedDelivery: o.estimatedDelivery || null, carrier: o.carrier || null,
        packages: items.length ? items.map((i) => ({ quantity: i.quantity, description: i.description, weightKg: i.weightKg, lengthCm: i.lengthCm, widthCm: i.widthCm, heightCm: i.heightCm })) : [{ quantity: b.packageCount, description: b.description, weightKg: b.totalWeight || 1 }],
        notifyEmail: b.email, notifyName: b.contactName,
      }, me.id);
      await addShipmentEvent({ shipmentId: s.id, status: "booking_confirmed", location: `${b.originCity}, ${b.originCountry}`, actorId: me.id });
      await db.update(bookings).set({ status: "converted", shipmentId: s.id, customerId: customerId ?? b.customerId, updatedAt: new Date() }).where(eq(bookings.id, b.id));
      if (b.quoteId) await db.update(quotes).set({ status: "converted", updatedAt: new Date() }).where(eq(quotes.id, b.quoteId));
      await audit({ actor: me, action: "booking.converted", entity: "booking", entityId: b.id, newValue: { shipmentId: s.id, trackingNumber: s.trackingNumber } });
      id = s.id;
    } else userError("Nothing to convert.");
    return { ok: true };
  });
  if (res?.ok) redirect(`/admin/shipments/${id}`);
  return res;
}

export async function updateBookingStatusAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("bookings.manage");
    const o = formObject(fd);
    const status = z.enum(["approved", "rejected", "cancelled"]).parse(o.status);
    const [b] = await db.select().from(bookings).where(eq(bookings.id, o.id ?? ""));
    if (!b) userError("Booking not found.");
    await db.update(bookings).set({ status, adminNotes: o.adminNotes || b.adminNotes, updatedAt: new Date() }).where(eq(bookings.id, b.id));
    if (b.customerId) await notifyUser(b.customerId, { type: `booking_${status}`, title: `Booking ${b.reference} ${status}`, body: o.adminNotes, link: "/portal/book" });
    await audit({ actor: me, action: `booking.${status}`, entity: "booking", entityId: b.id, previousValue: { status: b.status }, newValue: { status } });
    revalidatePath("/admin/bookings");
    return { ok: true, message: `Booking ${status}.` };
  });
}

export async function updatePickupAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("pickups.manage");
    const o = formObject(fd);
    const [p] = await db.select().from(pickupRequests).where(eq(pickupRequests.id, o.id ?? ""));
    if (!p) userError("Pickup not found.");
    const status = z.enum(PICKUP_STATUSES).parse(o.status);
    const pickupDate = /^\d{4}-\d{2}-\d{2}$/.test(o.pickupDate ?? "") ? o.pickupDate! : p.pickupDate;
    const upd = { status, pickupDate, timeWindow: o.timeWindow || p.timeWindow, assignedAgent: o.assignedAgent || null, adminNotes: o.adminNotes || null, updatedAt: new Date() };
    await db.update(pickupRequests).set(upd).where(eq(pickupRequests.id, p.id));
    if (p.customerId && (status !== p.status || pickupDate !== p.pickupDate || upd.timeWindow !== p.timeWindow)) {
      await notifyUser(p.customerId, { type: "pickup_scheduled", title: `Pickup ${p.reference}: ${status}`, body: `${fmtDate(pickupDate)} ${upd.timeWindow}`, link: "/portal/pickups", email: ["approved", "assigned", "completed", "failed"].includes(status) ? { template: "pickup_confirmation", data: { reference: p.reference, status, date: fmtDate(pickupDate), window: upd.timeWindow, agent: upd.assignedAgent } } : undefined });
    }
    if (status === "completed" && p.shipmentId && p.status !== "completed") await addShipmentEvent({ shipmentId: p.shipmentId, status: "picked_up", location: `${p.city}, ${p.country}`, actorId: me.id });
    await audit({ actor: me, action: "pickup.updated", entity: "pickup", entityId: p.id, previousValue: { status: p.status, pickupDate: p.pickupDate, agent: p.assignedAgent }, newValue: upd });
    revalidatePath("/admin/pickups");
    return { ok: true, message: "Pickup updated." };
  });
}

export async function uploadDocumentAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("documents.manage");
    const o = formObject(fd);
    const type = z.enum(DOCUMENT_TYPE_KEYS).parse(o.type);
    const file = fd.get("file");
    if (!(file instanceof File)) userError("Choose a file.");
    const [s] = await db.select().from(shipments).where(eq(shipments.id, o.shipmentId ?? ""));
    if (!s) userError("Shipment not found.");
    const visible = checkbox(fd, "visibleToCustomer");
    const f = await saveUpload(file);
    if (o.replaceId) {
      const [old] = await db.select().from(documents).where(and(eq(documents.id, o.replaceId), eq(documents.shipmentId, s.id)));
      if (!old) userError("Document to replace not found.");
      await deleteUpload(old.storageKey);
      await db.update(documents).set({ ...f, type, title: o.title || old.title, visibleToCustomer: visible, version: old.version + 1, uploadedById: me.id, updatedAt: new Date() }).where(eq(documents.id, old.id));
      await audit({ actor: me, action: "document.replaced", entity: "document", entityId: old.id, previousValue: { fileName: old.fileName, version: old.version }, newValue: { fileName: f.fileName } });
    } else {
      const [doc] = await db.insert(documents).values({ ...f, type, title: o.title || f.fileName, shipmentId: s.id, customerId: s.customerId, visibleToCustomer: visible, uploadedById: me.id }).returning();
      await audit({ actor: me, action: "document.uploaded", entity: "document", entityId: doc.id, newValue: { fileName: f.fileName, type, shipment: s.trackingNumber } });
      if (s.customerId && visible) await notifyUser(s.customerId, { type: "document_available", title: `New document for ${s.trackingNumber}`, body: o.title || f.fileName, link: `/portal/shipments/${s.id}` });
    }
    revalidatePath(`/admin/shipments/${s.id}`);
    revalidatePath("/admin/documents");
    return { ok: true, message: o.replaceId ? "Document replaced." : "Document uploaded." };
  });
}

export async function updateDocumentAction(fd: FormData) {
  const me = await assertStaff("documents.manage");
  const id = String(fd.get("id"));
  const [d] = await db.select().from(documents).where(eq(documents.id, id));
  if (!d) return;
  if (fd.get("intent") === "delete") {
    await deleteUpload(d.storageKey);
    await db.delete(documents).where(eq(documents.id, id));
    await audit({ actor: me, action: "document.deleted", entity: "document", entityId: id, previousValue: { fileName: d.fileName, title: d.title } });
  } else {
    const type = z.enum(DOCUMENT_TYPE_KEYS).catch(d.type as never).parse(fd.get("type") ?? d.type);
    const visibleToCustomer = fd.get("visibleToCustomer") === "on";
    await db.update(documents).set({ type, visibleToCustomer, updatedAt: new Date() }).where(eq(documents.id, id));
    await audit({ actor: me, action: "document.updated", entity: "document", entityId: id, previousValue: { type: d.type, visible: d.visibleToCustomer }, newValue: { type, visible: visibleToCustomer } });
  }
  revalidatePath("/admin/documents");
  if (d.shipmentId) revalidatePath(`/admin/shipments/${d.shipmentId}`);
}
