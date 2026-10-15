import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import { pageOf } from "@/lib/admin-data";
import { PageHeader, TableWrap, FilterBar } from "@/components/ui";
import { Pager } from "@/components/admin/Pager";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Audit Logs" };

const short = (v: unknown) => (v == null ? "" : JSON.stringify(v).slice(0, 180));

export default async function AdminAudit({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("audit.view");
  const sp = await searchParams;
  const { q = "", entity = "" } = sp;
  const { page, offset, limit } = pageOf(sp.page);
  const conds = [];
  if (q) conds.push(or(ilike(auditLogs.action, `%${q}%`), ilike(auditLogs.actorEmail, `%${q}%`), ilike(auditLogs.entityId, `%${q}%`))!);
  if (entity) conds.push(eq(auditLogs.entity, entity));
  const list = await db.select().from(auditLogs).where(conds.length ? and(...conds) : undefined).orderBy(desc(auditLogs.createdAt)).limit(limit + 1).offset(offset);
  return (
    <>
      <PageHeader title="Audit Logs" subtitle="Immutable record of administrative and security-relevant actions." />
      <FilterBar>
        <input name="q" defaultValue={q} placeholder="Action, user email, entity id" className="input max-w-xs" />
        <select name="entity" defaultValue={entity} className="input max-w-[180px]"><option value="">All entities</option>{["user", "shipment", "quote", "booking", "invoice", "payment", "document", "pickup", "ticket", "role", "website_content", "rate", "report"].map((e) => <option key={e}>{e}</option>)}</select>
        <button className="btn-navy">Filter</button>
      </FilterBar>
      <TableWrap>
        <table className="table">
          <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Entity</th><th>IP</th><th>Previous</th><th>New</th></tr></thead>
          <tbody>
            {list.slice(0, limit).map((a) => (
              <tr key={a.id}>
                <td className="whitespace-nowrap text-xs">{fmtDateTime(a.createdAt)}</td>
                <td className="text-xs">{a.actorEmail ?? "system"}</td>
                <td className="text-xs font-semibold">{a.action}</td>
                <td className="text-xs">{a.entity}<br /><span className="font-mono text-[10px] text-slate-400">{a.entityId}</span></td>
                <td className="text-xs">{a.ip}</td>
                <td className="max-w-[220px] break-all font-mono text-[10px] text-slate-500">{short(a.previousValue)}</td>
                <td className="max-w-[220px] break-all font-mono text-[10px] text-slate-500">{short(a.newValue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
      <Pager page={page} hasMore={list.length > limit} params={{ q, entity }} />
    </>
  );
}
