import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { quotes } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui";
import { ActionForm } from "@/components/ui/ActionForm";
import { portalRespondQuote } from "@/app/actions/portal";
import { money, fmtDate } from "@/lib/format";
import { serviceLevelLabel } from "@/lib/constants";

export const metadata = { title: "My Quotes" };

export default async function PortalQuotes() {
  const me = await requireCustomer();
  const list = await db.select().from(quotes).where(eq(quotes.customerId, me.id)).orderBy(desc(quotes.createdAt));
  return (
    <>
      <PageHeader title="My Quotes" subtitle="Quote requests submitted from your account." actions={<Link href="/portal/quotes/new" className="btn-primary">+ Request a quote</Link>} />
      {list.length === 0 ? <EmptyState title="No quotes yet" action={<Link href="/portal/quotes/new" className="btn-primary">Request a quote</Link>} /> : (
        <div className="space-y-4">
          {list.map((q) => (
            <div key={q.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-bold text-navy-900">{q.reference}</p>
                  <p className="mt-1 font-semibold">{q.originCity}, {q.originCountry} → {q.destinationCity}, {q.destinationCountry}</p>
                  <p className="text-sm text-slate-500">{serviceLevelLabel(q.serviceLevel)} · {q.chargeableWeight} kg chargeable · submitted {fmtDate(q.createdAt)}</p>
                </div>
                <div className="text-right">
                  <StatusBadge status={q.status} />
                  <p className="mt-2 text-xl font-bold text-navy-900">{q.quotedPrice != null ? money(q.quotedPrice, q.currency) : q.estimatedPrice != null ? <span className="text-sm font-normal text-slate-500">Est. {money(q.estimatedPrice, q.currency)}</span> : "—"}</p>
                  {q.validUntil && q.status === "quoted" && <p className="text-xs text-slate-500">Valid until {fmtDate(q.validUntil)}</p>}
                </div>
              </div>
              {q.quoteNotes && <p className="mt-3 rounded bg-slate-50 p-3 text-sm">{q.quoteNotes}</p>}
              {q.status === "quoted" && (
                <ActionForm action={portalRespondQuote} className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  <input type="hidden" name="quoteId" value={q.id} />
                  <button name="decision" value="accept" className="btn-primary btn-sm">Accept & request booking</button>
                  <button name="decision" value="decline" className="btn-outline btn-sm">Decline</button>
                </ActionForm>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
