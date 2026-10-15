import { asc } from "drizzle-orm";
import { db } from "@/db";
import { faqs, testimonials } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import { getContent } from "@/lib/content";
import { PageHeader, Card } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { saveContentAction, saveFaqAction, saveTestimonialAction, deleteRowAction } from "@/app/actions/admin/cms";

export const metadata = { title: "Website Content" };

export default async function AdminContent() {
  await requireStaff("content.manage");
  const [home, company, contact, announcement, fq, tm] = await Promise.all([getContent("home"), getContent("company"), getContent("contact"), getContent("announcement"), db.select().from(faqs).orderBy(asc(faqs.sortOrder)), db.select().from(testimonials).orderBy(asc(testimonials.sortOrder))]);
  return (
    <>
      <PageHeader title="Website Content" subtitle="Manage public website content without code changes. Services and locations have their own sections." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Homepage hero & statistics">
          <ActionForm action={saveContentAction} className="space-y-3">
            <input type="hidden" name="key" value="home" />
            <label className="block"><span className="label">Hero title</span><input name="heroTitle" defaultValue={home.heroTitle} className="input" /></label>
            <label className="block"><span className="label">Hero subtitle</span><textarea name="heroSubtitle" rows={3} defaultValue={home.heroSubtitle} className="input" /></label>
            <label className="block"><span className="label">Statistics (one per line: value | label)</span><textarea name="stats" rows={4} defaultValue={home.stats.map((s) => `${s.value} | ${s.label}`).join("\n")} className="input font-mono text-xs" /></label>
            <SubmitButton className="btn-navy btn-sm">Save homepage</SubmitButton>
          </ActionForm>
        </Card>
        <Card title="Announcement banner">
          <ActionForm action={saveContentAction} className="space-y-3">
            <input type="hidden" name="key" value="announcement" />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={announcement.enabled} /> Show banner</label>
            <label className="block"><span className="label">Text</span><input name="text" defaultValue={announcement.text} className="input" /></label>
            <label className="block"><span className="label">Link</span><input name="link" defaultValue={announcement.link} className="input" /></label>
            <SubmitButton className="btn-navy btn-sm">Save banner</SubmitButton>
          </ActionForm>
        </Card>
        <Card title="Company information">
          <ActionForm action={saveContentAction} className="space-y-3">
            <input type="hidden" name="key" value="company" />
            <div className="grid grid-cols-2 gap-3"><label><span className="label">Name</span><input name="name" defaultValue={company.name} className="input" /></label><label><span className="label">Founded</span><input name="founded" defaultValue={company.founded} className="input" /></label></div>
            <label className="block"><span className="label">Tagline</span><input name="tagline" defaultValue={company.tagline} className="input" /></label>
            <label className="block"><span className="label">About</span><textarea name="about" rows={4} defaultValue={company.about} className="input" /></label>
            <label className="block"><span className="label">Mission</span><textarea name="mission" rows={2} defaultValue={company.mission} className="input" /></label>
            <SubmitButton className="btn-navy btn-sm">Save company info</SubmitButton>
          </ActionForm>
        </Card>
        <Card title="Contact information">
          <ActionForm action={saveContentAction} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="key" value="contact" />
            {(["phone", "emergencyPhone", "email", "salesEmail"] as const).map((k) => <label key={k}><span className="label">{k}</span><input name={k} defaultValue={contact[k]} className="input" /></label>)}
            <label className="sm:col-span-2"><span className="label">Address</span><input name="address" defaultValue={contact.address} className="input" /></label>
            <label className="sm:col-span-2"><span className="label">Hours</span><input name="hours" defaultValue={contact.hours} className="input" /></label>
            <div><SubmitButton className="btn-navy btn-sm">Save contact info</SubmitButton></div>
          </ActionForm>
        </Card>
        <Card title={`FAQs (${fq.length})`}>
          <div className="space-y-2">
            {fq.map((f) => (
              <details key={f.id} className="rounded border border-slate-200">
                <summary className="cursor-pointer px-3 py-2 text-sm">{f.active ? "" : "🚫 "}<b>{f.category}:</b> {f.question}</summary>
                <div className="border-t border-slate-100 p-3">
                  <ActionForm action={saveFaqAction} className="space-y-2"><input type="hidden" name="id" value={f.id} /><input name="question" defaultValue={f.question} className="input" /><textarea name="answer" rows={3} defaultValue={f.answer} className="input" /><div className="grid grid-cols-3 gap-2"><input name="category" defaultValue={f.category} className="input" /><input name="sortOrder" type="number" defaultValue={f.sortOrder} className="input" /><label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked={f.active} /> Active</label></div><SubmitButton className="btn-navy btn-sm">Save</SubmitButton></ActionForm>
                  <form action={deleteRowAction} className="mt-2"><input type="hidden" name="kind" value="faq" /><input type="hidden" name="id" value={f.id} /><button className="text-xs text-red-600">Delete</button></form>
                </div>
              </details>
            ))}
            <details className="rounded border border-dashed border-slate-300"><summary className="cursor-pointer px-3 py-2 text-sm font-semibold">+ Add FAQ</summary><ActionForm action={saveFaqAction} resetOnSuccess className="space-y-2 p-3"><input name="question" placeholder="Question" className="input" /><textarea name="answer" rows={3} placeholder="Answer" className="input" /><div className="grid grid-cols-3 gap-2"><input name="category" defaultValue="General" className="input" /><input name="sortOrder" type="number" defaultValue={99} className="input" /><label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked /> Active</label></div><SubmitButton className="btn-navy btn-sm">Add</SubmitButton></ActionForm></details>
          </div>
        </Card>
        <Card title={`Testimonials (${tm.length})`}>
          <div className="space-y-2">
            {tm.map((t) => (
              <details key={t.id} className="rounded border border-slate-200">
                <summary className="cursor-pointer px-3 py-2 text-sm">{t.active ? "" : "🚫 "}<b>{t.name}</b> · {t.company}</summary>
                <div className="border-t border-slate-100 p-3">
                  <ActionForm action={saveTestimonialAction} className="space-y-2"><input type="hidden" name="id" value={t.id} /><div className="grid grid-cols-3 gap-2"><input name="name" defaultValue={t.name} className="input" /><input name="role" defaultValue={t.role ?? ""} className="input" /><input name="company" defaultValue={t.company ?? ""} className="input" /></div><textarea name="quote" rows={3} defaultValue={t.quote} className="input" /><div className="grid grid-cols-3 gap-2"><input name="rating" type="number" min={1} max={5} defaultValue={t.rating} className="input" /><input name="sortOrder" type="number" defaultValue={t.sortOrder} className="input" /><label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked={t.active} /> Active</label></div><SubmitButton className="btn-navy btn-sm">Save</SubmitButton></ActionForm>
                  <form action={deleteRowAction} className="mt-2"><input type="hidden" name="kind" value="testimonial" /><input type="hidden" name="id" value={t.id} /><button className="text-xs text-red-600">Delete</button></form>
                </div>
              </details>
            ))}
            <details className="rounded border border-dashed border-slate-300"><summary className="cursor-pointer px-3 py-2 text-sm font-semibold">+ Add testimonial</summary><ActionForm action={saveTestimonialAction} resetOnSuccess className="space-y-2 p-3"><div className="grid grid-cols-3 gap-2"><input name="name" placeholder="Name" className="input" /><input name="role" placeholder="Role" className="input" /><input name="company" placeholder="Company" className="input" /></div><textarea name="quote" rows={3} placeholder="Quote" className="input" /><div className="grid grid-cols-3 gap-2"><input name="rating" type="number" min={1} max={5} defaultValue={5} className="input" /><input name="sortOrder" type="number" defaultValue={99} className="input" /><label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked /> Active</label></div><SubmitButton className="btn-navy btn-sm">Add</SubmitButton></ActionForm></details>
          </div>
        </Card>
      </div>
    </>
  );
}
