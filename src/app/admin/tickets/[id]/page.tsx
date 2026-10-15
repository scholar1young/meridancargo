import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { supportTickets, ticketReplies, users, customerProfiles, shipments } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import { staffOptions } from "@/lib/admin-data";
import { Card, StatusBadge, Select, DL } from "@/components/ui";
import { Conversation } from "@/components/Conversation";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { updateTicketAction, staffReplyTicketAction } from "@/app/actions/admin/comms";
import { TICKET_STATUSES, TICKET_CATEGORIES } from "@/lib/constants";
import { fmtDateTime } from "@/lib/format";

export default async function AdminTicket({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("support.manage");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [row] = await db.select({ t: supportTickets, company: customerProfiles.companyName, name: users.name, email: users.email }).from(supportTickets).innerJoin(users, eq(users.id, supportTickets.customerId)).leftJoin(customerProfiles, eq(customerProfiles.userId, supportTickets.customerId)).where(eq(supportTickets.id, id));
  if (!row) notFound();
  const t = row.t;
  const [replies, staff, ship] = await Promise.all([
    db.select({ id: ticketReplies.id, fromStaff: ticketReplies.fromStaff, body: ticketReplies.body, createdAt: ticketReplies.createdAt, isInternal: ticketReplies.isInternal, senderName: users.name }).from(ticketReplies).leftJoin(users, eq(users.id, ticketReplies.authorId)).where(eq(ticketReplies.ticketId, id)).orderBy(asc(ticketReplies.createdAt)),
    staffOptions(),
    t.shipmentId ? db.select({ id: shipments.id, tn: shipments.trackingNumber }).from(shipments).where(eq(shipments.id, t.shipmentId)) : Promise.resolve([]),
  ]);
  return (
    <>
      <Link href="/admin/tickets" className="text-sm text-slate-500 hover:underline">← Tickets</Link>
      <div className="mb-4 mt-2 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-bold text-navy-900">{t.subject}</h1><p className="text-sm text-slate-500">{t.reference} · {TICKET_CATEGORIES.find((c) => c.key === t.category)?.label}</p></div>
        <StatusBadge status={t.status} />
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Card><Conversation items={replies} perspective="staff" /></Card>
          <Card>
            <ActionForm action={staffReplyTicketAction} resetOnSuccess className="space-y-3">
              <input type="hidden" name="ticketId" value={t.id} />
              <textarea name="body" rows={3} required placeholder="Write a response or internal note…" className="input" />
              <div className="flex items-center justify-between"><label className="text-sm"><input type="checkbox" name="internal" /> 🔒 Internal note (not visible to customer)</label><SubmitButton>Submit</SubmitButton></div>
            </ActionForm>
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Ticket">
            <DL items={[["Customer", <Link key="c" href={`/admin/customers/${t.customerId}`} className="link">{row.company ?? row.name}</Link>], ["Email", row.email], ["Shipment", ship[0] ? <Link key="s" href={`/admin/shipments/${ship[0].id}`} className="link font-mono">{ship[0].tn}</Link> : "—"], ["Opened", fmtDateTime(t.createdAt)], ["Closed", fmtDateTime(t.closedAt)]]} />
          </Card>
          <Card title="Manage">
            <ActionForm action={updateTicketAction} className="space-y-2">
              <input type="hidden" name="id" value={t.id} />
              <label className="block"><span className="label">Status</span><Select name="status" options={TICKET_STATUSES} defaultValue={t.status} /></label>
              <label className="block"><span className="label">Priority</span><Select name="priority" options={["low", "normal", "high", "urgent"]} defaultValue={t.priority} /></label>
              <label className="block"><span className="label">Assigned to</span><select name="assignedToId" defaultValue={t.assignedToId ?? ""} className="input"><option value="">Unassigned</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
              <SubmitButton className="btn-navy btn-sm">Update ticket</SubmitButton>
            </ActionForm>
          </Card>
        </div>
      </div>
    </>
  );
}
