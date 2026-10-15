import "server-only";
import { and, eq, gte, ilike, lte, type SQL } from "drizzle-orm";
import { shipments } from "@/db/schema";

export type ReportFilters = { from?: string; to?: string; customer?: string; service?: string; status?: string; origin?: string; destination?: string };

export function shipmentFilterSql(f: ReportFilters): SQL | undefined {
  const c: SQL[] = [];
  if (f.from && /^\d{4}-\d{2}-\d{2}$/.test(f.from)) c.push(gte(shipments.createdAt, new Date(f.from)));
  if (f.to && /^\d{4}-\d{2}-\d{2}$/.test(f.to)) c.push(lte(shipments.createdAt, new Date(f.to + "T23:59:59Z")));
  if (f.customer && /^[0-9a-f-]{36}$/i.test(f.customer)) c.push(eq(shipments.customerId, f.customer));
  if (f.service) c.push(eq(shipments.serviceLevel, f.service));
  if (f.status) c.push(eq(shipments.status, f.status));
  if (f.origin) c.push(ilike(shipments.originCountry, `%${f.origin}%`));
  if (f.destination) c.push(ilike(shipments.destinationCountry, `%${f.destination}%`));
  return c.length ? and(...c) : undefined;
}

export function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    let s = v instanceof Date ? v.toISOString() : String(v ?? "");
    if (/^[=+\-@]/.test(s)) s = "'" + s; // CSV injection guard
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}
