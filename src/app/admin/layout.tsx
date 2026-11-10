import type { ReactNode } from "react";
import { and, count, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { notifications, quotes, bookings, supportTickets, pickupRequests } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import type { Permission } from "@/lib/auth/permissions";
import { logoutAction } from "@/app/actions/auth";
import { AppShell, type NavSection, type NavItem } from "@/components/shell/AppShell";

export const dynamic = "force-dynamic";
export const metadata = {
  title: {
    default: "Meridancargo Operations Console",
    template: "%s | Meridancargo Admin",
  },
  robots: { index: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const me = await requireStaff();
  const [[{ n }], [{ q }], [{ b }], [{ t }], [{ p }]] = await Promise.all([
    db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, me.id), isNull(notifications.readAt))),
    db.select({ q: count() }).from(quotes).where(eq(quotes.status, "submitted")),
    db.select({ b: count() }).from(bookings).where(eq(bookings.status, "requested")),
    db.select({ t: count() }).from(supportTickets).where(eq(supportTickets.status, "open")),
    db.select({ p: count() }).from(pickupRequests).where(eq(pickupRequests.status, "requested")),
  ]);
  const item = (href: string, label: string, icon: string, perm?: Permission, badge?: number): NavItem | null => (!perm || me.permissions.has(perm) ? { href, label, icon, badge } : null);
  const sec = (title: string | undefined, items: (NavItem | null)[]): NavSection => ({ title, items: items.filter(Boolean) as NavItem[] });
  const sections = [
    sec(undefined, [item("/admin", "Dashboard", "📊")]),
    sec("Operations", [
      item("/admin/customers", "Customers", "🏢", "customers.view"),
      item("/admin/shipments", "Shipments", "📦", "shipments.view"),
      item("/admin/quotes", "Quotes", "💲", "quotes.view", q),
      item("/admin/bookings", "Bookings", "🗓️", "bookings.manage", b),
      item("/admin/tracking", "Tracking", "📡", "tracking.manage"),
      item("/admin/pickups", "Pickup Requests", "🚚", "pickups.manage", p),
      item("/admin/documents", "Documents", "📄", "documents.view"),
    ]),
    sec("Finance", [item("/admin/invoices", "Invoices", "🧾", "invoices.view"), item("/admin/payments", "Payments", "💳", "payments.view")]),
    sec("Customer care", [
      item("/admin/messages", "Messages", "💬", "messages.view"),
      item("/admin/tickets", "Support Tickets", "🛟", "support.manage", t),
      item("/admin/contacts", "Contact Inbox", "📥", "support.manage"),
      item("/admin/notifications", "Notifications", "🔔", undefined, n),
    ]),
    sec("Network & pricing", [item("/admin/locations", "Locations", "📍", "locations.manage"), item("/admin/services", "Services", "🧭", "services.manage"), item("/admin/rates", "Rates", "📐", "rates.manage")]),
    sec("Insights", [item("/admin/reports", "Reports", "📈", "reports.view")]),
    sec("Administration", [
      item("/admin/content", "Website Content", "🌐", "content.manage"),
      item("/admin/staff", "Staff", "👥", "staff.manage"),
      item("/admin/roles", "Roles & Permissions", "🔐", "roles.manage"),
      item("/admin/settings", "Settings", "⚙️", "settings.manage"),
      item("/admin/audit", "Audit Logs", "🧾", "audit.view"),
    ]),
  ].filter((s) => s.items.length);
  return (
    <AppShell variant="admin" sections={sections} userName={me.name} userMeta={me.roleName ?? "Staff"} notificationsHref="/admin/notifications" unread={n} logout={logoutAction}>
      {children}
    </AppShell>
  );
}
