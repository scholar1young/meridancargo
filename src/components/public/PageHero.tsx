import type { ReactNode } from "react";

export function PageHero({ eyebrow, title, text, image, children }: { eyebrow: string; title: string; text?: string; image?: string; children?: ReactNode }) {
  return (
    <section className="relative isolate overflow-hidden bg-navy-900 py-14 md:py-20">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image && <img src={image} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-30" />}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-navy-950 to-navy-950/40" />
      <div className="container-x">
        <p className="eyebrow text-brand">{eyebrow}</p>
        <h1 className="mt-2 max-w-3xl text-3xl font-bold text-white sm:text-5xl">{title}</h1>
        {text && <p className="mt-4 max-w-2xl text-lg text-slate-300">{text}</p>}
        {children}
      </div>
    </section>
  );
}
