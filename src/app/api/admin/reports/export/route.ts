import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { shipments, customerProfiles, invoices, quotes } from "@/db/schema";
import { getSessionUser } from "@/lib/auth/session";
import { shipmentFilterSql, toCsv } from "@/lib/reports";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user || user.userType !== "staff" || !user.permissions.has("reports.view")) return new Response("Forbidden", { status: 403 });
  const url = new URL(req.url);
  const f = Object.fromEntries(url.searchParams.entries());
  const kind = f.kind ?? "shipments";
  let rows: Record<string, unknown>[] = [];
  if (kind === "shipments") {
    rows = await db
      .select({ tracking: shipments.trackingNumber, reference: shipments.reference, customer: customerProfiles.companyName, originCountry: shipments.originCountry, originCity: shipments.originCity, destinationCountry: shipments.destinationCountry, destinationCity: shipments.destinationCity, service: shipments.serviceLevel, type: shipments.shipmentType, status: shipments.status, weightKg: shipments.totalWeight, declaredValue: shipments.declaredValue, eta: shipments.estimatedDelivery, delivered: shipments.actualDelivery, created: shipments.createdAt })
      .from(shipments)
      .leftJoin(customerProfiles, eq(customerProfiles.userId, shipments.customerId))
      .where(shipmentFilterSql(f))
      .orderBy(desc(shipments.createdAt))
      .limit(10000);
  } else if (kind === "invoices") {
    rows = await db.select({ invoice: invoices.invoiceNumber, customer: customerProfiles.companyName, status: invoices.status, currency: invoices.currency, total: invoices.total, paid: invoices.amountPaid, issued: invoices.issueDate, due: invoices.dueDate }).from(invoices).leftJoin(customerProfiles, eq(customerProfiles.userId, invoices.customerId)).orderBy(desc(invoices.createdAt)).limit(10000);
  } else if (kind === "quotes") {
    rows = await db.select({ reference: quotes.reference, name: quotes.contactName, company: quotes.companyName, origin: quotes.originCountry, destination: quotes.destinationCountry, service: quotes.serviceLevel, status: quotes.status, estimate: quotes.estimatedPrice, quoted: quotes.quotedPrice, created: quotes.createdAt }).from(quotes).orderBy(desc(quotes.createdAt)).limit(10000);
  } else return new Response("Unknown report", { status: 400 });
  await audit({ actor: user, action: "report.exported", entity: "report", entityId: kind, newValue: f });
  return new Response(toCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="meridian-${kind}-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
