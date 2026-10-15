import Link from "next/link";
import { and, count, desc, eq, inArray, ne, notInArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { shipments, quotes, invoices, supportTickets, notifications } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { PageHeader, Stat, Card, StatusBadge, EmptyState } from "@/components/ui";
import { money, fmtDate, fmtDateTime } from "@/lib/format";

export const metadata = { title: "Overview" };

export default async function PortalHome() {
  const me = await requireCustomer();
  const [[active], [pendingQ], [outstanding], [tickets], recent, notes] = await Promise.all([
    db.select({ n: count() }).from(shipments).where(and(eq(shipments.customerId, me.id), ne(shipments.status, "delivered"))),
    db.select({ n: count() }).from(quotes).where(and(eq(quotes.customerId, me.id), inArray(quotes.status, ["submitted", "under_review", "quoted"]))),
    db.select({ n: count(), total: sql<string>`coalesce(sum(${invoices.total} - ${invoices.amountPaid}),0)` }).from(invoices).where(and(eq(invoices.customerId, me.id), inArray(invoices.status, ["issued", "pending_payment", "partially_paid", "overdue"]))),
    db.select({ n: count() }).from(supportTickets).where(and(eq(supportTickets.customerId, me.id), notInArray(supportTickets.status, ["resolved", "closed"]))),
    db.select().from(shipments).where(eq(shipments.customerId, me.id)).orderBy(desc(shipments.updatedAt)).limit(6),
    db.select().from(notifications).where(eq(notifications.userId, me.id)).orderBy(desc(notifications.createdAt)).limit(6),
  ]);
  return (
    <>
      <PageHeader title={`Welcome back, ${me.name.split(" ")[0]}`} subtitle="Here's the latest on your shipments and account." actions={<><Link href="/portal/quotes/new" className="btn-primary">Request a quote</Link><Link href="/portal/book" className="btn-navy">Book shipment</Link></>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Active shipments" value={active.n} href="/portal/shipments" />
        <Stat label="Open quotes" value={pendingQ.n} href="/portal/quotes" tone="amber" />
        <Stat label="Outstanding balance" value={money(Number(outstanding.total))} hint={`${outstanding.n} invoice(s)`} href="/portal/invoices" tone={outstanding.n ? "red" : "green"} />
        <Stat label="Open tickets" value={tickets.n} href="/portal/support" tone="green" />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card title="Recent shipments" actions={<Link href="/portal/shipments" className="link text-sm">View all</Link>} className="xl:col-span-2" bodyClass="p-0">
          {recent.length === 0 ? (
            <div className="p-5"><EmptyState title="No shipments yet" text="Once Meridian creates a shipment for your account it will appear here." /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead><tr><th>Tracking #</th><th>Route</th><th>Status</th><th>ETA</th></tr></thead>
                <tbody>
                  {recent.map((s) => (
                    <tr key={s.id}>
                      <td><Link href={`/portal/shipments/${s.id}`} className="link font-mono">{s.trackingNumber}</Link></td>
                      <td>{s.originCity} → {s.destinationCity}</td>
                      <td><StatusBadge status={s.status} /></td>
                      <td>{fmtDate(s.actualDelivery ?? s.estimatedDelivery)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card title="Latest notifications" actions={<Link href="/portal/notifications" className="link text-sm">All</Link>}>
          {notes.length === 0 ? <p className="text-sm text-slate-500">You&apos;re all caught up.</p> : (
            <ul className="space-y-3">
              {notes.map((n) => (
                <li key={n.id} className="text-sm">
                  <Link href={n.link ?? "#"} className={`font-medium ${n.readAt ? "text-slate-700" : "text-navy-900"}`}>{!n.readAt && <span className="mr-1 inline-block h-2 w-2 rounded-full bg-brand" />}{n.title}</Link>
                  <p className="text-xs text-slate-500">{fmtDateTime(n.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[["📡", "Track a shipment", "/portal/track"], ["🚚", "Schedule a pickup", "/portal/pickups"], ["💬", "Message Meridian", "/portal/messages"], ["🛟", "Open a support ticket", "/portal/support"]].map(([i, t, h]) => (
          <Link key={h} href={h} className="card flex items-center gap-3 p-4 hover:shadow-md"><span className="text-2xl">{i}</span><span className="font-semibold text-navy-900">{t}</span></Link>
        ))}
      </div>
    </>
  );
}
