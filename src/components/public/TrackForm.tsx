"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function TrackForm({ defaultValue = "", variant = "light", action = "/track" }: { defaultValue?: string; variant?: "light" | "hero"; action?: string }) {
  const [value, setValue] = useState(defaultValue);
  const [err, setErr] = useState("");
  const router = useRouter();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const v = value.trim().toUpperCase();
        if (!v) return setErr("Please enter a tracking number.");
        if (!/^MER-\d{4}-[A-Z0-9]{8}$/.test(v)) return setErr("Tracking numbers look like MER-2026-AB12CD3E.");
        setErr("");
        router.push(`${action}?number=${encodeURIComponent(v)}`);
      }}
      className="w-full"
    >
      <label htmlFor="tracking" className={`label ${variant === "hero" ? "text-slate-600" : ""}`}>Tracking Number</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="tracking"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="MER-2026-XXXXXXXX"
          autoComplete="off"
          inputMode="text"
          className="input h-12 flex-1 font-mono text-base uppercase tracking-wider"
        />
        <button className="btn-primary h-12 px-6 text-base">Track Shipment</button>
      </div>
      {err && <p className="mt-1.5 text-sm text-red-600">{err}</p>}
    </form>
  );
}
