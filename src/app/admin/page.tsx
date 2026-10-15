import Link from "next/link";
import { count, desc, eq, inArray, ne, sql, and, notInArray } from "drizzle-orm";
import { db } from "@/db";
import { shipments, quotes, bookings, users, invoices, pickupRequests, supportTickets, contactSubmissions, auditLogs, messages } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import { PageHeader, Stat, Card, StatusBadge } from "@/components/ui";
import { money, fmtDateTime } from "@/lib/format";
import { SHIPMENT_STATUSES, humanize } from "@/lib/constants";

export const metadata = { title: "Dashboard" };

export default async function AdminDashboard() {
  const me = await requireStaff();
  const c = (q: Promise<{ n: number }[]>) => q.then((r) => r[0].n);
  const [total, active, delivered, pendingQ, allQ, pendingB, customers, pickups, tickets, contacts, exceptions, unreadMsgs] = await Promise.all([
    c(db.select({ n: count() }).from(shipments)),
    c(db.select({ n: count() }).from(shipments).where(ne(shipments.status, "delivered"))),
    c(db.select({ n: count() }).from(shipments).where(eq(shipments.status, "delivered"))),
    c(db.select({ n: count() }).from(quotes).where(inArray(quotes.status, ["submitted", "under_review"]))),
    c(db.select({ n: count() }).from(quotes)),
    c(db.select({ n: count() }).from(bookings).where(inArray(bookings.status, ["requested", "approved"]))),
    c(db.select({ n: count() }).from(users).where(eq(users.userType, "customer"))),
    c(db.select({ n: count() }).from(pickupRequests).where(inArray(pickupRequests.status, ["requested", "approved", "assigned"]))),
    c(db.select({ n: count() }).from(supportTickets).where(notInArray(supportTickets.status, ["resolved", "closed"]))),
    c(db.select({ n: count() }).from(contactSubmissions).where(eq(contactSubmissions.status, "new"))),
    c(db.select({ n: count() }).from(shipments).where(eq(shipments.status, "exception"))),
    c(db.select({ n: count() }).from(messages).where(and(eq(messages.fromStaff, false), sql`${messages.readAt} is null`))),
  ]);
  const [[rev]] = await Promise.all([
    db.select({ revenue: sql<string>`coalesce(sum(${invoices.amountPaid}),0)`, billed: sql<string>`coalesce(sum(case when ${invoices.status} <> 'cancelled' and ${invoices.status} <> 'draft' then ${invoices.total} else 0 end),0)`, outstanding: sql<string>`coalesce(sum(case when ${invoices.status} in ('issued','pending_payment','partially_paid','overdue') then ${invoices.total} - ${invoices.amountPaid} else 0 end),0)`, overdue: sql<number>`count(*) filter (where ${invoices.status} = 'overdue')::int` }).from(invoices),
  ]);
  const byStatus = await db.select({ status: shipments.status, n: count() }).from(shipments).groupBy(shipments.status);
  const recentShip = await db.select().from(shipments).orderBy(desc(shipments.updatedAt)).limit(8);
  const activity = me.permissions.has("audit.view") ? await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(10) : [];
  const exc = await db.select().from(shipments).where(eq(shipments.status, "exception")).limit(5);
  const max = Math.max(1, ...byStatus.map((b) => b.n));
  return (
    <>
      <PageHeader title="Operations Dashboard" subtitle={`Welcome, ${me.name} · ${me.roleName}`} actions={me.permissions.has("shipments.manage") ? <><Link href="/admin/shipments/new" className="btn-primary">+ New shipment</Link>{me.permissions.has("customers.manage") && <Link href="/admin/customers?new=1" className="btn-navy">+ New customer</Link>}</> : null} />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-6">
        <Stat label="Total shipments" value={total} href="/admin/shipments" />
        <Stat label="Active shipments" value={active} href="/admin/shipments?status=active" />
        <Stat label="Delivered" value={delivered} tone="green" href="/admin/shipments?status=delivered" />
        <Stat label="Exceptions" value={exceptions} tone="red" href="/admin/shipments?status=exception" />
        <Stat label="Pending quotes" value={pendingQ} hint={`${allQ} total requests`} tone="amber" href="/admin/quotes" />
        <Stat label="Pending bookings" value={pendingB} tone="amber" href="/admin/bookings" />
        <Stat label="Customers" value={customers} href="/admin/customers" />
        <Stat label="Revenue collected" value={money(Number(rev.revenue))} hint={`${money(Number(rev.billed))} billed`} tone="green" href="/admin/invoices" />
        <Stat label="Outstanding" value={money(Number(rev.outstanding))} hint={`${rev.overdue} overdue`} tone="red" href="/admin/invoices?status=overdue" />
        <Stat label="Pickup requests" value={pickups} tone="amber" href="/admin/pickups" />
        <Stat label="Open tickets" value={tickets} href="/admin/tickets" />
        <Stat label="New messages" value={unreadMsgs + contacts} hint={`${contacts} contact form`} href="/admin/messages" />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card title="Recently updated shipments" className="xl:col-span-2" bodyClass="p-0" actions={<Link href="/admin/shipments" className="link text-sm">All shipments</Link>}>
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Tracking #</th><th>Route</th><th>Status</th><th>Location</th><th>Updated</th></tr></thead>
              <tbody>{recentShip.map((s) => <tr key={s.id}><td><Link href={`/admin/shipments/${s.id}`} className="link font-mono text-xs">{s.trackingNumber}</Link></td><td className="text-xs">{s.originCity} → {s.destinationCity}</td><td><StatusBadge status={s.status} /></td><td className="text-xs">{s.currentLocation}</td><td className="text-xs">{fmtDateTime(s.updatedAt)}</td></tr>)}</tbody>
            </table>
          </div>
        </Card>
        <Card title="Shipments by status">
          <ul className="space-y-2">
            {SHIPMENT_STATUSES.map((s) => {
              const n = byStatus.find((b) => b.status === s.key)?.n ?? 0;
              return (
                <li key={s.key} className="text-xs">
                  <div className="flex justify-between"><span>{s.label}</span><span className="font-semibold">{n}</span></div>
                  <div className="mt-0.5 h-1.5 rounded bg-slate-100"><div className={`h-1.5 rounded ${s.key === "exception" ? "bg-red-500" : s.key === "delivered" ? "bg-emerald-500" : "bg-navy-700"}`} style={{ width: `${(n / max) * 100}%` }} /></div>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card title="⚠ Shipment exceptions" bodyClass="p-0">
          {exc.length === 0 ? <p className="p-5 text-sm text-slate-500">No exceptions. 🎉</p> : <ul className="divide-y divide-slate-100">{exc.map((s) => <li key={s.id} className="p-4 text-sm"><Link href={`/admin/shipments/${s.id}`} className="link font-mono">{s.trackingNumber}</Link><p className="text-xs text-slate-500">{s.currentLocation} · {s.customerNotes}</p></li>)}</ul>}
        </Card>
        {activity.length > 0 && (
          <Card title="Recent activity" className="xl:col-span-2" bodyClass="p-0" actions={<Link href="/admin/audit" className="link text-sm">Audit log</Link>}>
            <ul className="divide-y divide-slate-100">{activity.map((a) => <li key={a.id} className="flex justify-between gap-3 px-5 py-2.5 text-sm"><span><b className="font-medium">{a.actorEmail ?? "system"}</b> · {humanize(a.action.replace(".", " "))} <span className="text-slate-400">{a.entity}</span></span><span className="shrink-0 text-xs text-slate-500">{fmtDateTime(a.createdAt)}</span></li>)}</ul>
          </Card>
        )}
      </div>
    </>
  );
}
