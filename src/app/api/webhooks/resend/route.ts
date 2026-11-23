
import "server-only";
import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { Resend } from "resend";
import { db } from "@/db";
import {
  emailReplyRoutes,
  inboundEmailEvents,
  messageThreads,
  messages,
  supportTickets,
  ticketReplies,
  contactSubmissions,
  contactReplies,
} from "@/db/schema";

const resend = new Resend(process.env.RESEND_API_KEY);

function normalizeEmail(value: string): string {
  const match = value.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return (match?.[0] ?? value).trim().toLowerCase();
}

function extractText(text?: string | null, html?: string | null): string {
  const content =
    text?.trim() ||
    html
      ?.replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .trim() ||
    "";

  return content.slice(0, 5000);
}

export async function POST(request: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;

  if (!secret || !process.env.RESEND_API_KEY) {
    console.error("[resend webhook] Missing Resend configuration.");
    return Response.json({ error: "Webhook is not configured." }, { status: 500 });
  }

  let event: { type?: string; data?: { email_id?: string } };

  try {
    const rawBody = await request.text();
    console.log("[resend webhook] Signature headers present:", {
      id: !!request.headers.get("svix-id"),
      timestamp: !!request.headers.get("svix-timestamp"),
      signature: !!request.headers.get("svix-signature"),
    });
    event = resend.webhooks.verify({
      payload: rawBody,
      headers: {
        id: request.headers.get("svix-id") ?? "",
        timestamp: request.headers.get("svix-timestamp") ?? "",
        signature: request.headers.get("svix-signature") ?? "",
      },
      webhookSecret: secret,
    }) as unknown as typeof event;
  } catch (error) {
    console.error("[resend webhook] Signature verification failed:", error);
    return Response.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  if (event.type !== "email.received") {
    return Response.json({ received: true });
  }

  const emailId = event.data?.email_id;

  if (!emailId) {
    return Response.json({ error: "Missing inbound email ID." }, { status: 400 });
  }

  try {
    const result = await resend.emails.receiving.get(emailId);

    if (result.error || !result.data) {
      console.error("[resend webhook] Could not retrieve inbound email:", result.error);
      return Response.json({ error: "Could not retrieve inbound email." }, { status: 500 });
    }

    const email = result.data;
    const recipients = email.to ?? [];
    const inboundDomain = (
      process.env.RESEND_INBOUND_DOMAIN || "inbound.meridancargo.online"
    )
      .trim()
      .toLowerCase()
      .replace(/^@/, "");

    const replyAddress = recipients.find((address) =>
      new RegExp(
        `reply\\+[A-Za-z0-9_-]+@${inboundDomain.replace(/\./g, "\\.")}`,
        "i",
      ).test(address),
    );

    if (!replyAddress) {
      return Response.json({ received: true, ignored: true });
    }

    const tokenMatch = replyAddress.match(/^reply\+([A-Za-z0-9_-]+)@/i);

    if (!tokenMatch) {
      return Response.json({ received: true, ignored: true });
    }

    const tokenHash = createHash("sha256")
      .update(tokenMatch[1])
      .digest("hex");

    const [route] = await db
      .select()
      .from(emailReplyRoutes)
      .where(eq(emailReplyRoutes.tokenHash, tokenHash))
      .limit(1);

    if (!route) {
      return Response.json({ received: true, ignored: true });
    }

    const senderEmail = normalizeEmail(email.from ?? "");

    if (!senderEmail || senderEmail !== route.expectedFrom.toLowerCase()) {
      console.warn("[resend webhook] Ignored reply from unexpected sender.");
      return Response.json({ received: true, ignored: true });
    }

    const body = extractText(email.text, email.html);

    if (!body) {
      return Response.json({ received: true, ignored: true });
    }

    await db.transaction(async (tx) => {
      const [eventRecord] = await tx
        .insert(inboundEmailEvents)
        .values({ resendEmailId: emailId })
        .onConflictDoNothing({
          target: inboundEmailEvents.resendEmailId,
        })
        .returning({ id: inboundEmailEvents.id });

      // Resend may retry webhook delivery. Do not save the same reply twice.
      if (!eventRecord) return;

      if (route.targetType === "thread") {
        await tx.insert(messages).values({
          threadId: route.targetId,
          senderId: null,
          fromStaff: false,
          body,
        });

        await tx
          .update(messageThreads)
          .set({
            lastMessageAt: new Date(),
            status: "open",
          })
          .where(eq(messageThreads.id, route.targetId));
      } else if (route.targetType === "ticket") {
        await tx.insert(ticketReplies).values({
          ticketId: route.targetId,
          authorId: null,
          fromStaff: false,
          body,
          isInternal: false,
        });

        await tx
          .update(supportTickets)
          .set({
            status: "in_progress",
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(supportTickets.id, route.targetId),
              eq(supportTickets.status, "waiting_customer"),
            ),
          );
      } else if (route.targetType === "contact") {
        await tx.insert(contactReplies).values({
          contactSubmissionId: route.targetId,
          staffId: null,
          direction: "inbound",
          senderEmail,
          body,
          deliveryStatus: "received",
        });

        await tx
          .update(contactSubmissions)
          .set({ status: "in_progress" })
          .where(
            and(
              eq(contactSubmissions.id, route.targetId),
              eq(contactSubmissions.status, "new"),
            ),
          );
      }
    });

    return Response.json({ received: true });
  } catch (error) {
    console.error("[resend webhook] Processing failed:", error);
    return Response.json({ error: "Failed to process inbound email." }, { status: 500 });
  }
}
