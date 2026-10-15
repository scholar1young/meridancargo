import Link from "next/link";

export function Logo({ light = false, href = "/" }: { light?: boolean; href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="Meridancargo home">
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden>
        <circle cx="20" cy="20" r="18" fill="none" stroke={light ? "#fff" : "#0b1f3a"} strokeWidth="2.5" />
        <path d="M2 20h36M20 2c6 5 9 11 9 18s-3 13-9 18c-6-5-9-11-9-18s3-13 9-18z" fill="none" stroke={light ? "#fff" : "#0b1f3a"} strokeWidth="2" />
        <path d="M8 28 L20 12 L32 28" fill="none" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className={`text-lg font-extrabold leading-none tracking-tight ${light ? "text-white" : "text-navy-900"}`}>
        MERIDANCARGO
      </span>
    </Link>
  );
}
