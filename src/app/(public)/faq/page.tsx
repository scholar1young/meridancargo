import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { faqs } from "@/db/schema";
import { PageHero } from "@/components/public/PageHero";

export const metadata = { title: "Resources & FAQ" };

export default async function FaqPage() {
  const list = await db.select().from(faqs).where(eq(faqs.active, true)).orderBy(asc(faqs.sortOrder));
  const cats = [...new Set(list.map((f) => f.category))];
  return (
    <>
      <PageHero eyebrow="Resources" title="Frequently asked questions" text="Answers about tracking, quotes, customs, accounts and payments." />
      <section className="bg-slate-50 py-12">
        <div className="container-x grid gap-8 lg:grid-cols-4">
          <nav className="space-y-1 lg:sticky lg:top-28 lg:self-start">
            {cats.map((c) => <a key={c} href={`#${c}`} className="block rounded px-3 py-2 text-sm font-medium text-slate-700 hover:bg-white">{c}</a>)}
            <div className="card mt-4 p-4 text-sm">
              <p className="font-semibold text-navy-900">Glossary</p>
              <ul className="mt-2 space-y-1 text-slate-600">
                <li><b>AWB</b> — Air Waybill</li><li><b>B/L</b> — Bill of Lading</li><li><b>FCL/LCL</b> — Full / Less than Container Load</li><li><b>DDP</b> — Delivered Duty Paid</li><li><b>HS code</b> — Tariff classification</li>
              </ul>
            </div>
          </nav>
          <div className="space-y-8 lg:col-span-3">
            {cats.map((c) => (
              <div key={c} id={c} className="scroll-mt-28">
                <h2 className="mb-3 text-lg font-bold text-navy-900">{c}</h2>
                <div className="card divide-y divide-slate-100">
                  {list.filter((f) => f.category === c).map((f) => (
                    <details key={f.id} className="group p-5">
                      <summary className="flex cursor-pointer list-none justify-between font-semibold text-navy-900">{f.question}<span className="ml-4 text-brand-dark group-open:rotate-45">+</span></summary>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.answer}</p>
                    </details>
                  ))}
                </div>
              </div>
            ))}
            <div className="card flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
              <div><p className="font-bold text-navy-900">Still have questions?</p><p className="text-sm text-slate-600">Our team is here to help.</p></div>
              <Link href="/contact" className="btn-primary">Contact us</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
