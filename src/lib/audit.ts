import "server-only";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { getClientIp } from "./request";

export async function audit(params: {
  actor?: { id: string; email: string } | null;
  action: string;
  entity: string;
  entityId?: string | null;
  previousValue?: unknown;
  newValue?: unknown;
}) {
  try {
    await db.insert(auditLogs).values({
      actorId: params.actor?.id ?? null,
      actorEmail: params.actor?.email ?? null,
      action: params.action,
      entity: params.entity,
      entityId: params.entityId ?? null,
      ip: await getClientIp().catch(() => null),
      previousValue: params.previousValue ?? null,
      newValue: params.newValue ?? null,
    });
  } catch (e) {
    console.error("[audit] failed to write audit log", e);
  }
}
