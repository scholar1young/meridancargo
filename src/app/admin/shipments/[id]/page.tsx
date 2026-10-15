import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { shipments, shipmentEvents, packages, documents, invoices, users, customerProfiles, pickupRequests } from "@/db/schema";
import { requireStaff, can } from "@/lib/auth/guards";
import { customerOptions } from "@/lib/admin-data";
import { Card, StatusBadge, DL, Select } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { ShipmentFields } from "@/components/admin/ShipmentFields";
import { TrackingHistory } from "@/components/TrackingTimeline";
import { updateShipmentAction, addTrackingEventAction, toggleEventVisibilityAction, uploadDocumentAction, updateDocumentAction } from "@/app/actions/admin/operations";
import { SHIPMENT_STATUSES, DOCUMENT_TYPES, documentTypeLabel, serviceLevelLabel, shipmentTypeLabel } from "@/lib/constants";
import { fmtDate, fmtDateTime, money } from "@/lib/format";

export default async function AdminShipmentDetail({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStaff("shipments.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [s] = await db.select().from(shipments).where(eq(shipments.id, id));
  if (!s) notFound();
  const [events, pkgs, docs, invs, cust, customers, pickups] = await Promise.all([
    db.select().from(shipmentEvents).where(eq(shipmentEvents.shipmentId, id)).orderBy(desc(shipmentEvents.occurredAt)),
    db.select().from(packages).where(eq(packages.shipmentId, id)),
    db.select().from(documents).where(eq(documents.shipmentId, id)).orderBy(desc(documents.createdAt)),
    db.select().from(invoices).where(eq(invoices.shipmentId, id)),
    s.customerId ? db.select({ name: users.name, email: users.email, company: customerProfiles.companyName, acct: customerProfiles.accountNumber }).from(users).leftJoin(customerProfiles, eq(customerProfiles.userId, users.id)).where(eq(users.id, s.customerId)) : Promise.resolve([]),
    can(me, "shipments.manage") ? customerOptions() : Promise.resolve([]),
    db.select().from(pickupRequests).where(eq(pickupRequests.shipmentId, id)),
  ]);
  const c = cust[0];
  return (
    <>
      <Link href="/admin/shipments" className="text-sm text-slate-500 hover:underline">← Shipments</Link>
      <div className="mb-6 mt-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-mono text-2xl font-bold text-navy-900">{s.trackingNumber}</h1>
          <p className="text-sm text-slate-500">{s.reference} · {s.originCity}, {s.originCountry} → {s.destinationCity}, {s.destinationCountry}</p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={s.status} />
          <a href={`/track?number=${s.trackingNumber}`} target="_blank" className="btn-outline btn-sm">Public view ↗</a>
          {can(me, "invoices.manage") && s.customerId && <Link href={`/admin/invoices?new=1&customer=${s.customerId}&shipment=${s.id}`} className="btn-outline btn-sm">+ Invoice</Link>}
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {can(me, "tracking.manage") && (
            <Card title="Post tracking update">
              <ActionForm action={addTrackingEventAction} resetOnSuccess className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <input type="hidden" name="shipmentId" value={s.id} />
                <label><span className="label">Status</span><Select name="status" options={SHIPMENT_STATUSES} defaultValue={s.status} /></label>
                <label><span className="label">Location</span><input name="location" defaultValue={s.currentLocation ?? ""} className="input" /></label>
                <label><span className="label">Event time (UTC)</span><input name="occurredAt" type="datetime-local" className="input" /></label>
                <label><span className="label">Visibility</span><select name="visibility" className="input"><option value="public">Public (customer notified)</option><option value="private">Internal only</option></select></label>
                <label className="sm:col-span-2 lg:col-span-3"><span className="label">Description</span><input name="description" placeholder="Defaults to standard status description" className="input" /></label>
                <div className="flex items-end"><SubmitButton className="btn-primary w-full">Add event</SubmitButton></div>
              </ActionForm>
            </Card>
          )}
          <Card title="Tracking history (all events)">
            <TrackingHistory events={events} showVisibility />
            {can(me, "tracking.manage") && events.length > 0 && (
              <details className="mt-4 border-t border-slate-100 pt-3 text-sm"><summary className="cursor-pointer font-semibold text-navy-900">Manage event visibility</summary>
                <ul className="mt-2 space-y-1">{events.map((e) => <li key={e.id} className="flex items-center justify-between gap-2 text-xs"><span>{fmtDateTime(e.occurredAt)} · {e.status} · {e.isPublic ? "Public" : "Internal"}</span><form action={toggleEventVisibilityAction}><input type="hidden" name="eventId" value={e.id} /><button className="btn-outline btn-sm">Make {e.isPublic ? "internal" : "public"}</button></form></li>)}</ul>
              </details>
            )}
          </Card>
          {can(me, "shipments.manage") ? (
            <Card title="Edit shipment details">
              <ActionForm action={updateShipmentAction} className="space-y-4">
                <input type="hidden" name="id" value={s.id} />
                <ShipmentFields s={s} customers={customers} />
                <p className="text-xs text-slate-500">Tracking number and reference are immutable.</p>
                <SubmitButton className="btn-navy">Save changes</SubmitButton>
              </ActionForm>
            </Card>
          ) : (
            s.internalNotes && <Card title="Internal notes"><p className="text-sm">{s.internalNotes}</p></Card>
          )}
        </div>
        <div className="space-y-6">
          <Card title="Summary">
            <DL items={[["Customer", c ? <Link key="c" href={`/admin/customers/${s.customerId}`} className="link">{c.company ?? c.name}</Link> : "Walk-in"], ["Service", serviceLevelLabel(s.serviceLevel)], ["Type", shipmentTypeLabel(s.shipmentType)], ["Carrier", s.carrier], ["Weight", `${s.totalWeight} kg`], ["Chargeable", `${s.chargeableWeight} kg`], ["Declared", money(s.declaredValue, s.currency)], ["Current location", s.currentLocation], ["ETA", fmtDate(s.estimatedDelivery)], ["Delivered", fmtDateTime(s.actualDelivery)], ["Created", fmtDateTime(s.createdAt)], ["Updated", fmtDateTime(s.updatedAt)]]} />
          </Card>
          <Card title="Packages" bodyClass="p-0"><ul className="divide-y divide-slate-100 text-sm">{pkgs.map((p) => <li key={p.id} className="p-3">{p.quantity} × {p.description ?? "Package"} · {p.weightKg} kg · {p.lengthCm}×{p.widthCm}×{p.heightCm} cm</li>)}</ul></Card>
          <Card title="Documents">
            <ul className="space-y-3 text-sm">
              {docs.length === 0 && <li className="text-slate-500">No documents.</li>}
              {docs.map((d) => (
                <li key={d.id} className="rounded border border-slate-100 p-2">
                  <div className="flex justify-between gap-2"><a href={`/api/documents/${d.id}`} className="link">{d.title}</a><span className="text-[10px] text-slate-500">v{d.version}</span></div>
                  <p className="text-xs text-slate-500">{documentTypeLabel(d.type)} · {d.visibleToCustomer ? "Customer-visible" : "Internal"} · {(d.sizeBytes / 1024).toFixed(0)} KB</p>
                  {can(me, "documents.manage") && (
                    <form action={updateDocumentAction} className="mt-1 flex flex-wrap items-center gap-1">
                      <input type="hidden" name="id" value={d.id} />
                      <Select name="type" options={DOCUMENT_TYPES} defaultValue={d.type} className="input py-1 text-xs" />
                      <label className="text-xs"><input type="checkbox" name="visibleToCustomer" defaultChecked={d.visibleToCustomer} /> Visible</label>
                      <button name="intent" value="update" className="btn-outline btn-sm">Save</button>
                      <button name="intent" value="delete" className="btn-outline btn-sm text-red-600">Delete</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
            {can(me, "documents.manage") && (
              <ActionForm action={uploadDocumentAction} resetOnSuccess className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold uppercase text-slate-500">Upload / replace</p>
                <input type="hidden" name="shipmentId" value={s.id} />
                <Select name="type" options={DOCUMENT_TYPES} />
                <input name="title" placeholder="Title" className="input" />
                <select name="replaceId" className="input"><option value="">New document</option>{docs.map((d) => <option key={d.id} value={d.id}>Replace: {d.title}</option>)}</select>
                <input type="file" name="file" required className="block w-full text-sm" />
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="visibleToCustomer" defaultChecked /> Visible to customer</label>
                <SubmitButton className="btn-navy btn-sm">Upload</SubmitButton>
              </ActionForm>
            )}
          </Card>
          <Card title="Invoices & pickups">
            <ul className="space-y-1 text-sm">{invs.map((i) => <li key={i.id} className="flex justify-between"><Link href={`/admin/invoices/${i.id}`} className="link">{i.invoiceNumber}</Link><StatusBadge status={i.status} /></li>)}{pickups.map((p) => <li key={p.id} className="flex justify-between"><span>Pickup {p.reference}</span><StatusBadge status={p.status} /></li>)}{invs.length + pickups.length === 0 && <li className="text-slate-500">None</li>}</ul>
          </Card>
        </div>
      </div>
    </>
  );
}
