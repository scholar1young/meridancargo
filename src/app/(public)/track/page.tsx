import type { Metadata } from "next";
import Link from "next/link";
import { publicTrack } from "@/lib/tracking";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request";
import { TrackForm } from "@/components/public/TrackForm";
import { TrackingSummary, TrackingHistory } from "@/components/TrackingTimeline";

export const metadata: Metadata = { title: "Track Shipment" };

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ number?: string }> }) {
  const { number } = await searchParams;
  let result: Awaited<ReturnType<typeof publicTrack>> = null;
  let limited = false;
  if (number) {
    limited = !rateLimit(`track:${await getClientIp()}`, 60, 10 * 60_000).ok;
    if (!limited) result = await publicTrack(number);
  }
  return (
    <>
      <section className="bg-navy-900 py-12">
        <div className="container-x max-w-3xl">
          <p className="eyebrow text-brand">Track your shipment</p>
          <h1 className="mt-2 text-3xl font-bold text-white sm:text-4xl">Where is my shipment?</h1>
          <div className="mt-6 rounded-xl bg-white p-5 shadow-xl sm:p-6">
            <TrackForm defaultValue={number ?? ""} />
          </div>
        </div>
      </section>
      <section className="bg-slate-50 py-10">
        <div className="container-x max-w-5xl">
          {!number && (
            <div className="grid gap-4 md:grid-cols-3">
              {[
                ["Find your number", "Your MER tracking number is on your booking confirmation email, shipping label or invoice."],
                ["Real-time milestones", "See pickup, customs, transit and delivery events as they happen."],
                ["Need help?", "Contact our support team 24/7 if your shipment shows an exception."],
              ].map(([t, d]) => (
                <div key={t} className="card p-5">
                  <h3 className="font-semibold text-navy-900">{t}</h3>
                  <p className="mt-1 text-sm text-slate-600">{d}</p>
                </div>
              ))}
            </div>
          )}
          {limited && <div className="card border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">Too many tracking lookups. Please wait a few minutes.</div>}
          {number && !limited && !result && (
            <div className="card p-8 text-center">
              <p className="text-lg font-semibold text-navy-900">No shipment found for “{number}”</p>
              <p className="mt-2 text-sm text-slate-600">Please check the number and try again. Tracking numbers look like <span className="font-mono">MER-2026-AB12CD3E</span>. New shipments may take a few hours to appear.</p>
              <Link href="/contact" className="btn-outline mt-5">Contact support</Link>
            </div>
          )}
          {result && (
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="lg:col-span-3">
                <TrackingSummary
                  trackingNumber={result.trackingNumber}
                  status={result.status}
                  origin={`${result.originCity}, ${result.originCountry}`}
                  destination={`${result.destinationCity}, ${result.destinationCountry}`}
                  service={result.serviceLabel}
                  type={result.typeLabel}
                  estimatedDelivery={result.estimatedDelivery}
                  actualDelivery={result.actualDelivery}
                  currentLocation={result.currentLocation}
                  updatedAt={result.updatedAt}
                />
              </div>
              <div className="card p-6 lg:col-span-2">
                <h2 className="mb-5 text-sm font-bold uppercase tracking-wide text-slate-700">Shipment history</h2>
                <TrackingHistory events={result.events} />
              </div>
              <aside className="space-y-4">
                <div className="card p-5">
                  <h3 className="font-semibold text-navy-900">Questions about this shipment?</h3>
                  <p className="mt-1 text-sm text-slate-600">Our support team can help with delivery changes, customs queries and exceptions.</p>
                  <Link href="/contact?type=support" className="btn-navy mt-4 w-full">Contact support</Link>
                </div>
                <div className="card p-5">
                  <h3 className="font-semibold text-navy-900">Account customer?</h3>
                  <p className="mt-1 text-sm text-slate-600">Sign in to view documents, invoices and message our team.</p>
                  <Link href="/login" className="btn-outline mt-4 w-full">Customer Login</Link>
                </div>
              </aside>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
