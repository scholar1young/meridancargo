import { fmtDateTime } from "@/lib/format";

export type ConvMessage = { id: string; fromStaff: boolean; body: string; createdAt: Date; senderName: string | null; attachmentId?: string | null; isInternal?: boolean; readAt?: Date | null };

/** Chat-style conversation. `perspective` decides which side is "mine". */
export function Conversation({ items, perspective }: { items: ConvMessage[]; perspective: "customer" | "staff" }) {
  if (!items.length) return <p className="text-sm text-slate-500">No messages yet.</p>;
  return (
    <div className="space-y-4">
      {items.map((m) => {
        const mine = perspective === "staff" ? m.fromStaff : !m.fromStaff;
        return (
          <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-lg px-4 py-3 text-sm shadow-sm sm:max-w-[70%] ${m.isInternal ? "border border-dashed border-amber-400 bg-amber-50" : mine ? "bg-navy-900 text-white" : "border border-slate-200 bg-white"}`}>
              <p className={`mb-1 text-xs font-semibold ${mine && !m.isInternal ? "text-slate-300" : "text-slate-500"}`}>
                {m.isInternal && "🔒 INTERNAL NOTE · "}
                {m.fromStaff ? (perspective === "customer" ? "Meridancargo" : m.senderName ?? "Staff") : m.senderName ?? "Customer"} · {fmtDateTime(m.createdAt)}
              </p>
              <p className="whitespace-pre-wrap">{m.body}</p>
              {m.attachmentId && (
                <a href={`/api/documents/${m.attachmentId}`} className={`mt-2 inline-block text-xs underline ${mine && !m.isInternal ? "text-brand" : "text-navy-600"}`}>📎 Download attachment</a>
              )}
              {perspective === "staff" && m.fromStaff && !m.isInternal && m.readAt !== undefined && <p className="mt-1 text-right text-[10px] opacity-70">{m.readAt ? "Read" : "Unread"}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
