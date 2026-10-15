"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Logo } from "@/components/Logo";

export type NavItem = { href: string; label: string; icon: string; badge?: number };
export type NavSection = { title?: string; items: NavItem[] };

export function AppShell({
  variant,
  sections,
  userName,
  userMeta,
  notificationsHref,
  unread,
  logout,
  children,
}: {
  variant: "portal" | "admin";
  sections: NavSection[];
  userName: string;
  userMeta: string;
  notificationsHref: string;
  unread: number;
  logout: () => Promise<void>;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const root = variant === "admin" ? "/admin" : "/portal";
  const isActive = (h: string) => (h === root ? path === root : path === h || path.startsWith(h + "/"));
  const dark = variant === "admin";
  const side = (
    <aside className={`flex h-full w-64 flex-col ${dark ? "bg-navy-950 text-slate-300" : "border-r border-slate-200 bg-white text-slate-700"}`}>
      <div className={`flex h-16 items-center px-5 ${dark ? "border-b border-white/10" : "border-b border-slate-100"}`}>
        <Logo light={dark} href={root} />
      </div>
      <div className={`px-5 py-2 text-[10px] font-bold uppercase tracking-[0.2em] ${dark ? "text-brand" : "text-brand-dark"}`}>{variant === "admin" ? "Operations Console" : "Customer Portal"}</div>
      <nav className="flex-1 overflow-y-auto px-3 pb-6">
        {sections.map((s, i) => (
          <div key={i} className="mt-3">
            {s.title && <p className={`px-3 pb-1 text-[10px] font-bold uppercase tracking-wider ${dark ? "text-slate-500" : "text-slate-400"}`}>{s.title}</p>}
            {s.items.map((n) => {
              const a = isActive(n.href);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  onClick={() => setOpen(false)}
                  className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition ${
                    a ? (dark ? "bg-white/10 text-white" : "bg-navy-900 text-white") : dark ? "hover:bg-white/5 hover:text-white" : "hover:bg-slate-100"
                  }`}
                >
                  <span className="w-5 text-center">{n.icon}</span>
                  <span className="flex-1">{n.label}</span>
                  {!!n.badge && <span className="rounded-full bg-brand px-1.5 text-[10px] font-bold text-navy-950">{n.badge}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </aside>
  );
  return (
    <div className="flex min-h-screen bg-slate-100">
      <div className="sticky top-0 hidden h-screen lg:block">{side}</div>
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="h-full">{side}</div>
          <button aria-label="Close menu" className="flex-1 bg-black/40" onClick={() => setOpen(false)} />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className={`sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b px-4 sm:px-6 ${dark ? "border-slate-200 bg-white" : "border-slate-200 bg-white"}`}>
          <button className="rounded p-2 lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
          <div className="hidden text-sm text-slate-500 sm:block">{variant === "admin" ? "Meridancargo · Internal Operations" : "Meridancargo · Customer Portal"}</div>
          <div className="flex items-center gap-3">
            <Link href={notificationsHref} className="relative rounded-full p-2 hover:bg-slate-100" aria-label="Notifications">
              🔔
              {unread > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
            </Link>
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-navy-900">{userName}</p>
              <p className="text-xs text-slate-500">{userMeta}</p>
            </div>
            <form action={logout}>
              <button className="btn-outline btn-sm">Sign out</button>
            </form>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
