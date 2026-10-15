import { asc } from "drizzle-orm";
import { db } from "@/db";
import { services } from "@/db/schema";
import type { services as S } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { saveServiceAction } from "@/app/actions/admin/cms";

export const metadata = { title: "Services" };

function ServiceForm({ s }: { s?: typeof S.$inferSelect }) {
  return (
    <ActionForm action={saveServiceAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {s && <input type="hidden" name="id" value={s.id} />}
      <label><span className="label">Name</span><input name="name" required defaultValue={s?.name} className="input" /></label>
      <label><span className="label">Slug (URL)</span><input name="slug" required defaultValue={s?.slug} className="input" /></label>
      <label><span className="label">Icon (emoji)</span><input name="icon" defaultValue={s?.icon ?? ""} className="input" /></label>
      <label><span className="label">Image path</span><input name="image" defaultValue={s?.image ?? "/images/hero.jpg"} className="input" /></label>
      <label className="lg:col-span-4"><span className="label">Short description</span><input name="shortDescription" required defaultValue={s?.shortDescription} className="input" /></label>
      <label className="lg:col-span-4"><span className="label">Full description</span><textarea name="description" rows={3} required defaultValue={s?.description} className="input" /></label>
      <label className="lg:col-span-2"><span className="label">Benefits (one per line)</span><textarea name="benefits" rows={4} defaultValue={s?.benefits.join("\n")} className="input" /></label>
      <label><span className="label">Process steps (one per line)</span><textarea name="process" rows={4} defaultValue={s?.process.join("\n")} className="input" /></label>
      <label><span className="label">Suitable for (one per line)</span><textarea name="suitableFor" rows={4} defaultValue={s?.suitableFor.join("\n")} className="input" /></label>
      <label><span className="label">Sort order</span><input name="sortOrder" type="number" defaultValue={s?.sortOrder ?? 99} className="input" /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={s?.active ?? true} /> Active</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="featured" defaultChecked={s?.featured ?? false} /> Featured on homepage</label>
      <div><SubmitButton className="btn-navy btn-sm">{s ? "Save service" : "Create service"}</SubmitButton></div>
    </ActionForm>
  );
}

export default async function AdminServices() {
  await requireStaff("services.manage");
  const list = await db.select().from(services).orderBy(asc(services.sortOrder));
  return (
    <>
      <PageHeader title="Services" subtitle="Service pages shown on the public website." />
      <details className="card mb-6"><summary className="cursor-pointer px-5 py-3 text-sm font-bold text-navy-900">+ New service</summary><div className="border-t border-slate-100 p-5"><ServiceForm /></div></details>
      <div className="space-y-3">
        {list.map((s) => (
          <details key={s.id} className="card">
            <summary className="flex cursor-pointer items-center justify-between px-5 py-3 text-sm"><span>{s.icon} <b>{s.name}</b> <span className="text-slate-500">/services/{s.slug}</span></span><span className="text-xs">{s.featured && "★ Featured · "}{s.active ? "Active" : "Hidden"}</span></summary>
            <div className="border-t border-slate-100 p-5"><ServiceForm s={s} /></div>
          </details>
        ))}
      </div>
    </>
  );
}
