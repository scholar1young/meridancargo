"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { submitQuote } from "@/app/actions/public";
import { SERVICE_LEVELS, SHIPMENT_TYPES } from "@/lib/constants";
import type { ActionState } from "@/lib/action";

type Pkg = { quantity: number; description: string; weightKg: number; lengthCm: number; widthCm: number; heightCm: number };
type Addr = { country: string; region: string; city: string; address: string; postal: string };
const emptyAddr: Addr = { country: "", region: "", city: "", address: "", postal: "" };
const STEPS = ["Contact", "Route", "Shipment", "Service", "Review"];
const DIVISORS: Record<string, number> = { express: 5000, standard: 5000, economy: 5000, air: 6000, ocean: 1000, road: 3000 };

export type QuotePrefill = { name?: string; company?: string; email?: string; phone?: string; country?: string; city?: string };

export function QuoteForm({ prefill, portal = false, defaultService }: { prefill?: QuotePrefill; portal?: boolean; defaultService?: string }) {
  const [step, setStep] = useState(0);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<ActionState>(null);
  const [pending, start] = useTransition();
  const [contact, setContact] = useState({ name: prefill?.name ?? "", company: prefill?.company ?? "", email: prefill?.email ?? "", phone: prefill?.phone ?? "", country: prefill?.country ?? "", city: prefill?.city ?? "", preferredContact: "email" as "email" | "phone" | "whatsapp" });
  const [origin, setOrigin] = useState<Addr>(emptyAddr);
  const [dest, setDest] = useState<Addr>(emptyAddr);
  const [shipment, setShipment] = useState({ shipmentType: "parcel", description: "", declaredValue: 0, currency: "USD", fragile: false, dangerousGoods: false, specialHandling: "" });
  const [service, setService] = useState({ serviceLevel: defaultService ?? "standard", doorToDoor: false, pickupRequired: false });
  const [pkgs, setPkgs] = useState<Pkg[]>([{ quantity: 1, description: "", weightKg: 0, lengthCm: 0, widthCm: 0, heightCm: 0 }]);
  const [website, setWebsite] = useState("");

  const totals = useMemo(() => {
    const div = DIVISORS[service.serviceLevel] ?? 5000;
    let a = 0, v = 0, cbm = 0, n = 0;
    for (const p of pkgs) {
      const q = Math.max(1, p.quantity || 1);
      n += q;
      a += (p.weightKg || 0) * q;
      v += ((p.lengthCm || 0) * (p.widthCm || 0) * (p.heightCm || 0) * q) / div;
      cbm += ((p.lengthCm || 0) * (p.widthCm || 0) * (p.heightCm || 0) * q) / 1e6;
    }
    return { n, actual: a, vol: v, chargeable: Math.max(a, v), cbm, div };
  }, [pkgs, service.serviceLevel]);

  const validate = (s: number): string => {
    if (s === 0) {
      if (contact.name.trim().length < 2) return "Please enter your full name.";
      if (!/^\S+@\S+\.\S+$/.test(contact.email)) return "Please enter a valid email address.";
      if (contact.phone.trim().length < 5) return "Please enter a phone number.";
    }
    if (s === 1) {
      if (!origin.country || !origin.city) return "Origin country and city are required.";
      if (!dest.country || !dest.city) return "Destination country and city are required.";
    }
    if (s === 2) {
      if (pkgs.some((p) => !(p.weightKg > 0))) return "Each package needs a weight greater than 0 kg.";
      if (pkgs.some((p) => !(p.quantity >= 1))) return "Package quantity must be at least 1.";
    }
    return "";
  };
  const next = () => {
    const e = validate(step);
    setErr(e);
    if (!e) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };
  const submit = () => {
    for (let i = 0; i < 3; i++) {
      const e = validate(i);
      if (e) {
        setStep(i);
        return setErr(e);
      }
    }
    setErr("");
    start(async () => {
      const r = await submitQuote({ contact, origin, destination: dest, shipment, service, packages: pkgs, website });
      if (r?.ok) setResult(r);
      else setErr(r?.error ?? "Could not submit quote.");
    });
  };

  if (result?.ok && result.data) {
    const d = result.data;
    return (
      <div className="card p-6 text-center sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-700">✓</div>
        <h2 className="mt-4 text-2xl font-bold text-navy-900">Quote request received</h2>
        <p className="mt-2 text-slate-600">Your reference number is</p>
        <p className="mt-1 font-mono text-2xl font-bold tracking-wider text-navy-900">{d.reference}</p>
        {d.estimate != null && (
          <div className="mx-auto mt-6 max-w-sm rounded-lg bg-slate-50 p-4 text-sm">
            <p className="text-slate-500">Indicative estimate</p>
            <p className="text-2xl font-bold text-navy-900">{new Intl.NumberFormat("en-US", { style: "currency", currency: String(d.currency) }).format(Number(d.estimate))}</p>
            <p className="mt-1 text-xs text-slate-500">Chargeable weight {d.chargeableWeight} kg{d.transit ? ` · Transit ${d.transit}` : ""}. Final price confirmed by our team.</p>
          </div>
        )}
        <p className="mx-auto mt-6 max-w-lg text-sm text-slate-600">A confirmation has been sent to your email. A Meridian specialist will review your request and respond with a final price. No account is needed — you can accept your quote using the secure link in the email.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {portal ? <Link href="/portal/quotes" className="btn-primary">View my quotes</Link> : <Link href={String(d.statusPath)} className="btn-primary">View quote status</Link>}
          <Link href={portal ? "/portal" : "/"} className="btn-outline">{portal ? "Back to dashboard" : "Back to home"}</Link>
        </div>
      </div>
    );
  }

  const inp = "input";
  const addrFields = (a: Addr, set: (a: Addr) => void, title: string) => (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-sm font-bold uppercase tracking-wide text-navy-900">{title}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <label><span className="label">Country *</span><input className={inp} value={a.country} onChange={(e) => set({ ...a, country: e.target.value })} /></label>
        <label><span className="label">State / Region</span><input className={inp} value={a.region} onChange={(e) => set({ ...a, region: e.target.value })} /></label>
        <label><span className="label">City *</span><input className={inp} value={a.city} onChange={(e) => set({ ...a, city: e.target.value })} /></label>
        <label><span className="label">Postal code</span><input className={inp} value={a.postal} onChange={(e) => set({ ...a, postal: e.target.value })} /></label>
        <label className="sm:col-span-2"><span className="label">Address</span><input className={inp} value={a.address} onChange={(e) => set({ ...a, address: e.target.value })} /></label>
      </div>
    </fieldset>
  );

  return (
    <div className="card overflow-hidden">
      <ol className="flex border-b border-slate-200 bg-slate-50 text-xs font-semibold">
        {STEPS.map((s, i) => (
          <li key={s} className={`flex flex-1 items-center justify-center gap-1.5 px-1 py-3 ${i === step ? "border-b-2 border-brand text-navy-900" : i < step ? "text-emerald-700" : "text-slate-400"}`}>
            <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${i < step ? "bg-emerald-600 text-white" : i === step ? "bg-navy-900 text-white" : "bg-slate-200"}`}>{i < step ? "✓" : i + 1}</span>
            <span className="hidden sm:inline">{s}</span>
          </li>
        ))}
      </ol>
      <div className="p-5 sm:p-8">
        <input type="text" tabIndex={-1} autoComplete="off" className="hidden" value={website} onChange={(e) => setWebsite(e.target.value)} aria-hidden />
        {step === 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label><span className="label">Full name *</span><input className={inp} value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} autoComplete="name" /></label>
            <label><span className="label">Company (optional)</span><input className={inp} value={contact.company} onChange={(e) => setContact({ ...contact, company: e.target.value })} autoComplete="organization" /></label>
            <label><span className="label">Email *</span><input type="email" className={inp} value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} autoComplete="email" /></label>
            <label><span className="label">Phone *</span><input type="tel" className={inp} value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} autoComplete="tel" /></label>
            <label><span className="label">Country</span><input className={inp} value={contact.country} onChange={(e) => setContact({ ...contact, country: e.target.value })} autoComplete="country-name" /></label>
            <label><span className="label">City</span><input className={inp} value={contact.city} onChange={(e) => setContact({ ...contact, city: e.target.value })} /></label>
            <label className="sm:col-span-2"><span className="label">Preferred contact method</span>
              <div className="flex gap-2">
                {(["email", "phone", "whatsapp"] as const).map((m) => (
                  <button type="button" key={m} onClick={() => setContact({ ...contact, preferredContact: m })} className={`flex-1 rounded-md border px-3 py-2 text-sm font-medium capitalize ${contact.preferredContact === m ? "border-navy-900 bg-navy-900 text-white" : "border-slate-300"}`}>{m}</button>
                ))}
              </div>
            </label>
          </div>
        )}
        {step === 1 && (
          <div className="grid gap-8 lg:grid-cols-2">
            {addrFields(origin, setOrigin, "Origin (ship from)")}
            {addrFields(dest, setDest, "Destination (ship to)")}
          </div>
        )}
        {step === 2 && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <label><span className="label">Shipment type</span>
                <select className={inp} value={shipment.shipmentType} onChange={(e) => setShipment({ ...shipment, shipmentType: e.target.value })}>
                  {SHIPMENT_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                </select>
              </label>
              <label><span className="label">Declared value</span><input type="number" min={0} className={inp} value={shipment.declaredValue || ""} onChange={(e) => setShipment({ ...shipment, declaredValue: Number(e.target.value) })} /></label>
              <label><span className="label">Currency</span>
                <select className={inp} value={shipment.currency} onChange={(e) => setShipment({ ...shipment, currency: e.target.value })}>
                  {["USD", "EUR", "GBP", "AED", "SGD", "INR", "CNY"].map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <label className="sm:col-span-3"><span className="label">Package / goods description</span><input className={inp} value={shipment.description} onChange={(e) => setShipment({ ...shipment, description: e.target.value })} placeholder="e.g. Machine parts, textiles, documents" /></label>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-bold uppercase tracking-wide text-navy-900">Packages</span>
                <button type="button" className="btn-outline btn-sm" onClick={() => setPkgs([...pkgs, { quantity: 1, description: "", weightKg: 0, lengthCm: 0, widthCm: 0, heightCm: 0 }])}>+ Add package</button>
              </div>
              <div className="space-y-3">
                {pkgs.map((p, i) => {
                  const upd = (patch: Partial<Pkg>) => setPkgs(pkgs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
                  return (
                    <div key={i} className="rounded-lg border border-slate-200 p-3">
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                        <label><span className="label">Qty</span><input type="number" min={1} className={inp} value={p.quantity} onChange={(e) => upd({ quantity: Number(e.target.value) })} /></label>
                        <label><span className="label">Weight (kg)</span><input type="number" min={0} step="0.1" className={inp} value={p.weightKg || ""} onChange={(e) => upd({ weightKg: Number(e.target.value) })} /></label>
                        <label><span className="label">L (cm)</span><input type="number" min={0} className={inp} value={p.lengthCm || ""} onChange={(e) => upd({ lengthCm: Number(e.target.value) })} /></label>
                        <label><span className="label">W (cm)</span><input type="number" min={0} className={inp} value={p.widthCm || ""} onChange={(e) => upd({ widthCm: Number(e.target.value) })} /></label>
                        <label><span className="label">H (cm)</span><input type="number" min={0} className={inp} value={p.heightCm || ""} onChange={(e) => upd({ heightCm: Number(e.target.value) })} /></label>
                        <div className="flex items-end">{pkgs.length > 1 && <button type="button" className="btn-outline btn-sm w-full text-red-600" onClick={() => setPkgs(pkgs.filter((_, j) => j !== i))}>Remove</button>}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-navy-900 p-4 text-white sm:grid-cols-4">
                {[["Pieces", totals.n], ["Actual weight", `${totals.actual.toFixed(1)} kg`], ["Volumetric weight", `${totals.vol.toFixed(1)} kg`], ["Chargeable", `${totals.chargeable.toFixed(1)} kg`]].map(([k, v]) => (
                  <div key={String(k)}><p className="text-[10px] uppercase tracking-wide text-slate-300">{k}</p><p className="font-bold">{v}</p></div>
                ))}
                <p className="col-span-full text-[11px] text-slate-300">Volume {totals.cbm.toFixed(3)} m³ · volumetric divisor {totals.div} for selected service</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex items-center gap-2 rounded-md border border-slate-200 p-3 text-sm"><input type="checkbox" checked={shipment.fragile} onChange={(e) => setShipment({ ...shipment, fragile: e.target.checked })} /> Fragile item</label>
              <label className="flex items-center gap-2 rounded-md border border-slate-200 p-3 text-sm"><input type="checkbox" checked={shipment.dangerousGoods} onChange={(e) => setShipment({ ...shipment, dangerousGoods: e.target.checked })} /> Contains dangerous goods</label>
              <label className="sm:col-span-2"><span className="label">Special handling requirements</span><textarea rows={2} className={inp} value={shipment.specialHandling} onChange={(e) => setShipment({ ...shipment, specialHandling: e.target.value })} placeholder="Temperature control, lift-gate, etc." /></label>
            </div>
          </div>
        )}
        {step === 3 && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              {SERVICE_LEVELS.map((s) => (
                <button type="button" key={s.key} onClick={() => setService({ ...service, serviceLevel: s.key })} className={`rounded-lg border-2 p-4 text-left transition ${service.serviceLevel === s.key ? "border-brand bg-amber-50" : "border-slate-200 hover:border-slate-300"}`}>
                  <p className="font-semibold text-navy-900">{s.label}</p>
                  <p className="text-xs text-slate-500">{{ express: "Fastest, time-definite", standard: "Balanced speed & cost", economy: "Lowest cost, flexible", air: "Palletised air cargo", ocean: "FCL / LCL sea freight", road: "FTL / LTL trucking" }[s.key]}</p>
                </button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex items-center gap-2 rounded-md border border-slate-200 p-3 text-sm"><input type="checkbox" checked={service.doorToDoor} onChange={(e) => setService({ ...service, doorToDoor: e.target.checked })} /> Door-to-door delivery</label>
              <label className="flex items-center gap-2 rounded-md border border-slate-200 p-3 text-sm"><input type="checkbox" checked={service.pickupRequired} onChange={(e) => setService({ ...service, pickupRequired: e.target.checked })} /> Pickup required at origin</label>
            </div>
          </div>
        )}
        {step === 4 && (
          <div className="grid gap-4 text-sm sm:grid-cols-2">
            {[
              ["Contact", `${contact.name}${contact.company ? ` · ${contact.company}` : ""}\n${contact.email} · ${contact.phone}`],
              ["Route", `${origin.city}, ${origin.country} → ${dest.city}, ${dest.country}`],
              ["Shipment", `${SHIPMENT_TYPES.find((t) => t.key === shipment.shipmentType)?.label} · ${totals.n} pcs · ${totals.chargeable.toFixed(1)} kg chargeable`],
              ["Service", `${SERVICE_LEVELS.find((s) => s.key === service.serviceLevel)?.label}${service.doorToDoor ? " · Door-to-door" : ""}${service.pickupRequired ? " · Pickup" : ""}`],
              ["Declared value", `${shipment.currency} ${shipment.declaredValue || 0}`],
              ["Handling", [shipment.fragile && "Fragile", shipment.dangerousGoods && "Dangerous goods"].filter(Boolean).join(", ") || "Standard"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-slate-50 p-4">
                <p className="label">{k}</p>
                <p className="whitespace-pre-line font-medium text-navy-900">{v}</p>
              </div>
            ))}
            <p className="text-xs text-slate-500 sm:col-span-2">By submitting you agree to be contacted about this quote. No account will be created.</p>
          </div>
        )}
        {err && <p role="alert" className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <div className="mt-6 flex justify-between gap-3 border-t border-slate-100 pt-5">
          <button type="button" className="btn-outline" disabled={step === 0} onClick={() => { setErr(""); setStep(step - 1); }}>← Back</button>
          {step < STEPS.length - 1 ? (
            <button type="button" className="btn-navy" onClick={next}>Continue →</button>
          ) : (
            <button type="button" className="btn-primary" disabled={pending} onClick={submit}>{pending ? "Submitting…" : "Submit quote request"}</button>
          )}
        </div>
      </div>
    </div>
  );
}
