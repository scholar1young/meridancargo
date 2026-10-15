import { Select } from "@/components/ui";
import { SERVICE_LEVELS, SHIPMENT_TYPES } from "@/lib/constants";
import type { shipments } from "@/db/schema";

type S = Partial<typeof shipments.$inferSelect>;
type Opt = { id: string; name: string; company: string | null; acct: string };

export function ShipmentFields({ s = {}, customers, isNew = false }: { s?: S; customers: Opt[]; isNew?: boolean }) {
  const t = (name: keyof S, label: string, opts: { req?: boolean; type?: string; cls?: string } = {}) => (
    <label className={opts.cls}>
      <span className="label">{label}{opts.req ? " *" : ""}</span>
      <input name={name} type={opts.type ?? "text"} step={opts.type === "number" ? "0.01" : undefined} required={opts.req} defaultValue={s[name] == null ? "" : String(s[name] instanceof Date ? "" : s[name])} className="input" />
    </label>
  );
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="lg:col-span-2"><span className="label">Customer account</span>
          <select name="customerId" defaultValue={s.customerId ?? ""} className="input"><option value="">— Non-account / walk-in shipper —</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.company ?? c.name} ({c.acct})</option>)}</select>
        </label>
        <label><span className="label">Service</span><Select name="serviceLevel" options={SERVICE_LEVELS} defaultValue={s.serviceLevel ?? "standard"} /></label>
        <label><span className="label">Shipment type</span><Select name="shipmentType" options={SHIPMENT_TYPES} defaultValue={s.shipmentType ?? "parcel"} /></label>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="mb-1 text-xs font-bold uppercase text-navy-900">Origin / sender</legend>
          {t("originCountry", "Country", { req: true })}{t("originCity", "City", { req: true })}{t("originAddress", "Address", { cls: "sm:col-span-2" })}{t("senderName", "Sender name")}{t("senderPhone", "Sender phone")}
        </fieldset>
        <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="mb-1 text-xs font-bold uppercase text-navy-900">Destination / recipient</legend>
          {t("destinationCountry", "Country", { req: true })}{t("destinationCity", "City", { req: true })}{t("destinationAddress", "Address", { cls: "sm:col-span-2" })}{t("recipientName", "Recipient name")}{t("recipientPhone", "Recipient phone")}
        </fieldset>
      </div>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {t("totalWeight", "Weight (kg)", { req: true, type: "number" })}
        {t("chargeableWeight", "Chargeable (kg)", { type: "number" })}
        {t("declaredValue", "Declared value", { type: "number" })}
        {t("currency", "Currency")}
        {t("carrier", "Carrier")}
        <label><span className="label">Est. delivery</span><input name="estimatedDelivery" type="date" defaultValue={s.estimatedDelivery ?? ""} className="input" /></label>
      </div>
      {isNew && (
        <fieldset className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6"><legend className="mb-1 text-xs font-bold uppercase text-navy-900">Packages</legend>
          <label><span className="label">Pieces</span><input name="packageCount" type="number" min={1} defaultValue={1} className="input" /></label>
          <label className="lg:col-span-2"><span className="label">Description</span><input name="packageDescription" className="input" /></label>
          <label><span className="label">L (cm)</span><input name="lengthCm" type="number" min={0} className="input" /></label>
          <label><span className="label">W (cm)</span><input name="widthCm" type="number" min={0} className="input" /></label>
          <label><span className="label">H (cm)</span><input name="heightCm" type="number" min={0} className="input" /></label>
        </fieldset>
      )}
      <div className="grid gap-3 lg:grid-cols-2">
        <label><span className="label">Customer-visible notes</span><textarea name="customerNotes" rows={2} defaultValue={s.customerNotes ?? ""} className="input" /></label>
        <label><span className="label">Internal notes (never shown to customers)</span><textarea name="internalNotes" rows={2} defaultValue={s.internalNotes ?? ""} className="input border-amber-300 bg-amber-50/40" /></label>
      </div>
    </div>
  );
}
