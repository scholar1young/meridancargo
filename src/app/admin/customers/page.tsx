import Link from "next/link";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { users, customerProfiles, shipments } from "@/db/schema";
import { requireStaff, can } from "@/lib/auth/guards";
import { PageHeader, Card, StatusBadge, TableWrap, FilterBar, Select } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { createCustomerAction } from "@/app/actions/admin/accounts";
import { fmtDate } from "@/lib/format";
import { USER_STATUSES } from "@/lib/constants";

export const metadata = { title: "Customers" };

export default async function AdminCustomers({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; new?: string }> }) {
  const me = await requireStaff("customers.view");
  const { q = "", status = "", new: showNew } = await searchParams;
  const conds = [eq(users.userType, "customer")];
  if (q) conds.push(or(ilike(users.name, `%${q}%`), ilike(users.email, `%${q}%`), ilike(customerProfiles.companyName, `%${q}%`), ilike(customerProfiles.accountNumber, `%${q}%`))!);
  if (status) conds.push(eq(users.status, status));
  const list = await db
    .select({ u: users, p: customerProfiles, shipCount: sql<number>`(select count(*)::int from ${shipments} s where s.customer_id = ${users.id})` })
    .from(users)
    .innerJoin(customerProfiles, eq(customerProfiles.userId, users.id))
    .where(and(...conds))
    .orderBy(desc(users.createdAt));
  const canManage = can(me, "customers.manage");
  return (
    <>
      <PageHeader title="Customers" subtitle="Customer accounts are created only by Meridian staff. There is no public registration." />
      {canManage && (
        <details open={Boolean(showNew)} className="card mb-6">
          <summary className="cursor-pointer px-5 py-3 text-sm font-bold text-navy-900">+ Create customer account</summary>
          <ActionForm action={createCustomerAction} resetOnSuccess className="grid gap-3 border-t border-slate-100 p-5 sm:grid-cols-2 lg:grid-cols-4">
            <label><span className="label">Contact name *</span><input name="name" required className="input" /></label>
            <label><span className="label">Login email *</span><input name="email" type="email" required className="input" /></label>
            <label><span className="label">Company</span><input name="companyName" className="input" /></label>
            <label><span className="label">Phone</span><input name="phone" className="input" /></label>
            <label><span className="label">Country</span><input name="country" className="input" /></label>
            <label><span className="label">City</span><input name="city" className="input" /></label>
            <label className="lg:col-span-2"><span className="label">Address</span><input name="address" className="input" /></label>
            <label><span className="label">Account tier / role</span><Select name="accountTier" options={["standard", "business", "enterprise"]} /></label>
            <label className="lg:col-span-2"><span className="label">Verification notes (internal)</span><input name="notes" placeholder="e.g. KYC verified, trade licence #…" className="input" /></label>
            <fieldset className="lg:col-span-4">
              <span className="label">Access method</span>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex items-start gap-2 rounded-md border border-slate-200 p-3 text-sm"><input type="radio" name="mode" value="invite" defaultChecked className="mt-1" /><span><b>Send secure setup link</b><br /><span className="text-xs text-slate-500">Account stays pending until the customer sets a password (72h link).</span></span></label>
                <label className="flex items-start gap-2 rounded-md border border-slate-200 p-3 text-sm"><input type="radio" name="mode" value="temp" className="mt-1" /><span><b>Issue temporary password</b><br /><span className="text-xs text-slate-500">Shown once to you; customer must change it at first login.</span></span></label>
              </div>
            </fieldset>
            <div className="lg:col-span-4"><SubmitButton>Create customer</SubmitButton></div>
          </ActionForm>
        </details>
      )}
      <FilterBar>
        <input name="q" defaultValue={q} placeholder="Search name, email, company, account #" className="input max-w-sm" />
        <select name="status" defaultValue={status} className="input max-w-[160px]"><option value="">All statuses</option>{USER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
        <button className="btn-navy">Filter</button>
      </FilterBar>
      <TableWrap>
        <table className="table">
          <thead><tr><th>Account #</th><th>Company</th><th>Contact</th><th>Email</th><th>Tier</th><th>Shipments</th><th>Status</th><th>Last login</th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={8} className="py-8 text-center text-slate-500">No customers found.</td></tr>}
            {list.map(({ u, p, shipCount }) => (
              <tr key={u.id}>
                <td><Link href={`/admin/customers/${u.id}`} className="link font-mono text-xs">{p.accountNumber}</Link></td>
                <td className="font-medium">{p.companyName ?? "—"}</td>
                <td>{u.name}</td>
                <td className="text-xs">{u.email}</td>
                <td className="text-xs capitalize">{p.accountTier}</td>
                <td>{shipCount}</td>
                <td><StatusBadge status={u.status} /></td>
                <td className="text-xs">{fmtDate(u.lastLoginAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
      <Card className="mt-6" title="Account lifecycle">
        <p className="text-sm text-slate-600">Customer contacts Meridian → staff verify the business → staff create the account here → customer receives a setup link or temporary password → customer signs in to the portal. Account requests submitted via the website appear in the <Link href="/admin/contacts" className="link">Contact Inbox</Link>.</p>
      </Card>
    </>
  );
}
