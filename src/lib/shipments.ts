import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { shipments, packages, users } from "@/db/schema";
import { generateTrackingNumber, generateReference } from "./ids";
import { addShipmentEvent } from "./tracking";
import { notifyUser } from "./notifications";
import { sendEmail } from "./email";
import { appUrl } from "./request";

export type NewShipment = {
  customerId: string | null;
  quoteId?: string | null;
  bookingId?: string | null;
  senderName?: string | null;
  senderPhone?: string | null;
  recipientName?: string | null;
  recipientPhone?: string | null;
  originCountry: string;
  originCity: string;
  originAddress?: string | null;
  destinationCountry: string;
  destinationCity: string;
  destinationAddress?: string | null;
  serviceLevel: string;
  shipmentType: string;
  carrier?: string | null;
  totalWeight: number;
  chargeableWeight?: number;
  declaredValue?: number;
  currency?: string;
  estimatedDelivery?: string | null;
  internalNotes?: string | null;
  customerNotes?: string | null;
  packages?: { quantity: number; description?: string | null; weightKg: number; lengthCm?: number; widthCm?: number; heightCm?: number }[];
  notifyEmail?: string | null;
  notifyName?: string | null;
};

/** Creates a shipment with a unique, immutable tracking number (retries on the rare collision). */
export async function createShipmentRecord(input: NewShipment, actorId: string) {
  let row: typeof shipments.$inferSelect | undefined;
  for (let attempt = 0; attempt < 5 && !row; attempt++) {
    try {
      const { packages: pk, notifyEmail: _e, notifyName: _n, ...data } = input;
      void _e; void _n; void pk;
      [row] = await db
        .insert(shipments)
        .values({
          ...data,
          trackingNumber: generateTrackingNumber(),
          reference: generateReference("SHP"),
          chargeableWeight: input.chargeableWeight ?? input.totalWeight,
          declaredValue: input.declaredValue ?? 0,
          currency: input.currency ?? "USD",
          currentLocation: `${input.originCity}, ${input.originCountry}`,
          status: "created",
          createdById: actorId,
        })
        .returning();
    } catch (e) {
      if (!(e instanceof Error && /tracking|unique|duplicate/i.test(e.message)) || attempt === 4) throw e;
    }
  }
  if (!row) throw new Error("Could not allocate tracking number");
  const pk = input.packages?.length ? input.packages : [{ quantity: 1, weightKg: input.totalWeight, description: null }];
  await db.insert(packages).values(pk.map((p) => ({ shipmentId: row!.id, quantity: p.quantity, description: p.description ?? null, weightKg: p.weightKg, lengthCm: p.lengthCm ?? 0, widthCm: p.widthCm ?? 0, heightCm: p.heightCm ?? 0 })));
  await addShipmentEvent({ shipmentId: row.id, status: "created", location: `${input.originCity}, ${input.originCountry}`, actorId, updateShipment: false });

  const url = `${appUrl()}/track?number=${row.trackingNumber}`;
  const route = { origin: `${input.originCity}, ${input.originCountry}`, destination: `${input.destinationCity}, ${input.destinationCountry}` };
  if (row.customerId) {
    await notifyUser(row.customerId, {
      type: "shipment_created",
      title: `Shipment created: ${row.trackingNumber}`,
      body: `${route.origin} → ${route.destination}`,
      link: `/portal/shipments/${row.id}`,
      email: { template: "shipment_confirmation", data: { name: "", trackingNumber: row.trackingNumber, ...route, url } },
    });
  } else if (input.notifyEmail) {
    await sendEmail(input.notifyEmail, "shipment_confirmation", { name: input.notifyName ?? "", trackingNumber: row.trackingNumber, ...route, url });
  }
  return row;
}

export async function customerExists(id: string) {
  const [u] = await db.select({ id: users.id }).from(users).where(eq(users.id, id));
  return Boolean(u);
}
