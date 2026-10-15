import Link from "next/link";
import { and, desc, eq, ilike, ne, or } from "drizzle-orm";
import { db } from "@/db";
import { shipments } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { PageHeader, StatusBadge, EmptyState, TableWrap } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { serviceLevelLabel } from "@/lib/constants";

export const metadata = { title: "My Shipments" };

export default async function PortalShipments({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const me = await requireCustomer();
  const { tab = "active", q = "" } = await searchParams;
  const conds = [eq(shipments.customerId, me.id), tab === "history" ? eq(shipments.status, "delivered") : ne(shipments.status, "delivered")];
  if (q) conds.push(or(ilike(shipments.trackingNumber, `%${q}%`), ilike(shipments.destinationCity, `%${q}%`), ilike(shipments.originCity, `%${q}%`))!);
  const list = await db.select().from(shipments).where(and(...conds)).orderBy(desc(shipments.createdAt));
  return (
    <>
      <PageHeader title="My Shipments" subtitle="Shipments booked on your Meridancargo account." />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-md border border-slate-200 bg-white p-1 text-sm">
          {[["active", "Active"], ["history", "Delivered / History"]].map(([k, l]) => (
            <Link key={k} href={`/portal/shipments?tab=${k}`} className={`rounded px-3 py-1.5 font-medium ${tab === k ? "bg-navy-900 text-white" : "text-slate-600"}`}>{l}</Link>
          ))}
        </div>
        <form className="flex gap-2"><input type="hidden" name="tab" value={tab} /><input name="q" defaultValue={q} placeholder="Search tracking # or city" className="input" /><button className="btn-outline">Search</button></form>
      </div>
      {list.length === 0 ? <EmptyState title="No shipments found" text={tab === "active" ? "You have no active shipments." : "No delivered shipments yet."} /> : (
        <TableWrap>
          <table className="table">
            <thead><tr><th>Tracking #</th><th>Reference</th><th>Origin</th><th>Destination</th><th>Service</th><th>Status</th><th>{tab === "history" ? "Delivered" : "ETA"}</th></tr></thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id}>
                  <td><Link href={`/portal/shipments/${s.id}`} className="link font-mono">{s.trackingNumber}</Link></td>
                  <td className="text-xs text-slate-500">{s.reference}</td>
                  <td>{s.originCity}, {s.originCountry}</td>
                  <td>{s.destinationCity}, {s.destinationCountry}</td>
                  <td>{serviceLevelLabel(s.serviceLevel)}</td>
                  <td><StatusBadge status={s.status} /></td>
                  <td>{fmtDate(s.actualDelivery ?? s.estimatedDelivery)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </>
  );
}
