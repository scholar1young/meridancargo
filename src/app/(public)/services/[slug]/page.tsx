import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { services } from "@/db/schema";
import { PageHero } from "@/components/public/PageHero";

const QUOTE_SERVICE: Record<string, string> = { "air-freight": "air", "ocean-freight": "ocean", "road-freight": "road", "express-courier": "express" };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [s] = await db.select({ name: services.name, d: services.shortDescription }).from(services).where(eq(services.slug, slug));
  return { title: s?.name ?? "Service", description: s?.d };
}

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [s] = await db.select().from(services).where(and(eq(services.slug, slug), eq(services.active, true)));
  if (!s) notFound();
  const others = await db.select().from(services).where(and(eq(services.active, true), ne(services.id, s.id))).orderBy(asc(services.sortOrder)).limit(4);
  const quoteHref = `/quote${QUOTE_SERVICE[s.slug] ? `?service=${QUOTE_SERVICE[s.slug]}` : ""}`;
  return (
    <>
      <PageHero eyebrow="Services" title={s.name} text={s.shortDescription} image={s.image ?? undefined}>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={quoteHref} className="btn-primary">Request a quote</Link>
          <Link href="/contact" className="btn-ghost-light">Speak to a specialist</Link>
        </div>
      </PageHero>
      <section className="py-14">
        <div className="container-x grid gap-10 lg:grid-cols-3">
          <div className="space-y-10 lg:col-span-2">
            <div>
              <h2 className="text-2xl font-bold text-navy-900">Overview</h2>
              <p className="mt-3 leading-relaxed text-slate-600">{s.description}</p>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-navy-900">Benefits</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {s.benefits.map((b) => (
                  <li key={b} className="flex gap-2 rounded-lg bg-slate-50 p-4 text-sm"><span className="text-emerald-600">✔</span>{b}</li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-navy-900">How it works</h2>
              <ol className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {s.process.map((p, i) => (
                  <li key={p} className="rounded-lg border border-slate-200 p-4">
                    <span className="text-2xl font-extrabold text-brand">0{i + 1}</span>
                    <p className="mt-1 text-sm font-semibold text-navy-900">{p}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
          <aside className="space-y-6">
            <div className="card p-6">
              <h3 className="font-bold text-navy-900">Ideal for</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                {s.suitableFor.map((x) => <li key={x}>• {x}</li>)}
              </ul>
            </div>
            <div className="rounded-lg bg-navy-900 p-6 text-white">
              <h3 className="text-lg font-bold">Get a {s.name} quote</h3>
              <p className="mt-1 text-sm text-slate-300">Fast response from our specialists — no account needed.</p>
              <Link href={quoteHref} className="btn-primary mt-4 w-full">Request a quote</Link>
            </div>
            <div className="card p-6">
              <h3 className="font-bold text-navy-900">Other services</h3>
              <ul className="mt-3 space-y-2 text-sm">
                {others.map((o) => <li key={o.id}><Link href={`/services/${o.slug}`} className="link">{o.icon} {o.name}</Link></li>)}
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
