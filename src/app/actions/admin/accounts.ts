"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users, customerProfiles, adminProfiles, passwordTokens, roles, rolePermissions, permissions } from "@/db/schema";
import { assertStaff } from "@/lib/auth/guards";
import { safe, userError, formObject, type ActionState } from "@/lib/action";
import { hashPassword, generateTempPassword, randomToken, sha256 } from "@/lib/auth/password";
import { destroyAllSessionsForUser } from "@/lib/auth/session";
import { ALL_PERMISSIONS } from "@/lib/auth/permissions";
import { generateAccountNumber } from "@/lib/ids";
import { audit } from "@/lib/audit";
import { sendEmail } from "@/lib/email";
import { appUrl } from "@/lib/request";

async function issueToken(userId: string, purpose: "setup" | "reset") {
  const token = randomToken(32);
  const hours = purpose === "setup" ? 72 : 24;
  await db.insert(passwordTokens).values({ userId, tokenHash: sha256(token), purpose, expiresAt: new Date(Date.now() + hours * 3600_000) });
  return `${appUrl()}/reset-password?token=${token}${purpose === "setup" ? "&setup=1" : ""}`;
}

const customerSchema = z.object({
  name: z.string().trim().min(2).max(160),
  email: z.string().trim().toLowerCase().email().max(255),
  companyName: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(50).optional(),
  country: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  address: z.string().trim().max(500).optional(),
  accountTier: z.enum(["standard", "business", "enterprise"]).default("standard"),
  notes: z.string().trim().max(2000).optional(),
  mode: z.enum(["invite", "temp"]).default("invite"),
});

/** Only path by which a customer account can come into existence. */
export async function createCustomerAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("customers.manage");
    const d = customerSchema.parse(formObject(fd));
    const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, d.email));
    if (exists) userError("An account with this email already exists.");
    const temp = d.mode === "temp" ? generateTempPassword() : null;
    const [u] = await db
      .insert(users)
      .values({ email: d.email, name: d.name, userType: "customer", status: temp ? "active" : "pending", mustChangePassword: Boolean(temp), passwordHash: temp ? await hashPassword(temp) : null, createdById: me.id })
      .returning();
    const accountNumber = generateAccountNumber();
    await db.insert(customerProfiles).values({ userId: u.id, accountNumber, companyName: d.companyName || null, phone: d.phone || null, country: d.country || null, city: d.city || null, address: d.address || null, accountTier: d.accountTier, notes: d.notes || null });
    let link: string | null = null;
    if (!temp) {
      link = await issueToken(u.id, "setup");
      await sendEmail(u.email, "password_setup", { name: u.name, accountNumber, url: link });
    } else {
      await sendEmail(u.email, "account_activation", { name: u.name, url: `${appUrl()}/login` });
    }
    await audit({ actor: me, action: "customer.created", entity: "user", entityId: u.id, newValue: { email: d.email, company: d.companyName, mode: d.mode, accountNumber } });
    revalidatePath("/admin/customers");
    return {
      ok: true,
      message: temp ? `Customer created. Temporary password (shown once): ${temp} — the customer must change it at first login.` : `Customer created and a secure setup link was emailed. You may also share this link directly (expires in 72h): ${link}`,
      data: { id: u.id },
    };
  });
}

export async function setUserStatusAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const o = formObject(fd);
    const status = z.enum(["active", "suspended", "disabled"]).parse(o.status);
    const [u] = await db.select().from(users).where(eq(users.id, o.userId ?? ""));
    if (!u) userError("User not found.");
    const me = await assertStaff(u.userType === "staff" ? "staff.manage" : "customers.manage");
    if (u.id === me.id) userError("You cannot change your own status.");
    if (status === "active" && !u.passwordHash) userError("This user has not set a password yet. Send a setup link instead.");
    await db.update(users).set({ status, failedLoginCount: 0, lockedUntil: null, updatedAt: new Date() }).where(eq(users.id, u.id));
    if (status !== "active") await destroyAllSessionsForUser(u.id);
    if (status === "active" && u.status !== "active" && u.userType === "customer") await sendEmail(u.email, "account_activation", { name: u.name, url: `${appUrl()}/login` });
    await audit({ actor: me, action: `${u.userType}.${status === "active" ? "activated" : status}`, entity: "user", entityId: u.id, previousValue: { status: u.status }, newValue: { status } });
    revalidatePath(`/admin/customers/${u.id}`);
    revalidatePath("/admin/staff");
    return { ok: true, message: `Account ${status === "active" ? "activated" : status}.` };
  });
}

export async function resetAccessAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const o = formObject(fd);
    const [u] = await db.select().from(users).where(eq(users.id, o.userId ?? ""));
    if (!u) userError("User not found.");
    const me = await assertStaff(u.userType === "staff" ? "staff.manage" : "customers.manage");
    await destroyAllSessionsForUser(u.id);
    if (o.mode === "temp") {
      const temp = generateTempPassword();
      await db.update(users).set({ passwordHash: await hashPassword(temp), mustChangePassword: true, failedLoginCount: 0, lockedUntil: null, status: u.status === "pending" ? "active" : u.status, updatedAt: new Date() }).where(eq(users.id, u.id));
      await audit({ actor: me, action: `${u.userType}.temp_password_issued`, entity: "user", entityId: u.id });
      revalidatePath(`/admin/customers/${u.id}`);
      return { ok: true, message: `Temporary password (shown once): ${temp} — user must change it at next login. All sessions were signed out.` };
    }
    const purpose = u.passwordHash ? "reset" : "setup";
    const link = await issueToken(u.id, purpose);
    await db.update(users).set({ failedLoginCount: 0, lockedUntil: null }).where(eq(users.id, u.id));
    await sendEmail(u.email, purpose === "setup" ? "password_setup" : "password_reset", { name: u.name, url: link, accountNumber: "" });
    await audit({ actor: me, action: `${u.userType}.${purpose}_link_sent`, entity: "user", entityId: u.id });
    return { ok: true, message: `A ${purpose} link was emailed to ${u.email}. Direct link: ${link}` };
  });
}

export async function updateCustomerAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("customers.manage");
    const o = formObject(fd);
    const d = customerSchema.omit({ mode: true }).parse(o);
    const [u] = await db.select().from(users).where(and(eq(users.id, o.userId ?? ""), eq(users.userType, "customer")));
    if (!u) userError("Customer not found.");
    const [prev] = await db.select().from(customerProfiles).where(eq(customerProfiles.userId, u.id));
    if (d.email !== u.email) {
      const [dupe] = await db.select({ id: users.id }).from(users).where(eq(users.email, d.email));
      if (dupe) userError("Email already in use.");
    }
    await db.update(users).set({ name: d.name, email: d.email, updatedAt: new Date() }).where(eq(users.id, u.id));
    await db.update(customerProfiles).set({ companyName: d.companyName || null, phone: d.phone || null, country: d.country || null, city: d.city || null, address: d.address || null, accountTier: d.accountTier, notes: d.notes || null }).where(eq(customerProfiles.userId, u.id));
    await audit({ actor: me, action: prev?.accountTier !== d.accountTier ? "customer.role_changed" : "customer.updated", entity: "user", entityId: u.id, previousValue: { email: u.email, name: u.name, ...prev }, newValue: d });
    revalidatePath(`/admin/customers/${u.id}`);
    return { ok: true, message: "Customer updated." };
  });
}

const staffSchema = z.object({
  name: z.string().trim().min(2).max(160),
  email: z.string().trim().toLowerCase().email().max(255),
  roleId: z.string().uuid(),
  title: z.string().trim().max(120).optional(),
  department: z.string().trim().max(120).optional(),
});

export async function createStaffAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("staff.manage");
    const d = staffSchema.parse(formObject(fd));
    const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, d.email));
    if (exists) userError("An account with this email already exists.");
    const [role] = await db.select().from(roles).where(eq(roles.id, d.roleId));
    if (!role) userError("Role not found.");
    if (role.key === "super_admin" && me.roleKey !== "super_admin") userError("Only a Super Admin can create Super Admins.");
    const temp = generateTempPassword();
    const [u] = await db.insert(users).values({ email: d.email, name: d.name, userType: "staff", roleId: role.id, status: "active", mustChangePassword: true, passwordHash: await hashPassword(temp), createdById: me.id }).returning();
    await db.insert(adminProfiles).values({ userId: u.id, title: d.title || null, department: d.department || null });
    await audit({ actor: me, action: "staff.created", entity: "user", entityId: u.id, newValue: { email: d.email, role: role.key } });
    revalidatePath("/admin/staff");
    return { ok: true, message: `Staff account created. Temporary password (shown once): ${temp}` };
  });
}

export async function changeStaffRoleAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("staff.manage");
    const o = formObject(fd);
    const [u] = await db.select().from(users).where(and(eq(users.id, o.userId ?? ""), eq(users.userType, "staff")));
    const [role] = await db.select().from(roles).where(eq(roles.id, o.roleId ?? ""));
    if (!u || !role) userError("Not found.");
    if (u.id === me.id) userError("You cannot change your own role.");
    if (role.key === "super_admin" && me.roleKey !== "super_admin") userError("Only a Super Admin can grant Super Admin.");
    await db.update(users).set({ roleId: role.id, updatedAt: new Date() }).where(eq(users.id, u.id));
    await audit({ actor: me, action: "permission.role_changed", entity: "user", entityId: u.id, previousValue: { roleId: u.roleId }, newValue: { roleId: role.id, role: role.key } });
    revalidatePath("/admin/staff");
    return { ok: true, message: `Role changed to ${role.name}.` };
  });
}

export async function saveRoleAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("roles.manage");
    const o = formObject(fd);
    const selected = fd.getAll("perm").map(String).filter((p) => (ALL_PERMISSIONS as string[]).includes(p));
    let roleId = o.roleId;
    if (!roleId) {
      const name = z.string().trim().min(2).max(120).parse(o.name);
      const key = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 60);
      const [dupe] = await db.select().from(roles).where(eq(roles.key, key));
      if (dupe) userError("A role with that name already exists.");
      const [r] = await db.insert(roles).values({ key, name, description: o.description || null }).returning();
      roleId = r.id;
    }
    const [role] = await db.select().from(roles).where(eq(roles.id, roleId));
    if (!role) userError("Role not found.");
    if (role.key === "super_admin") userError("Super Admin always has all permissions.");
    const perms = await db.select().from(permissions);
    const prev = await db.select({ key: permissions.key }).from(rolePermissions).innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId)).where(eq(rolePermissions.roleId, role.id));
    await db.delete(rolePermissions).where(eq(rolePermissions.roleId, role.id));
    const rows = perms.filter((p) => selected.includes(p.key)).map((p) => ({ roleId: role.id, permissionId: p.id }));
    if (rows.length) await db.insert(rolePermissions).values(rows);
    await audit({ actor: me, action: "permission.changed", entity: "role", entityId: role.id, previousValue: prev.map((p) => p.key), newValue: selected });
    revalidatePath("/admin/roles");
    return { ok: true, message: `Permissions saved for ${role.name}.` };
  });
}
