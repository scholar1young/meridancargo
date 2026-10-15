import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { payments, invoices, customerProfiles } from "@/db/schema";
import { requireStaff, can } from "@/lib/auth/guards";
import { PageHeader, StatusBadge, TableWrap, Stat, Select, Card } from "@/components/ui";
import { updatePaymentAction } from "@/app/actions/admin/finance";
import { availableProviders } from "@/lib/payments";
import { PAYMENT_STATUSES, humanize } from "@/lib/constants";
import { money, fmtDateTime } from "@/lib/format";

export const metadata = { title: "Payments" };

export default async function AdminPayments({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const me = await requireStaff("payments.view");
  const { status = "" } = await searchParams;
  const [list, [agg]] = await Promise.all([
    db.select({ p: payments, inv: invoices.invoiceNumber, company: customerProfiles.companyName }).from(payments).innerJoin(invoices, eq(invoices.id, payments.invoiceId)).leftJoin(customerProfiles, eq(customerProfiles.userId, payments.customerId)).where(status ? eq(payments.status, status) : undefined).orderBy(desc(payments.createdAt)).limit(200),
    db.select({ completed: sql<string>`coalesce(sum(${payments.amount}) filter (where ${payments.status}='completed'),0)`, pending: sql<string>`coalesce(sum(${payments.amount}) filter (where ${payments.status}='pending'),0)`, pendingN: sql<number>`count(*) filter (where ${payments.status}='pending')::int` }).from(payments),
  ]);
  return (
    <>
      <PageHeader title="Payments" subtitle="All payment transactions. Card data is never stored — providers handle tokenisation." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Completed" value={money(Number(agg.completed))} tone="green" />
        <Stat label="Pending confirmation" value={money(Number(agg.pending))} hint={`${agg.pendingN} transactions`} tone="amber" href="/admin/payments?status=pending" />
        <Card title="Payment providers" bodyClass="p-3"><ul className="space-y-1 text-xs">{availableProviders().map((p) => <li key={p.id} className="flex justify-between"><span>{p.label} <span className="text-slate-400">({p.id})</span></span><span className={p.enabled ? "text-emerald-700" : "text-slate-400"}>{p.enabled ? "Enabled" : "Not configured"}</span></li>)}</ul></Card>
      </div>
      <div className="mb-4 flex gap-2 text-sm">{["", ...PAYMENT_STATUSES].map((s) => <Link key={s} href={`/admin/payments${s ? `?status=${s}` : ""}`} className={`rounded-full px-3 py-1 ${status === s ? "bg-navy-900 text-white" : "bg-white ring-1 ring-slate-200"}`}>{s ? humanize(s) : "All"}</Link>)}</div>
      <TableWrap>
        <table className="table">
          <thead><tr><th>Transaction ID</th><th>Customer</th><th>Invoice</th><th>Amount</th><th>Method</th><th>Provider</th><th>Reference</th><th>Date</th><th>Status</th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={9} className="py-8 text-center text-slate-500">No payments.</td></tr>}
            {list.map(({ p, inv, company }) => (
              <tr key={p.id}>
                <td className="font-mono text-xs">{p.transactionId}</td><td className="text-xs">{company}</td>
                <td><Link href={`/admin/invoices/${p.invoiceId}`} className="link font-mono text-xs">{inv}</Link></td>
                <td className="font-semibold">{money(p.amount, p.currency)}</td><td className="text-xs">{humanize(p.method)}</td><td className="text-xs">{p.provider}</td><td className="text-xs">{p.reference}</td><td className="text-xs">{fmtDateTime(p.createdAt)}</td>
                <td>{can(me, "payments.manage") ? <form action={updatePaymentAction} className="flex gap-1"><input type="hidden" name="id" value={p.id} /><Select name="status" options={PAYMENT_STATUSES} defaultValue={p.status} className="input py-1 text-xs" /><button className="btn-outline btn-sm">Set</button></form> : <StatusBadge status={p.status} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </>
  );
}
