import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { bookings } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import { customerOptions } from "@/lib/admin-data";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { updateBookingStatusAction, convertToShipmentAction } from "@/app/actions/admin/operations";
import { BOOKING_STATUSES, serviceLevelLabel, shipmentTypeLabel, humanize } from "@/lib/constants";
import { fmtDate, fmtDateTime, money } from "@/lib/format";

export const metadata = { title: "Bookings" };

export default async function AdminBookings({ searchParams }: { searchParams: Promise<{ status?: string; focus?: string }> }) {
  await requireStaff("bookings.manage");
  const { status = "", focus } = await searchParams;
  const [list, customers] = await Promise.all([
    db.select().from(bookings).where(status ? eq(bookings.status, status) : undefined).orderBy(desc(bookings.createdAt)).limit(100),
    customerOptions(),
  ]);
  return (
    <>
      <PageHeader title="Booking Requests" subtitle="Shipment requests from accepted quotes, the website and the portal. Approve and convert to confirmed shipments." />
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {["", ...BOOKING_STATUSES].map((s) => <Link key={s} href={`/admin/bookings${s ? `?status=${s}` : ""}`} className={`rounded-full px-3 py-1 font-medium ${status === s ? "bg-navy-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>{s ? humanize(s) : "All"}</Link>)}
      </div>
      {list.length === 0 ? <EmptyState title="No bookings" /> : (
        <div className="space-y-4">
          {list.map((b) => (
            <div key={b.id} className={`card p-5 ${focus === b.id ? "ring-2 ring-brand" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-bold text-navy-900">{b.reference} <span className="ml-2 text-xs font-normal capitalize text-slate-500">via {b.source}</span></p>
                  <p className="mt-1 font-semibold">{b.originCity}, {b.originCountry} → {b.destinationCity}, {b.destinationCountry}</p>
                  <p className="text-xs text-slate-500">{serviceLevelLabel(b.serviceLevel)} · {shipmentTypeLabel(b.shipmentType)} · {b.packageCount} pcs · {b.totalWeight} kg · value {money(b.declaredValue)} · pickup {fmtDate(b.preferredPickupDate)}</p>
                  <p className="mt-1 text-xs">{b.contactName} · {b.email} · {b.phone}{b.recipientName ? ` · Recipient: ${b.recipientName}` : ""}</p>
                  {b.description && <p className="mt-1 text-xs text-slate-600">{b.description}</p>}
                  {b.quoteId && <Link href={`/admin/quotes/${b.quoteId}`} className="link text-xs">From quote →</Link>}
                </div>
                <div className="text-right"><StatusBadge status={b.status} /><p className="mt-1 text-xs text-slate-500">{fmtDateTime(b.createdAt)}</p>{b.shipmentId && <Link href={`/admin/shipments/${b.shipmentId}`} className="link text-xs">View shipment →</Link>}</div>
              </div>
              {["requested", "approved"].includes(b.status) && (
                <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 lg:grid-cols-2">
                  <ActionForm action={convertToShipmentAction} className="grid gap-2 sm:grid-cols-2">
                    <input type="hidden" name="bookingId" value={b.id} />
                    <label className="sm:col-span-2"><span className="label">Link to customer account</span><select name="customerId" defaultValue={b.customerId ?? ""} className="input"><option value="">— No account (email confirmation) —</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.company ?? c.name} ({c.acct})</option>)}</select></label>
                    <input name="carrier" placeholder="Carrier" className="input" />
                    <input name="estimatedDelivery" type="date" className="input" />
                    <div className="sm:col-span-2"><SubmitButton>✓ Approve & create shipment</SubmitButton></div>
                  </ActionForm>
                  <ActionForm action={updateBookingStatusAction} className="space-y-2">
                    <input type="hidden" name="id" value={b.id} />
                    <textarea name="adminNotes" rows={2} placeholder="Notes / reason" defaultValue={b.adminNotes ?? ""} className="input" />
                    <div className="flex gap-2">{b.status === "requested" && <button name="status" value="approved" className="btn-outline btn-sm">Mark approved</button>}<button name="status" value="rejected" className="btn-danger btn-sm">Reject</button><button name="status" value="cancelled" className="btn-outline btn-sm">Cancel</button></div>
                  </ActionForm>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
