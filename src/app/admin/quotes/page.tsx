import Link from "next/link";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { quotes } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import { PageHeader, StatusBadge, TableWrap, FilterBar } from "@/components/ui";
import { Pager } from "@/components/admin/Pager";
import { pageOf } from "@/lib/admin-data";
import { QUOTE_STATUSES, serviceLevelLabel, humanize } from "@/lib/constants";
import { money, fmtDate } from "@/lib/format";

export const metadata = { title: "Quotes" };

export default async function AdminQuotes({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("quotes.view");
  const sp = await searchParams;
  const { q = "", status = "" } = sp;
  const { page, offset, limit } = pageOf(sp.page);
  const conds = [];
  if (q) conds.push(or(ilike(quotes.reference, `%${q}%`), ilike(quotes.contactName, `%${q}%`), ilike(quotes.email, `%${q}%`), ilike(quotes.companyName, `%${q}%`), ilike(quotes.destinationCountry, `%${q}%`))!);
  if (status) conds.push(eq(quotes.status, status));
  const list = await db.select().from(quotes).where(conds.length ? and(...conds) : undefined).orderBy(desc(quotes.createdAt)).limit(limit + 1).offset(offset);
  return (
    <>
      <PageHeader title="Quote Requests" subtitle="Review requests from the website and customer portal, then respond with a final price." />
      <FilterBar>
        <input name="q" defaultValue={q} placeholder="Reference, name, email, company" className="input max-w-xs" />
        <select name="status" defaultValue={status} className="input max-w-[180px]"><option value="">All statuses</option>{QUOTE_STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select>
        <button className="btn-navy">Filter</button>
      </FilterBar>
      <TableWrap>
        <table className="table">
          <thead><tr><th>Reference</th><th>Requester</th><th>Route</th><th>Service</th><th>Chg. wt</th><th>Estimate</th><th>Quoted</th><th>Source</th><th>Status</th><th>Date</th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={10} className="py-8 text-center text-slate-500">No quotes.</td></tr>}
            {list.slice(0, limit).map((r) => (
              <tr key={r.id}>
                <td><Link href={`/admin/quotes/${r.id}`} className="link font-mono text-xs">{r.reference}</Link></td>
                <td className="text-xs"><b>{r.contactName}</b><br />{r.companyName ?? r.email}</td>
                <td className="text-xs">{r.originCity} → {r.destinationCity}, {r.destinationCountry}</td>
                <td className="text-xs">{serviceLevelLabel(r.serviceLevel)}</td>
                <td className="text-xs">{r.chargeableWeight} kg</td>
                <td className="text-xs">{r.estimatedPrice != null ? money(r.estimatedPrice, r.currency) : "—"}</td>
                <td className="text-xs font-semibold">{r.quotedPrice != null ? money(r.quotedPrice, r.currency) : "—"}</td>
                <td className="text-xs capitalize">{r.source}</td>
                <td><StatusBadge status={r.status} /></td>
                <td className="text-xs">{fmtDate(r.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
      <Pager page={page} hasMore={list.length > limit} params={{ q, status }} />
    </>
  );
}
