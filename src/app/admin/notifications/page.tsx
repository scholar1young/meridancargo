import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications, emailOutbox } from "@/db/schema";
import { requireStaff, can } from "@/lib/auth/guards";
import { PageHeader, Card, StatusBadge } from "@/components/ui";
import { markStaffNotificationsReadAction } from "@/app/actions/admin/comms";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Notifications" };

export default async function AdminNotifications() {
  const me = await requireStaff();
  const [mine, outbox] = await Promise.all([
    db.select().from(notifications).where(eq(notifications.userId, me.id)).orderBy(desc(notifications.createdAt)).limit(100),
    can(me, "settings.manage") || can(me, "support.manage") ? db.select().from(emailOutbox).orderBy(desc(emailOutbox.createdAt)).limit(50) : Promise.resolve([]),
  ]);
  return (
    <>
      <PageHeader title="Notifications" actions={<form action={markStaffNotificationsReadAction}><button className="btn-outline">Mark all read</button></form>} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="My alerts" bodyClass="p-0">
          <ul className="divide-y divide-slate-100">{mine.length === 0 && <li className="p-4 text-sm text-slate-500">No notifications.</li>}{mine.map((n) => <li key={n.id} className={`p-3 text-sm ${n.readAt ? "" : "bg-amber-50/60"}`}>{n.link ? <Link href={n.link} className="font-medium text-navy-900 hover:underline">{n.title}</Link> : n.title}{n.body && <p className="text-xs text-slate-500">{n.body}</p>}<p className="text-[10px] text-slate-400">{fmtDateTime(n.createdAt)}</p></li>)}</ul>
        </Card>
        {outbox.length > 0 && (
          <Card title="Email outbox (transactional)" bodyClass="p-0">
            <p className="px-4 pt-3 text-xs text-slate-500">Provider: {process.env.RESEND_API_KEY ? "Resend" : "Log (development — configure RESEND_API_KEY to deliver)"}</p>
            <ul className="divide-y divide-slate-100">{outbox.map((e) => <li key={e.id} className="p-3 text-xs"><div className="flex justify-between gap-2"><b>{e.subject}</b><StatusBadge status={e.status} /></div><p className="text-slate-500">{e.toEmail} · {e.template} · {fmtDateTime(e.createdAt)}</p>{e.error && <p className="text-red-600">{e.error}</p>}</li>)}</ul>
          </Card>
        )}
      </div>
    </>
  );
}
