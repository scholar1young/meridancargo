import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { users, customerProfiles, shipments, quotes, invoices, auditLogs, sessions, supportTickets } from "@/db/schema";
import { requireStaff, can } from "@/lib/auth/guards";
import { Card, StatusBadge, DL, Select } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { setUserStatusAction, resetAccessAction, updateCustomerAction } from "@/app/actions/admin/accounts";
import { fmtDate, fmtDateTime, money } from "@/lib/format";
import { humanize } from "@/lib/constants";

export default async function AdminCustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStaff("customers.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [row] = await db.select({ u: users, p: customerProfiles }).from(users).innerJoin(customerProfiles, eq(customerProfiles.userId, users.id)).where(and(eq(users.id, id), eq(users.userType, "customer")));
  if (!row) notFound();
  const { u, p } = row;
  const [ships, qs, invs, logs, sess, tks] = await Promise.all([
    db.select().from(shipments).where(eq(shipments.customerId, id)).orderBy(desc(shipments.createdAt)).limit(20),
    db.select().from(quotes).where(eq(quotes.customerId, id)).orderBy(desc(quotes.createdAt)).limit(20),
    db.select().from(invoices).where(eq(invoices.customerId, id)).orderBy(desc(invoices.createdAt)).limit(20),
    db.select().from(auditLogs).where(or(eq(auditLogs.actorId, id), eq(auditLogs.entityId, id))).orderBy(desc(auditLogs.createdAt)).limit(25),
    db.select().from(sessions).where(eq(sessions.userId, id)),
    db.select().from(supportTickets).where(eq(supportTickets.customerId, id)).orderBy(desc(supportTickets.createdAt)).limit(10),
  ]);
  const manage = can(me, "customers.manage");
  return (
    <>
      <Link href="/admin/customers" className="text-sm text-slate-500 hover:underline">← Customers</Link>
      <div className="mb-6 mt-2 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-navy-900">{p.companyName ?? u.name}</h1><p className="text-sm text-slate-500">{p.accountNumber} · {u.name} · {u.email}</p></div>
        <StatusBadge status={u.status} />
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Account">
            <DL items={[["Status", <StatusBadge key="s" status={u.status} />], ["Tier / role", humanize(p.accountTier)], ["Created", fmtDateTime(u.createdAt)], ["Last login", fmtDateTime(u.lastLoginAt)], ["Password set", u.passwordHash ? "Yes" : "No — awaiting setup"], ["Must change password", u.mustChangePassword ? "Yes" : "No"], ["Failed logins", u.failedLoginCount], ["Active sessions", sess.length], ["Locked until", u.lockedUntil ? fmtDateTime(u.lockedUntil) : "—"], ["2FA", u.twoFactorEnabled ? "Enabled" : "Not enabled"]]} />
            {p.notes && <p className="mt-4 rounded bg-slate-50 p-3 text-sm"><b>Internal notes:</b> {p.notes}</p>}
          </Card>
          {manage && (
            <Card title="Edit customer">
              <ActionForm action={updateCustomerAction} className="grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="userId" value={u.id} />
                <label><span className="label">Contact name</span><input name="name" defaultValue={u.name} className="input" /></label>
                <label><span className="label">Login email</span><input name="email" defaultValue={u.email} className="input" /></label>
                <label><span className="label">Company</span><input name="companyName" defaultValue={p.companyName ?? ""} className="input" /></label>
                <label><span className="label">Phone</span><input name="phone" defaultValue={p.phone ?? ""} className="input" /></label>
                <label><span className="label">Country</span><input name="country" defaultValue={p.country ?? ""} className="input" /></label>
                <label><span className="label">City</span><input name="city" defaultValue={p.city ?? ""} className="input" /></label>
                <label className="sm:col-span-2"><span className="label">Address</span><input name="address" defaultValue={p.address ?? ""} className="input" /></label>
                <label><span className="label">Tier / role</span><Select name="accountTier" options={["standard", "business", "enterprise"]} defaultValue={p.accountTier} /></label>
                <label><span className="label">Internal notes</span><input name="notes" defaultValue={p.notes ?? ""} className="input" /></label>
                <div><SubmitButton className="btn-navy">Save</SubmitButton></div>
              </ActionForm>
            </Card>
          )}
          <Card title={`Shipments (${ships.length})`} bodyClass="p-0">
            <table className="table"><thead><tr><th>Tracking</th><th>Route</th><th>Status</th><th>Created</th></tr></thead>
              <tbody>{ships.length === 0 && <tr><td colSpan={4} className="py-5 text-center text-slate-500">None</td></tr>}{ships.map((s) => <tr key={s.id}><td><Link href={`/admin/shipments/${s.id}`} className="link font-mono text-xs">{s.trackingNumber}</Link></td><td className="text-xs">{s.originCity} → {s.destinationCity}</td><td><StatusBadge status={s.status} /></td><td className="text-xs">{fmtDate(s.createdAt)}</td></tr>)}</tbody></table>
          </Card>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Quotes" bodyClass="p-0"><ul className="divide-y divide-slate-100 text-sm">{qs.length === 0 && <li className="p-4 text-slate-500">None</li>}{qs.map((q) => <li key={q.id} className="flex justify-between p-3"><Link href={`/admin/quotes/${q.id}`} className="link font-mono text-xs">{q.reference}</Link><StatusBadge status={q.status} /></li>)}</ul></Card>
            <Card title="Invoices" bodyClass="p-0"><ul className="divide-y divide-slate-100 text-sm">{invs.length === 0 && <li className="p-4 text-slate-500">None</li>}{invs.map((i) => <li key={i.id} className="flex justify-between gap-2 p-3"><Link href={`/admin/invoices/${i.id}`} className="link font-mono text-xs">{i.invoiceNumber}</Link><span className="text-xs">{money(i.total, i.currency)}</span><StatusBadge status={i.status} /></li>)}</ul></Card>
          </div>
        </div>
        <div className="space-y-6">
          {manage && (
            <Card title="Access control">
              <div className="space-y-3">
                <ActionForm action={setUserStatusAction} className="flex flex-wrap gap-2">
                  <input type="hidden" name="userId" value={u.id} />
                  {u.status !== "active" && <button name="status" value="active" className="btn-navy btn-sm">Activate</button>}
                  {u.status !== "suspended" && <button name="status" value="suspended" className="btn-outline btn-sm">Suspend</button>}
                  {u.status !== "disabled" && <button name="status" value="disabled" className="btn-danger btn-sm">Disable</button>}
                </ActionForm>
                <ActionForm action={resetAccessAction} className="space-y-2 border-t border-slate-100 pt-3">
                  <input type="hidden" name="userId" value={u.id} />
                  <p className="text-xs font-semibold uppercase text-slate-500">Reset access</p>
                  <div className="flex flex-wrap gap-2">
                    <button name="mode" value="link" className="btn-outline btn-sm">{u.passwordHash ? "Send reset link" : "Resend setup link"}</button>
                    <button name="mode" value="temp" className="btn-outline btn-sm">Issue temp password</button>
                  </div>
                  <p className="text-xs text-slate-500">Resetting access signs the customer out of all sessions.</p>
                </ActionForm>
              </div>
            </Card>
          )}
          <Card title="Support tickets" bodyClass="p-0"><ul className="divide-y divide-slate-100 text-sm">{tks.length === 0 && <li className="p-4 text-slate-500">None</li>}{tks.map((t) => <li key={t.id} className="p-3"><Link href={`/admin/tickets/${t.id}`} className="link">{t.subject}</Link><div className="mt-1"><StatusBadge status={t.status} /></div></li>)}</ul></Card>
          <Card title="Activity" bodyClass="p-0">
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto text-xs">{logs.length === 0 && <li className="p-4 text-slate-500">No activity</li>}{logs.map((l) => <li key={l.id} className="p-3"><b>{l.action}</b><br /><span className="text-slate-500">{l.actorEmail} · {fmtDateTime(l.createdAt)} · {l.ip}</span></li>)}</ul>
          </Card>
        </div>
      </div>
    </>
  );
}
