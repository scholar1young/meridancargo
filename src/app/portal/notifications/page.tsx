import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { PageHeader, EmptyState } from "@/components/ui";
import { markNotificationsReadAction } from "@/app/actions/portal";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Notifications" };

export default async function PortalNotifications() {
  const me = await requireCustomer();
  const list = await db.select().from(notifications).where(eq(notifications.userId, me.id)).orderBy(desc(notifications.createdAt)).limit(100);
  return (
    <>
      <PageHeader title="Notifications" subtitle="Shipment, quote, invoice and account updates." actions={<form action={markNotificationsReadAction}><button className="btn-outline">Mark all as read</button></form>} />
      {list.length === 0 ? <EmptyState title="No notifications" /> : (
        <div className="card divide-y divide-slate-100">
          {list.map((n) => (
            <div key={n.id} className={`flex gap-3 p-4 ${n.readAt ? "" : "bg-amber-50/50"}`}>
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.readAt ? "bg-slate-300" : "bg-brand"}`} />
              <div className="flex-1">
                {n.link ? <Link href={n.link} className="font-semibold text-navy-900 hover:underline">{n.title}</Link> : <p className="font-semibold text-navy-900">{n.title}</p>}
                {n.body && <p className="text-sm text-slate-600">{n.body}</p>}
                <p className="text-xs text-slate-400">{fmtDateTime(n.createdAt)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
