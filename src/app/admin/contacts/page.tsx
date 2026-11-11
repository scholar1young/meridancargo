import Link from "next/link";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  contactSubmissions,
  contactReplies,
  users,
} from "@/db/schema";
import { requireStaff, can } from "@/lib/auth/guards";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import {
  updateContactStatusAction,
  staffReplyContactAction,
  retryContactReplyAction,
} from "@/app/actions/admin/comms";
import { humanize } from "@/lib/constants";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Contact Inbox" };

export default async function AdminContacts({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const me = await requireStaff("support.manage");
  const { type = "" } = await searchParams;

  const list = await db
    .select()
    .from(contactSubmissions)
    .where(type ? eq(contactSubmissions.type, type) : undefined)
    .orderBy(desc(contactSubmissions.createdAt))
    .limit(200);

  const replies = list.length
    ? await db
      .select({
        reply: contactReplies,
        staffName: users.name,
      })
      .from(contactReplies)
      .leftJoin(users, eq(users.id, contactReplies.staffId))
      .where(
        inArray(
          contactReplies.contactSubmissionId,
          list.map((c) => c.id),
        ),
      )
      .orderBy(asc(contactReplies.createdAt))
    : [];

  const repliesByContact = new Map<
    string,
    (typeof replies)[number][]
  >();

  for (const item of replies) {
    const id = item.reply.contactSubmissionId;
    const existing = repliesByContact.get(id) ?? [];
    existing.push(item);
    repliesByContact.set(id, existing);
  }

  return (
    <>
      <PageHeader
        title="Contact Inbox"
        subtitle="Website contact, business, support and portal-access enquiries."
      />

      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {["", "contact", "support", "business", "account_request"].map((s) => (
          <Link
            key={s}
            href={`/admin/contacts${s ? `?type=${s}` : ""}`}
            className={`rounded-full px-3 py-1 ${type === s
              ? "bg-navy-900 text-white"
              : "bg-white ring-1 ring-slate-200"
              }`}
          >
            {s ? humanize(s) : "All"}
          </Link>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState title="Inbox empty" />
      ) : (
        <div className="space-y-4">
          {list.map((c) => {
            const contactRepliesList = repliesByContact.get(c.id) ?? [];

            return (
              <div key={c.id} className="card p-5">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase text-brand-dark">
                      {humanize(c.type)} · {c.reference}
                    </p>

                    <p className="font-semibold text-navy-900">
                      {c.subject}
                    </p>

                    <p className="text-xs text-slate-500">
                      {c.name}
                      {c.company ? ` · ${c.company}` : ""}
                      {" · "}
                      <a href={`mailto:${c.email}`} className="link">
                        {c.email}
                      </a>
                      {c.phone ? ` · ${c.phone}` : ""}
                      {" · "}
                      {fmtDateTime(c.createdAt)}
                    </p>
                  </div>

                  <StatusBadge status={c.status} />
                </div>

                <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">
                  {c.message}
                </p>

                {contactRepliesList.length > 0 && (
                  <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                    <h3 className="text-sm font-semibold text-navy-900">
                      Reply history
                    </h3>

                    {contactRepliesList.map(({ reply, staffName }) => (
                      <div
                        key={reply.id}
                        className="rounded-lg bg-slate-50 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs text-slate-500">
                            {reply.direction === "inbound"
                              ? `Customer (${reply.senderEmail ?? "unknown sender"})`
                              : staffName ?? "Staff"}
                            {" · "}
                            {fmtDateTime(reply.createdAt)}
                          </p>

                          {reply.direction === "outbound" && (
                            <StatusBadge status={reply.deliveryStatus} />
                          )}

                          <StatusBadge status={reply.deliveryStatus} />
                        </div>

                        <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                          {reply.body}
                        </p>

                        {reply.direction === "outbound" &&
                          reply.deliveryStatus === "failed" && (
                            <div className="mt-3 border-t border-slate-200 pt-3">
                              <p className="text-xs text-red-600">
                                {reply.deliveryError ??
                                  "Email delivery failed."}
                              </p>

                              <ActionForm
                                action={retryContactReplyAction}
                                className="mt-2"
                              >
                                <input
                                  type="hidden"
                                  name="replyId"
                                  value={reply.id}
                                />
                                <SubmitButton className="btn-outline btn-sm">
                                  Retry email
                                </SubmitButton>
                              </ActionForm>
                            </div>
                          )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                  <h3 className="text-sm font-semibold text-navy-900">
                    Send a reply
                  </h3>

                  <ActionForm
                    action={staffReplyContactAction}
                    className="space-y-3"
                  >
                    <input
                      type="hidden"
                      name="contactId"
                      value={c.id}
                    />

                    <textarea
                      name="body"
                      rows={4}
                      maxLength={5000}
                      required
                      placeholder={`Write a response to ${c.name}...`}
                      className="input w-full"
                    />

                    <SubmitButton className="btn-navy btn-sm">
                      Send reply by email
                    </SubmitButton>
                  </ActionForm>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <form
                    action={updateContactStatusAction}
                    className="flex flex-wrap gap-2"
                  >
                    <input type="hidden" name="id" value={c.id} />

                    {["new", "in_progress", "closed"]
                      .filter((s) => s !== c.status)
                      .map((s) => (
                        <button
                          key={s}
                          name="status"
                          value={s}
                          className="btn-outline btn-sm"
                        >
                          Mark {humanize(s)}
                        </button>
                      ))}
                  </form>

                  {c.type === "account_request" &&
                    can(me, "customers.manage") && (
                      <Link
                        href="/admin/customers?new=1"
                        className="btn-navy btn-sm"
                      >
                        Verify & create customer account →
                      </Link>
                    )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}