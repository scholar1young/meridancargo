import Link from "next/link";

export function Pager({ page, hasMore, params }: { page: number; hasMore: boolean; params: Record<string, string | undefined> }) {
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    sp.set("page", String(p));
    return `?${sp.toString()}`;
  };
  if (page === 1 && !hasMore) return null;
  return (
    <div className="mt-4 flex items-center justify-end gap-2 text-sm">
      {page > 1 && <Link href={href(page - 1)} className="btn-outline btn-sm">← Previous</Link>}
      <span className="text-slate-500">Page {page}</span>
      {hasMore && <Link href={href(page + 1)} className="btn-outline btn-sm">Next →</Link>}
    </div>
  );
}
