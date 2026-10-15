import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { supportTickets, ticketReplies, users } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { Card, StatusBadge } from "@/components/ui";
import { Conversation } from "@/components/Conversation";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { replyTicketAction } from "@/app/actions/portal";
import { TICKET_CATEGORIES } from "@/lib/constants";

export default async function PortalTicket({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireCustomer();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [t] = await db.select().from(supportTickets).where(and(eq(supportTickets.id, id), eq(supportTickets.customerId, me.id)));
  if (!t) notFound();
  // Internal notes are never loaded for customers.
  const replies = await db.select({ id: ticketReplies.id, fromStaff: ticketReplies.fromStaff, body: ticketReplies.body, createdAt: ticketReplies.createdAt, senderName: users.name }).from(ticketReplies).leftJoin(users, eq(users.id, ticketReplies.authorId)).where(and(eq(ticketReplies.ticketId, t.id), eq(ticketReplies.isInternal, false))).orderBy(asc(ticketReplies.createdAt));
  return (
    <>
      <Link href="/portal/support" className="text-sm text-slate-500 hover:underline">← Support</Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-bold text-navy-900">{t.subject}</h1><p className="text-sm text-slate-500">{t.reference} · {TICKET_CATEGORIES.find((c) => c.key === t.category)?.label}</p></div>
        <StatusBadge status={t.status} />
      </div>
      <Card className="mt-4"><Conversation items={replies} perspective="customer" /></Card>
      {t.status !== "closed" && (
        <Card className="mt-4">
          <ActionForm action={replyTicketAction} resetOnSuccess className="space-y-3">
            <input type="hidden" name="ticketId" value={t.id} />
            <textarea name="body" rows={3} required placeholder="Add a reply…" className="input" />
            <SubmitButton>Send reply</SubmitButton>
          </ActionForm>
        </Card>
      )}
    </>
  );
}
