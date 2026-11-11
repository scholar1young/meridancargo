import {
  pgTable,
  uuid,
  text,
  varchar,
  boolean,
  integer,
  timestamp,
  numeric,
  jsonb,
  primaryKey,
  index,
  uniqueIndex,
  date,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
const money = (name: string) => numeric(name, { precision: 14, scale: 2, mode: "number" });
const created = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updated = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();

/* ───────────────────────── Access control ───────────────────────── */

export const roles = pgTable("roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: varchar("key", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  description: text("description"),
  isSystem: boolean("is_system").default(false).notNull(),
  createdAt: created(),
});

export const permissions = pgTable("permissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: varchar("key", { length: 64 }).notNull().unique(),
  description: text("description"),
});

export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
    permissionId: uuid("permission_id").notNull().references(() => permissions.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permissionId] })],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: varchar("email", { length: 255 }).notNull(),
    passwordHash: text("password_hash"),
    name: varchar("name", { length: 160 }).notNull(),
    userType: varchar("user_type", { length: 16 }).notNull(), // customer | staff
    roleId: uuid("role_id").references(() => roles.id, { onDelete: "set null" }),
    status: varchar("status", { length: 16 }).notNull().default("pending"), // pending | active | suspended | disabled
    mustChangePassword: boolean("must_change_password").default(true).notNull(),
    twoFactorEnabled: boolean("two_factor_enabled").default(false).notNull(),
    twoFactorSecret: text("two_factor_secret"),
    failedLoginCount: integer("failed_login_count").default(0).notNull(),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdById: uuid("created_by_id"),
    isDemo: boolean("is_demo").default(false).notNull(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [uniqueIndex("users_email_uq").on(t.email), index("users_type_idx").on(t.userType)],
);

export const customerProfiles = pgTable("customer_profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  accountNumber: varchar("account_number", { length: 32 }).notNull().unique(),
  companyName: varchar("company_name", { length: 200 }),
  phone: varchar("phone", { length: 50 }),
  country: varchar("country", { length: 80 }),
  city: varchar("city", { length: 80 }),
  address: text("address"),
  accountTier: varchar("account_tier", { length: 32 }).default("standard").notNull(),
  notes: text("notes"),
});

export const adminProfiles = pgTable("admin_profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 120 }),
  department: varchar("department", { length: 120 }),
  phone: varchar("phone", { length: 50 }),
});

export const sessions = pgTable(
  "sessions",
  {
    id: varchar("id", { length: 128 }).primaryKey(), // sha256 of token
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ip: varchar("ip", { length: 64 }),
    userAgent: text("user_agent"),
    createdAt: created(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const passwordTokens = pgTable("password_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
  purpose: varchar("purpose", { length: 16 }).notNull(), // setup | reset
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: created(),
});

/* ───────────────────────── Catalog ───────────────────────── */

export const services = pgTable("services", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 80 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  shortDescription: text("short_description").notNull(),
  description: text("description").notNull(),
  benefits: jsonb("benefits").$type<string[]>().default([]).notNull(),
  process: jsonb("process").$type<string[]>().default([]).notNull(),
  suitableFor: jsonb("suitable_for").$type<string[]>().default([]).notNull(),
  image: varchar("image", { length: 255 }),
  icon: varchar("icon", { length: 16 }),
  featured: boolean("featured").default(false).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: created(),
});

export const rates = pgTable("rates", {
  id: uuid("id").primaryKey().defaultRandom(),
  serviceLevel: varchar("service_level", { length: 32 }).notNull().unique(), // express | standard | economy | air | ocean | road
  name: varchar("name", { length: 120 }).notNull(),
  baseFee: money("base_fee").notNull(),
  perKg: money("per_kg").notNull(),
  minCharge: money("min_charge").notNull(),
  fuelSurchargePct: numeric("fuel_surcharge_pct", { precision: 5, scale: 2, mode: "number" }).default(0).notNull(),
  volumetricDivisor: integer("volumetric_divisor").default(5000).notNull(),
  fragileSurcharge: money("fragile_surcharge").default(0).notNull(),
  dangerousGoodsSurcharge: money("dg_surcharge").default(0).notNull(),
  currency: varchar("currency", { length: 3 }).default("USD").notNull(),
  transitDaysMin: integer("transit_days_min").default(1).notNull(),
  transitDaysMax: integer("transit_days_max").default(5).notNull(),
  active: boolean("active").default(true).notNull(),
  updatedAt: updated(),
});

export const locations = pgTable(
  "locations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: varchar("type", { length: 24 }).notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    region: varchar("region", { length: 60 }).notNull(),
    country: varchar("country", { length: 80 }).notNull(),
    city: varchar("city", { length: 80 }).notNull(),
    address: text("address"),
    phone: varchar("phone", { length: 50 }),
    email: varchar("email", { length: 160 }),
    hours: varchar("hours", { length: 160 }),
    servicesOffered: jsonb("services_offered").$type<string[]>().default([]).notNull(),
    deliveryArea: boolean("delivery_area").default(true).notNull(),
    active: boolean("active").default(true).notNull(),
    createdAt: created(),
  },
  (t) => [
    index("locations_country_idx").on(t.country),
    uniqueIndex("locations_identity_unique").on(
      sql`lower(btrim(${t.type}))`,
      sql`lower(btrim(${t.name}))`,
      sql`lower(btrim(${t.region}))`,
      sql`lower(btrim(${t.country}))`,
      sql`lower(btrim(${t.city}))`,
      sql`lower(btrim(coalesce(${t.address}, '')))`,
    ),
  ],
);

/* ───────────────────────── Quotes & bookings ───────────────────────── */

export const quotes = pgTable(
  "quotes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: varchar("reference", { length: 32 }).notNull().unique(),
    accessToken: varchar("access_token", { length: 64 }).notNull(),
    customerId: uuid("customer_id").references(() => users.id, { onDelete: "set null" }),
    contactName: varchar("contact_name", { length: 160 }).notNull(),
    companyName: varchar("company_name", { length: 200 }),
    email: varchar("email", { length: 255 }).notNull(),
    phone: varchar("phone", { length: 50 }).notNull(),
    contactCountry: varchar("contact_country", { length: 80 }),
    contactCity: varchar("contact_city", { length: 80 }),
    preferredContact: varchar("preferred_contact", { length: 16 }).default("email").notNull(),
    originCountry: varchar("origin_country", { length: 80 }).notNull(),
    originRegion: varchar("origin_region", { length: 80 }),
    originCity: varchar("origin_city", { length: 80 }).notNull(),
    originAddress: text("origin_address"),
    originPostal: varchar("origin_postal", { length: 20 }),
    destinationCountry: varchar("destination_country", { length: 80 }).notNull(),
    destinationRegion: varchar("destination_region", { length: 80 }),
    destinationCity: varchar("destination_city", { length: 80 }).notNull(),
    destinationAddress: text("destination_address"),
    destinationPostal: varchar("destination_postal", { length: 20 }),
    shipmentType: varchar("shipment_type", { length: 32 }).notNull(), // parcel | document | pallet | container | vehicle | other
    serviceLevel: varchar("service_level", { length: 32 }).notNull(),
    doorToDoor: boolean("door_to_door").default(false).notNull(),
    pickupRequired: boolean("pickup_required").default(false).notNull(),
    fragile: boolean("fragile").default(false).notNull(),
    dangerousGoods: boolean("dangerous_goods").default(false).notNull(),
    specialHandling: text("special_handling"),
    declaredValue: money("declared_value").default(0).notNull(),
    currency: varchar("currency", { length: 3 }).default("USD").notNull(),
    totalWeight: numeric("total_weight", { precision: 12, scale: 2, mode: "number" }).default(0).notNull(),
    volumetricWeight: numeric("volumetric_weight", { precision: 12, scale: 2, mode: "number" }).default(0).notNull(),
    chargeableWeight: numeric("chargeable_weight", { precision: 12, scale: 2, mode: "number" }).default(0).notNull(),
    totalVolume: numeric("total_volume", { precision: 12, scale: 4, mode: "number" }).default(0).notNull(),
    estimatedPrice: money("estimated_price"),
    quotedPrice: money("quoted_price"),
    quoteNotes: text("quote_notes"),
    internalNotes: text("internal_notes"),
    validUntil: date("valid_until"),
    status: varchar("status", { length: 24 }).notNull().default("submitted"), // submitted | under_review | quoted | accepted | rejected | declined | expired | converted
    source: varchar("source", { length: 16 }).default("public").notNull(), // public | portal | admin
    reviewedById: uuid("reviewed_by_id").references(() => users.id, { onDelete: "set null" }),
    isDemo: boolean("is_demo").default(false).notNull(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("quotes_status_idx").on(t.status), index("quotes_customer_idx").on(t.customerId), index("quotes_email_idx").on(t.email)],
);

export const quoteItems = pgTable("quote_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  quoteId: uuid("quote_id").notNull().references(() => quotes.id, { onDelete: "cascade" }),
  quantity: integer("quantity").notNull().default(1),
  description: text("description"),
  weightKg: numeric("weight_kg", { precision: 12, scale: 2, mode: "number" }).notNull(),
  lengthCm: numeric("length_cm", { precision: 10, scale: 2, mode: "number" }).notNull(),
  widthCm: numeric("width_cm", { precision: 10, scale: 2, mode: "number" }).notNull(),
  heightCm: numeric("height_cm", { precision: 10, scale: 2, mode: "number" }).notNull(),
});

export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: varchar("reference", { length: 32 }).notNull().unique(),
    quoteId: uuid("quote_id").references(() => quotes.id, { onDelete: "set null" }),
    customerId: uuid("customer_id").references(() => users.id, { onDelete: "set null" }),
    contactName: varchar("contact_name", { length: 160 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    phone: varchar("phone", { length: 50 }).notNull(),
    senderName: varchar("sender_name", { length: 160 }),
    recipientName: varchar("recipient_name", { length: 160 }),
    recipientPhone: varchar("recipient_phone", { length: 50 }),
    originCountry: varchar("origin_country", { length: 80 }).notNull(),
    originCity: varchar("origin_city", { length: 80 }).notNull(),
    originAddress: text("origin_address"),
    destinationCountry: varchar("destination_country", { length: 80 }).notNull(),
    destinationCity: varchar("destination_city", { length: 80 }).notNull(),
    destinationAddress: text("destination_address"),
    serviceLevel: varchar("service_level", { length: 32 }).notNull(),
    shipmentType: varchar("shipment_type", { length: 32 }).notNull(),
    packageCount: integer("package_count").default(1).notNull(),
    totalWeight: numeric("total_weight", { precision: 12, scale: 2, mode: "number" }).default(0).notNull(),
    description: text("description"),
    declaredValue: money("declared_value").default(0).notNull(),
    preferredPickupDate: date("preferred_pickup_date"),
    status: varchar("status", { length: 24 }).notNull().default("requested"), // requested | approved | rejected | converted | cancelled
    shipmentId: uuid("shipment_id"),
    adminNotes: text("admin_notes"),
    source: varchar("source", { length: 16 }).default("public").notNull(),
    isDemo: boolean("is_demo").default(false).notNull(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("bookings_status_idx").on(t.status), index("bookings_customer_idx").on(t.customerId)],
);

/* ───────────────────────── Shipments ───────────────────────── */

export const shipments = pgTable(
  "shipments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trackingNumber: varchar("tracking_number", { length: 32 }).notNull(),
    reference: varchar("reference", { length: 40 }).notNull().unique(),
    customerId: uuid("customer_id").references(() => users.id, { onDelete: "set null" }),
    quoteId: uuid("quote_id").references(() => quotes.id, { onDelete: "set null" }),
    bookingId: uuid("booking_id").references(() => bookings.id, { onDelete: "set null" }),
    senderName: varchar("sender_name", { length: 160 }),
    senderPhone: varchar("sender_phone", { length: 50 }),
    recipientName: varchar("recipient_name", { length: 160 }),
    recipientPhone: varchar("recipient_phone", { length: 50 }),
    originCountry: varchar("origin_country", { length: 80 }).notNull(),
    originCity: varchar("origin_city", { length: 80 }).notNull(),
    originAddress: text("origin_address"),
    destinationCountry: varchar("destination_country", { length: 80 }).notNull(),
    destinationCity: varchar("destination_city", { length: 80 }).notNull(),
    destinationAddress: text("destination_address"),
    serviceLevel: varchar("service_level", { length: 32 }).notNull(),
    shipmentType: varchar("shipment_type", { length: 32 }).notNull(),
    carrier: varchar("carrier", { length: 120 }),
    totalWeight: numeric("total_weight", { precision: 12, scale: 2, mode: "number" }).default(0).notNull(),
    chargeableWeight: numeric("chargeable_weight", { precision: 12, scale: 2, mode: "number" }).default(0).notNull(),
    declaredValue: money("declared_value").default(0).notNull(),
    currency: varchar("currency", { length: 3 }).default("USD").notNull(),
    currentLocation: varchar("current_location", { length: 160 }),
    status: varchar("status", { length: 32 }).notNull().default("created"),
    estimatedDelivery: date("estimated_delivery"),
    actualDelivery: timestamp("actual_delivery", { withTimezone: true }),
    internalNotes: text("internal_notes"),
    customerNotes: text("customer_notes"),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    isDemo: boolean("is_demo").default(false).notNull(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [
    uniqueIndex("shipments_tracking_uq").on(t.trackingNumber),
    index("shipments_customer_idx").on(t.customerId),
    index("shipments_status_idx").on(t.status),
    index("shipments_created_idx").on(t.createdAt),
  ],
);

export const packages = pgTable(
  "packages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shipmentId: uuid("shipment_id").notNull().references(() => shipments.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull().default(1),
    description: text("description"),
    weightKg: numeric("weight_kg", { precision: 12, scale: 2, mode: "number" }).notNull(),
    lengthCm: numeric("length_cm", { precision: 10, scale: 2, mode: "number" }).default(0).notNull(),
    widthCm: numeric("width_cm", { precision: 10, scale: 2, mode: "number" }).default(0).notNull(),
    heightCm: numeric("height_cm", { precision: 10, scale: 2, mode: "number" }).default(0).notNull(),
  },
  (t) => [index("packages_shipment_idx").on(t.shipmentId)],
);

export const shipmentEvents = pgTable(
  "shipment_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shipmentId: uuid("shipment_id").notNull().references(() => shipments.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 32 }).notNull(),
    location: varchar("location", { length: 160 }),
    description: text("description"),
    isPublic: boolean("is_public").default(true).notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: created(),
  },
  (t) => [index("events_shipment_idx").on(t.shipmentId, t.occurredAt)],
);

export const pickupRequests = pgTable(
  "pickup_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: varchar("reference", { length: 32 }).notNull().unique(),
    customerId: uuid("customer_id").references(() => users.id, { onDelete: "set null" }),
    shipmentId: uuid("shipment_id").references(() => shipments.id, { onDelete: "set null" }),
    pickupDate: date("pickup_date").notNull(),
    timeWindow: varchar("time_window", { length: 40 }).notNull(),
    address: text("address").notNull(),
    city: varchar("city", { length: 80 }).notNull(),
    country: varchar("country", { length: 80 }).notNull(),
    contactName: varchar("contact_name", { length: 160 }).notNull(),
    phone: varchar("phone", { length: 50 }).notNull(),
    packageQuantity: integer("package_quantity").default(1).notNull(),
    packageInfo: text("package_info"),
    instructions: text("instructions"),
    status: varchar("status", { length: 24 }).notNull().default("requested"), // requested | approved | assigned | completed | failed | cancelled
    assignedAgent: varchar("assigned_agent", { length: 160 }),
    adminNotes: text("admin_notes"),
    isDemo: boolean("is_demo").default(false).notNull(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("pickups_customer_idx").on(t.customerId), index("pickups_status_idx").on(t.status)],
);

/* ───────────────────────── Finance ───────────────────────── */

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    invoiceNumber: varchar("invoice_number", { length: 32 }).notNull().unique(),
    customerId: uuid("customer_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    shipmentId: uuid("shipment_id").references(() => shipments.id, { onDelete: "set null" }),
    description: text("description"),
    currency: varchar("currency", { length: 3 }).default("USD").notNull(),
    shippingCharge: money("shipping_charge").default(0).notNull(),
    handlingFee: money("handling_fee").default(0).notNull(),
    customsFees: money("customs_fees").default(0).notNull(),
    insurance: money("insurance").default(0).notNull(),
    taxRate: numeric("tax_rate", { precision: 5, scale: 2, mode: "number" }).default(0).notNull(),
    taxAmount: money("tax_amount").default(0).notNull(),
    discount: money("discount").default(0).notNull(),
    total: money("total").default(0).notNull(),
    amountPaid: money("amount_paid").default(0).notNull(),
    status: varchar("status", { length: 24 }).notNull().default("draft"), // draft | issued | pending_payment | partially_paid | paid | overdue | cancelled
    issueDate: date("issue_date"),
    dueDate: date("due_date"),
    notes: text("notes"),
    isDemo: boolean("is_demo").default(false).notNull(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("invoices_customer_idx").on(t.customerId), index("invoices_status_idx").on(t.status)],
);

export const invoiceItems = pgTable("invoice_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  invoiceId: uuid("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  category: varchar("category", { length: 32 }).default("shipping").notNull(),
  quantity: numeric("quantity", { precision: 10, scale: 2, mode: "number" }).default(1).notNull(),
  unitPrice: money("unit_price").notNull(),
  amount: money("amount").notNull(),
});

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    transactionId: varchar("transaction_id", { length: 64 }).notNull().unique(),
    customerId: uuid("customer_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    invoiceId: uuid("invoice_id").notNull().references(() => invoices.id, { onDelete: "restrict" }),
    amount: money("amount").notNull(),
    currency: varchar("currency", { length: 3 }).notNull(),
    method: varchar("method", { length: 24 }).notNull(), // card | bank_transfer | gateway | crypto | cash
    provider: varchar("provider", { length: 48 }).notNull(), // manual | stripe | crypto_gateway ...
    status: varchar("status", { length: 24 }).notNull().default("pending"), // pending | completed | failed | refunded
    reference: varchar("reference", { length: 160 }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
    recordedById: uuid("recorded_by_id").references(() => users.id, { onDelete: "set null" }),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: created(),
  },
  (t) => [index("payments_invoice_idx").on(t.invoiceId), index("payments_customer_idx").on(t.customerId)],
);

/* ───────────────────────── Documents ───────────────────────── */

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shipmentId: uuid("shipment_id").references(() => shipments.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id").references(() => users.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 32 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    storageKey: varchar("storage_key", { length: 255 }).notNull(),
    mimeType: varchar("mime_type", { length: 120 }).notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    visibleToCustomer: boolean("visible_to_customer").default(true).notNull(),
    version: integer("version").default(1).notNull(),
    uploadedById: uuid("uploaded_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("documents_customer_idx").on(t.customerId), index("documents_shipment_idx").on(t.shipmentId)],
);

/* ───────────────────────── Messaging & support ───────────────────────── */

export const messageThreads = pgTable(
  "message_threads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    customerId: uuid("customer_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    shipmentId: uuid("shipment_id").references(() => shipments.id, { onDelete: "set null" }),
    subject: varchar("subject", { length: 200 }).notNull(),
    status: varchar("status", { length: 16 }).default("open").notNull(),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: created(),
  },
  (t) => [index("threads_customer_idx").on(t.customerId)],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    threadId: uuid("thread_id").notNull().references(() => messageThreads.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id").references(() => users.id, { onDelete: "set null" }),
    fromStaff: boolean("from_staff").notNull(),
    body: text("body").notNull(),
    attachmentId: uuid("attachment_id").references(() => documents.id, { onDelete: "set null" }),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: created(),
  },
  (t) => [index("messages_thread_idx").on(t.threadId, t.createdAt)],
);

export const supportTickets = pgTable(
  "support_tickets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: varchar("reference", { length: 32 }).notNull().unique(),
    customerId: uuid("customer_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    shipmentId: uuid("shipment_id").references(() => shipments.id, { onDelete: "set null" }),
    category: varchar("category", { length: 32 }).notNull(),
    subject: varchar("subject", { length: 200 }).notNull(),
    priority: varchar("priority", { length: 16 }).default("normal").notNull(),
    status: varchar("status", { length: 24 }).default("open").notNull(), // open | in_progress | waiting_customer | resolved | closed
    assignedToId: uuid("assigned_to_id").references(() => users.id, { onDelete: "set null" }),
    isDemo: boolean("is_demo").default(false).notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("tickets_customer_idx").on(t.customerId), index("tickets_status_idx").on(t.status)],
);

export const ticketReplies = pgTable("ticket_replies", {
  id: uuid("id").primaryKey().defaultRandom(),
  ticketId: uuid("ticket_id").notNull().references(() => supportTickets.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
  fromStaff: boolean("from_staff").notNull(),
  body: text("body").notNull(),
  isInternal: boolean("is_internal").default(false).notNull(),
  createdAt: created(),
});

export const contactSubmissions = pgTable("contact_submissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  reference: varchar("reference", { length: 32 }).notNull().unique(),
  type: varchar("type", { length: 24 }).notNull(), // contact | business | support | account_request
  name: varchar("name", { length: 160 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 50 }),
  company: varchar("company", { length: 200 }),
  subject: varchar("subject", { length: 200 }).notNull(),
  message: text("message").notNull(),
  status: varchar("status", { length: 16 }).default("new").notNull(), // new | in_progress | closed
  createdAt: created(),
});

/* ───────────────────────── Notifications & email ───────────────────────── */

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 48 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    body: text("body"),
    link: varchar("link", { length: 255 }),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: created(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

export const emailOutbox = pgTable("email_outbox", {
  id: uuid("id").primaryKey().defaultRandom(),
  toEmail: varchar("to_email", { length: 255 }).notNull(),
  template: varchar("template", { length: 48 }).notNull(),
  subject: varchar("subject", { length: 255 }).notNull(),
  html: text("html").notNull(),
  status: varchar("status", { length: 16 }).default("queued").notNull(), // queued | sent | failed | logged
  provider: varchar("provider", { length: 32 }).default("log").notNull(),
  error: text("error"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  createdAt: created(),
});

export const contactReplies = pgTable(
  "contact_replies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    contactSubmissionId: uuid("contact_submission_id")
      .notNull()
      .references(() => contactSubmissions.id, { onDelete: "cascade" }),
    staffId: uuid("staff_id")
      .references(() => users.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    emailOutboxId: uuid("email_outbox_id")
      .references(() => emailOutbox.id, { onDelete: "set null" }),
    deliveryStatus: varchar("delivery_status", { length: 16 })
      .default("pending")
      .notNull(),
    deliveryError: text("delivery_error"),
    createdAt: created(),
    direction: varchar("direction", { length: 12 }).default("outbound").notNull(),
    senderEmail: varchar("sender_email", { length: 255 }),
  },
  (t) => [
    index("contact_replies_submission_idx").on(
      t.contactSubmissionId,
      t.createdAt,
    ),
  ],
);


export const emailReplyRoutes = pgTable(
  "email_reply_routes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
    targetType: varchar("target_type", { length: 16 }).notNull(), // thread | ticket | contact
    targetId: uuid("target_id").notNull(),
    expectedFrom: varchar("expected_from", { length: 255 }).notNull(),
    createdAt: created(),
  },
  (t) => [
    index("email_reply_routes_target_idx").on(t.targetType, t.targetId),
  ],
);

export const inboundEmailEvents = pgTable("inbound_email_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  resendEmailId: varchar("resend_email_id", { length: 255 }).notNull().unique(),
  receivedAt: created(),
});

/* ───────────────────────── Audit & CMS ───────────────────────── */

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorEmail: varchar("actor_email", { length: 255 }),
    action: varchar("action", { length: 80 }).notNull(),
    entity: varchar("entity", { length: 48 }).notNull(),
    entityId: varchar("entity_id", { length: 64 }),
    ip: varchar("ip", { length: 64 }),
    previousValue: jsonb("previous_value"),
    newValue: jsonb("new_value"),
    createdAt: created(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt), index("audit_entity_idx").on(t.entity, t.entityId)],
);

export const websiteContent = pgTable("website_content", {
  key: varchar("key", { length: 80 }).primaryKey(),
  value: jsonb("value").notNull(),
  updatedById: uuid("updated_by_id").references(() => users.id, { onDelete: "set null" }),
  updatedAt: updated(),
});

export const faqs = pgTable(
  "faqs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    category: varchar("category", { length: 48 }).default("General").notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    active: boolean("active").default(true).notNull(),
  },
  (t) => [
    uniqueIndex("faqs_question_unique").on(
      sql`lower(btrim(${t.question}))`,
    ),
  ],
);

export const testimonials = pgTable(
  "testimonials",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 160 }).notNull(),
    role: varchar("role", { length: 160 }),
    company: varchar("company", { length: 160 }),
    quote: text("quote").notNull(),
    rating: integer("rating").default(5).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    active: boolean("active").default(true).notNull(),
  },
  (t) => [
    uniqueIndex("testimonials_identity_unique").on(
      sql`lower(btrim(${t.name}))`,
      sql`lower(btrim(coalesce(${t.company}, '')))`,
      sql`lower(btrim(${t.quote}))`,
    ),
  ],
);
