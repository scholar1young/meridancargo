import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { invoices, invoiceItems, payments, shipments } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { Card, StatusBadge, DL } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { submitPaymentNoticeAction } from "@/app/actions/portal";
import { availableProviders } from "@/lib/payments";
import { money, fmtDate, fmtDateTime } from "@/lib/format";
import { humanize } from "@/lib/constants";

export default async function PortalInvoice({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireCustomer();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [inv] = await db.select().from(invoices).where(and(eq(invoices.id, id), eq(invoices.customerId, me.id), ne(invoices.status, "draft")));
  if (!inv) notFound();
  const [items, pays, ship] = await Promise.all([
    db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, inv.id)),
    db.select().from(payments).where(eq(payments.invoiceId, inv.id)).orderBy(desc(payments.createdAt)),
    inv.shipmentId ? db.select({ id: shipments.id, tn: shipments.trackingNumber }).from(shipments).where(and(eq(shipments.id, inv.shipmentId), eq(shipments.customerId, me.id))) : Promise.resolve([]),
  ]);
  const c = inv.currency;
  const balance = Math.max(0, inv.total - inv.amountPaid);
  const providers = availableProviders();
  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <Link href="/portal/invoices" className="text-sm text-slate-500 hover:underline">← Invoices</Link>
        <a href={`/api/invoices/${inv.id}/pdf`} className="btn-navy btn-sm">⬇ Download PDF</a>
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="label">Invoice</p><h1 className="font-mono text-2xl font-bold text-navy-900">{inv.invoiceNumber}</h1>{inv.description && <p className="mt-1 text-sm text-slate-500">{inv.description}</p>}</div>
              <StatusBadge status={inv.status} />
            </div>
            <div className="mt-5"><DL items={[["Issue date", fmtDate(inv.issueDate)], ["Due date", fmtDate(inv.dueDate)], ["Shipment", ship[0] ? <Link href={`/portal/shipments/${ship[0].id}`} className="link font-mono">{ship[0].tn}</Link> : "—"], ["Currency", c]]} /></div>
          </Card>
          <Card title="Charges" bodyClass="p-0">
            <table className="table">
              <thead><tr><th>Description</th><th>Category</th><th className="text-right">Qty</th><th className="text-right">Unit</th><th className="text-right">Amount</th></tr></thead>
              <tbody>{items.map((i) => <tr key={i.id}><td>{i.description}</td><td>{humanize(i.category)}</td><td className="text-right">{i.quantity}</td><td className="text-right">{money(i.unitPrice, c)}</td><td className="text-right">{money(i.amount, c)}</td></tr>)}</tbody>
            </table>
            <div className="ml-auto max-w-xs space-y-1 p-5 text-sm">
              {[["Shipping", inv.shippingCharge], ["Handling", inv.handlingFee], ["Customs fees", inv.customsFees], ["Insurance", inv.insurance], ["Discount", -inv.discount], [`Tax (${inv.taxRate}%)`, inv.taxAmount]].map(([k, v]) => <div key={String(k)} className="flex justify-between"><span className="text-slate-500">{k}</span><span>{money(Number(v), c)}</span></div>)}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold"><span>Total</span><span>{money(inv.total, c)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Paid</span><span>{money(inv.amountPaid, c)}</span></div>
              <div className="flex justify-between font-semibold text-navy-900"><span>Balance due</span><span>{money(balance, c)}</span></div>
            </div>
          </Card>
          <Card title="Payment history" bodyClass="p-0">
            <table className="table">
              <thead><tr><th>Transaction</th><th>Date</th><th>Method</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {pays.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-slate-500">No payments recorded.</td></tr>}
                {pays.map((p) => <tr key={p.id}><td className="font-mono text-xs">{p.transactionId}</td><td>{fmtDateTime(p.createdAt)}</td><td>{humanize(p.method)}</td><td>{money(p.amount, p.currency)}</td><td><StatusBadge status={p.status} /></td></tr>)}
              </tbody>
            </table>
          </Card>
        </div>
        <div className="space-y-6">
          {balance > 0 && !["cancelled", "paid"].includes(inv.status) && (
            <Card title="Pay this invoice">
              <div className="space-y-2">
                {providers.map((p) => (
                  <div key={p.id} className={`flex items-center justify-between rounded-md border p-3 text-sm ${p.enabled ? "border-slate-200" : "border-dashed border-slate-200 text-slate-400"}`}>
                    <span className="font-medium">{p.label}</span>
                    <span className="text-xs">{p.enabled ? "Available" : "Coming soon"}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-md bg-slate-50 p-3 text-xs text-slate-600">
                <p className="font-semibold text-navy-900">Bank transfer details</p>
                <p className="mt-1">Meridian Trade Bank · IBAN GB00 MERI 0000 0000 0000 00 · SWIFT MERIGB2L</p>
                <p>Reference: <b>{inv.invoiceNumber}</b></p>
              </div>
              <ActionForm action={submitPaymentNoticeAction} className="mt-4 space-y-2">
                <p className="text-sm font-semibold text-navy-900">Already paid by bank transfer?</p>
                <input type="hidden" name="invoiceId" value={inv.id} />
                <input name="amount" type="number" step="0.01" min="0.01" defaultValue={balance.toFixed(2)} className="input" />
                <input name="reference" placeholder="Your bank transfer reference" required className="input" />
                <SubmitButton className="btn-primary w-full">Submit payment notice</SubmitButton>
              </ActionForm>
            </Card>
          )}
          <Card title="Need help?"><p className="text-sm text-slate-600">Questions about this invoice?</p><Link href="/portal/support" className="btn-outline btn-sm mt-3">Open a payment ticket</Link></Card>
        </div>
      </div>
    </>
  );
}
