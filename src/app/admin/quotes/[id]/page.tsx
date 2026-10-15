import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { quotes, quoteItems, bookings, users } from "@/db/schema";
import { requireStaff, can } from "@/lib/auth/guards";
import { Card, StatusBadge, DL } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { updateQuoteAction } from "@/app/actions/admin/operations";
import { serviceLevelLabel, shipmentTypeLabel } from "@/lib/constants";
import { money, fmtDate, fmtDateTime } from "@/lib/format";

export default async function AdminQuoteDetail({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStaff("quotes.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [q] = await db.select().from(quotes).where(eq(quotes.id, id));
  if (!q) notFound();
  const [items, bks, reviewer] = await Promise.all([
    db.select().from(quoteItems).where(eq(quoteItems.quoteId, id)),
    db.select().from(bookings).where(eq(bookings.quoteId, id)),
    q.reviewedById ? db.select({ name: users.name }).from(users).where(eq(users.id, q.reviewedById)) : Promise.resolve([]),
  ]);
  const manage = can(me, "quotes.manage");
  const open = ["submitted", "under_review", "quoted"].includes(q.status);
  return (
    <>
      <Link href="/admin/quotes" className="text-sm text-slate-500 hover:underline">← Quotes</Link>
      <div className="mb-6 mt-2 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="font-mono text-2xl font-bold text-navy-900">{q.reference}</h1><p className="text-sm text-slate-500">Submitted {fmtDateTime(q.createdAt)} via {q.source}</p></div>
        <StatusBadge status={q.status} />
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Requester">
            <DL items={[["Name", q.contactName], ["Company", q.companyName], ["Email", q.email], ["Phone", q.phone], ["Location", [q.contactCity, q.contactCountry].filter(Boolean).join(", ")], ["Preferred contact", q.preferredContact], ["Customer account", q.customerId ? <Link key="c" href={`/admin/customers/${q.customerId}`} className="link">View account</Link> : "No account (public)"]]} />
          </Card>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Origin"><p className="text-sm">{q.originAddress}<br />{q.originCity}{q.originRegion ? `, ${q.originRegion}` : ""} {q.originPostal}<br /><b>{q.originCountry}</b></p></Card>
            <Card title="Destination"><p className="text-sm">{q.destinationAddress}<br />{q.destinationCity}{q.destinationRegion ? `, ${q.destinationRegion}` : ""} {q.destinationPostal}<br /><b>{q.destinationCountry}</b></p></Card>
          </div>
          <Card title="Shipment">
            <DL items={[["Type", shipmentTypeLabel(q.shipmentType)], ["Service", serviceLevelLabel(q.serviceLevel)], ["Door-to-door", q.doorToDoor ? "Yes" : "No"], ["Pickup required", q.pickupRequired ? "Yes" : "No"], ["Fragile", q.fragile ? "Yes" : "No"], ["Dangerous goods", q.dangerousGoods ? "⚠ Yes" : "No"], ["Declared value", money(q.declaredValue, q.currency)], ["Actual weight", `${q.totalWeight} kg`], ["Volumetric weight", `${q.volumetricWeight} kg`], ["Chargeable weight", `${q.chargeableWeight} kg`], ["Volume", `${q.totalVolume} m³`], ["System estimate", q.estimatedPrice != null ? money(q.estimatedPrice, q.currency) : "—"]]} />
            {q.specialHandling && <p className="mt-4 whitespace-pre-line rounded bg-slate-50 p-3 text-sm">{q.specialHandling}</p>}
            <table className="table mt-4"><thead><tr><th>Qty</th><th>Description</th><th>Weight</th><th>L×W×H cm</th></tr></thead><tbody>{items.map((i) => <tr key={i.id}><td>{i.quantity}</td><td>{i.description}</td><td>{i.weightKg} kg</td><td>{i.lengthCm}×{i.widthCm}×{i.heightCm}</td></tr>)}</tbody></table>
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Pricing response">
            {q.quotedPrice != null && <p className="mb-3 text-2xl font-bold text-navy-900">{money(q.quotedPrice, q.currency)} <span className="text-xs font-normal text-slate-500">valid until {fmtDate(q.validUntil)}</span></p>}
            {reviewer[0] && <p className="mb-3 text-xs text-slate-500">Reviewed by {reviewer[0].name}</p>}
            {manage && open ? (
              <ActionForm action={updateQuoteAction} className="space-y-3">
                <input type="hidden" name="id" value={q.id} />
                <label className="block"><span className="label">Final price ({q.currency})</span><input name="quotedPrice" type="number" step="0.01" defaultValue={q.quotedPrice ?? q.estimatedPrice ?? ""} className="input" /></label>
                <label className="block"><span className="label">Valid until</span><input name="validUntil" type="date" defaultValue={q.validUntil ?? ""} className="input" /></label>
                <label className="block"><span className="label">Notes to customer</span><textarea name="quoteNotes" rows={3} defaultValue={q.quoteNotes ?? ""} className="input" /></label>
                <label className="block"><span className="label">Internal notes</span><textarea name="internalNotes" rows={2} defaultValue={q.internalNotes ?? ""} className="input border-amber-300" /></label>
                <div className="flex flex-wrap gap-2">
                  {q.status === "submitted" && <button name="intent" value="review" className="btn-outline btn-sm">Mark under review</button>}
                  <button name="intent" value="send" className="btn-primary btn-sm">{q.status === "quoted" ? "Resend updated quote" : "Send quote to customer"}</button>
                  <button name="intent" value="reject" className="btn-danger btn-sm">Reject</button>
                  <button name="intent" value="notes" className="btn-outline btn-sm">Save notes</button>
                </div>
              </ActionForm>
            ) : (
              <>{q.quoteNotes && <p className="text-sm">{q.quoteNotes}</p>}{q.internalNotes && <p className="mt-2 rounded bg-amber-50 p-2 text-xs">{q.internalNotes}</p>}</>
            )}
          </Card>
          <Card title="Workflow">
            <ol className="space-y-1 text-sm">
              {["submitted", "under_review", "quoted", "accepted", "converted"].map((st) => {
                const order = ["submitted", "under_review", "quoted", "accepted", "converted"];
                const done = order.indexOf(q.status) >= order.indexOf(st);
                return <li key={st} className={done ? "font-semibold text-emerald-700" : "text-slate-400"}>{done ? "✓" : "○"} {st.replace("_", " ")}</li>;
              })}
            </ol>
            {bks.map((b) => <p key={b.id} className="mt-3 text-sm">Booking <Link href={`/admin/bookings?focus=${b.id}`} className="link font-mono">{b.reference}</Link> <StatusBadge status={b.status} /></p>)}
          </Card>
        </div>
      </div>
    </>
  );
}
