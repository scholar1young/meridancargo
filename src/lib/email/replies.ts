import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/db";
import { emailReplyRoutes } from "@/db/schema";

type ReplyTarget = "thread" | "ticket" | "contact";

export async function createEmailReplyAddress(
  targetType: ReplyTarget,
  targetId: string,
  expectedFrom: string,
): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");

  await db.insert(emailReplyRoutes).values({
    tokenHash,
    targetType,
    targetId,
    expectedFrom: expectedFrom.trim().toLowerCase(),
  });

  const domain = (
    process.env.RESEND_INBOUND_DOMAIN || "inbound.meridiancargo.online"
  )
    .trim()
    .toLowerCase()
    .replace(/^@/, "");

  return `reply+${token}@${domain}`;
}
