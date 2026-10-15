import Link from "next/link";
import { and, desc, eq, gte, ilike, lte, ne, or } from "drizzle-orm";
import { db } from "@/db";
import { shipments, users, customerProfiles } from "@/db/schema";
import { requireStaff, can } from "@/lib/auth/guards";
import { PageHeader, StatusBadge, TableWrap, FilterBar } from "@/components/ui";
import { Pager } from "@/components/admin/Pager";
import { pageOf } from "@/lib/admin-data";
import { SHIPMENT_STATUSES, SERVICE_LEVELS, serviceLevelLabel } from "@/lib/constants";
import { fmtDate } from "@/lib/format";

export const metadata = { title: "Shipments" };

export default async function AdminShipments({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireStaff("shipments.view");
  const sp = await searchParams;
  const { q = "", status = "", service = "", from = "", to = "" } = sp;
  const { page, offset, limit } = pageOf(sp.page);
  const conds = [];
  if (q) conds.push(or(ilike(shipments.trackingNumber, `%${q}%`), ilike(shipments.reference, `%${q}%`), ilike(shipments.originCity, `%${q}%`), ilike(shipments.destinationCity, `%${q}%`), ilike(shipments.destinationCountry, `%${q}%`), ilike(customerProfiles.companyName, `%${q}%`))!);
  if (status === "active") conds.push(ne(shipments.status, "delivered"));
  else if (status) conds.push(eq(shipments.status, status));
  if (service) conds.push(eq(shipments.serviceLevel, service));
  if (from) conds.push(gte(shipments.createdAt, new Date(from)));
  if (to) conds.push(lte(shipments.createdAt, new Date(to + "T23:59:59Z")));
  const list = await db
    .select({ s: shipments, customer: customerProfiles.companyName, cname: users.name })
    .from(shipments)
    .leftJoin(users, eq(users.id, shipments.customerId))
    .leftJoin(customerProfiles, eq(customerProfiles.userId, shipments.customerId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(shipments.createdAt))
    .limit(limit + 1)
    .offset(offset);
  return (
    <>
      <PageHeader title="Shipments" subtitle="All shipments across the Meridian network." actions={can(me, "shipments.manage") ? <Link href="/admin/shipments/new" className="btn-primary">+ New shipment</Link> : null} />
      <FilterBar>
        <input name="q" defaultValue={q} placeholder="Tracking #, ref, city, customer" className="input max-w-xs" />
        <select name="status" defaultValue={status} className="input max-w-[190px]"><option value="">All statuses</option><option value="active">All active</option>{SHIPMENT_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select>
        <select name="service" defaultValue={service} className="input max-w-[160px]"><option value="">All services</option>{SERVICE_LEVELS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select>
        <label className="text-xs">From<input type="date" name="from" defaultValue={from} className="input" /></label>
        <label className="text-xs">To<input type="date" name="to" defaultValue={to} className="input" /></label>
        <button className="btn-navy">Filter</button>
      </FilterBar>
      <TableWrap>
        <table className="table">
          <thead><tr><th>Tracking #</th><th>Customer</th><th>Origin</th><th>Destination</th><th>Service</th><th>Status</th><th>Location</th><th>ETA</th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={8} className="py-8 text-center text-slate-500">No shipments match.</td></tr>}
            {list.slice(0, limit).map(({ s, customer, cname }) => (
              <tr key={s.id}>
                <td><Link href={`/admin/shipments/${s.id}`} className="link font-mono text-xs">{s.trackingNumber}</Link>{s.isDemo && <span className="ml-1 rounded bg-slate-100 px-1 text-[9px] text-slate-500">DEMO</span>}</td>
                <td className="text-xs">{customer ?? cname ?? <span className="text-slate-400">Walk-in</span>}</td>
                <td className="text-xs">{s.originCity}, {s.originCountry}</td>
                <td className="text-xs">{s.destinationCity}, {s.destinationCountry}</td>
                <td className="text-xs">{serviceLevelLabel(s.serviceLevel)}</td>
                <td><StatusBadge status={s.status} /></td>
                <td className="text-xs">{s.currentLocation}</td>
                <td className="text-xs">{fmtDate(s.actualDelivery ?? s.estimatedDelivery)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
      <Pager page={page} hasMore={list.length > limit} params={{ q, status, service, from, to }} />
    </>
  );
}
