import Link from "next/link";
import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { invoices } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { PageHeader, StatusBadge, TableWrap, EmptyState } from "@/components/ui";
import { money, fmtDate } from "@/lib/format";

export const metadata = { title: "Invoices" };

export default async function PortalInvoices() {
  const me = await requireCustomer();
  const list = await db.select().from(invoices).where(and(eq(invoices.customerId, me.id), ne(invoices.status, "draft"))).orderBy(desc(invoices.issueDate));
  return (
    <>
      <PageHeader title="Invoices" subtitle="View, download and pay your Meridancargo invoices." />
      {list.length === 0 ? <EmptyState title="No invoices yet" /> : (
        <TableWrap>
          <table className="table">
            <thead><tr><th>Invoice #</th><th>Issued</th><th>Due</th><th>Total</th><th>Balance</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {list.map((i) => (
                <tr key={i.id}>
                  <td><Link href={`/portal/invoices/${i.id}`} className="link font-mono">{i.invoiceNumber}</Link></td>
                  <td>{fmtDate(i.issueDate)}</td>
                  <td>{fmtDate(i.dueDate)}</td>
                  <td className="font-semibold">{money(i.total, i.currency)}</td>
                  <td>{money(Math.max(0, i.total - i.amountPaid), i.currency)}</td>
                  <td><StatusBadge status={i.status} /></td>
                  <td><a href={`/api/invoices/${i.id}/pdf`} className="btn-outline btn-sm">PDF</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </>
  );
}
