import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { roles, rolePermissions, permissions, users } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import { PERMISSIONS, ALL_PERMISSIONS } from "@/lib/auth/permissions";
import { PageHeader, Card } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { saveRoleAction } from "@/app/actions/admin/accounts";

export const metadata = { title: "Roles & Permissions" };

export default async function AdminRoles() {
  await requireStaff("roles.manage");
  const [roleList, rp, members] = await Promise.all([
    db.select().from(roles).orderBy(asc(roles.name)),
    db.select({ roleId: rolePermissions.roleId, key: permissions.key }).from(rolePermissions).innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId)),
    db.select({ roleId: users.roleId }).from(users).where(eq(users.userType, "staff")),
  ]);
  const groups = [...new Set(ALL_PERMISSIONS.map((p) => p.split(".")[0]))];
  return (
    <>
      <PageHeader title="Roles & Permissions" subtitle="Permissions are enforced server-side on every page, action and API route." />
      <div className="space-y-4">
        {roleList.map((r) => {
          const has = new Set(rp.filter((x) => x.roleId === r.id).map((x) => x.key));
          const isSuper = r.key === "super_admin";
          return (
            <details key={r.id} className="card">
              <summary className="flex cursor-pointer items-center justify-between px-5 py-3"><span><b className="text-navy-900">{r.name}</b> <span className="text-xs text-slate-500">{r.description}</span></span><span className="text-xs text-slate-500">{members.filter((m) => m.roleId === r.id).length} staff · {isSuper ? "all" : has.size} permissions</span></summary>
              <ActionForm action={saveRoleAction} className="border-t border-slate-100 p-5">
                <input type="hidden" name="roleId" value={r.id} />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {groups.map((g) => (
                    <fieldset key={g} className="rounded border border-slate-200 p-3"><legend className="px-1 text-xs font-bold uppercase text-slate-500">{g}</legend>
                      {ALL_PERMISSIONS.filter((p) => p.startsWith(g + ".")).map((p) => <label key={p} className="flex items-start gap-2 py-0.5 text-xs" title={PERMISSIONS[p]}><input type="checkbox" name="perm" value={p} defaultChecked={isSuper || has.has(p)} disabled={isSuper} className="mt-0.5" /><span>{p.split(".")[1]} <span className="text-slate-400">— {PERMISSIONS[p]}</span></span></label>)}
                    </fieldset>
                  ))}
                </div>
                {!isSuper && <div className="mt-4"><SubmitButton className="btn-navy btn-sm">Save permissions</SubmitButton></div>}
              </ActionForm>
            </details>
          );
        })}
      </div>
      <Card title="Create custom role" className="mt-6">
        <ActionForm action={saveRoleAction} resetOnSuccess className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2"><input name="name" required placeholder="Role name" className="input" /><input name="description" placeholder="Description" className="input" /></div>
          <div className="flex flex-wrap gap-x-4 gap-y-1">{ALL_PERMISSIONS.map((p) => <label key={p} className="flex items-center gap-1 text-xs"><input type="checkbox" name="perm" value={p} />{p}</label>)}</div>
          <SubmitButton className="btn-navy btn-sm">Create role</SubmitButton>
        </ActionForm>
      </Card>
    </>
  );
}
