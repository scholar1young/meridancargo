import Link from "next/link";

export default function Forbidden() {
  return (
    <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
      <p className="text-4xl">🔒</p>
      <h1 className="mt-3 text-xl font-bold text-navy-900">Access restricted</h1>
      <p className="mt-2 text-sm text-slate-600">Your role does not have permission to view this area. Contact a Super Admin if you need access.</p>
      <Link href="/admin" className="btn-navy mt-5">Back to dashboard</Link>
    </div>
  );
}
