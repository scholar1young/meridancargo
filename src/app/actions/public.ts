"use server";

import { timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { quotes, quoteItems, rates, contactSubmissions, bookings } from "@/db/schema";
import { safe, userError, formObject, type ActionState } from "@/lib/action";
import { quoteSchema, emailSchema, type QuoteInput } from "@/lib/validation";
import { packageTotals, estimatePrice } from "@/lib/pricing";
import { generateReference } from "@/lib/ids";
import { randomToken } from "@/lib/auth/password";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIp, appUrl } from "@/lib/request";
import { sendEmail } from "@/lib/email";
import { notifyStaff, notifyUser } from "@/lib/notifications";
import { getSessionUser } from "@/lib/auth/session";
import { SERVICE_LEVEL_KEYS, SHIPMENT_TYPE_KEYS } from "@/lib/constants";

/** Public (and portal) quote submission. Never creates a user account. */
export async function submitQuote(input: QuoteInput): Promise<ActionState> {
  return safe(async () => {
    const ip = await getClientIp();
    if (!rateLimit(`quote:${ip}`, 8, 10 * 60_000).ok) userError("Too many quote requests from your network. Please try again in a few minutes.");
    const q = quoteSchema.parse(input);
    if (q.website) userError("Invalid submission.");
    const me = await getSessionUser();
    const customerId = me?.userType === "customer" ? me.id : null;

    const [rate] = await db.select().from(rates).where(eq(rates.serviceLevel, q.service.serviceLevel)).limit(1);
    const divisor = rate?.volumetricDivisor ?? 5000;
    const tot = packageTotals(q.packages, divisor);
    const estimate = rate?.active ? estimatePrice(rate, tot.chargeableWeight, { fragile: q.shipment.fragile, dangerousGoods: q.shipment.dangerousGoods, doorToDoor: q.service.doorToDoor, pickup: q.service.pickupRequired }) : null;

    const reference = generateReference("QT");
    const accessToken = randomToken(24);
    const [row] = await db
      .insert(quotes)
      .values({
        reference,
        accessToken,
        customerId,
        contactName: q.contact.name,
        companyName: q.contact.company,
        email: q.contact.email,
        phone: q.contact.phone,
        contactCountry: q.contact.country,
        contactCity: q.contact.city,
        preferredContact: q.contact.preferredContact,
        originCountry: q.origin.country,
        originRegion: q.origin.region,
        originCity: q.origin.city,
        originAddress: q.origin.address,
        originPostal: q.origin.postal,
        destinationCountry: q.destination.country,
        destinationRegion: q.destination.region,
        destinationCity: q.destination.city,
        destinationAddress: q.destination.address,
        destinationPostal: q.destination.postal,
        shipmentType: q.shipment.shipmentType,
        serviceLevel: q.service.serviceLevel,
        doorToDoor: q.service.doorToDoor,
        pickupRequired: q.service.pickupRequired,
        fragile: q.shipment.fragile,
        dangerousGoods: q.shipment.dangerousGoods,
        specialHandling: [q.shipment.description, q.shipment.specialHandling].filter(Boolean).join("\n\n") || null,
        declaredValue: q.shipment.declaredValue,
        currency: q.shipment.currency,
        totalWeight: tot.actualWeight,
        volumetricWeight: tot.volumetricWeight,
        chargeableWeight: tot.chargeableWeight,
        totalVolume: tot.volumeCbm,
        estimatedPrice: estimate,
        source: customerId ? "portal" : "public",
      })
      .returning({ id: quotes.id });
    await db.insert(quoteItems).values(q.packages.map((p) => ({ quoteId: row.id, quantity: p.quantity, description: p.description || null, weightKg: p.weightKg, lengthCm: p.lengthCm, widthCm: p.widthCm, heightCm: p.heightCm })));

    const statusUrl = `${appUrl()}/quote/status?ref=${reference}&t=${accessToken}`;
    await sendEmail(q.contact.email, "quote_confirmation", { name: q.contact.name, reference, route: `${q.origin.city}, ${q.origin.country} → ${q.destination.city}, ${q.destination.country}`, url: statusUrl });
    await notifyStaff({ type: "quote_received", title: `New quote request ${reference}`, body: `${q.contact.name} · ${q.origin.city} → ${q.destination.city}`, link: `/admin/quotes/${row.id}` });
    if (customerId) await notifyUser(customerId, { type: "quote_received", title: `Quote ${reference} received`, body: "We'll respond with a final price shortly.", link: "/portal/quotes" });

    return {
      ok: true,
      data: { reference, estimate, currency: q.shipment.currency, chargeableWeight: tot.chargeableWeight, volumetricWeight: tot.volumetricWeight, statusPath: `/quote/status?ref=${reference}&t=${accessToken}`, transit: rate ? `${rate.transitDaysMin}–${rate.transitDaysMax} days` : null },
    };
  });
}

const contactSchema = z.object({
  type: z.enum(["contact", "business", "support", "account_request"]).default("contact"),
  name: z.string().trim().min(2).max(160),
  email: emailSchema,
  phone: z.string().trim().max(50).optional(),
  company: z.string().trim().max(200).optional(),
  subject: z.string().trim().min(2).max(200),
  message: z.string().trim().min(10, "Please provide a few more details").max(5000),
  website: z.string().max(0).optional(),
});

export async function contactAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const ip = await getClientIp();
    if (!rateLimit(`contact:${ip}`, 5, 10 * 60_000).ok) userError("Too many messages. Please try again later.");
    const d = contactSchema.parse(formObject(fd));
    const reference = generateReference("CS");
    await db.insert(contactSubmissions).values({ reference, type: d.type, name: d.name, email: d.email, phone: d.phone || null, company: d.company || null, subject: d.subject, message: d.message });
    await sendEmail(d.email, "contact_received", { name: d.name, reference });
    await notifyStaff({ type: "contact_received", title: `New ${d.type.replace("_", " ")} enquiry`, body: `${d.name}: ${d.subject}`, link: "/admin/contacts" });
    return { ok: true, message: `Thank you — your enquiry ${reference} has been received. Our team will be in touch shortly.` };
  });
}

function tokenMatches(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Customer responds to a quote using the secure link from their email (no account required). */
export async function respondToQuoteAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const o = formObject(fd);
    const [q] = await db.select().from(quotes).where(eq(quotes.reference, o.ref ?? "")).limit(1);
    if (!q || !tokenMatches(q.accessToken, o.t ?? "")) userError("Quote not found.");
    if (q.status !== "quoted") userError("This quote can no longer be changed.");
    if (q.validUntil && new Date(q.validUntil + "T23:59:59Z") < new Date()) {
      await db.update(quotes).set({ status: "expired" }).where(eq(quotes.id, q.id));
      userError("This quote has expired. Please request a new quote.");
    }
    if (o.decision === "decline") {
      await db.update(quotes).set({ status: "declined", updatedAt: new Date() }).where(eq(quotes.id, q.id));
      await notifyStaff({ type: "quote_declined", title: `Quote ${q.reference} declined by customer`, link: `/admin/quotes/${q.id}` });
      return { ok: true, message: "You have declined this quote. Thank you for considering Meridancargo." };
    }
    const bookingRef = generateReference("BK");
    const [b] = await db
      .insert(bookings)
      .values({
        reference: bookingRef,
        quoteId: q.id,
        customerId: q.customerId,
        contactName: q.contactName,
        email: q.email,
        phone: q.phone,
        senderName: o.senderName || q.companyName || q.contactName,
        recipientName: o.recipientName || null,
        recipientPhone: o.recipientPhone || null,
        originCountry: q.originCountry,
        originCity: q.originCity,
        originAddress: q.originAddress,
        destinationCountry: q.destinationCountry,
        destinationCity: q.destinationCity,
        destinationAddress: q.destinationAddress,
        serviceLevel: q.serviceLevel,
        shipmentType: q.shipmentType,
        totalWeight: q.totalWeight,
        declaredValue: q.declaredValue,
        description: q.specialHandling,
        preferredPickupDate: /^\d{4}-\d{2}-\d{2}$/.test(o.pickupDate ?? "") ? o.pickupDate : null,
        source: q.customerId ? "portal" : "public",
      })
      .returning({ id: bookings.id });
    await db.update(quotes).set({ status: "accepted", updatedAt: new Date() }).where(eq(quotes.id, q.id));
    await notifyStaff({ type: "booking_requested", title: `Quote ${q.reference} accepted — booking ${bookingRef}`, link: `/admin/bookings?focus=${b.id}` });
    return { ok: true, message: `Quote accepted. Booking request ${bookingRef} has been sent to our operations team, who will confirm your shipment and tracking number by email.` };
  });
}

const bookingSchema = z.object({
  contactName: z.string().trim().min(2).max(160),
  email: emailSchema,
  phone: z.string().trim().min(5).max(50),
  senderName: z.string().trim().max(160).optional(),
  recipientName: z.string().trim().max(160).optional(),
  recipientPhone: z.string().trim().max(50).optional(),
  originCountry: z.string().trim().min(2).max(80),
  originCity: z.string().trim().min(1).max(80),
  originAddress: z.string().trim().max(300).optional(),
  destinationCountry: z.string().trim().min(2).max(80),
  destinationCity: z.string().trim().min(1).max(80),
  destinationAddress: z.string().trim().max(300).optional(),
  serviceLevel: z.enum(SERVICE_LEVEL_KEYS),
  shipmentType: z.enum(SHIPMENT_TYPE_KEYS),
  packageCount: z.coerce.number().int().min(1).max(999),
  totalWeight: z.coerce.number().positive().max(100000),
  declaredValue: z.coerce.number().min(0).max(100_000_000).default(0),
  description: z.string().trim().max(2000).optional(),
  preferredPickupDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  website: z.string().max(0).optional(),
});

/** Shipment/booking request — reviewed and approved by staff before becoming a shipment. */
export async function bookingRequestAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const ip = await getClientIp();
    if (!rateLimit(`booking:${ip}`, 5, 10 * 60_000).ok) userError("Too many requests. Please try again later.");
    const d = bookingSchema.parse(formObject(fd));
    const me = await getSessionUser();
    const customerId = me?.userType === "customer" ? me.id : null;
    const reference = generateReference("BK");
    const { website: _w, preferredPickupDate, ...rest } = d;
    void _w;
    const [b] = await db.insert(bookings).values({ ...rest, reference, customerId, preferredPickupDate: preferredPickupDate || null, source: customerId ? "portal" : "public" }).returning({ id: bookings.id });
    await sendEmail(d.email, "contact_received", { name: d.contactName, reference });
    await notifyStaff({ type: "booking_requested", title: `New shipment request ${reference}`, body: `${d.originCity} → ${d.destinationCity}`, link: `/admin/bookings?focus=${b.id}` });
    if (customerId) await notifyUser(customerId, { type: "booking_requested", title: `Shipment request ${reference} received`, body: "Our operations team will review and confirm.", link: "/portal/book" });
    return { ok: true, message: `Shipment request ${reference} received. Our operations team will review it and confirm your booking and tracking number by email.`, data: { reference } };
  });
}
