import Link from "next/link";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { messageThreads, messages, shipments } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { PageHeader, Card, EmptyState } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { createThreadAction } from "@/app/actions/portal";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Messages" };

export default async function PortalMessages({ searchParams }: { searchParams: Promise<{ shipment?: string }> }) {
  const me = await requireCustomer();
  const { shipment } = await searchParams;
  const [threads, ships] = await Promise.all([
    db
      .select({
        t: messageThreads,
        tn: shipments.trackingNumber,
        unread: sql<number>`(select count(*)::int from ${messages} m where m.thread_id = ${messageThreads.id} and m.from_staff = true and m.read_at is null)`,
      })
      .from(messageThreads)
      .leftJoin(shipments, eq(shipments.id, messageThreads.shipmentId))
      .where(eq(messageThreads.customerId, me.id))
      .orderBy(desc(messageThreads.lastMessageAt)),
    db.select({ id: shipments.id, tn: shipments.trackingNumber }).from(shipments).where(eq(shipments.customerId, me.id)).orderBy(desc(shipments.createdAt)),
  ]);
  void and; void isNull;
  return (
    <>
      <PageHeader title="Messages" subtitle="Secure conversations with the Meridancargo team." />
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          {threads.length === 0 ? <EmptyState title="No conversations yet" text="Start a conversation using the form." /> : (
            <div className="card divide-y divide-slate-100">
              {threads.map(({ t, tn, unread }) => (
                <Link key={t.id} href={`/portal/messages/${t.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-slate-50">
                  <div>
                    <p className={`text-sm ${unread ? "font-bold text-navy-900" : "font-medium"}`}>{t.subject}</p>
                    <p className="text-xs text-slate-500">{tn ? `Shipment ${tn} · ` : ""}Last activity {fmtDateTime(t.lastMessageAt)}</p>
                  </div>
                  {unread > 0 && <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-navy-950">{unread} new</span>}
                </Link>
              ))}
            </div>
          )}
        </div>
        <Card title="New message">
          <ActionForm action={createThreadAction} resetOnSuccess className="space-y-3">
            <label className="block"><span className="label">Shipment (optional)</span>
              <select name="shipmentId" defaultValue={shipment ?? ""} className="input"><option value="">General enquiry</option>{ships.map((s) => <option key={s.id} value={s.id}>{s.tn}</option>)}</select>
            </label>
            <label className="block"><span className="label">Subject</span><input name="subject" required className="input" /></label>
            <label className="block"><span className="label">Message</span><textarea name="body" rows={5} required className="input" /></label>
            <SubmitButton>Send message</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
