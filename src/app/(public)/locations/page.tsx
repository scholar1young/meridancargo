import { and, asc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { locations } from "@/db/schema";
import { PageHero } from "@/components/public/PageHero";
import { LOCATION_TYPES } from "@/lib/constants";

export const metadata = { title: "Locations" };

export default async function LocationsPage({ searchParams }: { searchParams: Promise<{ q?: string; region?: string; type?: string }> }) {
  const { q = "", region = "", type = "" } = await searchParams;
  const conds = [eq(locations.active, true)];
  if (q) conds.push(or(ilike(locations.city, `%${q}%`), ilike(locations.country, `%${q}%`), ilike(locations.name, `%${q}%`))!);
  if (region) conds.push(eq(locations.region, region));
  if (type) conds.push(eq(locations.type, type));
  const list = await db.select().from(locations).where(and(...conds)).orderBy(asc(locations.region), asc(locations.country), asc(locations.city));
  const regions = ["Europe", "Middle East", "Asia Pacific", "Americas", "Africa"];
  const grouped = regions.map((r) => [r, list.filter((l) => l.region === r)] as const).filter(([, l]) => l.length);
  return (
    <>
      <PageHero eyebrow="Locations" title="Our global network" text="Offices, gateway hubs, warehouses and service points on six continents." image="/images/hero.jpg" />
      <section className="bg-slate-50 py-10">
        <div className="container-x">
          <form className="card mb-8 grid gap-3 p-4 sm:grid-cols-4">
            <input name="q" defaultValue={q} placeholder="Search city or country" className="input sm:col-span-2" />
            <select name="region" defaultValue={region} className="input"><option value="">All regions</option>{regions.map((r) => <option key={r}>{r}</option>)}</select>
            <div className="flex gap-2">
              <select name="type" defaultValue={type} className="input"><option value="">All types</option>{LOCATION_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select>
              <button className="btn-navy">Search</button>
            </div>
          </form>
          {grouped.length === 0 && <p className="text-center text-slate-500">No locations match your search.</p>}
          {grouped.map(([r, locs]) => (
            <div key={r} className="mb-10">
              <h2 className="mb-4 text-xl font-bold text-navy-900">{r}</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {locs.map((l) => (
                  <div key={l.id} className="card p-5">
                    <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-bold uppercase text-brand-dark">{LOCATION_TYPES.find((t) => t.key === l.type)?.label}</span>
                    <h3 className="mt-2 font-bold text-navy-900">{l.name}</h3>
                    <p className="text-sm font-medium text-slate-700">{l.city}, {l.country}</p>
                    <div className="mt-2 space-y-0.5 text-sm text-slate-600">
                      {l.address && <p>📍 {l.address}</p>}
                      {l.phone && <p>📞 {l.phone}</p>}
                      {l.email && <p>✉️ {l.email}</p>}
                      {l.hours && <p>🕒 {l.hours}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
