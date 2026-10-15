import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { pickupRequests, customerProfiles, shipments } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import { PageHeader, StatusBadge, Select, EmptyState } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { updatePickupAction } from "@/app/actions/admin/operations";
import { PICKUP_STATUSES, PICKUP_WINDOWS, humanize } from "@/lib/constants";
import { fmtDate, fmtDateTime } from "@/lib/format";

export const metadata = { title: "Pickup Requests" };

export default async function AdminPickups({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaff("pickups.manage");
  const { status = "" } = await searchParams;
  const list = await db.select({ p: pickupRequests, company: customerProfiles.companyName, tn: shipments.trackingNumber }).from(pickupRequests).leftJoin(customerProfiles, eq(customerProfiles.userId, pickupRequests.customerId)).leftJoin(shipments, eq(shipments.id, pickupRequests.shipmentId)).where(status ? eq(pickupRequests.status, status) : undefined).orderBy(desc(pickupRequests.pickupDate)).limit(100);
  return (
    <>
      <PageHeader title="Pickup Requests" subtitle="Approve, schedule and assign drivers/agents to collections." />
      <div className="mb-4 flex flex-wrap gap-2 text-sm">{["", ...PICKUP_STATUSES].map((s) => <Link key={s} href={`/admin/pickups${s ? `?status=${s}` : ""}`} className={`rounded-full px-3 py-1 ${status === s ? "bg-navy-900 text-white" : "bg-white ring-1 ring-slate-200"}`}>{s ? humanize(s) : "All"}</Link>)}</div>
      {list.length === 0 ? <EmptyState title="No pickup requests" /> : (
        <div className="grid gap-4 xl:grid-cols-2">
          {list.map(({ p, company, tn }) => (
            <div key={p.id} className="card p-5">
              <div className="flex justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-bold">{p.reference}</p>
                  <p className="text-sm font-semibold">{company ?? "—"} · {p.contactName} · {p.phone}</p>
                  <p className="text-xs text-slate-600">{p.address}, {p.city}, {p.country}</p>
                  <p className="text-xs text-slate-600">{p.packageQuantity} pkg · {p.packageInfo}{tn ? ` · ${tn}` : ""}</p>
                  {p.instructions && <p className="mt-1 text-xs italic">“{p.instructions}”</p>}
                </div>
                <div className="text-right"><StatusBadge status={p.status} /><p className="mt-1 text-xs font-semibold">{fmtDate(p.pickupDate)}</p><p className="text-xs">{p.timeWindow}</p><p className="text-[10px] text-slate-400">{fmtDateTime(p.createdAt)}</p></div>
              </div>
              <ActionForm action={updatePickupAction} className="mt-4 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-2">
                <input type="hidden" name="id" value={p.id} />
                <Select name="status" options={PICKUP_STATUSES} defaultValue={p.status} />
                <input name="assignedAgent" defaultValue={p.assignedAgent ?? ""} placeholder="Assign driver / agent" className="input" />
                <input name="pickupDate" type="date" defaultValue={p.pickupDate} className="input" />
                <select name="timeWindow" defaultValue={p.timeWindow} className="input">{[...new Set([p.timeWindow, ...PICKUP_WINDOWS])].map((w) => <option key={w}>{w}</option>)}</select>
                <input name="adminNotes" defaultValue={p.adminNotes ?? ""} placeholder="Notes" className="input sm:col-span-2" />
                <div><SubmitButton className="btn-navy btn-sm">Update pickup</SubmitButton></div>
              </ActionForm>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
