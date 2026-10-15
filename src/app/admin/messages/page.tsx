import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { messageThreads, messages, shipments, customerProfiles, users } from "@/db/schema";
import { requireStaff, can } from "@/lib/auth/guards";
import { customerOptions } from "@/lib/admin-data";
import { PageHeader, Card, EmptyState } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { staffStartThreadAction } from "@/app/actions/admin/comms";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Messages" };

export default async function AdminMessages() {
  const me = await requireStaff("messages.view");
  const [threads, customers] = await Promise.all([
    db.select({ t: messageThreads, tn: shipments.trackingNumber, company: customerProfiles.companyName, name: users.name, unread: sql<number>`(select count(*)::int from ${messages} m where m.thread_id = ${messageThreads.id} and m.from_staff = false and m.read_at is null)` }).from(messageThreads).innerJoin(users, eq(users.id, messageThreads.customerId)).leftJoin(customerProfiles, eq(customerProfiles.userId, messageThreads.customerId)).leftJoin(shipments, eq(shipments.id, messageThreads.shipmentId)).orderBy(desc(messageThreads.lastMessageAt)).limit(200),
    can(me, "messages.manage") ? customerOptions() : Promise.resolve([]),
  ]);
  return (
    <>
      <PageHeader title="Customer Messages" subtitle="Private conversations between customers and Meridian staff." />
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          {threads.length === 0 ? <EmptyState title="No conversations" /> : (
            <div className="card divide-y divide-slate-100">
              {threads.map(({ t, tn, company, name, unread }) => (
                <Link key={t.id} href={`/admin/messages/${t.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-slate-50">
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500">{company ?? name}{tn ? ` · ${tn}` : ""}</p>
                    <p className={`text-sm ${unread ? "font-bold text-navy-900" : ""}`}>{t.subject}</p>
                    <p className="text-xs text-slate-400">{fmtDateTime(t.lastMessageAt)} · {t.status}</p>
                  </div>
                  {unread > 0 && <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">{unread}</span>}
                </Link>
              ))}
            </div>
          )}
        </div>
        {can(me, "messages.manage") && (
          <Card title="Message a customer">
            <ActionForm action={staffStartThreadAction} className="space-y-3">
              <select name="customerId" required className="input"><option value="">Select customer…</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.company ?? c.name} ({c.acct})</option>)}</select>
              <input name="subject" required placeholder="Subject" className="input" />
              <textarea name="body" rows={5} required placeholder="Message" className="input" />
              <SubmitButton>Send</SubmitButton>
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
