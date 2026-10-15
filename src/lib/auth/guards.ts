import "server-only";
import { redirect } from "next/navigation";
import { getSessionUser, type SessionUser } from "./session";
import type { Permission } from "./permissions";

export class AuthError extends Error {}

/** For customer portal pages. Redirects unauthenticated users to login. */
export async function requireCustomer(opts: { allowPasswordChange?: boolean } = {}): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.userType !== "customer") redirect("/admin");
  if (user.mustChangePassword && !opts.allowPasswordChange) redirect("/change-password");
  return user;
}

/** For admin pages. Optionally requires a permission. */
export async function requireStaff(permission?: Permission, opts: { allowPasswordChange?: boolean } = {}): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login?staff=1");
  if (user.userType !== "staff") redirect("/portal");
  if (user.mustChangePassword && !opts.allowPasswordChange) redirect("/change-password");
  if (permission && !user.permissions.has(permission)) redirect("/admin/forbidden");
  return user;
}

/** For server actions / route handlers — throws instead of redirecting. */
export async function assertStaff(permission?: Permission): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user || user.userType !== "staff" || user.mustChangePassword) throw new AuthError("Not authorised");
  if (permission && !user.permissions.has(permission)) throw new AuthError("You do not have permission to perform this action");
  return user;
}

export async function assertCustomer(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user || user.userType !== "customer" || user.mustChangePassword) throw new AuthError("Not authorised");
  return user;
}

export function can(user: SessionUser, permission: Permission) {
  return user.permissions.has(permission);
}
