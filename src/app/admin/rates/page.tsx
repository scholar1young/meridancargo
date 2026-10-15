import { asc } from "drizzle-orm";
import { db } from "@/db";
import { rates } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import { PageHeader, Card } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { saveRateAction } from "@/app/actions/admin/cms";
import { serviceLevelLabel } from "@/lib/constants";
import { estimatePrice } from "@/lib/pricing";
import { money, fmtDateTime } from "@/lib/format";

export const metadata = { title: "Rates" };

export default async function AdminRates() {
  await requireStaff("rates.manage");
  const list = await db.select().from(rates).orderBy(asc(rates.serviceLevel));
  return (
    <>
      <PageHeader title="Shipping Rates" subtitle="Rate cards drive the indicative estimates on the public quote form. Staff always confirm the final price." />
      <Card className="mb-6"><p className="text-sm text-slate-600">Estimate = max(base fee + per-kg × chargeable weight, minimum charge) × (1 + fuel surcharge) + fragile / dangerous-goods surcharges. Chargeable weight = max(actual, L×W×H ÷ volumetric divisor).</p></Card>
      <div className="grid gap-6 xl:grid-cols-2">
        {list.map((r) => (
          <Card key={r.id} title={`${serviceLevelLabel(r.serviceLevel)} — ${r.name}`} actions={<span className="text-xs text-slate-500">Updated {fmtDateTime(r.updatedAt)}</span>}>
            <ActionForm action={saveRateAction} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <input type="hidden" name="id" value={r.id} />
              <label className="col-span-2"><span className="label">Name</span><input name="name" defaultValue={r.name} className="input" /></label>
              <label><span className="label">Currency</span><input name="currency" defaultValue={r.currency} maxLength={3} className="input" /></label>
              <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" name="active" defaultChecked={r.active} /> Active</label>
              {([["baseFee", "Base fee", r.baseFee], ["perKg", "Per kg", r.perKg], ["minCharge", "Min charge", r.minCharge], ["fuelSurchargePct", "Fuel %", r.fuelSurchargePct], ["volumetricDivisor", "Vol. divisor", r.volumetricDivisor], ["fragileSurcharge", "Fragile +", r.fragileSurcharge], ["dangerousGoodsSurcharge", "DG +", r.dangerousGoodsSurcharge], ["transitDaysMin", "Transit min (d)", r.transitDaysMin], ["transitDaysMax", "Transit max (d)", r.transitDaysMax]] as const).map(([n, l, v]) => (
                <label key={n}><span className="label">{l}</span><input name={n} type="number" step="0.01" defaultValue={v} className="input" /></label>
              ))}
              <div className="col-span-2 flex items-end sm:col-span-4"><SubmitButton className="btn-navy btn-sm">Save rate</SubmitButton></div>
            </ActionForm>
            <p className="mt-3 text-xs text-slate-500">Example: 10 kg → {money(estimatePrice(r, 10), r.currency)} · 100 kg → {money(estimatePrice(r, 100), r.currency)} · 1,000 kg → {money(estimatePrice(r, 1000), r.currency)}</p>
          </Card>
        ))}
      </div>
    </>
  );
}
