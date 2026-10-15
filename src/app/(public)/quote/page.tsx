import type { Metadata } from "next";
import { QuoteForm } from "@/components/public/QuoteForm";
import { SERVICE_LEVEL_KEYS } from "@/lib/constants";

export const metadata: Metadata = { title: "Get a Quote" };

export default async function QuotePage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const { service } = await searchParams;
  return (
    <>
      <section className="bg-navy-900 py-12">
        <div className="container-x">
          <p className="eyebrow text-brand">Get a quote</p>
          <h1 className="mt-2 text-3xl font-bold text-white sm:text-4xl">Request a shipping quote</h1>
          <p className="mt-2 max-w-2xl text-slate-300">No account required. Tell us about your shipment and a Meridian specialist will send you a final price — usually within one business day.</p>
        </div>
      </section>
      <section className="bg-slate-50 py-10">
        <div className="container-x grid gap-8 lg:grid-cols-4">
          <div className="lg:col-span-3">
            <QuoteForm defaultService={service && SERVICE_LEVEL_KEYS.includes(service) ? service : undefined} />
          </div>
          <aside className="space-y-4 text-sm">
            <div className="card p-5">
              <h3 className="font-semibold text-navy-900">How pricing works</h3>
              <p className="mt-1 text-slate-600">We charge on chargeable weight — the greater of actual and volumetric weight (L×W×H ÷ divisor).</p>
            </div>
            <div className="card p-5">
              <h3 className="font-semibold text-navy-900">What happens next?</h3>
              <ol className="mt-2 list-decimal space-y-1 pl-4 text-slate-600">
                <li>You receive a reference number by email</li>
                <li>Our team reviews and prices your shipment</li>
                <li>Accept the quote online</li>
                <li>We confirm booking & tracking number</li>
              </ol>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
