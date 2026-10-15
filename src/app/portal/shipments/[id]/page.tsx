import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { shipments, shipmentEvents, packages, documents, invoices } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { Card, StatusBadge, DL, Select } from "@/components/ui";
import { TrackingSummary, TrackingHistory } from "@/components/TrackingTimeline";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { customerUploadDocumentAction } from "@/app/actions/portal";
import { serviceLevelLabel, shipmentTypeLabel, documentTypeLabel, DOCUMENT_TYPES } from "@/lib/constants";
import { money, fmtDate } from "@/lib/format";

export default async function PortalShipmentDetail({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireCustomer();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  // Ownership enforced in the query itself — other customers' IDs return 404.
  const [s] = await db.select().from(shipments).where(and(eq(shipments.id, id), eq(shipments.customerId, me.id)));
  if (!s) notFound();
  const [events, pkgs, docs, invs] = await Promise.all([
    db.select().from(shipmentEvents).where(and(eq(shipmentEvents.shipmentId, s.id), eq(shipmentEvents.isPublic, true))).orderBy(desc(shipmentEvents.occurredAt)),
    db.select().from(packages).where(eq(packages.shipmentId, s.id)),
    db.select().from(documents).where(and(eq(documents.shipmentId, s.id), eq(documents.customerId, me.id), eq(documents.visibleToCustomer, true))).orderBy(asc(documents.createdAt)),
    db.select().from(invoices).where(and(eq(invoices.shipmentId, s.id), eq(invoices.customerId, me.id))),
  ]);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/portal/shipments" className="text-sm text-slate-500 hover:underline">← My Shipments</Link>
        <div className="flex gap-2">
          <Link href={`/portal/messages?shipment=${s.id}`} className="btn-outline btn-sm">💬 Message about this shipment</Link>
          <Link href={`/portal/support?shipment=${s.id}`} className="btn-outline btn-sm">🛟 Report an issue</Link>
        </div>
      </div>
      <TrackingSummary trackingNumber={s.trackingNumber} status={s.status} origin={`${s.originCity}, ${s.originCountry}`} destination={`${s.destinationCity}, ${s.destinationCountry}`} service={serviceLevelLabel(s.serviceLevel)} type={shipmentTypeLabel(s.shipmentType)} estimatedDelivery={s.estimatedDelivery} actualDelivery={s.actualDelivery} currentLocation={s.currentLocation} updatedAt={s.updatedAt} />
      {s.customerNotes && <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><b>Note from Meridian:</b> {s.customerNotes}</div>}
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Shipment history"><TrackingHistory events={events} /></Card>
          <Card title="Packages" bodyClass="p-0">
            <table className="table">
              <thead><tr><th>Qty</th><th>Description</th><th>Weight</th><th>Dimensions (cm)</th></tr></thead>
              <tbody>{pkgs.map((p) => <tr key={p.id}><td>{p.quantity}</td><td>{p.description}</td><td>{p.weightKg} kg</td><td>{p.lengthCm} × {p.widthCm} × {p.heightCm}</td></tr>)}</tbody>
            </table>
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Details">
            <DL items={[["Reference", s.reference], ["Carrier", s.carrier], ["Sender", s.senderName], ["Recipient", s.recipientName], ["Weight", `${s.totalWeight} kg`], ["Chargeable", `${s.chargeableWeight} kg`], ["Declared value", money(s.declaredValue, s.currency)], ["Booked", fmtDate(s.createdAt)]]} />
          </Card>
          <Card title="Documents">
            {docs.length === 0 ? <p className="text-sm text-slate-500">No documents yet.</p> : (
              <ul className="space-y-2 text-sm">
                {docs.map((d) => <li key={d.id} className="flex items-center justify-between gap-2"><span><span className="block font-medium">{d.title}</span><span className="text-xs text-slate-500">{documentTypeLabel(d.type)}</span></span><a href={`/api/documents/${d.id}`} className="btn-outline btn-sm">Download</a></li>)}
              </ul>
            )}
            <details className="mt-4 border-t border-slate-100 pt-3">
              <summary className="cursor-pointer text-sm font-semibold text-navy-900">Upload a document</summary>
              <ActionForm action={customerUploadDocumentAction} resetOnSuccess className="mt-3 space-y-2">
                <input type="hidden" name="shipmentId" value={s.id} />
                <Select name="type" options={DOCUMENT_TYPES} defaultValue="commercial_invoice" />
                <input name="title" placeholder="Title (optional)" className="input" />
                <input name="file" type="file" required accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.csv,.txt" className="block w-full text-sm" />
                <p className="text-xs text-slate-500">PDF, images, Word, Excel, CSV · max 10 MB</p>
                <SubmitButton className="btn-navy btn-sm">Upload</SubmitButton>
              </ActionForm>
            </details>
          </Card>
          <Card title="Invoices">
            {invs.filter((i) => i.status !== "draft").length === 0 ? <p className="text-sm text-slate-500">No invoices for this shipment.</p> : (
              <ul className="space-y-2 text-sm">{invs.filter((i) => i.status !== "draft").map((i) => <li key={i.id} className="flex justify-between"><Link href={`/portal/invoices/${i.id}`} className="link">{i.invoiceNumber}</Link><span className="flex items-center gap-2">{money(i.total, i.currency)} <StatusBadge status={i.status} /></span></li>)}</ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
