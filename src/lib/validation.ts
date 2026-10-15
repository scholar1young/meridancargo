import { z } from "zod";
import { SERVICE_LEVEL_KEYS, SHIPMENT_TYPE_KEYS } from "./constants";

const s = (max: number, min = 1) => z.string().trim().min(min, "Required").max(max);
const opt = (max: number) => z.string().trim().max(max).optional().or(z.literal("")).transform((v) => v || null);

export const addressSchema = z.object({
  country: s(80),
  region: opt(80),
  city: s(80),
  address: opt(300),
  postal: opt(20),
});

export const packageSchema = z.object({
  quantity: z.coerce.number().int().min(1).max(999),
  description: z.string().trim().max(200).optional().default(""),
  weightKg: z.coerce.number().positive("Weight must be greater than 0").max(100000),
  lengthCm: z.coerce.number().min(0).max(2000),
  widthCm: z.coerce.number().min(0).max(2000),
  heightCm: z.coerce.number().min(0).max(2000),
});

export const quoteSchema = z.object({
  contact: z.object({
    name: s(160),
    company: opt(200),
    email: z.string().trim().toLowerCase().email("Enter a valid email").max(255),
    phone: s(50, 5),
    country: opt(80),
    city: opt(80),
    preferredContact: z.enum(["email", "phone", "whatsapp"]).default("email"),
  }),
  origin: addressSchema,
  destination: addressSchema,
  shipment: z.object({
    shipmentType: z.enum(SHIPMENT_TYPE_KEYS),
    description: opt(1000),
    declaredValue: z.coerce.number().min(0).max(100_000_000).default(0),
    currency: z.string().length(3).default("USD"),
    fragile: z.boolean().default(false),
    dangerousGoods: z.boolean().default(false),
    specialHandling: opt(1000),
  }),
  service: z.object({
    serviceLevel: z.enum(SERVICE_LEVEL_KEYS),
    doorToDoor: z.boolean().default(false),
    pickupRequired: z.boolean().default(false),
  }),
  packages: z.array(packageSchema).min(1, "Add at least one package").max(50),
  website: z.string().max(0).optional(), // honeypot
});
export type QuoteInput = z.input<typeof quoteSchema>;

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email").max(255);
