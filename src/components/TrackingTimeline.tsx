import { fmtDate, fmtDateTime } from "@/lib/format";
import { shipmentStatusLabel } from "@/lib/constants";
import { StatusBadge } from "@/components/ui";

const MILESTONES = [
  { key: "created", label: "Created", includes: ["created", "booking_confirmed"] },
  { key: "picked_up", label: "Picked Up", includes: ["picked_up", "at_origin_facility", "export_processing", "customs_clearance"] },
  { key: "in_transit", label: "In Transit", includes: ["in_transit", "arrived_destination", "customs_processing"] },
  { key: "out_for_delivery", label: "Out for Delivery", includes: ["out_for_delivery"] },
  { key: "delivered", label: "Delivered", includes: ["delivered"] },
];

type Ev = { status: string; location: string | null; description: string | null; occurredAt: Date | string; isPublic?: boolean };

export function TrackingSummary(p: {
  trackingNumber: string;
  status: string;
  origin: string;
  destination: string;
  service: string;
  type: string;
  estimatedDelivery: string | null;
  actualDelivery: Date | string | null;
  currentLocation: string | null;
  updatedAt: Date | string;
}) {
  const exception = p.status === "exception";
  let idx = MILESTONES.findIndex((m) => m.includes.includes(p.status));
  if (exception) idx = 2;
  return (
    <div className="card overflow-hidden">
      <div className={`px-5 py-5 sm:px-7 ${exception ? "bg-red-700" : p.status === "delivered" ? "bg-emerald-700" : "bg-navy-900"} text-white`}>
        <p className="text-xs font-semibold uppercase tracking-wider text-white/70">Tracking number</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-xl font-bold tracking-wider sm:text-2xl">{p.trackingNumber}</p>
          <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">{shipmentStatusLabel(p.status)}</span>
        </div>
      </div>
      <div className="px-5 py-6 sm:px-7">
        <div className="relative flex justify-between">
          <div className="absolute left-4 right-4 top-4 h-1 rounded bg-slate-200" />
          <div className={`absolute left-4 top-4 h-1 rounded ${exception ? "bg-red-500" : "bg-brand"}`} style={{ width: `calc(${(Math.max(idx, 0) / (MILESTONES.length - 1)) * 100}% - 2rem)` }} />
          {MILESTONES.map((m, i) => (
            <div key={m.key} className="relative z-10 flex w-16 flex-col items-center text-center sm:w-24">
              <span className={`flex h-9 w-9 items-center justify-center rounded-full border-4 text-xs font-bold ${i <= idx ? (exception && i === idx ? "border-red-100 bg-red-500 text-white" : "border-amber-100 bg-brand text-navy-950") : "border-white bg-slate-200 text-slate-500"}`}>
                {i < idx || p.status === "delivered" ? "✓" : exception && i === idx ? "!" : i + 1}
              </span>
              <span className={`mt-2 text-[11px] font-semibold leading-tight sm:text-xs ${i <= idx ? "text-navy-900" : "text-slate-400"}`}>{m.label}</span>
            </div>
          ))}
        </div>
        <dl className="mt-8 grid grid-cols-2 gap-4 border-t border-slate-100 pt-6 text-sm md:grid-cols-4">
          {[
            ["Origin", p.origin],
            ["Destination", p.destination],
            ["Service", p.service],
            ["Shipment type", p.type],
            [p.actualDelivery ? "Delivered on" : "Estimated delivery", p.actualDelivery ? fmtDateTime(p.actualDelivery) : fmtDate(p.estimatedDelivery)],
            ["Current location", p.currentLocation ?? "—"],
            ["Last updated", fmtDateTime(p.updatedAt)],
            ["Status", <StatusBadge key="s" status={p.status} />],
          ].map(([k, v]) => (
            <div key={String(k)}>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{k}</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

export function TrackingHistory({ events, showVisibility = false }: { events: Ev[]; showVisibility?: boolean }) {
  if (!events.length) return <p className="text-sm text-slate-500">No tracking events yet.</p>;
  return (
    <ol className="relative ml-2 border-l-2 border-slate-200">
      {events.map((e, i) => (
        <li key={i} className="mb-6 ml-6 last:mb-0">
          <span className={`absolute -left-[9px] mt-1 h-4 w-4 rounded-full border-2 border-white ${i === 0 ? (e.status === "exception" ? "bg-red-500" : "bg-brand") : "bg-slate-300"}`} />
          <div className="flex flex-wrap items-center gap-2">
            <p className={`font-semibold ${e.status === "exception" ? "text-red-700" : "text-navy-900"}`}>{shipmentStatusLabel(e.status)}</p>
            {showVisibility && e.isPublic === false && <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">Internal</span>}
          </div>
          <p className="text-xs text-slate-500">
            {fmtDateTime(e.occurredAt)}
            {e.location ? ` · ${e.location}` : ""}
          </p>
          {e.description && <p className="mt-1 text-sm text-slate-600">{e.description}</p>}
        </li>
      ))}
    </ol>
  );
}
