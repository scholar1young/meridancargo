import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { customerProfiles, sessions, users } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { PageHeader, Card, DL } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { updateProfileAction, signOutOtherSessionsAction } from "@/app/actions/portal";
import { changePasswordAction } from "@/app/actions/auth";
import { PASSWORD_POLICY } from "@/lib/auth/password";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Profile & Security" };

export default async function PortalProfile() {
  const me = await requireCustomer();
  const [[u], [p], sess] = await Promise.all([
    db.select().from(users).where(eq(users.id, me.id)),
    db.select().from(customerProfiles).where(eq(customerProfiles.userId, me.id)),
    db.select().from(sessions).where(eq(sessions.userId, me.id)).orderBy(desc(sessions.lastSeenAt)),
  ]);
  return (
    <>
      <PageHeader title="Profile & Security" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Account">
          <DL items={[["Account number", p?.accountNumber], ["Company", p?.companyName], ["Email (login)", u.email], ["Account tier", p?.accountTier], ["Country", p?.country], ["Last sign-in", fmtDateTime(u.lastLoginAt)]]} />
          <p className="mt-4 text-xs text-slate-500">To change your company name, login email or account details, please contact your Meridian account manager.</p>
        </Card>
        <Card title="Contact details">
          <ActionForm action={updateProfileAction} className="grid gap-3 sm:grid-cols-2">
            <label className="sm:col-span-2"><span className="label">Name</span><input name="name" defaultValue={u.name} required className="input" /></label>
            <label><span className="label">Phone</span><input name="phone" defaultValue={p?.phone ?? ""} className="input" /></label>
            <label><span className="label">City</span><input name="city" defaultValue={p?.city ?? ""} className="input" /></label>
            <label className="sm:col-span-2"><span className="label">Address</span><input name="address" defaultValue={p?.address ?? ""} className="input" /></label>
            <div><SubmitButton className="btn-navy">Save changes</SubmitButton></div>
          </ActionForm>
        </Card>
        <Card title="Change password">
          <ActionForm action={changePasswordAction} resetOnSuccess className="space-y-3">
            <input name="current" type="password" placeholder="Current password" required autoComplete="current-password" className="input" />
            <input name="password" type="password" placeholder="New password" required autoComplete="new-password" className="input" />
            <input name="confirm" type="password" placeholder="Confirm new password" required autoComplete="new-password" className="input" />
            <p className="text-xs text-slate-500">{PASSWORD_POLICY}</p>
            <SubmitButton className="btn-navy">Update password</SubmitButton>
          </ActionForm>
        </Card>
        <Card title="Active sessions">
          <ul className="space-y-2 text-sm">
            {sess.map((s) => (
              <li key={s.id} className="flex justify-between gap-3 rounded border border-slate-100 p-2">
                <span className="truncate text-xs text-slate-600">{s.userAgent?.slice(0, 60) ?? "Unknown device"}<br />IP {s.ip}</span>
                <span className="shrink-0 text-xs">{s.id === me.sessionId ? <b className="text-emerald-700">This device</b> : fmtDateTime(s.lastSeenAt)}</span>
              </li>
            ))}
          </ul>
          <ActionForm action={signOutOtherSessionsAction} className="mt-3"><SubmitButton className="btn-outline btn-sm">Sign out all other sessions</SubmitButton></ActionForm>
          <p className="mt-3 text-xs text-slate-500">Two-factor authentication can be enabled for your account by Meridian support.</p>
        </Card>
      </div>
    </>
  );
}
