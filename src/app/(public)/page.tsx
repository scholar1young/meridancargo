import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { services, testimonials, faqs } from "@/db/schema";
import { getContent } from "@/lib/content";
import { TrackForm } from "@/components/public/TrackForm";

async function loadOptional<T>(
  label: string,
  load: () => Promise<T>,
  fallback: T,
): Promise<T> {
  try {
    return await load();
  } catch (error) {
    console.error(
      `[homepage] Failed to load optional ${label}; using fallback.`,
    );
    console.error(error);
    return fallback;
  }
}
export default async function HomePage() {

const [home, svc, tms, fq] = await Promise.all([
  getContent("home"),
  db
    .select()
    .from(services)
    .where(eq(services.active, true))
    .orderBy(asc(services.sortOrder)),
  loadOptional(
    "testimonials",
    () =>
      db
        .select()
        .from(testimonials)
        .where(eq(testimonials.active, true))
        .orderBy(asc(testimonials.sortOrder))
        .limit(3),
    [],
  ),
  loadOptional(
    "FAQs",
    () =>
      db
        .select()
        .from(faqs)
        .where(eq(faqs.active, true))
        .orderBy(asc(faqs.sortOrder))
        .limit(5),
    [],
  ),
]);
  const featured = svc.filter((s) => s.featured).slice(0, 8);

  return (
    <>
      {/* HERO */}
      <section className="relative isolate overflow-hidden bg-navy-950">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/hero.jpg" alt="Container port with cargo ship and cranes" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-50" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-navy-950 via-navy-950/80 to-navy-950/20" />
        <div className="container-x grid items-center gap-10 py-16 md:py-24 lg:grid-cols-2">
          <div>
            <p className="eyebrow text-brand">International Freight & Logistics</p>
            <h1 className="mt-3 text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">{home.heroTitle}</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-200">{home.heroSubtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/quote" className="btn-primary px-6 py-3 text-base">Get a Quote</Link>
              <Link href="/track" className="btn-ghost-light px-6 py-3 text-base">Track Shipment</Link>
              <Link href="/contact" className="btn-ghost-light px-6 py-3 text-base">Contact Us</Link>
            </div>
          </div>
          <div className="rounded-xl bg-white p-6 shadow-2xl sm:p-8">
            <h2 className="text-xl font-bold text-navy-900">Track your shipment</h2>
            <p className="mb-4 mt-1 text-sm text-slate-500">Real-time status, no account required.</p>
            <TrackForm variant="hero" />
            <div className="mt-6 grid grid-cols-3 gap-2 border-t border-slate-100 pt-5 text-center text-xs font-semibold text-slate-600">
              <Link href="/quote" className="rounded-md p-2 hover:bg-slate-50"><span className="block text-2xl">💲</span>Get a Quote</Link>
              <Link href="/shipping#book" className="rounded-md p-2 hover:bg-slate-50"><span className="block text-2xl">📦</span>Ship Now</Link>
              <Link href="/locations" className="rounded-md p-2 hover:bg-slate-50"><span className="block text-2xl">📍</span>Find a Location</Link>
            </div>
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="border-b border-slate-200 bg-white">
        <div className="container-x grid grid-cols-2 divide-slate-200 py-8 md:grid-cols-4 md:divide-x">
          {home.stats.map((s) => (
            <div key={s.label} className="px-4 py-3 text-center">
              <p className="text-3xl font-extrabold text-navy-900">{s.value}</p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SERVICES */}
      <section className="bg-slate-50 py-16 md:py-20">
        <div className="container-x">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="eyebrow">Our Services</p>
              <h2 className="mt-2 text-3xl font-bold text-navy-900">Every mode. Every market.</h2>
            </div>
            <Link href="/services" className="link">View all services →</Link>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((s) => (
              <Link key={s.id} href={`/services/${s.slug}`} className="group card overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className="relative h-36 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.image ?? "/images/hero.jpg"} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  <span className="absolute left-3 top-3 flex h-10 w-10 items-center justify-center rounded-md bg-white text-xl shadow">{s.icon}</span>
                </div>
                <div className="p-5">
                  <h3 className="font-bold text-navy-900">{s.name}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{s.shortDescription}</p>
                  <span className="mt-3 inline-block text-sm font-semibold text-brand-dark">Learn more →</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* WHY */}
      <section className="py-16 md:py-20">
        <div className="container-x grid items-center gap-12 lg:grid-cols-2">
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/warehouse.jpg" alt="Meridancargo warehouse operations" className="aspect-[4/3] w-full rounded-xl object-cover shadow-lg" />
            <div className="absolute -bottom-6 right-6 hidden rounded-lg bg-navy-900 p-5 text-white shadow-xl sm:block">
              <p className="text-3xl font-extrabold text-brand">25+</p>
              <p className="text-xs uppercase tracking-wide">Years of expertise</p>
            </div>
          </div>
          <div>
            <p className="eyebrow">Why Meridancargo</p>
            <h2 className="mt-2 text-3xl font-bold text-navy-900">A logistics partner you can rely on</h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              {[
                ["🌍", "Global network", "Owned hubs and vetted partners across 180+ countries."],
                ["🛃", "Customs expertise", "Licensed brokers who clear cargo fast and compliantly."],
                ["📡", "End-to-end visibility", "Milestone tracking from pickup to proof of delivery."],
                ["🤝", "Dedicated support", "Real people, local teams and a 24/7 emergency line."],
                ["🔒", "Secure handling", "Bonded facilities, CCTV and high-value cargo protocols."],
                ["💼", "Business accounts", "Verified customers get portal access, invoicing and reporting."],
              ].map(([i, t, d]) => (
                <div key={t} className="flex gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-amber-50 text-xl">{i}</span>
                  <div>
                    <h3 className="font-semibold text-navy-900">{t}</h3>
                    <p className="mt-0.5 text-sm text-slate-600">{d}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* PROCESS */}
      <section className="bg-navy-900 py-16 text-white md:py-20">
        <div className="container-x">
          <p className="eyebrow text-brand">How it works</p>
          <h2 className="mt-2 text-3xl font-bold">Shipping with Meridian in five steps</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-5">
            {[
              ["Request a quote", "Tell us what, where and when — online in minutes."],
              ["Confirm & book", "Accept your quote and we confirm your booking."],
              ["Pickup", "We collect from your door or you drop off at a hub."],
              ["Transit & customs", "We move your cargo and handle clearance."],
              ["Delivery", "Delivered with proof of delivery and full tracking."],
            ].map(([t, d], i) => (
              <li key={t} className="relative rounded-lg border border-white/10 bg-white/5 p-5">
                <span className="text-4xl font-extrabold text-brand/80">0{i + 1}</span>
                <h3 className="mt-2 font-semibold">{t}</h3>
                <p className="mt-1 text-sm text-slate-300">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* NETWORK + INDUSTRIES */}
      <section className="py-16 md:py-20">
        <div className="container-x grid gap-12 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Global network</p>
            <h2 className="mt-2 text-3xl font-bold text-navy-900">Major trade lanes, covered</h2>
            <p className="mt-3 text-slate-600">Regional headquarters and gateway hubs on every continent keep your cargo moving.</p>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {["Rotterdam", "Frankfurt", "London", "Dubai", "Singapore", "Shanghai", "Mumbai", "New York", "Los Angeles", "São Paulo", "Lagos", "Johannesburg"].map((c) => (
                <div key={c} className="rounded-md border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700">📍 {c}</div>
              ))}
            </div>
            <Link href="/locations" className="btn-navy mt-6">Browse all locations</Link>
          </div>
          <div>
            <p className="eyebrow">Industries served</p>
            <h2 className="mt-2 text-3xl font-bold text-navy-900">Specialists for your sector</h2>
            <div className="mt-6 grid grid-cols-2 gap-3">
              {[["🏭", "Manufacturing"], ["🛍️", "Retail & E-commerce"], ["💊", "Healthcare & Pharma"], ["🚗", "Automotive"], ["💻", "Technology"], ["🌾", "Agriculture & Food"], ["⚙️", "Energy & Industrial"], ["👗", "Fashion & Apparel"]].map(([i, t]) => (
                <div key={t} className="flex items-center gap-3 rounded-lg bg-slate-50 p-4">
                  <span className="text-2xl">{i}</span>
                  <span className="font-semibold text-navy-900">{t}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      {tms.length > 0 && (
        <section className="bg-slate-50 py-16 md:py-20">
          <div className="container-x">
            <p className="eyebrow text-center">Testimonials</p>
            <h2 className="mt-2 text-center text-3xl font-bold text-navy-900">Trusted by shippers worldwide</h2>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {tms.map((t) => (
                <figure key={t.id} className="card p-6">
                  <div className="text-brand">{"★".repeat(t.rating)}</div>
                  <blockquote className="mt-3 text-slate-700">“{t.quote}”</blockquote>
                  <figcaption className="mt-4 text-sm">
                    <span className="font-semibold text-navy-900">{t.name}</span>
                    <span className="block text-slate-500">{[t.role, t.company].filter(Boolean).join(", ")}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* FAQ */}
      <section className="py-16 md:py-20">
        <div className="container-x grid gap-10 lg:grid-cols-3">
          <div>
            <p className="eyebrow">FAQ</p>
            <h2 className="mt-2 text-3xl font-bold text-navy-900">Frequently asked questions</h2>
            <Link href="/faq" className="link mt-4 inline-block">See all FAQs →</Link>
          </div>
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 lg:col-span-2">
            {fq.map((f) => (
              <details key={f.id} className="group p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-navy-900">
                  {f.question}
                  <span className="ml-4 text-brand-dark transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative isolate overflow-hidden bg-navy-900 py-16">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/air.jpg" alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-20" />
        <div className="container-x flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            <h2 className="text-3xl font-bold text-white">Ready to ship?</h2>
            <p className="mt-2 max-w-xl text-slate-300">Get a tailored quote in minutes, or speak to a logistics specialist about your requirements.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/quote" className="btn-primary px-6 py-3">Get a Quote</Link>
            <Link href="/contact" className="btn-ghost-light px-6 py-3">Contact Us</Link>
          </div>
        </div>
      </section>
    </>
  );
}
