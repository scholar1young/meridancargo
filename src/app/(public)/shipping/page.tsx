import Link from "next/link";
import { PageHero } from "@/components/public/PageHero";
import { BookingForm } from "@/components/public/BookingForm";

export const metadata = { title: "Shipping" };

export default function ShippingPage() {
  return (
    <>
      <PageHero eyebrow="Shipping with Meridian" title="Ship anywhere — we handle the details" text="Understand the shipping process, prepare your cargo and submit a shipment request. No account needed." image="/images/road.jpg" />
      <section className="py-14">
        <div className="container-x">
          <h2 className="text-2xl font-bold text-navy-900">From quote to delivery</h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {["Quote request", "Quote review", "Quote sent", "Acceptance & booking", "Pickup & processing", "Transit & delivery"].map((s, i) => (
              <div key={s} className="rounded-lg border border-slate-200 p-4">
                <span className="text-xs font-bold text-brand-dark">STEP {i + 1}</span>
                <p className="mt-1 text-sm font-semibold text-navy-900">{s}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              ["📦 Packing guidelines", ["Use sturdy double-walled boxes", "Fill voids to prevent movement", "Seal with pressure-sensitive tape", "Remove old labels", "Mark fragile & orientation"]],
              ["📄 Required documents", ["Commercial invoice (3 copies)", "Packing list", "Export licence (if applicable)", "Certificate of origin (if requested)", "MSDS for dangerous goods"]],
              ["🚫 Restricted items", ["Lithium batteries (restricted)", "Flammable liquids", "Perishables without cold chain", "Currency & precious metals", "Items prohibited at destination"]],
            ].map(([t, items]) => (
              <div key={t as string} className="card p-6">
                <h3 className="font-bold text-navy-900">{t as string}</h3>
                <ul className="mt-3 space-y-1.5 text-sm text-slate-600">{(items as string[]).map((i) => <li key={i}>• {i}</li>)}</ul>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section id="book" className="scroll-mt-24 bg-slate-50 py-14">
        <div className="container-x grid gap-8 lg:grid-cols-3">
          <div>
            <p className="eyebrow">Shipment request</p>
            <h2 className="mt-2 text-2xl font-bold text-navy-900">Request a shipment booking</h2>
            <p className="mt-3 text-sm text-slate-600">Already know what you&apos;re shipping? Submit a booking request and our operations team will confirm pricing, pickup and your tracking number.</p>
            <p className="mt-3 text-sm text-slate-600">Need pricing first? <Link href="/quote" className="link">Get a quote</Link>.</p>
          </div>
          <div className="card p-5 sm:p-7 lg:col-span-2">
            <BookingForm />
          </div>
        </div>
      </section>
    </>
  );
}
