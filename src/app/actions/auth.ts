"use server";

import { redirect } from "next/navigation";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { users, passwordTokens } from "@/db/schema";
import { safe, userError, type ActionState } from "@/lib/action";
import { hashPassword, verifyPassword, passwordMeetsPolicy, PASSWORD_POLICY, randomToken, sha256 } from "@/lib/auth/password";
import { createSession, destroySession, destroyAllSessionsForUser, getSessionUser } from "@/lib/auth/session";
import { verifyTotp } from "@/lib/auth/totp";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIp, appUrl } from "@/lib/request";
import { audit } from "@/lib/audit";
import { sendEmail } from "@/lib/email";
import { emailSchema } from "@/lib/validation";

const DUMMY_HASH = "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$" + "A".repeat(86) + "==";
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

export async function loginAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let destination = "/portal";
  const result = await safe(async () => {
    const email = String(fd.get("email") ?? "").trim().toLowerCase();
    const password = String(fd.get("password") ?? "");
    const otp = String(fd.get("otp") ?? "");
    if (!email || !password) userError("Enter your email and password.");
    const ip = await getClientIp();
    if (!rateLimit(`login:ip:${ip}`, 30, 15 * 60_000).ok || !rateLimit(`login:email:${email}`, 10, 15 * 60_000).ok) {
      userError("Too many sign-in attempts. Please wait 15 minutes and try again.");
    }
    const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const valid = await verifyPassword(password, u?.passwordHash ?? DUMMY_HASH);
    const generic = "Invalid email or password.";
    if (!u) userError(generic);
    if (u.lockedUntil && u.lockedUntil > new Date()) userError("This account is temporarily locked after repeated failed attempts. Try again later or reset your password.");
    if (!valid) {
      const failed = u.failedLoginCount + 1;
      await db.update(users).set({ failedLoginCount: failed, lockedUntil: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null }).where(eq(users.id, u.id));
      if (failed >= MAX_FAILED) await audit({ actor: { id: u.id, email: u.email }, action: "auth.account_locked", entity: "user", entityId: u.id });
      userError(generic);
    }
    if (u.status === "pending") userError("Your account has not been activated yet. Please use the setup link sent by Meridancargo, or contact us.");
    if (u.status === "suspended") userError("Your account is suspended. Please contact Meridancargo support.");
    if (u.status !== "active") userError("Your account is disabled. Please contact Meridancargo.");
    if (u.twoFactorEnabled && u.twoFactorSecret) {
      if (!otp) return { ok: false, error: "Enter the 6-digit code from your authenticator app.", data: { needOtp: 1 } };
      if (!verifyTotp(u.twoFactorSecret, otp)) return { ok: false, error: "Invalid authentication code.", data: { needOtp: 1 } };
    }
    await db.update(users).set({ failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() }).where(eq(users.id, u.id));
    await createSession(u.id, u.userType);
    await audit({ actor: { id: u.id, email: u.email }, action: u.userType === "staff" ? "admin.login" : "customer.login", entity: "user", entityId: u.id });
    destination = u.mustChangePassword ? "/change-password" : u.userType === "staff" ? "/admin" : "/portal";
    return { ok: true };
  });
  if (result?.ok) redirect(destination);
  return result;
}

export async function logoutAction() {
  const u = await getSessionUser();
  if (u) await audit({ actor: u, action: u.userType === "staff" ? "admin.logout" : "customer.logout", entity: "user", entityId: u.id });
  await destroySession();
  redirect("/login");
}

export async function forgotPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const email = emailSchema.parse(fd.get("email"));
    const ip = await getClientIp();
    if (!rateLimit(`forgot:${ip}`, 5, 15 * 60_000).ok) userError("Too many requests. Please try again later.");
    const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (u && (u.status === "active" || u.status === "pending")) {
      const token = randomToken(32);
      await db.insert(passwordTokens).values({ userId: u.id, tokenHash: sha256(token), purpose: "reset", expiresAt: new Date(Date.now() + 60 * 60_000) });
      await sendEmail(u.email, "password_reset", { url: `${appUrl()}/reset-password?token=${token}` });
      await audit({ actor: { id: u.id, email: u.email }, action: "auth.password_reset_requested", entity: "user", entityId: u.id });
    }
    return { ok: true, message: "If an account exists for that email, a password reset link has been sent. The link expires in 1 hour." };
  });
}

export async function resetPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const token = String(fd.get("token") ?? "");
    const pw = String(fd.get("password") ?? "");
    if (pw !== String(fd.get("confirm") ?? "")) userError("Passwords do not match.");
    if (!passwordMeetsPolicy(pw)) userError(PASSWORD_POLICY);
    const ip = await getClientIp();
    if (!rateLimit(`reset:${ip}`, 10, 15 * 60_000).ok) userError("Too many attempts. Try again later.");
    const [row] = await db
      .select()
      .from(passwordTokens)
      .where(and(eq(passwordTokens.tokenHash, sha256(token)), isNull(passwordTokens.usedAt), gt(passwordTokens.expiresAt, new Date())))
      .limit(1);
    if (!row) userError("This link is invalid or has expired. Please request a new one or contact Meridancargo.");
    const [u] = await db.select().from(users).where(eq(users.id, row.userId));
    if (!u || u.status === "suspended" || u.status === "disabled") userError("This account is not active. Please contact Meridancargo.");
    await db.update(users).set({ passwordHash: await hashPassword(pw), mustChangePassword: false, failedLoginCount: 0, lockedUntil: null, status: u.status === "pending" ? "active" : u.status, updatedAt: new Date() }).where(eq(users.id, u.id));
    await db.update(passwordTokens).set({ usedAt: new Date() }).where(eq(passwordTokens.id, row.id));
    await destroyAllSessionsForUser(u.id);
    await audit({ actor: { id: u.id, email: u.email }, action: row.purpose === "setup" ? "auth.account_setup_completed" : "auth.password_reset", entity: "user", entityId: u.id });
    return { ok: true, message: row.purpose === "setup" ? "Your password has been set and your account is active. You can now sign in." : "Your password has been reset. You can now sign in." };
  });
}

export async function changePasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let dest = "/portal";
  const res = await safe(async () => {
    const me = await getSessionUser();
    if (!me) userError("Your session has expired. Please sign in again.");
    const current = String(fd.get("current") ?? "");
    const pw = String(fd.get("password") ?? "");
    if (pw !== String(fd.get("confirm") ?? "")) userError("New passwords do not match.");
    if (!passwordMeetsPolicy(pw)) userError(PASSWORD_POLICY);
    if (pw === current) userError("New password must differ from the current password.");
    const [u] = await db.select().from(users).where(eq(users.id, me.id));
    if (!(await verifyPassword(current, u.passwordHash))) userError("Current password is incorrect.");
    await db.update(users).set({ passwordHash: await hashPassword(pw), mustChangePassword: false, updatedAt: new Date() }).where(eq(users.id, u.id));
    await audit({ actor: me, action: "auth.password_changed", entity: "user", entityId: me.id });
    dest = me.userType === "staff" ? "/admin" : "/portal";
    return { ok: true, message: "Password updated." };
  });
  if (res?.ok && fd.get("redirect") === "1") redirect(dest);
  return res;
}
