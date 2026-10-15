import { timingSafeEqual } from "node:crypto";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { quotes } from "@/db/schema";
import { StatusBadge } from "@/components/ui";
import { ActionForm } from "@/components/ui/ActionForm";
import { respondToQuoteAction } from "@/app/actions/public";
import { money, fmtDate } from "@/lib/format";
import { serviceLevelLabel, shipmentTypeLabel } from "@/lib/constants";

export const metadata = { title: "Quote Status", robots: { index: false } };

export default async function QuoteStatusPage({ searchParams }: { searchParams: Promise<{ ref?: string; t?: string }> }) {
  const { ref = "", t = "" } = await searchParams;
  const [q] = ref ? await db.select().from(quotes).where(eq(quotes.reference, ref)).limit(1) : [];
  const ok = q && Buffer.byteLength(t) === Buffer.byteLength(q.accessToken) && timingSafeEqual(Buffer.from(t), Buffer.from(q.accessToken));
  return (
    <section className="bg-slate-50 py-12">
      <div className="container-x max-w-3xl">
        {!ok ? (
          <div className="card p-8 text-center">
            <h1 className="text-xl font-bold text-navy-900">Quote not found</h1>
            <p className="mt-2 text-sm text-slate-600">Please use the secure link from your confirmation email.</p>
            <Link href="/quote" className="btn-primary mt-5">Request a new quote</Link>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="label">Quote reference</p>
                  <h1 className="font-mono text-2xl font-bold text-navy-900">{q.reference}</h1>
                </div>
                <StatusBadge status={q.status} />
              </div>
              <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
                {[
                  ["Route", `${q.originCity}, ${q.originCountry} → ${q.destinationCity}, ${q.destinationCountry}`],
                  ["Service", serviceLevelLabel(q.serviceLevel)],
                  ["Shipment type", shipmentTypeLabel(q.shipmentType)],
                  ["Chargeable weight", `${q.chargeableWeight} kg`],
                  ["Submitted", fmtDate(q.createdAt)],
                  ["Indicative estimate", q.estimatedPrice ? money(q.estimatedPrice, q.currency) : "—"],
                ].map(([k, v]) => (
                  <div key={k}><dt className="label">{k}</dt><dd className="font-medium">{v}</dd></div>
                ))}
              </dl>
            </div>
            {["submitted", "under_review"].includes(q.status) && <div className="card border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">Our team is reviewing your request. You&apos;ll receive an email as soon as your final price is ready.</div>}
            {q.status === "quoted" && q.quotedPrice != null && (
              <div className="card p-6">
                <p className="label">Final quoted price</p>
                <p className="text-3xl font-extrabold text-navy-900">{money(q.quotedPrice, q.currency)}</p>
                <p className="text-sm text-slate-500">Valid until {fmtDate(q.validUntil)}</p>
                {q.quoteNotes && <p className="mt-3 rounded bg-slate-50 p-3 text-sm text-slate-700">{q.quoteNotes}</p>}
                <ActionForm action={respondToQuoteAction} className="mt-6 space-y-3">
                  <input type="hidden" name="ref" value={q.reference} />
                  <input type="hidden" name="t" value={t} />
                  <p className="text-sm font-semibold text-navy-900">Booking details (optional)</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input name="senderName" className="input" placeholder="Sender / shipper name" />
                    <input name="recipientName" className="input" placeholder="Recipient name" />
                    <input name="recipientPhone" className="input" placeholder="Recipient phone" />
                    <input name="pickupDate" type="date" className="input" />
                  </div>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <button name="decision" value="accept" className="btn-primary">Accept quote & request booking</button>
                    <button name="decision" value="decline" className="btn-outline">Decline quote</button>
                  </div>
                </ActionForm>
              </div>
            )}
            {q.status === "accepted" && <div className="card border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">You accepted this quote. Our operations team is confirming your booking and will email your tracking number.</div>}
            {q.status === "converted" && <div className="card border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">Your shipment has been booked. Check your email for the tracking number.</div>}
          </div>
        )}
      </div>
    </section>
  );
}
