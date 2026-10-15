import "server-only";
import { asc, eq, desc } from "drizzle-orm";
import { db } from "@/db";
import { users, customerProfiles, roles, shipments } from "@/db/schema";

export async function customerOptions() {
  return db
    .select({ id: users.id, name: users.name, company: customerProfiles.companyName, acct: customerProfiles.accountNumber, status: users.status })
    .from(users)
    .innerJoin(customerProfiles, eq(customerProfiles.userId, users.id))
    .where(eq(users.userType, "customer"))
    .orderBy(asc(customerProfiles.companyName));
}

export async function staffOptions() {
  return db.select({ id: users.id, name: users.name }).from(users).where(eq(users.userType, "staff")).orderBy(asc(users.name));
}

export async function roleOptions() {
  return db.select().from(roles).orderBy(asc(roles.name));
}

export async function shipmentOptions(customerId?: string) {
  const q = db.select({ id: shipments.id, tn: shipments.trackingNumber, customerId: shipments.customerId }).from(shipments);
  return (customerId ? q.where(eq(shipments.customerId, customerId)) : q).orderBy(desc(shipments.createdAt)).limit(300);
}

export const PAGE_SIZE = 50;
export function pageOf(p?: string) {
  const n = Math.max(1, Number(p) || 1);
  return { page: n, offset: (n - 1) * PAGE_SIZE, limit: PAGE_SIZE };
}
