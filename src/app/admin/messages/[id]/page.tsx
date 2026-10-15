import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { messageThreads, messages, shipments, users, customerProfiles } from "@/db/schema";
import { requireStaff, can } from "@/lib/auth/guards";
import { Card } from "@/components/ui";
import { Conversation } from "@/components/Conversation";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { staffReplyThreadAction } from "@/app/actions/admin/comms";

export default async function AdminThread({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStaff("messages.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [row] = await db.select({ t: messageThreads, tn: shipments.trackingNumber, company: customerProfiles.companyName, name: users.name }).from(messageThreads).innerJoin(users, eq(users.id, messageThreads.customerId)).leftJoin(customerProfiles, eq(customerProfiles.userId, messageThreads.customerId)).leftJoin(shipments, eq(shipments.id, messageThreads.shipmentId)).where(eq(messageThreads.id, id));
  if (!row) notFound();
  if (can(me, "messages.manage")) await db.update(messages).set({ readAt: new Date() }).where(and(eq(messages.threadId, id), eq(messages.fromStaff, false), isNull(messages.readAt)));
  const items = await db.select({ id: messages.id, fromStaff: messages.fromStaff, body: messages.body, createdAt: messages.createdAt, attachmentId: messages.attachmentId, readAt: messages.readAt, senderName: users.name }).from(messages).leftJoin(users, eq(users.id, messages.senderId)).where(eq(messages.threadId, id)).orderBy(asc(messages.createdAt));
  return (
    <>
      <Link href="/admin/messages" className="text-sm text-slate-500 hover:underline">← Messages</Link>
      <h1 className="mt-2 text-xl font-bold text-navy-900">{row.t.subject}</h1>
      <p className="text-sm text-slate-500"><Link href={`/admin/customers/${row.t.customerId}`} className="link">{row.company ?? row.name}</Link>{row.tn && <> · Shipment <Link href={`/admin/shipments/${row.t.shipmentId}`} className="link font-mono">{row.tn}</Link></>}</p>
      <Card className="mt-4"><Conversation items={items} perspective="staff" /></Card>
      {can(me, "messages.manage") && (
        <Card className="mt-4">
          <ActionForm action={staffReplyThreadAction} resetOnSuccess className="space-y-3">
            <input type="hidden" name="threadId" value={id} />
            <textarea name="body" rows={3} required placeholder="Reply to customer…" className="input" />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input type="file" name="file" className="text-sm" />
              <div className="flex items-center gap-3"><label className="text-sm"><input type="checkbox" name="close" /> Close conversation</label><SubmitButton>Send reply</SubmitButton></div>
            </div>
          </ActionForm>
        </Card>
      )}
    </>
  );
}
