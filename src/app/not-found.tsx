import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <Logo />
      <p className="mt-10 text-6xl font-extrabold text-navy-900">404</p>
      <h1 className="mt-2 text-xl font-bold text-navy-900">This page could not be found</h1>
      <p className="mt-2 text-sm text-slate-600">It may have moved, or you may not have access to it.</p>
      <div className="mt-6 flex gap-3"><Link href="/" className="btn-navy">Home</Link><Link href="/track" className="btn-outline">Track a shipment</Link></div>
    </div>
  );
}
