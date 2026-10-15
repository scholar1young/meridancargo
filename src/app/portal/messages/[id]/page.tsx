import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { messageThreads, messages, shipments, users } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { Card } from "@/components/ui";
import { Conversation } from "@/components/Conversation";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { replyThreadAction } from "@/app/actions/portal";

export default async function PortalThread({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireCustomer();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [row] = await db.select({ t: messageThreads, tn: shipments.trackingNumber }).from(messageThreads).leftJoin(shipments, eq(shipments.id, messageThreads.shipmentId)).where(and(eq(messageThreads.id, id), eq(messageThreads.customerId, me.id)));
  if (!row) notFound();
  await db.update(messages).set({ readAt: new Date() }).where(and(eq(messages.threadId, id), eq(messages.fromStaff, true), isNull(messages.readAt)));
  const items = await db.select({ id: messages.id, fromStaff: messages.fromStaff, body: messages.body, createdAt: messages.createdAt, attachmentId: messages.attachmentId, senderName: users.name }).from(messages).leftJoin(users, eq(users.id, messages.senderId)).where(eq(messages.threadId, id)).orderBy(asc(messages.createdAt));
  return (
    <>
      <Link href="/portal/messages" className="text-sm text-slate-500 hover:underline">← Messages</Link>
      <h1 className="mt-2 text-xl font-bold text-navy-900">{row.t.subject}</h1>
      {row.tn && <p className="text-sm text-slate-500">Shipment <Link href={`/portal/shipments/${row.t.shipmentId}`} className="link font-mono">{row.tn}</Link></p>}
      <Card className="mt-4"><Conversation items={items} perspective="customer" /></Card>
      <Card className="mt-4">
        <ActionForm action={replyThreadAction} resetOnSuccess className="space-y-3">
          <input type="hidden" name="threadId" value={id} />
          <textarea name="body" rows={3} required placeholder="Write a reply…" className="input" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input type="file" name="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.csv,.txt" className="text-sm" />
            <SubmitButton>Send reply</SubmitButton>
          </div>
        </ActionForm>
      </Card>
    </>
  );
}
