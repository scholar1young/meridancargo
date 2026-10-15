import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { invoices, invoiceItems, payments, users, customerProfiles, shipments } from "@/db/schema";
import { requireStaff, can } from "@/lib/auth/guards";
import { Card, StatusBadge, DL, Select } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { updateInvoiceAction, recordPaymentAction, updatePaymentAction } from "@/app/actions/admin/finance";
import { INVOICE_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES, humanize } from "@/lib/constants";
import { money, fmtDate, fmtDateTime } from "@/lib/format";

export default async function AdminInvoiceDetail({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStaff("invoices.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [inv] = await db.select().from(invoices).where(eq(invoices.id, id));
  if (!inv) notFound();
  const [items, pays, [cust], ship] = await Promise.all([
    db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, id)),
    db.select().from(payments).where(eq(payments.invoiceId, id)).orderBy(desc(payments.createdAt)),
    db.select({ name: users.name, email: users.email, company: customerProfiles.companyName, acct: customerProfiles.accountNumber }).from(users).leftJoin(customerProfiles, eq(customerProfiles.userId, users.id)).where(eq(users.id, inv.customerId)),
    inv.shipmentId ? db.select({ id: shipments.id, tn: shipments.trackingNumber }).from(shipments).where(eq(shipments.id, inv.shipmentId)) : Promise.resolve([]),
  ]);
  const c = inv.currency;
  const manage = can(me, "invoices.manage");
  const editable = manage && ["draft", "issued", "pending_payment"].includes(inv.status);
  return (
    <>
      <Link href="/admin/invoices" className="text-sm text-slate-500 hover:underline">← Invoices</Link>
      <div className="mb-6 mt-2 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="font-mono text-2xl font-bold text-navy-900">{inv.invoiceNumber}</h1><p className="text-sm text-slate-500"><Link href={`/admin/customers/${inv.customerId}`} className="link">{cust?.company ?? cust?.name}</Link> · {cust?.acct}</p></div>
        <div className="flex items-center gap-2"><StatusBadge status={inv.status} /><a href={`/api/invoices/${inv.id}/pdf`} className="btn-outline btn-sm">⬇ PDF</a></div>
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Invoice">
            <DL items={[["Issue date", fmtDate(inv.issueDate)], ["Due date", fmtDate(inv.dueDate)], ["Shipment", ship[0] ? <Link key="s" href={`/admin/shipments/${ship[0].id}`} className="link font-mono">{ship[0].tn}</Link> : "—"], ["Description", inv.description], ["Total", <b key="t">{money(inv.total, c)}</b>], ["Paid", money(inv.amountPaid, c)], ["Balance", money(Math.max(0, inv.total - inv.amountPaid), c)], ["Tax", `${inv.taxRate}% · ${money(inv.taxAmount, c)}`]]} />
            <table className="table mt-4"><thead><tr><th>Item</th><th>Category</th><th className="text-right">Amount</th></tr></thead><tbody>{items.map((i) => <tr key={i.id}><td>{i.description}</td><td>{humanize(i.category)}</td><td className="text-right">{money(i.amount, c)}</td></tr>)}<tr><td colSpan={2} className="text-right text-slate-500">Discount</td><td className="text-right">-{money(inv.discount, c)}</td></tr></tbody></table>
          </Card>
          {editable && (
            <Card title="Edit charges">
              <ActionForm action={updateInvoiceAction} className="grid gap-3 sm:grid-cols-3">
                <input type="hidden" name="id" value={inv.id} /><input type="hidden" name="intent" value="edit" />
                {([["shippingCharge", "Shipping", inv.shippingCharge], ["handlingFee", "Handling", inv.handlingFee], ["customsFees", "Customs fees", inv.customsFees], ["insurance", "Insurance", inv.insurance], ["discount", "Discount", inv.discount], ["taxRate", "Tax %", inv.taxRate]] as const).map(([n, l, v]) => <label key={n}><span className="label">{l}</span><input name={n} type="number" step="0.01" min={0} defaultValue={v} className="input" /></label>)}
                <label><span className="label">Due date</span><input name="dueDate" type="date" defaultValue={inv.dueDate ?? ""} className="input" required /></label>
                <label className="sm:col-span-2"><span className="label">Description</span><input name="description" defaultValue={inv.description ?? ""} className="input" /></label>
                <label className="sm:col-span-3"><span className="label">Notes</span><input name="notes" defaultValue={inv.notes ?? ""} className="input" /></label>
                <div><SubmitButton className="btn-navy">Save & recalculate</SubmitButton></div>
              </ActionForm>
            </Card>
          )}
          <Card title="Payments" bodyClass="p-0">
            <table className="table">
              <thead><tr><th>Transaction</th><th>Date</th><th>Method</th><th>Provider</th><th>Reference</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {pays.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-slate-500">No payments.</td></tr>}
                {pays.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono text-xs">{p.transactionId}</td><td className="text-xs">{fmtDateTime(p.createdAt)}</td><td className="text-xs">{humanize(p.method)}</td><td className="text-xs">{p.provider}</td><td className="text-xs">{p.reference}</td><td>{money(p.amount, p.currency)}</td>
                    <td>{can(me, "payments.manage") ? <form action={updatePaymentAction} className="flex gap-1"><input type="hidden" name="id" value={p.id} /><Select name="status" options={PAYMENT_STATUSES} defaultValue={p.status} className="input py-1 text-xs" /><button className="btn-outline btn-sm">Set</button></form> : <StatusBadge status={p.status} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
        <div className="space-y-6">
          {manage && (
            <Card title="Invoice status">
              <ActionForm action={updateInvoiceAction} className="space-y-2">
                <input type="hidden" name="id" value={inv.id} /><input type="hidden" name="intent" value="status" />
                <Select name="status" options={INVOICE_STATUSES} defaultValue={inv.status} />
                <p className="text-xs text-slate-500">Moving from Draft to Issued emails the customer and makes the invoice visible in their portal.</p>
                <SubmitButton className="btn-navy btn-sm">Update status</SubmitButton>
              </ActionForm>
            </Card>
          )}
          {can(me, "payments.manage") && inv.status !== "cancelled" && (
            <Card title="Record payment">
              <ActionForm action={recordPaymentAction} resetOnSuccess className="space-y-2">
                <input type="hidden" name="invoiceId" value={inv.id} />
                <input name="amount" type="number" step="0.01" min="0.01" defaultValue={Math.max(0, inv.total - inv.amountPaid).toFixed(2)} className="input" />
                <Select name="method" options={PAYMENT_METHODS} defaultValue="bank_transfer" />
                <Select name="status" options={PAYMENT_STATUSES} defaultValue="completed" />
                <input name="provider" placeholder="Provider (e.g. manual, stripe)" defaultValue="manual" className="input" />
                <input name="reference" placeholder="Bank / provider reference" className="input" />
                <SubmitButton className="btn-primary btn-sm">Record payment</SubmitButton>
              </ActionForm>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
