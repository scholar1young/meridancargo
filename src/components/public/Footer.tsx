import Link from "next/link";
import { Logo } from "@/components/Logo";

export function Footer({ contact }: { contact: { phone: string; emergencyPhone: string; email: string; address: string; hours: string } }) {
  const col = (title: string, links: [string, string][]) => (
    <div>
      <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-white">{title}</h3>
      <ul className="space-y-2 text-sm">
        {links.map(([l, h]) => (
          <li key={h + l}>
            <Link href={h} className="text-slate-400 hover:text-white">{l}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <footer className="bg-navy-950 text-slate-400">
      <div className="container-x grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Logo light />
          <p className="mt-4 max-w-sm text-sm leading-relaxed">International freight forwarding, express courier, customs brokerage and warehousing — connecting businesses and people across 180+ countries since 1998.</p>
          <div className="mt-5 space-y-1 text-sm">
            <p>📍 {contact.address}</p>
            <p>📞 {contact.phone} · 🚨 24/7 {contact.emergencyPhone}</p>
            <p>✉️ {contact.email}</p>
          </div>
        </div>
        {col("Services", [["Air Freight", "/services/air-freight"], ["Ocean Freight", "/services/ocean-freight"], ["Road Freight", "/services/road-freight"], ["Express Courier", "/services/express-courier"], ["Customs Clearance", "/services/customs-clearance"], ["Warehousing", "/services/warehousing"]])}
        {col("Ship with us", [["Track Shipment", "/track"], ["Get a Quote", "/quote"], ["Request a Shipment", "/shipping#book"], ["Shipping Guide", "/shipping"], ["Locations", "/locations"], ["FAQ", "/faq"]])}
        {col("Company", [["About Meridian", "/about"], ["Contact Us", "/contact"], ["Business Accounts", "/contact?type=account_request"], ["Customer Login", "/login"]])}
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col gap-2 py-5 text-xs sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} Meridancargo. All rights reserved.</p>
          <p>Customer portal accounts are issued by Meridancargo to verified customers only.</p>
        </div>
      </div>
    </footer>
  );
}
