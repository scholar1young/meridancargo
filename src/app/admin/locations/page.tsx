import { asc } from "drizzle-orm";
import { db } from "@/db";
import { locations } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import { PageHeader, Select } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { saveLocationAction, deleteRowAction } from "@/app/actions/admin/cms";
import { LOCATION_TYPES } from "@/lib/constants";
import type { locations as L } from "@/db/schema";

export const metadata = { title: "Locations" };
const REGIONS = ["Europe", "Middle East", "Asia Pacific", "Americas", "Africa"];

function LocationForm({ l }: { l?: typeof L.$inferSelect }) {
  return (
    <ActionForm action={saveLocationAction} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
      {l && <input type="hidden" name="id" value={l.id} />}
      <Select name="type" options={LOCATION_TYPES} defaultValue={l?.type ?? "office"} />
      <input name="name" required defaultValue={l?.name} placeholder="Name" className="input lg:col-span-2" />
      <select name="region" defaultValue={l?.region ?? "Europe"} className="input">{REGIONS.map((r) => <option key={r}>{r}</option>)}</select>
      <input name="country" required defaultValue={l?.country} placeholder="Country" className="input" />
      <input name="city" required defaultValue={l?.city} placeholder="City" className="input" />
      <input name="address" defaultValue={l?.address ?? ""} placeholder="Address" className="input lg:col-span-2" />
      <input name="phone" defaultValue={l?.phone ?? ""} placeholder="Phone" className="input" />
      <input name="email" defaultValue={l?.email ?? ""} placeholder="Email" className="input" />
      <input name="hours" defaultValue={l?.hours ?? ""} placeholder="Opening hours" className="input lg:col-span-2" />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={l?.active ?? true} /> Active (public)</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="deliveryArea" defaultChecked={l?.deliveryArea ?? true} /> Delivery area</label>
      <div><SubmitButton className="btn-navy btn-sm">{l ? "Save" : "Add location"}</SubmitButton></div>
    </ActionForm>
  );
}

export default async function AdminLocations() {
  await requireStaff("locations.manage");
  const list = await db.select().from(locations).orderBy(asc(locations.region), asc(locations.country), asc(locations.city));
  return (
    <>
      <PageHeader title="Locations" subtitle="Countries, cities, offices, warehouses, hubs, pickup points and service areas." />
      <div className="card mb-6 p-5"><p className="mb-3 text-sm font-bold text-navy-900">Add location</p><LocationForm /></div>
      <div className="space-y-3">
        {list.map((l) => (
          <details key={l.id} className="card">
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
              <span><b>{l.name}</b> <span className="text-slate-500">· {l.city}, {l.country} · {LOCATION_TYPES.find((t) => t.key === l.type)?.label}</span></span>
              <span className={`text-xs ${l.active ? "text-emerald-700" : "text-slate-400"}`}>{l.active ? "Active" : "Hidden"}</span>
            </summary>
            <div className="border-t border-slate-100 p-5">
              <LocationForm l={l} />
              <form action={deleteRowAction} className="mt-2"><input type="hidden" name="kind" value="location" /><input type="hidden" name="id" value={l.id} /><button className="text-xs text-red-600 hover:underline">Delete location</button></form>
            </div>
          </details>
        ))}
      </div>
    </>
  );
}
