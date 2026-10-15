import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { shipments, shipmentEvents } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import { normalizeTracking } from "@/lib/ids";
import { PageHeader, Card, StatusBadge } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { shipmentStatusLabel } from "@/lib/constants";

export const metadata = { title: "Tracking" };

export default async function AdminTracking({ searchParams }: { searchParams: Promise<{ number?: string }> }) {
  await requireStaff("tracking.manage");
  const { number } = await searchParams;
  let notFoundMsg = "";
  if (number) {
    const [s] = await db.select({ id: shipments.id }).from(shipments).where(eq(shipments.trackingNumber, normalizeTracking(number)));
    if (s) redirect(`/admin/shipments/${s.id}`);
    notFoundMsg = `No shipment with tracking number ${number}.`;
  }
  const [recent, attention] = await Promise.all([
    db.select({ e: shipmentEvents, tn: shipments.trackingNumber, sid: shipments.id }).from(shipmentEvents).innerJoin(shipments, eq(shipments.id, shipmentEvents.shipmentId)).orderBy(desc(shipmentEvents.createdAt)).limit(25),
    db.select().from(shipments).where(inArray(shipments.status, ["exception", "customs_processing", "customs_clearance", "out_for_delivery"])).orderBy(desc(shipments.updatedAt)),
  ]);
  return (
    <>
      <PageHeader title="Tracking Console" subtitle="Find a shipment to post status updates, or monitor shipments needing attention." />
      <form className="card mb-6 flex flex-col gap-2 p-4 sm:flex-row">
        <input name="number" defaultValue={number} placeholder="MER-2026-XXXXXXXX" className="input font-mono uppercase" />
        <button className="btn-primary">Open shipment</button>
      </form>
      {notFoundMsg && <p className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">{notFoundMsg}</p>}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Needs attention" bodyClass="p-0">
          <ul className="divide-y divide-slate-100">{attention.length === 0 && <li className="p-4 text-sm text-slate-500">Nothing needs attention.</li>}{attention.map((s) => <li key={s.id} className="flex items-center justify-between gap-3 p-3 text-sm"><Link href={`/admin/shipments/${s.id}`} className="link font-mono text-xs">{s.trackingNumber}</Link><span className="text-xs text-slate-500">{s.currentLocation}</span><StatusBadge status={s.status} /></li>)}</ul>
        </Card>
        <Card title="Latest tracking events" bodyClass="p-0">
          <ul className="divide-y divide-slate-100">{recent.map(({ e, tn, sid }) => <li key={e.id} className="p-3 text-sm"><div className="flex justify-between gap-2"><Link href={`/admin/shipments/${sid}`} className="link font-mono text-xs">{tn}</Link><span className="text-xs text-slate-500">{fmtDateTime(e.occurredAt)}</span></div><p className="text-xs">{shipmentStatusLabel(e.status)} · {e.location} {!e.isPublic && <b className="text-amber-700">(internal)</b>}</p></li>)}</ul>
        </Card>
      </div>
    </>
  );
}
