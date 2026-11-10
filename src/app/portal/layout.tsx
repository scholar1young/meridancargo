import type { ReactNode } from "react";
import { and, count, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { notifications, customerProfiles, messages, messageThreads } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { logoutAction } from "@/app/actions/auth";
import { AppShell, type NavSection } from "@/components/shell/AppShell";

export const dynamic = "force-dynamic";
export const metadata = {
  title: {
    default: "Meridancargo Customer Portal",
    template: "%s | Meridancargo Portal",
  },
  robots: { index: false },
};

export default async function PortalLayout({ children }: { children: ReactNode }) {
  const me = await requireCustomer();
  const [[{ n }], [profile], [{ m }]] = await Promise.all([
    db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, me.id), isNull(notifications.readAt))),
    db.select().from(customerProfiles).where(eq(customerProfiles.userId, me.id)),
    db.select({ m: count() }).from(messages).innerJoin(messageThreads, eq(messageThreads.id, messages.threadId)).where(and(eq(messageThreads.customerId, me.id), eq(messages.fromStaff, true), isNull(messages.readAt))),
  ]);
  const sections: NavSection[] = [
    { items: [{ href: "/portal", label: "Overview", icon: "🏠" }] },
    {
      title: "Shipments",
      items: [
        { href: "/portal/shipments", label: "My Shipments", icon: "📦" },
        { href: "/portal/track", label: "Track Shipment", icon: "📡" },
        { href: "/portal/book", label: "Book Shipment", icon: "🗓️" },
        { href: "/portal/pickups", label: "Pickup Requests", icon: "🚚" },
      ],
    },
    {
      title: "Commercial",
      items: [
        { href: "/portal/quotes", label: "My Quotes", icon: "💲" },
        { href: "/portal/invoices", label: "Invoices", icon: "🧾" },
        { href: "/portal/documents", label: "Documents", icon: "📄" },
      ],
    },
    {
      title: "Communication",
      items: [
        { href: "/portal/messages", label: "Messages", icon: "💬", badge: m },
        { href: "/portal/notifications", label: "Notifications", icon: "🔔", badge: n },
        { href: "/portal/support", label: "Support", icon: "🛟" },
      ],
    },
    { title: "Account", items: [{ href: "/portal/profile", label: "Profile & Security", icon: "👤" }] },
  ];
  return (
    <AppShell variant="portal" sections={sections} userName={me.name} userMeta={`${profile?.companyName ?? "Customer"} · ${profile?.accountNumber ?? ""}`} notificationsHref="/portal/notifications" unread={n} logout={logoutAction}>
      {children}
    </AppShell>
  );
}
