import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { pickupRequests, customerProfiles, shipments } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { PageHeader, Card, StatusBadge, TableWrap } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { createPickupAction } from "@/app/actions/portal";
import { fmtDate, isoDate } from "@/lib/format";
import { PICKUP_WINDOWS } from "@/lib/constants";

export const metadata = { title: "Pickup Requests" };

export default async function PortalPickups() {
  const me = await requireCustomer();
  const [[p], list, ships] = await Promise.all([
    db.select().from(customerProfiles).where(eq(customerProfiles.userId, me.id)),
    db.select().from(pickupRequests).where(eq(pickupRequests.customerId, me.id)).orderBy(desc(pickupRequests.createdAt)),
    db.select({ id: shipments.id, tn: shipments.trackingNumber }).from(shipments).where(and(eq(shipments.customerId, me.id), ne(shipments.status, "delivered"))),
  ]);
  return (
    <>
      <PageHeader title="Pickup Requests" subtitle="Schedule a collection from your premises." />
      <div className="grid gap-6 xl:grid-cols-5">
        <Card title="Request a pickup" className="xl:col-span-2">
          <ActionForm action={createPickupAction} resetOnSuccess className="grid gap-3 sm:grid-cols-2">
            <label><span className="label">Pickup date *</span><input name="pickupDate" type="date" min={isoDate(new Date())} required className="input" /></label>
            <label><span className="label">Time window *</span><select name="timeWindow" className="input">{PICKUP_WINDOWS.map((w) => <option key={w}>{w}</option>)}</select></label>
            <label className="sm:col-span-2"><span className="label">Address *</span><input name="address" required defaultValue={p?.address ?? ""} className="input" /></label>
            <label><span className="label">City *</span><input name="city" required defaultValue={p?.city ?? ""} className="input" /></label>
            <label><span className="label">Country *</span><input name="country" required defaultValue={p?.country ?? ""} className="input" /></label>
            <label><span className="label">Contact person *</span><input name="contactName" required defaultValue={me.name} className="input" /></label>
            <label><span className="label">Phone *</span><input name="phone" required defaultValue={p?.phone ?? ""} className="input" /></label>
            <label><span className="label">Packages *</span><input name="packageQuantity" type="number" min={1} defaultValue={1} className="input" /></label>
            <label><span className="label">Linked shipment</span><select name="shipmentId" className="input"><option value="">— None —</option>{ships.map((s) => <option key={s.id} value={s.id}>{s.tn}</option>)}</select></label>
            <label className="sm:col-span-2"><span className="label">Package information</span><input name="packageInfo" placeholder="e.g. 4 cartons, 60 kg total" className="input" /></label>
            <label className="sm:col-span-2"><span className="label">Special instructions</span><textarea name="instructions" rows={2} className="input" /></label>
            <div className="sm:col-span-2"><SubmitButton>Submit pickup request</SubmitButton></div>
          </ActionForm>
        </Card>
        <div className="xl:col-span-3">
          <TableWrap>
            <table className="table">
              <thead><tr><th>Reference</th><th>Date</th><th>Address</th><th>Pkgs</th><th>Status</th><th>Agent</th></tr></thead>
              <tbody>
                {list.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-slate-500">No pickup requests yet.</td></tr>}
                {list.map((r) => (
                  <tr key={r.id}>
                    <td className="font-mono text-xs">{r.reference}</td>
                    <td>{fmtDate(r.pickupDate)}<br /><span className="text-xs text-slate-500">{r.timeWindow}</span></td>
                    <td>{r.address}, {r.city}</td>
                    <td>{r.packageQuantity}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td className="text-xs">{r.assignedAgent ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </div>
      </div>
    </>
  );
}
