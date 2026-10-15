import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { services } from "@/db/schema";
import { PageHero } from "@/components/public/PageHero";

export const metadata = { title: "Services" };

export default async function ServicesPage() {
  const list = await db.select().from(services).where(eq(services.active, true)).orderBy(asc(services.sortOrder));
  return (
    <>
      <PageHero eyebrow="Services" title="Logistics solutions for every shipment" text="From a single document to full container loads, Meridancargo has the service, network and expertise to deliver." image="/images/air.jpg" />
      <section className="bg-slate-50 py-16">
        <div className="container-x grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s) => (
            <Link key={s.id} href={`/services/${s.slug}`} className="group card flex flex-col overflow-hidden transition hover:shadow-lg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.image ?? "/images/hero.jpg"} alt="" className="h-44 w-full object-cover" />
              <div className="flex flex-1 flex-col p-6">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{s.icon}</span>
                  <h2 className="text-lg font-bold text-navy-900">{s.name}</h2>
                </div>
                <p className="mt-2 flex-1 text-sm text-slate-600">{s.shortDescription}</p>
                <span className="mt-4 text-sm font-semibold text-brand-dark group-hover:underline">Explore {s.name} →</span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
