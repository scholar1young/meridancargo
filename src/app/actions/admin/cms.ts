"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { locations, services, rates, faqs, testimonials, websiteContent } from "@/db/schema";
import { assertStaff } from "@/lib/auth/guards";
import { safe, userError, formObject, checkbox, type ActionState } from "@/lib/action";
import { audit } from "@/lib/audit";
import { CONTENT_DEFAULTS, type ContentKey } from "@/lib/content";

const lines = (v?: string) => (v ?? "").split("\n").map((s) => s.trim()).filter(Boolean);

export async function saveLocationAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("locations.manage");
    const o = formObject(fd);
    const d = z.object({ type: z.enum(["office", "warehouse", "hub", "pickup_point", "service_area"]), name: z.string().trim().min(2).max(160), region: z.string().trim().min(2).max(60), country: z.string().trim().min(2).max(80), city: z.string().trim().min(1).max(80), address: z.string().max(300).optional(), phone: z.string().max(50).optional(), email: z.string().max(160).optional(), hours: z.string().max(160).optional() }).parse(o);
    const values = { ...d, address: d.address || null, phone: d.phone || null, email: d.email || null, hours: d.hours || null, active: checkbox(fd, "active"), deliveryArea: checkbox(fd, "deliveryArea") };
    const [duplicate] = await db
      .select({ id: locations.id })
      .from(locations)
      .where(
        and(
          sql`lower(btrim(${locations.type})) = ${d.type.trim().toLowerCase()}`,
          sql`lower(btrim(${locations.name})) = ${d.name.trim().toLowerCase()}`,
          sql`lower(btrim(${locations.region})) = ${d.region.trim().toLowerCase()}`,
          sql`lower(btrim(${locations.country})) = ${d.country.trim().toLowerCase()}`,
          sql`lower(btrim(${locations.city})) = ${d.city.trim().toLowerCase()}`,
          sql`lower(btrim(coalesce(${locations.address}, ''))) = ${(d.address ?? "").trim().toLowerCase()}`,
          o.id ? sql`${locations.id} <> ${o.id}` : undefined,
        ),
      )
      .limit(1);

    if (duplicate) {
      userError("A location with the same type, name, region, country, city and address already exists.");
    }
    if (o.id) await db.update(locations).set(values).where(eq(locations.id, o.id));
    else await db.insert(locations).values(values);
    await audit({ actor: me, action: o.id ? "location.updated" : "location.created", entity: "location", entityId: o.id, newValue: values });
    revalidatePath("/admin/locations");
    return { ok: true, message: "Location saved." };
  });
}

export async function deleteRowAction(fd: FormData) {
  const kind = String(fd.get("kind"));
  const id = String(fd.get("id"));
  const map = { location: [locations, "locations.manage", "/admin/locations"], faq: [faqs, "content.manage", "/admin/content"], testimonial: [testimonials, "content.manage", "/admin/content"] } as const;
  const entry = map[kind as keyof typeof map];
  if (!entry) return;
  const me = await assertStaff(entry[1]);
  await db.delete(entry[0]).where(eq(entry[0].id, id));
  await audit({ actor: me, action: `${kind}.deleted`, entity: kind, entityId: id });
  revalidatePath(entry[2]);
}

export async function saveServiceAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("services.manage");
    const o = formObject(fd);
    const d = z.object({ name: z.string().trim().min(2).max(120), slug: z.string().trim().regex(/^[a-z0-9-]+$/, "Slug: lowercase letters, numbers and dashes").max(80), icon: z.string().max(16).optional(), image: z.string().max(255).optional(), shortDescription: z.string().trim().min(5).max(300), description: z.string().trim().min(10).max(5000), sortOrder: z.coerce.number().int().default(0) }).parse(o);
    const values = { ...d, icon: d.icon || null, image: d.image || null, benefits: lines(o.benefits), process: lines(o.process), suitableFor: lines(o.suitableFor), active: checkbox(fd, "active"), featured: checkbox(fd, "featured") };
    const [dupe] = await db.select({ id: services.id }).from(services).where(eq(services.slug, d.slug));
    if (dupe && dupe.id !== o.id) userError("Slug already in use.");
    if (o.id) await db.update(services).set(values).where(eq(services.id, o.id));
    else await db.insert(services).values(values);
    await audit({ actor: me, action: o.id ? "service.updated" : "service.created", entity: "service", entityId: o.id, newValue: { name: d.name, slug: d.slug } });
    revalidatePath("/admin/services");
    return { ok: true, message: "Service saved." };
  });
}

export async function saveRateAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("rates.manage");
    const o = formObject(fd);
    const n = z.coerce.number().min(0).max(1e7);
    const d = z.object({ name: z.string().trim().min(2).max(120), baseFee: n, perKg: n, minCharge: n, fuelSurchargePct: z.coerce.number().min(0).max(100), volumetricDivisor: z.coerce.number().int().min(500).max(10000), fragileSurcharge: n, dangerousGoodsSurcharge: n, currency: z.string().length(3), transitDaysMin: z.coerce.number().int().min(0).max(120), transitDaysMax: z.coerce.number().int().min(0).max(120) }).parse(o);
    const [prev] = await db.select().from(rates).where(eq(rates.id, o.id ?? ""));
    if (!prev) userError("Rate not found.");
    await db.update(rates).set({ ...d, active: checkbox(fd, "active"), updatedAt: new Date() }).where(eq(rates.id, prev.id));
    await audit({ actor: me, action: "rate.updated", entity: "rate", entityId: prev.id, previousValue: prev, newValue: d });
    revalidatePath("/admin/rates");
    return { ok: true, message: `${d.name} rate saved.` };
  });
}

export async function saveFaqAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("content.manage");
    const o = formObject(fd);
    const d = z.object({ question: z.string().trim().min(5).max(500), answer: z.string().trim().min(5).max(5000), category: z.string().trim().min(2).max(48), sortOrder: z.coerce.number().int().default(0) }).parse(o);
    const values = { ...d, active: checkbox(fd, "active") };
    const [duplicate] = await db
      .select({ id: faqs.id })
      .from(faqs)
      .where(
        and(
          sql`lower(btrim(${faqs.question})) = ${d.question.trim().toLowerCase()}`,
          o.id ? sql`${faqs.id} <> ${o.id}` : undefined,
        ),
      )
      .limit(1);

    if (duplicate) {
      userError("An FAQ with this question already exists.");
    }
    if (o.id) await db.update(faqs).set(values).where(eq(faqs.id, o.id));
    else await db.insert(faqs).values(values);
    await audit({ actor: me, action: o.id ? "faq.updated" : "faq.created", entity: "faq", entityId: o.id });
    revalidatePath("/admin/content");
    return { ok: true, message: "FAQ saved." };
  });
}

export async function saveTestimonialAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const me = await assertStaff("content.manage");
    const o = formObject(fd);
    const d = z.object({ name: z.string().trim().min(2).max(160), role: z.string().max(160).optional(), company: z.string().max(160).optional(), quote: z.string().trim().min(10).max(2000), rating: z.coerce.number().int().min(1).max(5).default(5), sortOrder: z.coerce.number().int().default(0) }).parse(o);
    const values = { ...d, role: d.role || null, company: d.company || null, active: checkbox(fd, "active") };
    const [duplicate] = await db
      .select({ id: testimonials.id })
      .from(testimonials)
      .where(
        and(
          sql`lower(btrim(${testimonials.name})) = ${d.name.trim().toLowerCase()}`,
          sql`lower(btrim(coalesce(${testimonials.company}, ''))) = ${(d.company ?? "").trim().toLowerCase()}`,
          sql`lower(btrim(${testimonials.quote})) = ${d.quote.trim().toLowerCase()}`,
          o.id ? sql`${testimonials.id} <> ${o.id}` : undefined,
        ),
      )
      .limit(1);

    if (duplicate) {
      userError("This testimonial already exists.");
    }
    if (o.id) await db.update(testimonials).set(values).where(eq(testimonials.id, o.id));
    else await db.insert(testimonials).values(values);
    await audit({ actor: me, action: o.id ? "testimonial.updated" : "testimonial.created", entity: "testimonial", entityId: o.id });
    revalidatePath("/admin/content");
    return { ok: true, message: "Testimonial saved." };
  });
}

/** Saves a website content block. Values are coerced to the shape of CONTENT_DEFAULTS. */
export async function saveContentAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return safe(async () => {
    const o = formObject(fd);
    const key = o.key as ContentKey;
    if (!(key in CONTENT_DEFAULTS)) userError("Unknown content block.");
    const me = await assertStaff(key === "settings" ? "settings.manage" : "content.manage");
    const defaults = CONTENT_DEFAULTS[key] as Record<string, unknown>;
    const value: Record<string, unknown> = {};
    for (const [k, def] of Object.entries(defaults)) {
      if (typeof def === "boolean") value[k] = checkbox(fd, k);
      else if (typeof def === "number") value[k] = Number(o[k] ?? def) || 0;
      else if (Array.isArray(def)) value[k] = lines(o[k]).map((l) => { const [v, ...rest] = l.split("|"); return { value: v.trim(), label: rest.join("|").trim() }; });
      else value[k] = z.string().max(5000).parse(o[k] ?? "");
    }
    const [prev] = await db.select().from(websiteContent).where(eq(websiteContent.key, key));
    await db.insert(websiteContent).values({ key, value, updatedById: me.id }).onConflictDoUpdate({ target: websiteContent.key, set: { value, updatedById: me.id, updatedAt: new Date() } });
    await audit({ actor: me, action: key === "settings" ? "settings.updated" : "content.updated", entity: "website_content", entityId: key, previousValue: prev?.value, newValue: value });
    revalidatePath("/", "layout");
    return { ok: true, message: "Saved. Changes are live on the website." };
  });
}
