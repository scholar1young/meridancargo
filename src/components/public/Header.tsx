"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/Logo";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/services", label: "Services" },
  { href: "/shipping", label: "Shipping" },
  { href: "/track", label: "Track Shipment" },
  { href: "/locations", label: "Locations" },
  { href: "/faq", label: "Resources / FAQ" },
  { href: "/contact", label: "Contact" },
];

export function Header({ phone, announcement, portalHref }: { phone: string; announcement?: { text: string; link?: string } | null; portalHref: string | null }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  return (
    <header className="sticky top-0 z-40 bg-white shadow-sm">
      {announcement && (
        <div className="bg-brand px-4 py-1.5 text-center text-xs font-semibold text-navy-950">
          {announcement.text}{" "}
          {announcement.link && (
            <Link href={announcement.link} className="underline">
              Learn more
            </Link>
          )}
        </div>
      )}
      <div className="hidden bg-navy-950 text-xs text-slate-300 md:block">
        <div className="container-x flex h-9 items-center justify-between">
          <span>Serving 180+ countries · Air · Ocean · Road · Express</span>
          <div className="flex items-center gap-5">
            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="hover:text-white">📞 {phone}</a>
            <Link href="/contact" className="hover:text-white">Support</Link>
            <Link href={portalHref ?? "/login"} className="font-semibold text-white hover:text-brand">
              {portalHref ? "My Portal →" : "Customer Login"}
            </Link>
          </div>
        </div>
      </div>
      <div className="container-x flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav className="hidden items-center gap-1 xl:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`rounded px-2.5 py-2 text-sm font-medium transition ${active(n.href) ? "text-navy-900 underline decoration-brand decoration-2 underline-offset-8" : "text-slate-600 hover:text-navy-900"}`}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Link href="/track" className="btn-outline">Track</Link>
          <Link href="/quote" className="btn-primary">Get a Quote</Link>
        </div>
        <button className="rounded p-2 text-navy-900 xl:hidden" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>
      {open && (
        <nav className="border-t border-slate-200 bg-white xl:hidden" aria-label="Mobile">
          <div className="container-x grid gap-1 py-3">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className={`rounded px-3 py-2.5 text-sm font-medium ${active(n.href) ? "bg-slate-100 text-navy-900" : "text-slate-700"}`}>
                {n.label}
              </Link>
            ))}
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Link href="/quote" onClick={() => setOpen(false)} className="btn-primary">Get a Quote</Link>
              <Link href={portalHref ?? "/login"} onClick={() => setOpen(false)} className="btn-navy">{portalHref ? "My Portal" : "Customer Login"}</Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
