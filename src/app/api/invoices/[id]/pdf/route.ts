import { eq } from "drizzle-orm";
import { db } from "@/db";
import { invoices, invoiceItems, users, customerProfiles, shipments } from "@/db/schema";
import { getSessionUser } from "@/lib/auth/session";
import { simplePdf } from "@/lib/pdf";
import { money, fmtDate } from "@/lib/format";
import { humanize } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user || user.mustChangePassword) return new Response("Unauthorized", { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const [inv] = await db.select().from(invoices).where(eq(invoices.id, id));
  if (!inv) return new Response("Not found", { status: 404 });
  const allowed = user.userType === "staff" ? user.permissions.has("invoices.view") : inv.customerId === user.id && inv.status !== "draft";
  if (!allowed) return new Response("Not found", { status: 404 });
  const [cust] = await db.select({ name: users.name, email: users.email, company: customerProfiles.companyName, acct: customerProfiles.accountNumber, address: customerProfiles.address }).from(users).leftJoin(customerProfiles, eq(customerProfiles.userId, users.id)).where(eq(users.id, inv.customerId));
  const [ship] = inv.shipmentId ? await db.select({ tn: shipments.trackingNumber }).from(shipments).where(eq(shipments.id, inv.shipmentId)) : [];
  const items = await db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, inv.id));
  const c = inv.currency;
  const lines = [
    `**Invoice number: ${inv.invoiceNumber}`,
    `Status: ${humanize(inv.status)}    Issue date: ${fmtDate(inv.issueDate)}    Due date: ${fmtDate(inv.dueDate)}`,
    "",
    "**Bill to",
    `${cust?.company ?? ""} - ${cust?.name ?? ""} (${cust?.acct ?? ""})`,
    `${cust?.address ?? ""}`,
    `${cust?.email ?? ""}`,
    "",
    ship ? `Shipment: ${ship.tn}` : "",
    inv.description ?? "",
    "",
    "**Line items",
    ...items.map((i) => `${i.description.padEnd(50, " ")} ${String(i.quantity).padStart(5)} x ${money(i.unitPrice, c).padStart(12)} = ${money(i.amount, c)}`),
    "",
    `Shipping charge: ${money(inv.shippingCharge, c)}`,
    `Handling fee: ${money(inv.handlingFee, c)}`,
    `Customs-related fees: ${money(inv.customsFees, c)}`,
    `Insurance: ${money(inv.insurance, c)}`,
    `Discount: -${money(inv.discount, c)}`,
    `Tax (${inv.taxRate}%): ${money(inv.taxAmount, c)}`,
    `**TOTAL: ${money(inv.total, c)}`,
    `Amount paid: ${money(inv.amountPaid, c)}`,
    `**Balance due: ${money(Math.max(0, inv.total - inv.amountPaid), c)}`,
    "",
    "Payment by bank transfer: Meridian Trade Bank - IBAN GB00 MERI 0000 0000 0000 00 - SWIFT MERIGB2L",
    `Please quote ${inv.invoiceNumber} as your payment reference.`,
  ];
  const pdf = simplePdf(`Invoice ${inv.invoiceNumber}`, lines);
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${inv.invoiceNumber}.pdf"`, "Cache-Control": "private, no-store" } });
}
