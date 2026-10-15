import { count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { shipments, invoices, quotes, users, customerProfiles } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import { customerOptions } from "@/lib/admin-data";
import { shipmentFilterSql, type ReportFilters } from "@/lib/reports";
import { PageHeader, Card, Stat } from "@/components/ui";
import { SHIPMENT_STATUSES, SERVICE_LEVELS, serviceLevelLabel, shipmentStatusLabel, humanize } from "@/lib/constants";
import { money } from "@/lib/format";

export const metadata = { title: "Reports" };

function Bars({ rows, fmt = (n: number) => String(n) }: { rows: { label: string; value: number }[]; fmt?: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="text-sm text-slate-500">No data for the selected filters.</p>;
  return <ul className="space-y-2">{rows.map((r) => <li key={r.label} className="text-xs"><div className="flex justify-between"><span>{r.label}</span><b>{fmt(r.value)}</b></div><div className="mt-0.5 h-2 rounded bg-slate-100"><div className="h-2 rounded bg-navy-700" style={{ width: `${(r.value / max) * 100}%` }} /></div></li>)}</ul>;
}

export default async function AdminReports({ searchParams }: { searchParams: Promise<ReportFilters> }) {
  await requireStaff("reports.view");
  const f = await searchParams;
  const where = shipmentFilterSql(f);
  const [customers, byStatus, byService, byDest, byOrigin, byMonth, perf, [rev], quoteStats, topCustomers, [custCount]] = await Promise.all([
    customerOptions(),
    db.select({ k: shipments.status, n: count() }).from(shipments).where(where).groupBy(shipments.status),
    db.select({ k: shipments.serviceLevel, n: count() }).from(shipments).where(where).groupBy(shipments.serviceLevel),
    db.select({ k: shipments.destinationCountry, n: count() }).from(shipments).where(where).groupBy(shipments.destinationCountry).orderBy(desc(count())).limit(10),
    db.select({ k: shipments.originCountry, n: count() }).from(shipments).where(where).groupBy(shipments.originCountry).orderBy(desc(count())).limit(10),
    db.select({ k: sql<string>`to_char(${shipments.createdAt}, 'YYYY-MM')`, n: count() }).from(shipments).where(where).groupBy(sql`1`).orderBy(sql`1`),
    db.select({ delivered: sql<number>`count(*) filter (where ${shipments.status}='delivered')::int`, onTime: sql<number>`count(*) filter (where ${shipments.status}='delivered' and ${shipments.actualDelivery}::date <= ${shipments.estimatedDelivery})::int`, exceptions: sql<number>`count(*) filter (where ${shipments.status}='exception')::int`, total: count() }).from(shipments).where(where),
    db.select({ billed: sql<string>`coalesce(sum(${invoices.total}) filter (where ${invoices.status} not in ('draft','cancelled')),0)`, collected: sql<string>`coalesce(sum(${invoices.amountPaid}),0)`, outstanding: sql<string>`coalesce(sum(${invoices.total}-${invoices.amountPaid}) filter (where ${invoices.status} in ('issued','pending_payment','partially_paid','overdue')),0)` }).from(invoices),
    db.select({ k: quotes.status, n: count() }).from(quotes).groupBy(quotes.status),
    db.select({ k: customerProfiles.companyName, n: count() }).from(shipments).innerJoin(customerProfiles, eq(customerProfiles.userId, shipments.customerId)).where(where).groupBy(customerProfiles.companyName).orderBy(desc(count())).limit(8),
    db.select({ n: count() }).from(users).where(eq(users.userType, "customer")),
  ]);
  const invByStatus = await db.select({ k: invoices.status, n: count(), total: sql<string>`coalesce(sum(${invoices.total}),0)` }).from(invoices).groupBy(invoices.status);
  const p = perf[0];
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <>
      <PageHeader title="Reports" subtitle="Operational, commercial and geographic insights." actions={<><a href={`/api/admin/reports/export?kind=shipments&${qs}`} className="btn-navy">⬇ Shipments CSV</a><a href="/api/admin/reports/export?kind=invoices" className="btn-outline">⬇ Invoices CSV</a><a href="/api/admin/reports/export?kind=quotes" className="btn-outline">⬇ Quotes CSV</a></>} />
      <form className="card mb-6 grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-8">
        <label className="text-xs">From<input type="date" name="from" defaultValue={f.from} className="input" /></label>
        <label className="text-xs">To<input type="date" name="to" defaultValue={f.to} className="input" /></label>
        <label className="text-xs lg:col-span-2">Customer<select name="customer" defaultValue={f.customer} className="input"><option value="">All</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.company ?? c.name}</option>)}</select></label>
        <label className="text-xs">Service<select name="service" defaultValue={f.service} className="input"><option value="">All</option>{SERVICE_LEVELS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
        <label className="text-xs">Status<select name="status" defaultValue={f.status} className="input"><option value="">All</option>{SHIPMENT_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
        <label className="text-xs">Origin<input name="origin" defaultValue={f.origin} placeholder="Country" className="input" /></label>
        <label className="text-xs">Destination<input name="destination" defaultValue={f.destination} placeholder="Country" className="input" /></label>
        <div className="flex items-end gap-2 lg:col-span-8"><button className="btn-primary">Apply filters</button><a href="/admin/reports" className="btn-outline">Reset</a></div>
      </form>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-6">
        <Stat label="Shipments (filtered)" value={p.total} />
        <Stat label="Delivered" value={p.delivered} tone="green" />
        <Stat label="On-time rate" value={p.delivered ? `${Math.round((p.onTime / p.delivered) * 100)}%` : "—"} tone="green" />
        <Stat label="Exceptions" value={p.exceptions} tone="red" />
        <Stat label="Revenue collected" value={money(Number(rev.collected))} hint={`${money(Number(rev.billed))} billed`} tone="green" />
        <Stat label="Customers" value={custCount.n} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Card title="Shipments by month"><Bars rows={byMonth.map((r) => ({ label: r.k, value: r.n }))} /></Card>
        <Card title="Shipment status"><Bars rows={byStatus.map((r) => ({ label: shipmentStatusLabel(r.k), value: r.n }))} /></Card>
        <Card title="Service usage"><Bars rows={byService.map((r) => ({ label: serviceLevelLabel(r.k), value: r.n }))} /></Card>
        <Card title="Top destinations"><Bars rows={byDest.map((r) => ({ label: r.k, value: r.n }))} /></Card>
        <Card title="Top origins"><Bars rows={byOrigin.map((r) => ({ label: r.k, value: r.n }))} /></Card>
        <Card title="Top customers by shipments"><Bars rows={topCustomers.map((r) => ({ label: r.k ?? "—", value: r.n }))} /></Card>
        <Card title="Quote pipeline"><Bars rows={quoteStats.map((r) => ({ label: humanize(r.k), value: r.n }))} /></Card>
        <Card title="Payment / invoice status (value)"><Bars rows={invByStatus.map((r) => ({ label: `${humanize(r.k)} (${r.n})`, value: Number(r.total) }))} fmt={(n) => money(n)} /></Card>
        <Card title="Receivables"><div className="space-y-2 text-sm"><p className="flex justify-between"><span>Billed</span><b>{money(Number(rev.billed))}</b></p><p className="flex justify-between"><span>Collected</span><b className="text-emerald-700">{money(Number(rev.collected))}</b></p><p className="flex justify-between"><span>Outstanding</span><b className="text-red-700">{money(Number(rev.outstanding))}</b></p></div></Card>
      </div>
    </>
  );
}
