import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { emailOutbox } from "@/db/schema";
import { renderTemplate, type EmailTemplate } from "./templates";

interface EmailProvider {
  name: string;
  send(msg: {
    to: string;
    subject: string;
    html: string;
    replyTo?: string;
  }): Promise<void>;
}

export type EmailResult = {
  ok: boolean;
  status: "sent" | "logged" | "failed";
  outboxId: string | null;
  error?: string;
};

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
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from:
          process.env.EMAIL_FROM ||
          "Meridancargo <no-reply@meridancargo.online>",
        to: msg.to,
        subject: msg.subject,
        html: msg.html,
        ...(msg.replyTo ? { reply_to: msg.replyTo } : {}),
      }),
    });

    if (!res.ok) {
      throw new Error(`Resend error ${res.status}: ${await res.text()}`);
    }
  },
};

function provider(): EmailProvider {
  return process.env.RESEND_API_KEY ? resendProvider : logProvider;
}

export async function sendEmail(
  to: string,
  template: EmailTemplate,
  data: Record<string, string | number | null | undefined>,
  options: { replyTo?: string } = {},
): Promise<EmailResult> {
  try {
    const { subject, html } = renderTemplate(template, data);
    const p = provider();

    const [row] = await db
      .insert(emailOutbox)
      .values({
        toEmail: to,
        template,
        subject,
        html,
        provider: p.name,
        status: "queued",
      })
      .returning({ id: emailOutbox.id });

    try {
      await p.send({ to, subject, html, replyTo: options.replyTo });
    } catch (error) {
      const message = String(error).slice(0, 1000);

      await db
        .update(emailOutbox)
        .set({ status: "failed", error: message })
        .where(eq(emailOutbox.id, row.id));

      return {
        ok: false,
        status: "failed",
        outboxId: row.id,
        error: message,
      };
    }

    if (p.name === "log") {
      await db
        .update(emailOutbox)
        .set({ status: "logged" })
        .where(eq(emailOutbox.id, row.id));

      return {
        ok: false,
        status: "logged",
        outboxId: row.id,
        error: "Resend is not configured. Email was logged, not delivered.",
      };
    }

    try {
      await db
        .update(emailOutbox)
        .set({ status: "sent", sentAt: new Date() })
        .where(eq(emailOutbox.id, row.id));
    } catch (error) {
      console.error("[email] sent but outbox update failed", error);
    }

    return {
      ok: true,
      status: "sent",
      outboxId: row.id,
    };
  } catch (error) {
    console.error("[email] failed", error);

    return {
      ok: false,
      status: "failed",
      outboxId: null,
      error: String(error).slice(0, 1000),
    };
  }
}
