/**
 * Platform bootstrap.
 * ─────────────────────────────────────────────────────────────
 * ensureSetup() runs at server start and ensures the production
 * database structure, RBAC configuration and default catalog
 * content are available.
 *
 * Demo users and demo operational data are not created by the
 * application bootstrap.
 */
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import * as t from "@/db/schema";
import { ROLE_DEFS, PERMISSIONS } from "./auth/permissions";
import { hashPassword } from "./auth/password";
import { generateTrackingNumber, generateReference, generateAccountNumber } from "./ids";
import { SHIPMENT_STATUSES, type ShipmentStatus } from "./constants";
import { CONTENT_DEFAULTS } from "./content";
import { simplePdf } from "./pdf";
import { saveBuffer } from "./storage";
import { packageTotals, estimatePrice } from "./pricing";

const days = (n: number) => new Date(Date.now() + n * 86400000);
const iso = (d: Date) => d.toISOString().slice(0, 10);

export async function ensureSetup() {
  await db.execute(sql`
    CREATE OR REPLACE FUNCTION mc_prevent_tracking_change() RETURNS trigger AS $$
    BEGIN
      IF NEW.tracking_number IS DISTINCT FROM OLD.tracking_number THEN
        RAISE EXCEPTION 'tracking_number is immutable';
      END IF;
      RETURN NEW;
    END; $$ LANGUAGE plpgsql;`);
  await db.execute(sql`DROP TRIGGER IF EXISTS mc_tracking_immutable ON shipments;`);
  await db.execute(sql`CREATE TRIGGER mc_tracking_immutable BEFORE UPDATE ON shipments FOR EACH ROW EXECUTE FUNCTION mc_prevent_tracking_change();`);

  // Permissions & roles (idempotent)
  for (const [key, description] of Object.entries(PERMISSIONS)) {
    await db.insert(t.permissions).values({ key, description }).onConflictDoNothing();
  }
  const permRows = await db.select().from(t.permissions);
  const existingRoles = await db.select().from(t.roles);
  for (const r of ROLE_DEFS) {
    if (existingRoles.find((x) => x.key === r.key)) continue;
    const [role] = await db.insert(t.roles).values({ key: r.key, name: r.name, description: r.description, isSystem: true }).returning();
    const ids = permRows.filter((p) => (r.permissions as string[]).includes(p.key)).map((p) => ({ roleId: role.id, permissionId: p.id }));
    if (ids.length) await db.insert(t.rolePermissions).values(ids).onConflictDoNothing();
  }

    // Production-safe initial admin bootstrap.
  // We check specifically for staff accounts rather than total users.
  const [{ staffCount }] = await db
    .select({ staffCount: sql<number>`count(*)::int` })
    .from(t.users)
    .where(eq(t.users.userType, "staff"));

  const roles = await db.select().from(t.roles);
  const roleId = (k: string) => roles.find((r) => r.key === k)!.id;

  if (staffCount === 0) {
    const adminEmail = process.env.INITIAL_ADMIN_EMAIL;
    const adminPass = process.env.INITIAL_ADMIN_PASSWORD;

    if (!adminEmail || !adminPass) {
      throw new Error(
        "INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD are required to create the initial admin."
      );
    }

    const [admin] = await db
      .insert(t.users)
      .values({
        email: adminEmail,
        name: "Meridian Administrator",
        userType: "staff",
        roleId: roleId("super_admin"),
        status: "active",
        mustChangePassword: true,
        passwordHash: await hashPassword(adminPass),
      })
      .returning();

    await db.insert(t.adminProfiles).values({
      userId: admin.id,
      title: "Administrator",
      department: "Administration",
    });

    console.info("[setup] initial super admin created:", adminEmail);
  }

  // Production-safe default website content.
  for (const [key, value] of Object.entries(CONTENT_DEFAULTS)) {
    await db
      .insert(t.websiteContent)
      .values({ key, value })
      .onConflictDoNothing();
  }

  // Production catalog defaults.
  // These are inserted only when they do not already exist.
  await seedCatalog();

  // Demo users/data are intentionally NOT seeded during application startup.
}


async function seedCatalog() {
  const svc = (slug: string, name: string, icon: string, image: string, short: string, description: string, benefits: string[], process: string[], suitableFor: string[], featured = false) => ({ slug, name, icon, image, shortDescription: short, description, benefits, process, suitableFor, featured });
  const list = [
    svc("air-freight", "Air Freight", "✈", "/images/air.jpg", "Priority, consolidated and charter air cargo to 180+ countries.", "Meridian Air Freight connects you with major cargo airlines and our own gateway hubs to move time-critical cargo quickly and securely. Choose from next-flight-out, consolidated or deferred services, with full customs handling at origin and destination.", ["Next-flight-out and deferred options", "Temperature-controlled & high-value handling", "IATA-certified dangerous goods specialists", "Real-time milestone tracking"], ["Booking & space confirmation", "Pickup and export screening", "Airline handover & flight", "Import clearance and delivery"], ["Manufacturers with urgent spare parts", "Pharmaceutical & healthcare", "High-value electronics", "Fashion & seasonal retail"], true),
    svc("ocean-freight", "Ocean Freight", "⚓", "/images/ocean.jpg", "FCL and LCL sea freight on every major trade lane.", "Cost-efficient full-container (FCL) and less-than-container (LCL) ocean shipping with weekly sailings across Asia, Europe, the Americas, Africa and the Middle East. We handle booking, documentation, port operations and inland haulage.", ["Weekly LCL consolidations", "Guaranteed space in peak season", "Reefer & out-of-gauge equipment", "Bill of lading and customs managed for you"], ["Container booking", "Container loading / consolidation", "Ocean transit with vessel tracking", "Port clearance and final delivery"], ["Importers & exporters", "Retail supply chains", "Heavy industry", "Project cargo"], true),
    svc("road-freight", "Road Freight", "🚚", "/images/road.jpg", "FTL, LTL and cross-border trucking networks.", "Flexible full-truckload and groupage road services across continental networks, with dedicated cross-border teams for smooth transit through customs checkpoints.", ["Scheduled groupage departures", "Dedicated and express trucks", "GPS-tracked fleet", "Cross-border customs support"], ["Collection scheduling", "Loading & securing", "Linehaul transit", "Delivery and proof of delivery"], ["Regional distributors", "Manufacturing supply", "Retail replenishment"], true),
    svc("express-courier", "Express Courier", "⚡", "/images/air.jpg", "Time-definite door-to-door parcels and documents.", "Fast, reliable delivery of documents and parcels with time-definite options and signature on delivery.", ["Next-day and time-definite options", "Signature on delivery", "Customs-cleared documentation", "Doorstep pickup"], ["Book online or via portal", "Courier pickup", "Express network transit", "Signed delivery"], ["Legal & financial firms", "E-commerce sellers", "Individuals sending gifts or documents"], true),
    svc("freight-forwarding", "Freight Forwarding", "🌐", "/images/hero.jpg", "End-to-end multimodal forwarding managed by experts.", "We design and manage the optimal route for your cargo across air, ocean, rail and road, negotiating carrier rates and coordinating every handover.", ["Multimodal route optimisation", "Carrier-neutral pricing", "Single point of contact", "Consolidated documentation"], ["Requirements review", "Route & carrier planning", "Execution & monitoring", "Delivery & reporting"], ["Growing exporters", "Businesses entering new markets", "Project logistics"], true),
    svc("customs-clearance", "Customs Clearance", "🛃", "/images/warehouse.jpg", "Licensed brokerage for smooth import and export.", "Our licensed customs brokers prepare declarations, classify goods, calculate duties and liaise with authorities so your cargo clears without delay.", ["HS classification & duty calculation", "Licensed customs brokers", "Pre-clearance to reduce dwell time", "Compliance advisory"], ["Document review", "Declaration filing", "Duty & tax payment", "Release and delivery"], ["Importers & exporters", "E-commerce cross-border sellers", "Regulated goods"], true),
    svc("warehousing", "Warehousing", "🏭", "/images/warehouse.jpg", "Secure bonded and contract warehousing worldwide.", "450,000 m² of secure, climate-controlled warehouse space with inventory management, pick & pack and bonded storage.", ["Bonded & free-zone storage", "WMS with live inventory", "Pick, pack & kitting", "24/7 CCTV & security"], ["Inbound receiving", "Storage & inventory control", "Order processing", "Outbound dispatch"], ["Retailers", "Distributors", "Manufacturers"], true),
    svc("door-to-door", "Door-to-Door Delivery", "🚪", "/images/road.jpg", "One booking from pickup to final doorstep.", "A single, fully managed service covering pickup, export, international transit, clearance and final delivery.", ["One price, one contact", "Duties handled (DDP available)", "Pickup and final delivery included", "Full visibility"], ["Pickup", "Export & international transit", "Clearance", "Doorstep delivery"], ["Small businesses", "Individuals relocating", "E-commerce"], true),
    svc("last-mile-delivery", "Last-Mile Delivery", "📦", "/images/road.jpg", "Reliable final-mile delivery in urban and rural areas.", "Final-mile delivery with scheduled time windows, photo proof of delivery and customer notifications.", ["Scheduled delivery windows", "Photo & signature POD", "Returns handling", "Customer SMS/email updates"], ["Receive at local hub", "Route planning", "Delivery", "POD capture"], ["E-commerce", "Retail", "Furniture & appliances"]),
    svc("import-export", "Import / Export", "🔁", "/images/ocean.jpg", "Trade compliance and logistics for global commerce.", "Complete import and export management, including licensing guidance, Incoterms advice, documentation and duty optimisation.", ["Incoterms & trade advisory", "Export licensing support", "Letter of credit documentation", "Duty optimisation"], ["Trade consultation", "Documentation", "Shipment execution", "Post-clearance support"], ["First-time exporters", "Established traders", "Manufacturers"]),
    svc("business-logistics", "Business Logistics", "💼", "/images/warehouse.jpg", "Contract logistics and dedicated account management.", "Tailored logistics programmes with dedicated account managers, negotiated rates, portal access and monthly reporting.", ["Dedicated account manager", "Negotiated contract rates", "Customer portal & reporting", "Consolidated monthly invoicing"], ["Needs assessment", "Solution design", "Onboarding", "Continuous improvement"], ["SMEs & enterprises", "Regular shippers", "Multi-site businesses"]),
    svc("ecommerce-fulfillment", "E-commerce Fulfillment", "🛒", "/images/warehouse.jpg", "Storage, pick & pack and cross-border e-commerce delivery.", "Plug your online store into our fulfillment centres for same-day dispatch, branded packaging, returns and global delivery.", ["Same-day dispatch", "Marketplace integrations", "Returns management", "Cross-border DDP delivery"], ["Inventory inbound", "Order sync", "Pick, pack & ship", "Delivery & returns"], ["Online retailers", "D2C brands", "Marketplace sellers"]),
  ];
  await db.insert(t.services).values(list.map((s, i) => ({ ...s, sortOrder: i }))).onConflictDoNothing();

  await db.insert(t.rates).values([
    { serviceLevel: "express", name: "Express Worldwide", baseFee: 45, perKg: 9.5, minCharge: 65, fuelSurchargePct: 12, volumetricDivisor: 5000, fragileSurcharge: 15, dangerousGoodsSurcharge: 120, transitDaysMin: 1, transitDaysMax: 3 },
    { serviceLevel: "standard", name: "Standard International", baseFee: 30, perKg: 6.2, minCharge: 45, fuelSurchargePct: 10, volumetricDivisor: 5000, fragileSurcharge: 12, dangerousGoodsSurcharge: 100, transitDaysMin: 3, transitDaysMax: 6 },
    { serviceLevel: "economy", name: "Economy International", baseFee: 20, perKg: 4.1, minCharge: 30, fuelSurchargePct: 8, volumetricDivisor: 5000, fragileSurcharge: 10, dangerousGoodsSurcharge: 90, transitDaysMin: 6, transitDaysMax: 12 },
    { serviceLevel: "air", name: "Air Freight", baseFee: 120, perKg: 3.8, minCharge: 180, fuelSurchargePct: 18, volumetricDivisor: 6000, fragileSurcharge: 40, dangerousGoodsSurcharge: 250, transitDaysMin: 2, transitDaysMax: 5 },
    { serviceLevel: "ocean", name: "Ocean Freight (LCL)", baseFee: 350, perKg: 0.45, minCharge: 450, fuelSurchargePct: 9, volumetricDivisor: 1000, fragileSurcharge: 60, dangerousGoodsSurcharge: 400, transitDaysMin: 18, transitDaysMax: 40 },
    { serviceLevel: "road", name: "Road Freight", baseFee: 90, perKg: 0.9, minCharge: 150, fuelSurchargePct: 14, volumetricDivisor: 3000, fragileSurcharge: 30, dangerousGoodsSurcharge: 180, transitDaysMin: 2, transitDaysMax: 7 },
  ]).onConflictDoNothing();

  const loc = (type: string, name: string, region: string, country: string, city: string, address: string, phone: string, hours = "Mon–Fri 08:00–18:00") => ({ type, name, region, country, city, address, phone, hours, email: `${city.toLowerCase().replace(/[^a-z]/g, "")}@meridancargo.online`, servicesOffered: ["Air Freight", "Ocean Freight", "Customs Clearance"] });
  await db.insert(t.locations).values([
    loc("office", "Meridancargo Global HQ", "Europe", "Netherlands", "Rotterdam", "200 Harbour Way, 3011 Rotterdam", "+31 10 555 0100"),
    loc("hub", "Rotterdam Sea Gateway", "Europe", "Netherlands", "Rotterdam", "Maasvlakte Terminal 4, 3199 Rotterdam", "+31 10 555 0120", "24/7"),
    loc("warehouse", "Frankfurt Air Logistics Centre", "Europe", "Germany", "Frankfurt", "Cargo City Süd, Gebäude 571, 60549 Frankfurt", "+49 69 555 0140", "24/7"),
    loc("office", "London Sales Office", "Europe", "United Kingdom", "London", "14 Canary Wharf Plaza, London E14 5AB", "+44 20 5550 0160"),
    loc("office", "Dubai Regional Office", "Middle East", "United Arab Emirates", "Dubai", "Dubai Airport Freezone, Bldg 6W", "+971 4 555 0180", "Sun–Thu 08:00–18:00"),
    loc("hub", "Jebel Ali Distribution Hub", "Middle East", "United Arab Emirates", "Dubai", "Jebel Ali Free Zone South, Plot S30", "+971 4 555 0190", "24/7"),
    loc("office", "Singapore Asia-Pacific HQ", "Asia Pacific", "Singapore", "Singapore", "10 Changi South Lane, #04-01", "+65 6555 0200"),
    loc("warehouse", "Shanghai Consolidation Centre", "Asia Pacific", "China", "Shanghai", "Waigaoqiao Free Trade Zone, Lane 88", "+86 21 5555 0220"),
    loc("office", "Mumbai Office", "Asia Pacific", "India", "Mumbai", "Andheri East, Sahar Cargo Complex", "+91 22 5555 0240"),
    loc("office", "New York Americas HQ", "Americas", "United States", "New York", "1 World Trade Center, Suite 4500, NY 10007", "+1 212 555 0260"),
    loc("warehouse", "Los Angeles Fulfillment Centre", "Americas", "United States", "Los Angeles", "2200 E Carson St, Carson, CA 90810", "+1 310 555 0280", "Mon–Sat 06:00–22:00"),
    loc("office", "São Paulo Office", "Americas", "Brazil", "São Paulo", "Av. Paulista 1000, 01310-100", "+55 11 5555 0300"),
    loc("office", "Lagos Office", "Africa", "Nigeria", "Lagos", "Plot 12, Airport Road, Ikeja", "+234 1 555 0320"),
    loc("pickup_point", "Johannesburg Service Point", "Africa", "South Africa", "Johannesburg", "OR Tambo Cargo Precinct, Kempton Park", "+27 11 555 0340"),
    loc("service_area", "Sydney Delivery Area", "Asia Pacific", "Australia", "Sydney", "Greater Sydney metropolitan area", "+61 2 5555 0360"),
  ]).onConflictDoNothing();

  await db.insert(t.faqs).values([
    { category: "Tracking", question: "How do I track my shipment?", answer: "Enter your MER tracking number (e.g. MER-2026-XXXXXXXX) on the Track Shipment page. No account is required." },
    { category: "Quotes", question: "Do I need an account to request a quote?", answer: "No. Anyone can request a quote online. You'll receive a reference number and our team will respond with a final price by email." },
    { category: "Accounts", question: "How do I get access to the customer portal?", answer: "Customer portal accounts are created by Meridancargo for verified business and regular customers. Contact our sales team and, once approved, an administrator will send you secure login details." },
    { category: "Quotes", question: "How is chargeable weight calculated?", answer: "We charge the greater of actual weight and volumetric weight. Volumetric weight = length × width × height (cm) ÷ divisor (typically 5,000 for express and 6,000 for air freight)." },
    { category: "Customs", question: "Who pays customs duties and taxes?", answer: "By default duties are paid by the receiver (DAP). We also offer Delivered Duty Paid (DDP) where the sender covers all duties." },
    { category: "Shipping", question: "Can you ship dangerous goods?", answer: "Yes, our IATA/IMDG-certified specialists handle many classes of dangerous goods. Please declare them when requesting a quote." },
    { category: "Shipping", question: "What documents do I need for international shipping?", answer: "Typically a commercial invoice and packing list. Depending on the goods and route, certificates of origin, licences or permits may be required. Our customs team will advise you." },
    { category: "Payments", question: "What payment methods do you accept?", answer: "We currently accept bank transfer for all invoices. Additional payment methods are being introduced." },
    { category: "Shipping", question: "Do you offer insurance?", answer: "Yes. Cargo insurance can be added to any shipment based on its declared value." },
    { category: "Shipping", question: "What happens if my shipment is delayed?", answer: "You'll see an 'Exception / Delayed' status on the tracking page with details, and our team will proactively contact account customers." },
  ].map((f, i) => ({ ...f, sortOrder: i }))).onConflictDoNothing();

  await db.insert(t.testimonials).values([
    { name: "Hannah Kruger", role: "Supply Chain Director", company: "Nordvik Industrial", quote: "Meridian moved 340 containers for us last year without a single missed cut-off. Their customs team is the best we've worked with.", sortOrder: 0 },
    { name: "Rahul Mehta", role: "Founder", company: "Saffron & Silk", quote: "As a growing e-commerce brand, we needed a partner who could scale with us. Door-to-door DDP from Mumbai to Europe has been flawless.", sortOrder: 1 },
    { name: "Carla Mendes", role: "Logistics Manager", company: "Andes Medical", quote: "Temperature-sensitive air freight is unforgiving. Meridian's tracking and proactive updates give us total confidence.", sortOrder: 2 },
    { name: "James O'Connor", role: "Operations Lead", company: "Harbourline Retail", quote: "The customer portal gives our team complete visibility of shipments, invoices and documents in one place.", sortOrder: 3 },
  ]).onConflictDoNothing();
}
