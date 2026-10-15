import Link from "next/link";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { documents, shipments, customerProfiles } from "@/db/schema";
import { requireStaff, can } from "@/lib/auth/guards";
import { PageHeader, TableWrap, FilterBar, Select } from "@/components/ui";
import { updateDocumentAction } from "@/app/actions/admin/operations";
import { DOCUMENT_TYPES, documentTypeLabel } from "@/lib/constants";
import { fmtDate } from "@/lib/format";

export const metadata = { title: "Documents" };

export default async function AdminDocuments({ searchParams }: { searchParams: Promise<{ q?: string; type?: string }> }) {
  const me = await requireStaff("documents.view");
  const { q = "", type = "" } = await searchParams;
  const conds = [];
  if (q) conds.push(or(ilike(documents.title, `%${q}%`), ilike(shipments.trackingNumber, `%${q}%`), ilike(customerProfiles.companyName, `%${q}%`))!);
  if (type) conds.push(eq(documents.type, type));
  const list = await db.select({ d: documents, tn: shipments.trackingNumber, company: customerProfiles.companyName }).from(documents).leftJoin(shipments, eq(shipments.id, documents.shipmentId)).leftJoin(customerProfiles, eq(customerProfiles.userId, documents.customerId)).where(conds.length ? and(...conds) : undefined).orderBy(desc(documents.createdAt)).limit(200);
  const manage = can(me, "documents.manage");
  return (
    <>
      <PageHeader title="Documents" subtitle="Upload new documents from a shipment's detail page. Files are stored privately and served only to authorised users." />
      <FilterBar>
        <input name="q" defaultValue={q} placeholder="Title, tracking #, customer" className="input max-w-xs" />
        <select name="type" defaultValue={type} className="input max-w-[200px]"><option value="">All types</option>{DOCUMENT_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select>
        <button className="btn-navy">Filter</button>
      </FilterBar>
      <TableWrap>
        <table className="table">
          <thead><tr><th>Title</th><th>Type</th><th>Shipment</th><th>Customer</th><th>Size</th><th>Visible</th><th>Date</th><th>Actions</th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={8} className="py-8 text-center text-slate-500">No documents.</td></tr>}
            {list.map(({ d, tn, company }) => (
              <tr key={d.id}>
                <td><a href={`/api/documents/${d.id}`} className="link text-xs">{d.title}</a> <span className="text-[10px] text-slate-400">v{d.version}</span></td>
                <td className="text-xs">{documentTypeLabel(d.type)}</td>
                <td>{d.shipmentId ? <Link href={`/admin/shipments/${d.shipmentId}`} className="link font-mono text-xs">{tn}</Link> : "—"}</td>
                <td className="text-xs">{company}</td>
                <td className="text-xs">{(d.sizeBytes / 1024).toFixed(0)} KB</td>
                <td className="text-xs">{d.visibleToCustomer ? "Yes" : "Internal"}</td>
                <td className="text-xs">{fmtDate(d.createdAt)}</td>
                <td>{manage && <form action={updateDocumentAction} className="flex items-center gap-1"><input type="hidden" name="id" value={d.id} /><Select name="type" options={DOCUMENT_TYPES} defaultValue={d.type} className="input py-1 text-xs" /><label className="text-xs"><input type="checkbox" name="visibleToCustomer" defaultChecked={d.visibleToCustomer} /> Vis.</label><button name="intent" value="update" className="btn-outline btn-sm">Save</button><button name="intent" value="delete" className="btn-outline btn-sm text-red-600">Del</button></form>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </>
  );
}
