import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { users, roles, adminProfiles } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import { roleOptions } from "@/lib/admin-data";
import { PageHeader, Card, StatusBadge, TableWrap } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { createStaffAction, changeStaffRoleAction, setUserStatusAction, resetAccessAction } from "@/app/actions/admin/accounts";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Staff" };

export default async function AdminStaff() {
  const me = await requireStaff("staff.manage");
  const [list, roleList] = await Promise.all([
    db.select({ u: users, role: roles.name, roleId: roles.id, title: adminProfiles.title }).from(users).leftJoin(roles, eq(roles.id, users.roleId)).leftJoin(adminProfiles, eq(adminProfiles.userId, users.id)).where(eq(users.userType, "staff")).orderBy(asc(users.name)),
    roleOptions(),
  ]);
  return (
    <>
      <PageHeader title="Staff" subtitle="Meridian employees with access to the operations console." />
      <Card title="Add staff member" className="mb-6">
        <ActionForm action={createStaffAction} resetOnSuccess className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input name="name" required placeholder="Full name" className="input lg:col-span-2" />
          <input name="email" type="email" required placeholder="Work email" className="input lg:col-span-2" />
          <select name="roleId" required className="input">{roleList.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
          <input name="title" placeholder="Job title" className="input" />
          <div className="lg:col-span-6"><SubmitButton>Create staff account (temporary password)</SubmitButton></div>
        </ActionForm>
      </Card>
      <TableWrap>
        <table className="table">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last login</th><th>Actions</th></tr></thead>
          <tbody>
            {list.map(({ u, roleId, title }) => (
              <tr key={u.id}>
                <td><b>{u.name}</b><br /><span className="text-xs text-slate-500">{title}</span></td>
                <td className="text-xs">{u.email}</td>
                <td>
                  {u.id === me.id ? <span className="text-xs">{roleList.find((r) => r.id === roleId)?.name} (you)</span> : (
                    <ActionForm action={changeStaffRoleAction} className="flex gap-1"><input type="hidden" name="userId" value={u.id} /><select name="roleId" defaultValue={roleId ?? ""} className="input py-1 text-xs">{roleList.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select><SubmitButton className="btn-outline btn-sm">Set</SubmitButton></ActionForm>
                  )}
                </td>
                <td><StatusBadge status={u.status} /></td>
                <td className="text-xs">{fmtDateTime(u.lastLoginAt)}</td>
                <td>
                  {u.id !== me.id && (
                    <div className="flex flex-col gap-1">
                      <ActionForm action={setUserStatusAction} className="flex gap-1"><input type="hidden" name="userId" value={u.id} />{u.status !== "active" && <button name="status" value="active" className="btn-outline btn-sm">Activate</button>}{u.status === "active" && <button name="status" value="suspended" className="btn-outline btn-sm">Suspend</button>}{u.status !== "disabled" && <button name="status" value="disabled" className="btn-outline btn-sm text-red-600">Disable</button>}</ActionForm>
                      <ActionForm action={resetAccessAction}><input type="hidden" name="userId" value={u.id} /><button name="mode" value="temp" className="btn-outline btn-sm">Reset password</button></ActionForm>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </>
  );
}
