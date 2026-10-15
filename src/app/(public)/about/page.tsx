import Link from "next/link";
import { getContent } from "@/lib/content";
import { PageHero } from "@/components/public/PageHero";

export const metadata = { title: "About Us" };

export default async function AboutPage() {
  const [company, home] = await Promise.all([getContent("company"), getContent("home")]);
  return (
    <>
      <PageHero eyebrow="About Meridancargo" title="Connecting the world's trade since 1998" text={company.mission} image="/images/ocean.jpg" />
      <section className="py-16">
        <div className="container-x grid gap-12 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Our story</p>
            <h2 className="mt-2 text-3xl font-bold text-navy-900">Global scale, local expertise</h2>
            <p className="mt-4 leading-relaxed text-slate-600">{company.about}</p>
            <p className="mt-4 leading-relaxed text-slate-600">Today, over 4,000 Meridian professionals operate offices, gateway hubs and warehouses on six continents — supported by long-standing partnerships with leading airlines, ocean carriers and road hauliers.</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/warehouse.jpg" alt="Meridian warehouse" className="aspect-[4/3] w-full rounded-xl object-cover shadow-lg" />
        </div>
      </section>
      <section className="bg-slate-50 py-16">
        <div className="container-x">
          <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
            {home.stats.map((s) => (
              <div key={s.label} className="card p-6 text-center">
                <p className="text-3xl font-extrabold text-navy-900">{s.value}</p>
                <p className="mt-1 text-xs font-semibold uppercase text-slate-500">{s.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              ["Integrity", "Transparent pricing, honest timelines and clear communication — always."],
              ["Reliability", "Our operations are measured on on-time performance and cargo safety."],
              ["Partnership", "We grow with our customers, investing in the lanes and services they need."],
            ].map(([t, d]) => (
              <div key={t} className="card p-6">
                <h3 className="text-lg font-bold text-navy-900">{t}</h3>
                <p className="mt-2 text-sm text-slate-600">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="py-16">
        <div className="container-x">
          <p className="eyebrow">Certifications & compliance</p>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-5">
            {["ISO 9001:2015", "ISO 14001", "IATA Accredited", "AEO Certified", "TAPA FSR"].map((c) => (
              <div key={c} className="rounded-lg border border-slate-200 p-4 text-center text-sm font-semibold text-navy-900">🏅 {c}</div>
            ))}
          </div>
          <div className="mt-12 flex flex-wrap gap-3">
            <Link href="/quote" className="btn-primary">Get a Quote</Link>
            <Link href="/contact" className="btn-outline">Talk to our team</Link>
          </div>
        </div>
      </section>
    </>
  );
}
