import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users, roles, rolePermissions, permissions } from "@/db/schema";
import { randomToken, sha256 } from "./password";
import { ALL_PERMISSIONS, type Permission } from "./permissions";
import { getClientIp, getUserAgent } from "@/lib/request";

export const SESSION_COOKIE = "mc_session";
const CUSTOMER_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const STAFF_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  userType: "customer" | "staff";
  status: string;
  mustChangePassword: boolean;
  roleKey: string | null;
  roleName: string | null;
  permissions: Set<Permission>;
  sessionId: string;
};

export async function createSession(userId: string, userType: string) {
  const token = randomToken(32);
  const ttl = userType === "staff" ? STAFF_TTL_MS : CUSTOMER_TTL_MS;
  const expiresAt = new Date(Date.now() + ttl);
  await db.insert(sessions).values({
    id: sha256(token),
    userId,
    expiresAt,
    ip: await getClientIp(),
    userAgent: (await getUserAgent())?.slice(0, 500),
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, sha256(token)));
  jar.delete(SESSION_COOKIE);
}

export async function destroyAllSessionsForUser(userId: string) {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

async function loadPermissions(roleId: string | null, roleKey: string | null): Promise<Set<Permission>> {
  if (roleKey === "super_admin") return new Set(ALL_PERMISSIONS);
  if (!roleId) return new Set();
  const rows = await db
    .select({ key: permissions.key })
    .from(rolePermissions)
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(eq(rolePermissions.roleId, roleId));
  return new Set(rows.map((r) => r.key as Permission));
}

/** Resolves the current session user (memoised per request). Returns null if not authenticated or not active. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const id = sha256(token);
  const [row] = await db
    .select({
      sessionId: sessions.id,
      lastSeenAt: sessions.lastSeenAt,
      id: users.id,
      email: users.email,
      name: users.name,
      userType: users.userType,
      status: users.status,
      mustChangePassword: users.mustChangePassword,
      roleId: users.roleId,
      roleKey: roles.key,
      roleName: roles.name,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .leftJoin(roles, eq(roles.id, users.roleId))
    .where(and(eq(sessions.id, id), gt(sessions.expiresAt, new Date())))
    .limit(1);
  if (!row || row.status !== "active") return null;
  if (Date.now() - new Date(row.lastSeenAt).getTime() > 5 * 60 * 1000) {
    await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.id, id));
  }
  const perms = row.userType === "staff" ? await loadPermissions(row.roleId, row.roleKey) : new Set<Permission>();
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    userType: row.userType as "customer" | "staff",
    status: row.status,
    mustChangePassword: row.mustChangePassword,
    roleKey: row.roleKey,
    roleName: row.roleName,
    permissions: perms,
    sessionId: row.sessionId,
  };
});
