import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { shipments, shipmentEvents } from "@/db/schema";
import { SHIPMENT_STATUSES, shipmentStatusLabel, serviceLevelLabel, shipmentTypeLabel, type ShipmentStatus } from "./constants";
import { normalizeTracking } from "./ids";
import { notifyUser } from "./notifications";
import { appUrl } from "./request";

/** Public tracking lookup — returns only non-sensitive fields and public events. */
export async function publicTrack(input: string) {
  const tn = normalizeTracking(input);
  if (!/^MER-\d{4}-[A-Z0-9]{8}$/.test(tn)) return null;
  const [s] = await db
    .select({
      id: shipments.id,
      trackingNumber: shipments.trackingNumber,
      status: shipments.status,
      originCity: shipments.originCity,
      originCountry: shipments.originCountry,
      destinationCity: shipments.destinationCity,
      destinationCountry: shipments.destinationCountry,
      serviceLevel: shipments.serviceLevel,
      shipmentType: shipments.shipmentType,
      estimatedDelivery: shipments.estimatedDelivery,
      actualDelivery: shipments.actualDelivery,
      currentLocation: shipments.currentLocation,
      updatedAt: shipments.updatedAt,
    })
    .from(shipments)
    .where(eq(shipments.trackingNumber, tn))
    .limit(1);
  if (!s) return null;
  const events = await db
    .select({ status: shipmentEvents.status, location: shipmentEvents.location, description: shipmentEvents.description, occurredAt: shipmentEvents.occurredAt })
    .from(shipmentEvents)
    .where(and(eq(shipmentEvents.shipmentId, s.id), eq(shipmentEvents.isPublic, true)))
    .orderBy(asc(shipmentEvents.occurredAt));
  const { id: _id, ...pub } = s;
  void _id;
  return {
    ...pub,
    statusLabel: shipmentStatusLabel(s.status),
    serviceLabel: serviceLevelLabel(s.serviceLevel),
    typeLabel: shipmentTypeLabel(s.shipmentType),
    events: events.map((e) => ({ ...e, statusLabel: shipmentStatusLabel(e.status) })).reverse(),
  };
}

export type PublicTracking = NonNullable<Awaited<ReturnType<typeof publicTrack>>>;

const NOTIFY_STATUSES: Partial<Record<ShipmentStatus, string>> = {
  picked_up: "shipment_picked_up",
  in_transit: "shipment_in_transit",
  customs_processing: "shipment_customs",
  customs_clearance: "shipment_customs",
  exception: "shipment_delayed",
  out_for_delivery: "shipment_out_for_delivery",
  delivered: "shipment_delivered",
  booking_confirmed: "shipment_confirmed",
  arrived_destination: "shipment_arrived",
};

/** Adds a tracking event and (for public events) updates the shipment status + notifies the customer. */
export async function addShipmentEvent(p: {
  shipmentId: string;
  status: ShipmentStatus;
  location?: string | null;
  description?: string | null;
  isPublic?: boolean;
  occurredAt?: Date;
  actorId?: string | null;
  updateShipment?: boolean;
}) {
  const [s] = await db.select().from(shipments).where(eq(shipments.id, p.shipmentId));
  if (!s) throw new Error("Shipment not found");
  const desc = p.description || SHIPMENT_STATUSES.find((x) => x.key === p.status)?.description || null;
  const [event] = await db
    .insert(shipmentEvents)
    .values({ shipmentId: s.id, status: p.status, location: p.location || null, description: desc, isPublic: p.isPublic ?? true, occurredAt: p.occurredAt ?? new Date(), createdById: p.actorId ?? null })
    .returning();

  if (p.updateShipment !== false) {
    await db
      .update(shipments)
      .set({
        status: p.status,
        currentLocation: p.location || s.currentLocation,
        actualDelivery: p.status === "delivered" ? p.occurredAt ?? new Date() : s.actualDelivery,
        updatedAt: new Date(),
      })
      .where(eq(shipments.id, s.id));
  }

  const nType = NOTIFY_STATUSES[p.status];
  if (s.customerId && (p.isPublic ?? true) && nType) {
    const url = `${appUrl()}/track?number=${s.trackingNumber}`;
    await notifyUser(s.customerId, {
      type: nType,
      title: `${s.trackingNumber}: ${shipmentStatusLabel(p.status)}`,
      body: desc ?? undefined,
      link: `/portal/shipments/${s.id}`,
      email:
        p.status === "delivered"
          ? { template: "delivery_confirmation", data: { trackingNumber: s.trackingNumber, location: p.location, url } }
          : { template: "tracking_update", data: { trackingNumber: s.trackingNumber, status: shipmentStatusLabel(p.status), location: p.location, description: desc, url } },
    });
  }
  return { event, previousStatus: s.status };
}
