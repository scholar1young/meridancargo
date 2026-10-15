import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { emailOutbox } from "@/db/schema";
import { renderTemplate, type EmailTemplate } from "./templates";

/**
 * Email provider abstraction. Every email is written to the outbox table (visible in Admin → Notifications).
 * If RESEND_API_KEY is configured it is delivered via Resend; otherwise it is logged (development mode).
 * Adding another provider (SES, Postmark, SMTP) only requires a new EmailProvider implementation.
 */
interface EmailProvider {
  name: string;
  send(msg: { to: string; subject: string; html: string }): Promise<void>;
}

const logProvider: EmailProvider = {
  name: "log",
  async send(msg) {
    console.info(`[email:log] to=${msg.to} subject="${msg.subject}"`);
  },
};

const resendProvider: EmailProvider = {
  name: "resend",
  async send(msg) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM || "Meridan Cargo <no-reply@meridancargo.online>", to: msg.to, subject: msg.subject, html: msg.html }),
    });
    if (!res.ok) throw new Error(`Resend error ${res.status}: ${await res.text()}`);
  },
};

function provider(): EmailProvider {
  return process.env.RESEND_API_KEY ? resendProvider : logProvider;
}

export async function sendEmail(to: string, template: EmailTemplate, data: Record<string, string | number | null | undefined>) {
  const { subject, html } = renderTemplate(template, data);
  const p = provider();
  try {
    const [row] = await db.insert(emailOutbox).values({ toEmail: to, template, subject, html, provider: p.name, status: "queued" }).returning({ id: emailOutbox.id });
    try {
      await p.send({ to, subject, html });
      await db.update(emailOutbox).set({ status: p.name === "log" ? "logged" : "sent", sentAt: new Date() }).where(eq(emailOutbox.id, row.id));
    } catch (e) {
      await db.update(emailOutbox).set({ status: "failed", error: String(e).slice(0, 1000) }).where(eq(emailOutbox.id, row.id));
    }
  } catch (e) {
    console.error("[email] failed", e);
  }
}
