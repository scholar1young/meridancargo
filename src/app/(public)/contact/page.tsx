import { getContent } from "@/lib/content";
import { PageHero } from "@/components/public/PageHero";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { contactAction } from "@/app/actions/public";

export const metadata = { title: "Contact" };

const TYPES = [
  { key: "contact", label: "General enquiry" },
  { key: "support", label: "Shipment support" },
  { key: "business", label: "Business / sales enquiry" },
  { key: "account_request", label: "Request a customer portal account" },
];

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const c = await getContent("contact");
  return (
    <>
      <PageHero eyebrow="Contact" title="Talk to Meridancargo" text="Sales, support or account enquiries — our team responds within one business day." />
      <section className="bg-slate-50 py-12">
        <div className="container-x grid gap-8 lg:grid-cols-3">
          <div className="card p-6 sm:p-8 lg:col-span-2">
            <h2 className="text-xl font-bold text-navy-900">Send us a message</h2>
            <ActionForm action={contactAction} resetOnSuccess className="mt-5 grid gap-3 sm:grid-cols-2">
              <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
              <label className="sm:col-span-2"><span className="label">Enquiry type</span>
                <select name="type" defaultValue={TYPES.some((t) => t.key === type) ? type : "contact"} className="input">
                  {TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                </select>
              </label>
              <label><span className="label">Full name *</span><input name="name" required className="input" /></label>
              <label><span className="label">Company</span><input name="company" className="input" /></label>
              <label><span className="label">Email *</span><input name="email" type="email" required className="input" /></label>
              <label><span className="label">Phone</span><input name="phone" className="input" /></label>
              <label className="sm:col-span-2"><span className="label">Subject *</span><input name="subject" required className="input" /></label>
              <label className="sm:col-span-2"><span className="label">Message *</span><textarea name="message" rows={5} required className="input" /></label>
              <div className="sm:col-span-2"><SubmitButton>Send message</SubmitButton></div>
            </ActionForm>
          </div>
          <aside className="space-y-4">
            <div className="rounded-lg bg-red-700 p-6 text-white">
              <p className="text-xs font-bold uppercase tracking-wide">24/7 Emergency & shipment support</p>
              <p className="mt-1 text-2xl font-bold">{c.emergencyPhone}</p>
            </div>
            <div className="card space-y-3 p-6 text-sm">
              <h3 className="font-bold text-navy-900">Head office</h3>
              <p>📍 {c.address}</p>
              <p>📞 {c.phone}</p>
              <p>✉️ {c.email}</p>
              <p>💼 {c.salesEmail}</p>
              <p>🕒 {c.hours}</p>
            </div>
            <div className="card p-6 text-sm">
              <h3 className="font-bold text-navy-900">Customer portal access</h3>
              <p className="mt-1 text-slate-600">Portal accounts are issued by Meridancargo to verified customers. Choose “Request a customer portal account” above and our team will verify your business and send secure login details.</p>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
