import Link from "next/link";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { invoices, customerProfiles, users } from "@/db/schema";
import { requireStaff, can } from "@/lib/auth/guards";
import { customerOptions, shipmentOptions, pageOf } from "@/lib/admin-data";
import { PageHeader, StatusBadge, TableWrap, FilterBar } from "@/components/ui";
import { Pager } from "@/components/admin/Pager";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { createInvoiceAction } from "@/app/actions/admin/finance";
import { INVOICE_STATUSES, humanize } from "@/lib/constants";
import { getContent } from "@/lib/content";
import { money, fmtDate } from "@/lib/format";

export const metadata = { title: "Invoices" };

export default async function AdminInvoices({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireStaff("invoices.view");
  const sp = await searchParams;
  const { q = "", status = "", new: showNew, customer, shipment } = sp;
  const { page, offset, limit } = pageOf(sp.page);
  const conds = [];
  if (q) conds.push(or(ilike(invoices.invoiceNumber, `%${q}%`), ilike(customerProfiles.companyName, `%${q}%`), ilike(users.name, `%${q}%`))!);
  if (status) conds.push(eq(invoices.status, status));
  const manage = can(me, "invoices.manage");
  const [list, customers, ships, settings] = await Promise.all([
    db.select({ i: invoices, company: customerProfiles.companyName, name: users.name }).from(invoices).innerJoin(users, eq(users.id, invoices.customerId)).leftJoin(customerProfiles, eq(customerProfiles.userId, invoices.customerId)).where(conds.length ? and(...conds) : undefined).orderBy(desc(invoices.createdAt)).limit(limit + 1).offset(offset),
    manage ? customerOptions() : Promise.resolve([]),
    manage ? shipmentOptions() : Promise.resolve([]),
    getContent("settings"),
  ]);
  return (
    <>
      <PageHeader title="Invoices" subtitle="Billing for shipments and services." />
      {manage && (
        <details open={Boolean(showNew)} className="card mb-6">
          <summary className="cursor-pointer px-5 py-3 text-sm font-bold text-navy-900">+ Create invoice</summary>
          <ActionForm action={createInvoiceAction} className="grid gap-3 border-t border-slate-100 p-5 sm:grid-cols-2 lg:grid-cols-4">
            <label className="lg:col-span-2"><span className="label">Customer *</span><select name="customerId" required defaultValue={customer ?? ""} className="input"><option value="">Select…</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.company ?? c.name} ({c.acct})</option>)}</select></label>
            <label><span className="label">Shipment</span><select name="shipmentId" defaultValue={shipment ?? ""} className="input"><option value="">—</option>{ships.map((s) => <option key={s.id} value={s.id}>{s.tn}</option>)}</select></label>
            <label><span className="label">Currency</span><input name="currency" defaultValue={settings.defaultCurrency} maxLength={3} className="input" /></label>
            <label className="lg:col-span-4"><span className="label">Description</span><input name="description" className="input" /></label>
            {[["shippingCharge", "Shipping charge"], ["handlingFee", "Handling fee"], ["customsFees", "Customs-related fees"], ["insurance", "Insurance"], ["discount", "Discount"]].map(([n, l]) => <label key={n}><span className="label">{l}</span><input name={n} type="number" step="0.01" min={0} defaultValue={0} className="input" /></label>)}
            <label><span className="label">Tax rate %</span><input name="taxRate" type="number" step="0.01" min={0} max={100} defaultValue={settings.taxRate} className="input" /></label>
            <label><span className="label">Due date</span><input name="dueDate" type="date" className="input" /></label>
            <label><span className="label">Notes</span><input name="notes" className="input" /></label>
            <div className="lg:col-span-4"><SubmitButton>Create draft invoice</SubmitButton></div>
          </ActionForm>
        </details>
      )}
      <FilterBar>
        <input name="q" defaultValue={q} placeholder="Invoice #, customer" className="input max-w-xs" />
        <select name="status" defaultValue={status} className="input max-w-[180px]"><option value="">All statuses</option>{INVOICE_STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select>
        <button className="btn-navy">Filter</button>
      </FilterBar>
      <TableWrap>
        <table className="table">
          <thead><tr><th>Invoice #</th><th>Customer</th><th>Issued</th><th>Due</th><th>Total</th><th>Paid</th><th>Status</th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-slate-500">No invoices.</td></tr>}
            {list.slice(0, limit).map(({ i, company, name }) => (
              <tr key={i.id}>
                <td><Link href={`/admin/invoices/${i.id}`} className="link font-mono text-xs">{i.invoiceNumber}</Link></td>
                <td className="text-xs">{company ?? name}</td>
                <td className="text-xs">{fmtDate(i.issueDate)}</td>
                <td className="text-xs">{fmtDate(i.dueDate)}</td>
                <td className="font-semibold">{money(i.total, i.currency)}</td>
                <td className="text-xs">{money(i.amountPaid, i.currency)}</td>
                <td><StatusBadge status={i.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
      <Pager page={page} hasMore={list.length > limit} params={{ q, status }} />
    </>
  );
}
