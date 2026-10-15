import Link from "next/link";
import { alias } from "drizzle-orm/pg-core";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { supportTickets, customerProfiles, users } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import { PageHeader, StatusBadge, TableWrap } from "@/components/ui";
import { TICKET_STATUSES, TICKET_CATEGORIES, humanize } from "@/lib/constants";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Support Tickets" };

export default async function AdminTickets({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaff("support.manage");
  const { status = "" } = await searchParams;
  const assignee = alias(users, "assignee");
  const list = await db.select({ t: supportTickets, company: customerProfiles.companyName, assigned: assignee.name }).from(supportTickets).leftJoin(customerProfiles, eq(customerProfiles.userId, supportTickets.customerId)).leftJoin(assignee, eq(assignee.id, supportTickets.assignedToId)).where(status ? eq(supportTickets.status, status) : undefined).orderBy(desc(supportTickets.updatedAt)).limit(200);
  return (
    <>
      <PageHeader title="Support Tickets" />
      <div className="mb-4 flex flex-wrap gap-2 text-sm">{["", ...TICKET_STATUSES].map((s) => <Link key={s} href={`/admin/tickets${s ? `?status=${s}` : ""}`} className={`rounded-full px-3 py-1 ${status === s ? "bg-navy-900 text-white" : "bg-white ring-1 ring-slate-200"}`}>{s ? humanize(s) : "All"}</Link>)}</div>
      <TableWrap>
        <table className="table">
          <thead><tr><th>Ticket</th><th>Customer</th><th>Subject</th><th>Category</th><th>Priority</th><th>Assigned</th><th>Status</th><th>Updated</th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={8} className="py-8 text-center text-slate-500">No tickets.</td></tr>}
            {list.map(({ t, company, assigned }) => (
              <tr key={t.id}>
                <td><Link href={`/admin/tickets/${t.id}`} className="link font-mono text-xs">{t.reference}</Link></td>
                <td className="text-xs">{company}</td><td className="text-sm">{t.subject}</td>
                <td className="text-xs">{TICKET_CATEGORIES.find((c) => c.key === t.category)?.label}</td>
                <td className={`text-xs font-semibold ${t.priority === "high" || t.priority === "urgent" ? "text-red-600" : ""}`}>{t.priority}</td>
                <td className="text-xs">{assigned ?? "—"}</td><td><StatusBadge status={t.status} /></td><td className="text-xs">{fmtDateTime(t.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </>
  );
}
