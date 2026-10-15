import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents, shipments } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { PageHeader, TableWrap, EmptyState } from "@/components/ui";
import { documentTypeLabel, DOCUMENT_TYPES } from "@/lib/constants";
import { fmtDate } from "@/lib/format";

export const metadata = { title: "Documents" };

export default async function PortalDocuments({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const me = await requireCustomer();
  const { type = "" } = await searchParams;
  const conds = [eq(documents.customerId, me.id), eq(documents.visibleToCustomer, true)];
  if (type) conds.push(eq(documents.type, type));
  const list = await db.select({ d: documents, tn: shipments.trackingNumber }).from(documents).leftJoin(shipments, eq(shipments.id, documents.shipmentId)).where(and(...conds)).orderBy(desc(documents.createdAt));
  return (
    <>
      <PageHeader title="Documents" subtitle="Shipping, customs and delivery documents for your shipments." />
      <form className="mb-4 flex gap-2">
        <select name="type" defaultValue={type} className="input max-w-xs"><option value="">All document types</option>{DOCUMENT_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select>
        <button className="btn-outline">Filter</button>
      </form>
      {list.length === 0 ? <EmptyState title="No documents" /> : (
        <TableWrap>
          <table className="table">
            <thead><tr><th>Title</th><th>Type</th><th>Shipment</th><th>Size</th><th>Date</th><th></th></tr></thead>
            <tbody>
              {list.map(({ d, tn }) => (
                <tr key={d.id}>
                  <td className="font-medium">{d.title}</td>
                  <td>{documentTypeLabel(d.type)}</td>
                  <td>{tn && d.shipmentId ? <Link href={`/portal/shipments/${d.shipmentId}`} className="link font-mono text-xs">{tn}</Link> : "—"}</td>
                  <td className="text-xs">{(d.sizeBytes / 1024).toFixed(0)} KB</td>
                  <td>{fmtDate(d.createdAt)}</td>
                  <td><a href={`/api/documents/${d.id}`} className="btn-outline btn-sm">Download</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </>
  );
}
