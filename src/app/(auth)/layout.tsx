import type { ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@/components/Logo";

export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-navy-950 lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/air.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <Logo light />
          <div>
            <h2 className="text-4xl font-bold text-white">Global Shipping.<br />Local Expertise.</h2>
            <p className="mt-4 max-w-md text-slate-300">Secure access for Meridan Cargo customers and staff. Manage shipments, documents, invoices and support in one place.</p>
          </div>
          <p className="text-xs text-slate-400">© {new Date().getFullYear()} Meridan Cargo</p>
        </div>
      </div>
      <div className="flex flex-col bg-slate-50">
        <div className="flex items-center justify-between p-5 lg:hidden"><Logo /></div>
        <div className="flex flex-1 items-center justify-center px-4 py-10">
          <div className="w-full max-w-md">{children}</div>
        </div>
        <div className="p-5 text-center text-xs text-slate-500">
          <Link href="/" className="hover:underline">← Back to meridancargo.online</Link> · <Link href="/track" className="hover:underline">Track a shipment</Link>
        </div>
      </div>
    </div>
  );
}
