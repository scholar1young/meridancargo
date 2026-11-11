import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications, users } from "@/db/schema";
import { sendEmail } from "./email";
import type { EmailTemplate } from "./email/templates";

type NotifyInput = {
  type: string;
  title: string;
  body?: string;
  link?: string;
  email?: {
  template: EmailTemplate;
  data: Record<string, string | number | null | undefined>;
  replyTo?: string;
};
};

/** In-app notification + optional email to a specific user. */
export async function notifyUser(userId: string, n: NotifyInput) {
  try {
    await db.insert(notifications).values({ userId, type: n.type, title: n.title, body: n.body, link: n.link });
    if (n.email) {
      const [u] = await db.select({ email: users.email, status: users.status }).from(users).where(eq(users.id, userId));
      if (u && u.status === "active") {
  await sendEmail(u.email, n.email.template, n.email.data, {
    replyTo: n.email.replyTo,
  });
}
    }
  } catch (e) {
    console.error("[notify] failed", e);
  }
}

/** In-app notification for all active staff members (internal alerts). */
export async function notifyStaff(n: Omit<NotifyInput, "email">) {
  try {
    const staff = await db.select({ id: users.id }).from(users).where(and(eq(users.userType, "staff"), eq(users.status, "active")));
    if (staff.length) await db.insert(notifications).values(staff.map((s) => ({ userId: s.id, type: n.type, title: n.title, body: n.body, link: n.link })));
  } catch (e) {
    console.error("[notifyStaff] failed", e);
  }
}
