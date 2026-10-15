import Link from "next/link";
import type { ReactNode } from "react";
import { humanize } from "@/lib/constants";
import { shipmentStatusLabel } from "@/lib/constants";

const TONES: Record<string, string> = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  blue: "bg-sky-50 text-sky-700 ring-sky-600/20",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
  red: "bg-red-50 text-red-700 ring-red-600/20",
  slate: "bg-slate-100 text-slate-700 ring-slate-500/20",
  navy: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
};

const STATUS_TONE: Record<string, keyof typeof TONES> = {
  delivered: "green", paid: "green", completed: "green", active: "green", accepted: "green", resolved: "green", approved: "green", converted: "green", sent: "green", logged: "slate",
  in_transit: "blue", out_for_delivery: "blue", arrived_destination: "blue", picked_up: "blue", quoted: "blue", issued: "blue", in_progress: "blue", assigned: "blue", booking_confirmed: "blue",
  submitted: "amber", under_review: "amber", pending: "amber", pending_payment: "amber", partially_paid: "amber", requested: "amber", open: "amber", waiting_customer: "amber", customs_processing: "amber", customs_clearance: "amber", export_processing: "amber", new: "amber", queued: "amber",
  exception: "red", overdue: "red", failed: "red", rejected: "red", suspended: "red", disabled: "red", cancelled: "slate", declined: "red", expired: "slate", refunded: "slate",
  created: "slate", at_origin_facility: "navy", draft: "slate", closed: "slate",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const tone = TONES[STATUS_TONE[status] ?? "slate"];
  const text = label ?? (shipmentStatusLabel(status) !== status ? shipmentStatusLabel(status) : humanize(status));
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${tone}`}>{text}</span>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, actions, children, className = "", bodyClass = "p-5" }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClass?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">{title}</h2>
          {actions}
        </header>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, hint, href, tone = "navy" }: { label: string; value: ReactNode; hint?: ReactNode; href?: string; tone?: "navy" | "amber" | "red" | "green" }) {
  const bar = { navy: "bg-navy-700", amber: "bg-brand", red: "bg-red-500", green: "bg-emerald-500" }[tone];
  const inner = (
    <div className="card relative overflow-hidden p-4 transition hover:shadow-md">
      <span className={`absolute inset-y-0 left-0 w-1 ${bar}`} />
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-navy-900">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-xl">📦</div>
      <p className="font-semibold text-slate-800">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Field({ label, children, hint, className = "" }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function DL({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{k}</dt>
          <dd className="mt-0.5 text-sm text-slate-900">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function TableWrap({ children }: { children: ReactNode }) {
  return <div className="card overflow-x-auto">{children}</div>;
}

export function Select({ name, options, defaultValue, className = "input", required }: { name: string; options: readonly (string | { key: string; label: string })[]; defaultValue?: string | null; className?: string; required?: boolean }) {
  return (
    <select name={name} defaultValue={defaultValue ?? undefined} className={className} required={required}>
      {options.map((o) => {
        const k = typeof o === "string" ? o : o.key;
        const l = typeof o === "string" ? humanize(o) : o.label;
        return (
          <option key={k} value={k}>
            {l}
          </option>
        );
      })}
    </select>
  );
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <form className="card mb-4 flex flex-wrap items-end gap-3 p-3">{children}</form>;
}
