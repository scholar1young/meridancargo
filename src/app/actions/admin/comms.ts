"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { sendEmail } from "@/lib/email/index";
import { createEmailReplyAddress } from "@/lib/email/replies";
import { z } from "zod";
import { db } from "@/db";
import { messageThreads, messages, supportTickets, ticketReplies, contactSubmissions, users, documents, contactReplies, notifications, shipments } from "@/db/schema";
import { assertStaff } from "@/lib/auth/guards";
import { getSessionUser } from "@/lib/auth/session";
import { safe, userError, formObject, checkbox, type ActionState } from "@/lib/action";
import { TICKET_STATUSES } from "@/lib/constants";
import { notifyUser } from "@/lib/notifications";
import { saveUpload } from "@/lib/storage";
import { audit } from "@/lib/audit";
import { appUrl } from "@/lib/request";

export async function staffReplyThreadAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("messages.manage");
    const o = formObject(fd);
    const [th] = await db.select().from(messageThreads).where(eq(messageThreads.id, o.threadId ?? ""));
    if (!th) userError("Conversation not found.");
    const body = z.string().trim().min(1).max(5000).parse(o.body);
    let attachmentId: string | null = null;
    const file = fd.get("file");
    if (file instanceof File && file.size > 0) {
      const f = await saveUpload(file);
      const [doc] = await db.insert(documents).values({ ...f, customerId: th.customerId, shipmentId: th.shipmentId, type: "other", title: `Attachment: ${f.fileName}`, visibleToCustomer: true, uploadedById: me.id }).returning();
      attachmentId = doc.id;
    }
    await db.insert(messages).values({ threadId: th.id, senderId: me.id, fromStaff: true, body, attachmentId });
    await db.update(messageThreads).set({ lastMessageAt: new Date(), status: o.close ? "closed" : "open" }).where(eq(messageThreads.id, th.id));
    const [customer] = await db
  .select({ email: users.email })
  .from(users)
  .where(eq(users.id, th.customerId));

const replyTo = customer
  ? await createEmailReplyAddress("thread", th.id, customer.email)
  : undefined;

await notifyUser(th.customerId, {
  type: "message_received",
  title: `New message: ${th.subject}`,
  body: body.slice(0, 140),
  link: `/portal/messages/${th.id}`,
  email: {
    template: "support_message",
    data: {
      subject: th.subject,
      preview: body.slice(0, 280),
      url: `${appUrl()}/portal/messages/${th.id}`,
    },
    replyTo,
  },
});
    revalidatePath(`/admin/messages/${th.id}`);
    return { ok: true };
  });
}

export async function staffStartThreadAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  let id = "";
  const res = await safe(async () => {
    const me = await assertStaff("messages.manage");
    const o = formObject(fd);
    const [c] = await db.select().from(users).where(and(eq(users.id, o.customerId ?? ""), eq(users.userType, "customer")));
    if (!c) userError("Select a customer.");
    let shipmentId: string | null = null;
    if (o.shipmentId) {
      const [s] = await db.select().from(shipments).where(and(eq(shipments.id, o.shipmentId), eq(shipments.customerId, c.id)));
      if (!s) userError("Shipment does not belong to this customer.");
      shipmentId = s.id;
    }
    const subject = z.string().trim().min(3).max(200).parse(o.subject);
    const body = z.string().trim().min(1).max(5000).parse(o.body);
    const [th] = await db.insert(messageThreads).values({ customerId: c.id, shipmentId, subject }).returning();
    await db.insert(messages).values({ threadId: th.id, senderId: me.id, fromStaff: true, body });
    const replyTo = await createEmailReplyAddress(
  "thread",
  th.id,
  c.email,
);

await notifyUser(c.id, {
  type: "message_received",
  title: `New message: ${subject}`,
  link: `/portal/messages/${th.id}`,
  email: {
    template: "support_message",
    data: {
      subject,
      preview: body.slice(0, 280),
      url: `${appUrl()}/portal/messages/${th.id}`,
    },
    replyTo,
  },
});
    id = th.id;
    return { ok: true };
  });
  if (res?.ok) redirect(`/admin/messages/${id}`);
  return res;
}

export async function updateTicketAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("support.manage");
    const o = formObject(fd);
    const [t] = await db.select().from(supportTickets).where(eq(supportTickets.id, o.id ?? ""));
    if (!t) userError("Ticket not found.");
    const status = z.enum(TICKET_STATUSES).parse(o.status);
    const priority = z.enum(["low", "normal", "high", "urgent"]).parse(o.priority);
    let assignedToId: string | null = o.assignedToId || null;
    if (assignedToId) {
      const [s] = await db.select().from(users).where(and(eq(users.id, assignedToId), eq(users.userType, "staff")));
      if (!s) assignedToId = null;
    }
    await db.update(supportTickets).set({ status, priority, assignedToId, closedAt: status === "closed" ? new Date() : null, updatedAt: new Date() }).where(eq(supportTickets.id, t.id));
    if (status !== t.status) await notifyUser(t.customerId, { type: "ticket_status", title: `Ticket ${t.reference} is now ${status.replace(/_/g, " ")}`, link: `/portal/support/${t.id}` });
    await audit({ actor: me, action: "ticket.updated", entity: "ticket", entityId: t.id, previousValue: { status: t.status, priority: t.priority, assignedToId: t.assignedToId }, newValue: { status, priority, assignedToId } });
    revalidatePath(`/admin/tickets/${t.id}`);
    return { ok: true, message: "Ticket updated." };
  });
}

export async function staffReplyTicketAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("support.manage");
    const o = formObject(fd);
    const [t] = await db.select().from(supportTickets).where(eq(supportTickets.id, o.ticketId ?? ""));
    if (!t) userError("Ticket not found.");
    const body = z.string().trim().min(1).max(5000).parse(o.body);
    const isInternal = checkbox(fd, "internal");
    await db.insert(ticketReplies).values({ ticketId: t.id, authorId: me.id, fromStaff: true, body, isInternal });
    if (!isInternal) {
      const [customer] = await db
  .select({ email: users.email })
  .from(users)
  .where(eq(users.id, t.customerId));

const replyTo = customer
  ? await createEmailReplyAddress("ticket", t.id, customer.email)
  : undefined;
      await db.update(supportTickets).set({ status: t.status === "open" ? "waiting_customer" : t.status, assignedToId: t.assignedToId ?? me.id, updatedAt: new Date() }).where(eq(supportTickets.id, t.id));
      await notifyUser(t.customerId, {
  type: "ticket_reply",
  title: `Reply on ticket ${t.reference}`,
  body: body.slice(0, 140),
  link: `/portal/support/${t.id}`,
  email: {
    template: "support_message",
    data: {
      subject: `${t.reference}: ${t.subject}`,
      preview: body.slice(0, 280),
      url: `${appUrl()}/portal/support/${t.id}`,
    },
    replyTo,
  },
});
    }
    revalidatePath(`/admin/tickets/${t.id}`);
    return { ok: true, message: isInternal ? "Internal note added." : "Reply sent." };
  });
}

export async function updateContactStatusAction(fd: FormData) {
  const me = await assertStaff("support.manage");
  const id = String(fd.get("id"));
  const status = z.enum(["new", "in_progress", "closed"]).parse(fd.get("status"));
  await db.update(contactSubmissions).set({ status }).where(eq(contactSubmissions.id, id));
  await audit({ actor: me, action: "contact.status_changed", entity: "contact", entityId: id, newValue: { status } });
  revalidatePath("/admin/contacts");
}

export async function staffReplyContactAction(
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("support.manage");
    const o = formObject(fd);

    const contactId = z.string().uuid().parse(o.contactId);
    const body = z.string().trim().min(1).max(5000).parse(o.body);

    const [contact] = await db
      .select()
      .from(contactSubmissions)
      .where(eq(contactSubmissions.id, contactId))
      .limit(1);

    if (!contact) userError("Contact submission not found.");

    // Save the reply first so the staff response is never lost.
    const [reply] = await db
      .insert(contactReplies)
      .values({
        contactSubmissionId: contact.id,
        staffId: me.id,
        body,
        deliveryStatus: "pending",
      })
      .returning();

    const replyTo = await createEmailReplyAddress(
  "contact",
  contact.id,
  contact.email,
);

const result = await sendEmail(
  contact.email,
  "contact_reply",
  {
    name: contact.name,
    reference: contact.reference,
    subject: contact.subject,
    body,
  },
  { replyTo },
);

    await db
      .update(contactReplies)
      .set({
        emailOutboxId: result.outboxId,
        deliveryStatus: result.ok ? "sent" : "failed",
        deliveryError: result.ok ? null : result.error ?? "Email delivery failed.",
      })
      .where(eq(contactReplies.id, reply.id));

    await audit({
      actor: me,
      action: "contact.replied",
      entity: "contact",
      entityId: contact.id,
      newValue: {
        replyId: reply.id,
        deliveryStatus: result.ok ? "sent" : "failed",
      },
    });

    revalidatePath("/admin/contacts");

    if (!result.ok) {
      return {
        ok: false,
        error: result.status === "logged"
          ? "Reply saved, but Resend is not configured. No email was sent."
          : "Reply saved, but email delivery failed. You can retry it from the inbox.",
      };
    }

    return {
      ok: true,
      message: `Reply emailed to ${contact.email}.`,
    };
  });
}

export async function retryContactReplyAction(
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("support.manage");
    const o = formObject(fd);
    const replyId = z.string().uuid().parse(o.replyId);

    const [reply] = await db
      .select()
      .from(contactReplies)
      .where(eq(contactReplies.id, replyId))
      .limit(1);

    if (!reply) userError("Reply not found.");
    if (reply.deliveryStatus !== "failed") {
      userError("Only failed replies can be retried.");
    }

    const [contact] = await db
      .select()
      .from(contactSubmissions)
      .where(eq(contactSubmissions.id, reply.contactSubmissionId))
      .limit(1);

    if (!contact) userError("Contact submission not found.");

    // Claim the failed reply so two staff actions cannot retry it simultaneously.
    const [claimed] = await db
      .update(contactReplies)
      .set({ deliveryStatus: "pending", deliveryError: null })
      .where(
        and(
          eq(contactReplies.id, replyId),
          eq(contactReplies.deliveryStatus, "failed"),
        ),
      )
      .returning();

    if (!claimed) {
      userError("This reply is already being processed or has already been sent.");
    }

    const replyTo = await createEmailReplyAddress(
  "contact",
  contact.id,
  contact.email,
);

const result = await sendEmail(
  contact.email,
  "contact_reply",
  {
    name: contact.name,
    reference: contact.reference,
    subject: contact.subject,
    body: reply.body,
  },
  { replyTo },
);

    await db
      .update(contactReplies)
      .set({
        emailOutboxId: result.outboxId,
        deliveryStatus: result.ok ? "sent" : "failed",
        deliveryError: result.ok ? null : result.error ?? "Email delivery failed.",
      })
      .where(eq(contactReplies.id, replyId));

    await audit({
      actor: me,
      action: "contact.reply_retried",
      entity: "contact",
      entityId: contact.id,
      newValue: {
        replyId,
        deliveryStatus: result.ok ? "sent" : "failed",
      },
    });

    revalidatePath("/admin/contacts");

    if (!result.ok) {
      return {
        ok: false,
        error: result.status === "logged"
          ? "Resend is not configured. The email was not sent."
          : "The retry failed. You can try again later.",
      };
    }

    return {
      ok: true,
      message: `Reply emailed to ${contact.email}.`,
    };
  });
}

export async function markStaffNotificationsReadAction() {
  const me = await getSessionUser();
  if (!me || me.userType !== "staff") return;
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, me.id), isNull(notifications.readAt)));
  revalidatePath("/admin", "layout");
}
