import { eq } from "drizzle-orm";
import { db } from "@/db";
import { websiteContent } from "@/db/schema";

export const CONTENT_DEFAULTS = {
  home: {
    heroTitle: "Global Shipping. Local Expertise.",
    heroSubtitle:
      "Meridancargo moves freight, parcels and critical shipments across 180+ countries by air, ocean and road — with customs expertise, real-time tracking and a dedicated team at every step.",
    stats: [
      { label: "Countries served", value: "180+" },
      { label: "Shipments delivered yearly", value: "2.4M" },
      { label: "On-time delivery rate", value: "98.6%" },
      { label: "Warehouse space (m²)", value: "450K" },
    ],
  },
  company: {
    name: "Meridancargo",
    tagline: "Global Shipping. Local Expertise.",
    founded: "2000",
    about:
      "Founded in 2000, Meridancargo has grown from a regional freight forwarder into an international logistics partner trusted by manufacturers, retailers and individuals worldwide. We combine a global network of hubs, warehouses and carrier partners with local teams who understand the customs, regulations and cultures of the markets we serve.",
    mission: "To make international trade simple, reliable and transparent for every business and individual we serve.",
  },
  contact: {
    phone: "+1 (800) 555-0147",
    emergencyPhone: "+1 (800) 555-0199",
    email: "support@meridancargo.online",
    salesEmail: "sales@meridancargo.online",
    address: "Meridan House, 200 Harbour Way, Rotterdam 3011, Netherlands",
    hours: "Mon–Fri 07:00–20:00 · Sat 08:00–14:00 (CET) · 24/7 emergency line",
  },
  announcement: { enabled: true, text: "Peak season notice: book ocean freight 14 days ahead for guaranteed space.", link: "/contact" },
  settings: { defaultCurrency: "USD", taxRate: 0, invoiceDueDays: 30, quoteValidityDays: 14 },
};

export type ContentKey = keyof typeof CONTENT_DEFAULTS;
export type ContentOf<K extends ContentKey> = (typeof CONTENT_DEFAULTS)[K];

export async function getContent<K extends ContentKey>(key: K): Promise<ContentOf<K>> {
  try {
    const [row] = await db.select().from(websiteContent).where(eq(websiteContent.key, key));
    if (row) return { ...CONTENT_DEFAULTS[key], ...(row.value as object) } as ContentOf<K>;
  } catch {
    /* fall back to defaults */
  }
  return CONTENT_DEFAULTS[key];
}
